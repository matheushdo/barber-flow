const { pool, transacao } = require("../database/conexao");
const { ErroHttp } = require("../middleware/erros");
const { buscarLivres } = require("../services/disponibilidade");
const { agora, limitesDoMes, somarDias } = require("../services/datas");

const curto = (horario) => horario.slice(0, 5);

async function buscarDuracao(servicoId) {
    const [[servico]] = await pool.query(
        "SELECT duracao FROM servicos WHERE id = ? AND ativo = 1",
        [servicoId]
    );

    if (!servico) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    return servico.duracao;
}

exports.listarFuncionamento = async (req, res) => {
    const [linhas] = await pool.query(
        `SELECT dia_semana, hora_inicio, hora_fim FROM horarios_funcionamento
         WHERE ativo = 1 ORDER BY dia_semana, hora_inicio`
    );

    res.json(Array.from({ length: 7 }, (_, dia) => ({
        dia,
        periodos: linhas
            .filter((linha) => linha.dia_semana === dia)
            .map((linha) => ({ inicio: curto(linha.hora_inicio), fim: curto(linha.hora_fim) }))
    })));
};

exports.salvarFuncionamento = async (req, res) => {
    const { dia, periodos } = req.dados;
    const ordenados = [...periodos].sort((a, b) => a.inicio.localeCompare(b.inicio));

    if (ordenados.some((periodo, i) => i > 0 && periodo.inicio < ordenados[i - 1].fim)) {
        throw new ErroHttp(400, "Os períodos do mesmo dia não podem se sobrepor.");
    }

    await transacao(async (conexao) => {
        await conexao.query("DELETE FROM horarios_funcionamento WHERE dia_semana = ?", [dia]);

        if (ordenados.length > 0) {
            await conexao.query(
                "INSERT INTO horarios_funcionamento (dia_semana, hora_inicio, hora_fim) VALUES ?",
                [ordenados.map((periodo) => [dia, periodo.inicio, periodo.fim])]
            );
        }
    });

    res.status(204).end();
};

// Horários livres de todos os dias do mês, para pintar o calendário de uma vez.
exports.listarDisponiveis = async (req, res) => {
    const { mes, servico } = req.dados;
    const { inicio, fim } = limitesDoMes(mes);
    const dias = await buscarLivres(pool, {
        de: inicio,
        ate: somarDias(fim, -1),
        duracao: await buscarDuracao(servico)
    });

    res.json(dias.filter((dia) => dia.horarios.length > 0));
};

// Primeiro horário livre das próximas duas semanas, mostrado na página inicial.
exports.proximoLivre = async (req, res) => {
    const [[{ duracao }]] = await pool.query(
        "SELECT MIN(duracao) AS duracao FROM servicos WHERE ativo = 1"
    );

    if (!duracao) {
        return res.json(null);
    }

    const { data } = agora();
    const dias = await buscarLivres(pool, { de: data, ate: somarDias(data, 14), duracao });
    const dia = dias.find((item) => item.horarios.length > 0);

    res.json(dia ? { data: dia.data, horario: dia.horarios[0] } : null);
};

exports.listarBloqueios = async (req, res) => {
    const de = req.dados.de || agora().data;
    const [bloqueios] = await pool.query(
        `SELECT id, tipo, data_inicio, data_fim, dia_inteiro, hora_inicio, hora_fim, motivo
         FROM bloqueios_agenda WHERE ativo = 1 AND data_fim >= ? ORDER BY data_inicio, hora_inicio`,
        [de]
    );

    res.json(bloqueios.map((item) => ({
        ...item,
        dia_inteiro: Boolean(item.dia_inteiro),
        hora_inicio: item.hora_inicio && curto(item.hora_inicio),
        hora_fim: item.hora_fim && curto(item.hora_fim)
    })));
};

exports.criarBloqueio = async (req, res) => {
    const { tipo, data_inicio, data_fim, dia_inteiro, motivo } = req.dados;
    const horaInicio = dia_inteiro ? null : req.dados.hora_inicio;
    const horaFim = dia_inteiro ? null : req.dados.hora_fim;

    const [{ insertId }] = await pool.query(
        `INSERT INTO bloqueios_agenda
            (tipo, data_inicio, data_fim, dia_inteiro, hora_inicio, hora_fim, motivo)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [tipo, data_inicio, data_fim, dia_inteiro, horaInicio, horaFim, motivo]
    );

    // O bloqueio não cancela ninguém: avisa quantos clientes já estavam marcados.
    const [[{ afetados }]] = await pool.query(
        `SELECT COUNT(*) AS afetados FROM agendamentos
         WHERE data BETWEEN ? AND ? AND status IN ('pendente', 'confirmado')
           AND (? OR (horario < ? AND ADDTIME(horario, SEC_TO_TIME(duracao * 60)) > ?))`,
        [data_inicio, data_fim, dia_inteiro, horaFim, horaInicio]
    );

    res.status(201).json({ id: insertId, afetados });
};

exports.excluirBloqueio = async (req, res) => {
    const [resultado] = await pool.query("DELETE FROM bloqueios_agenda WHERE id = ?", [req.dados.id]);

    if (resultado.affectedRows === 0) {
        throw new ErroHttp(404, "Bloqueio não encontrado.");
    }

    res.status(204).end();
};
