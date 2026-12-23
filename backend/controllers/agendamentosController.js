const { pool } = require("../database/conexao");
const { ErroHttp } = require("../middleware/erros");
const { buscarLivres } = require("../services/disponibilidade");
const { agora, limitesDoMes, paraMinutos, somarDias } = require("../services/datas");

const SELECAO = `
    SELECT a.id, a.data, TIME_FORMAT(a.horario, '%H:%i') AS horario, a.duracao, a.preco, a.status,
           a.servico_id, s.nome AS servico, a.usuario_id, u.nome AS cliente, u.telefone
    FROM agendamentos a
    JOIN servicos s ON s.id = a.servico_id
    JOIN usuarios u ON u.id = a.usuario_id`;

// Para onde cada status pode ir. "realizado" volta para "confirmado" para desfazer um engano.
const TRANSICOES = {
    pendente: ["confirmado", "realizado", "cancelado"],
    confirmado: ["realizado", "cancelado"],
    realizado: ["confirmado"],
    cancelado: []
};

const jaPassou = ({ data, horario }) => {
    const momento = agora();
    return data < momento.data || (data === momento.data && paraMinutos(horario) <= momento.minutos);
};

// Só uma reserva por dia é gravada de cada vez. Sem isso, dois clientes que
// confirmam juntos passariam os dois pela verificação de horário livre.
async function comDiaReservado(data, tarefa) {
    const conexao = await pool.getConnection();
    const trava = `barber_flow:${data}`;

    try {
        const [[{ obtida }]] = await conexao.query("SELECT GET_LOCK(?, 5) AS obtida", [trava]);

        if (!obtida) {
            throw new ErroHttp(503, "A agenda está movimentada. Tente de novo em instantes.");
        }

        try {
            return await tarefa(conexao);
        } finally {
            await conexao.query("SELECT RELEASE_LOCK(?)", [trava]);
        }
    } finally {
        conexao.release();
    }
}

async function exigirHorarioLivre(conexao, { data, horario, duracao, ignorarAgendamento }) {
    const [dia] = await buscarLivres(conexao, { de: data, ate: data, duracao, ignorarAgendamento });

    if (!dia.horarios.includes(horario)) {
        throw new ErroHttp(409, "Esse horário não está mais livre. Escolha outro.");
    }
}

async function buscarPermitido(id, usuario) {
    const [[agendamento]] = await pool.query(`${SELECAO} WHERE a.id = ?`, [id]);

    // Para outro cliente, o agendamento simplesmente não existe.
    if (!agendamento || (usuario.tipo !== "admin" && agendamento.usuario_id !== usuario.id)) {
        throw new ErroHttp(404, "Agendamento não encontrado.");
    }

    return agendamento;
}

function exigirEmAberto(agendamento) {
    if (!["pendente", "confirmado"].includes(agendamento.status)) {
        throw new ErroHttp(409, `Este agendamento já está ${agendamento.status}.`);
    }
}

exports.listar = async (req, res) => {
    const { de, ate } = req.dados;
    const [agendamentos] = await pool.query(
        `${SELECAO} WHERE a.data BETWEEN ? AND ? ORDER BY a.data, a.horario`,
        [de, ate]
    );
    res.json(agendamentos);
};

exports.listarMeus = async (req, res) => {
    const [agendamentos] = await pool.query(
        `${SELECAO} WHERE a.usuario_id = ? ORDER BY a.data DESC, a.horario DESC LIMIT 200`,
        [req.usuario.id]
    );
    res.json(agendamentos.map((item) => ({
        ...item,
        aberto: ["pendente", "confirmado"].includes(item.status) && !jaPassou(item)
    })));
};

// Opções para remarcar: usa a duração combinada e conta o próprio horário como livre.
exports.listarOpcoes = async (req, res) => {
    const { id, mes } = req.dados;
    const agendamento = await buscarPermitido(id, req.usuario);
    const { inicio, fim } = limitesDoMes(mes);
    const dias = await buscarLivres(pool, {
        de: inicio,
        ate: somarDias(fim, -1),
        duracao: agendamento.duracao,
        ignorarAgendamento: id
    });
    res.json(dias.filter((dia) => dia.horarios.length > 0));
};

exports.criar = async (req, res) => {
    const { servico_id, data, horario } = req.dados;
    const ehAdmin = req.usuario.tipo === "admin";
    const usuarioId = (ehAdmin && req.dados.usuario_id) || req.usuario.id;

    const [[servico]] = await pool.query(
        "SELECT preco, duracao FROM servicos WHERE id = ? AND ativo = 1",
        [servico_id]
    );

    if (!servico) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    const id = await comDiaReservado(data, async (conexao) => {
        await exigirHorarioLivre(conexao, { data, horario, duracao: servico.duracao });

        try {
            const [{ insertId }] = await conexao.query(
                `INSERT INTO agendamentos (usuario_id, servico_id, data, horario, preco, duracao, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [usuarioId, servico_id, data, horario, servico.preco, servico.duracao,
                    ehAdmin ? "confirmado" : "pendente"]
            );
            return insertId;
        } catch (erro) {
            if (erro.code === "ER_NO_REFERENCED_ROW_2") {
                throw new ErroHttp(404, "Cliente não encontrado.");
            }
            throw erro;
        }
    });

    res.status(201).json({ id });
};

exports.remarcar = async (req, res) => {
    const { id, data, horario } = req.dados;
    const agendamento = await buscarPermitido(id, req.usuario);

    exigirEmAberto(agendamento);

    if (req.usuario.tipo !== "admin" && jaPassou(agendamento)) {
        throw new ErroHttp(409, "Este horário já passou. Faça um novo agendamento.");
    }

    await comDiaReservado(data, async (conexao) => {
        await exigirHorarioLivre(conexao, {
            data,
            horario,
            duracao: agendamento.duracao,
            ignorarAgendamento: id
        });

        // O status na condição evita ressuscitar algo cancelado nesse meio-tempo.
        const [resultado] = await conexao.query(
            `UPDATE agendamentos SET data = ?, horario = ?
             WHERE id = ? AND status IN ('pendente', 'confirmado')`,
            [data, horario, id]
        );

        if (resultado.affectedRows === 0) {
            throw new ErroHttp(409, "Este agendamento foi alterado. Atualize a página.");
        }
    });

    res.status(204).end();
};

async function trocarStatus(agendamento, status) {
    const [resultado] = await pool.query(
        "UPDATE agendamentos SET status = ? WHERE id = ? AND status = ?",
        [status, agendamento.id, agendamento.status]
    );

    if (resultado.affectedRows === 0) {
        throw new ErroHttp(409, "Este agendamento foi alterado. Atualize a página.");
    }
}

exports.cancelar = async (req, res) => {
    const agendamento = await buscarPermitido(req.dados.id, req.usuario);

    exigirEmAberto(agendamento);

    if (req.usuario.tipo !== "admin" && jaPassou(agendamento)) {
        throw new ErroHttp(409, "Este horário já passou e não pode ser cancelado.");
    }

    await trocarStatus(agendamento, "cancelado");
    res.status(204).end();
};

exports.mudarStatus = async (req, res) => {
    const { id, status } = req.dados;
    const agendamento = await buscarPermitido(id, req.usuario);

    if (!TRANSICOES[agendamento.status].includes(status)) {
        throw new ErroHttp(409, `Um agendamento ${agendamento.status} não pode passar para ${status}.`);
    }

    if (status === "realizado" && agendamento.data > agora().data) {
        throw new ErroHttp(409, "Só dá para concluir o atendimento no dia marcado.");
    }

    await trocarStatus(agendamento, status);
    res.status(204).end();
};
