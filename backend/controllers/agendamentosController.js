import { banco, violou } from "../database/conexao.js";
import { ErroHttp } from "../middleware/erros.js";
import { buscarLivres } from "../services/disponibilidade.js";
import { agora, limitesDoMes, paraMinutos, somarDias } from "../services/datas.js";

const SELECAO = `
    SELECT a.id, a.data, a.horario, a.duracao, a.preco, a.status,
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

function exigirHorarioLivre({ data, horario, duracao, ignorarAgendamento }) {
    const [dia] = buscarLivres({ de: data, ate: data, duracao, ignorarAgendamento });

    if (!dia.horarios.includes(horario)) {
        throw new ErroHttp(409, "Esse horário não está mais livre. Escolha outro.");
    }
}

function buscarPermitido(id, usuario) {
    const agendamento = banco.um(`${SELECAO} WHERE a.id = ?`, id);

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

export function listar(req, res) {
    const { de, ate } = req.dados;
    const agendamentos = banco.todos(
        `${SELECAO} WHERE a.data BETWEEN ? AND ? ORDER BY a.data, a.horario`,
        de, ate
    );
    res.json(agendamentos);
}

export function listarMeus(req, res) {
    const agendamentos = banco.todos(
        `${SELECAO} WHERE a.usuario_id = ? ORDER BY a.data DESC, a.horario DESC LIMIT 200`,
        req.usuario.id
    );
    res.json(agendamentos.map((item) => ({
        ...item,
        aberto: ["pendente", "confirmado"].includes(item.status) && !jaPassou(item)
    })));
}

// Opções para remarcar: usa a duração combinada e conta o próprio horário como livre.
export function listarOpcoes(req, res) {
    const { id, mes } = req.dados;
    const agendamento = buscarPermitido(id, req.usuario);
    const { inicio, fim } = limitesDoMes(mes);
    const dias = buscarLivres({
        de: inicio,
        ate: somarDias(fim, -1),
        duracao: agendamento.duracao,
        ignorarAgendamento: id
    });
    res.json(dias.filter((dia) => dia.horarios.length > 0));
}

export function criar(req, res) {
    const { servico_id, data, horario } = req.dados;
    const ehAdmin = req.usuario.tipo === "admin";
    const usuarioId = (ehAdmin && req.dados.usuario_id) || req.usuario.id;

    const servico = banco.um(
        "SELECT preco, duracao FROM servicos WHERE id = ? AND ativo = 1",
        servico_id
    );

    if (!servico) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    // Conferir e gravar são síncronos: outro pedido não entra no meio, e dois
    // clientes não ficam com o mesmo horário.
    const id = banco.transacao(() => {
        exigirHorarioLivre({ data, horario, duracao: servico.duracao });

        try {
            return banco.um(
                `INSERT INTO agendamentos (usuario_id, servico_id, data, horario, preco, duracao, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
                usuarioId, servico_id, data, horario, servico.preco, servico.duracao,
                ehAdmin ? "confirmado" : "pendente"
            ).id;
        } catch (erro) {
            if (violou(erro, "FOREIGN KEY")) {
                throw new ErroHttp(404, "Cliente não encontrado.");
            }
            throw erro;
        }
    });

    res.status(201).json({ id });
}

export function remarcar(req, res) {
    const { id, data, horario } = req.dados;
    const agendamento = buscarPermitido(id, req.usuario);

    exigirEmAberto(agendamento);

    if (req.usuario.tipo !== "admin" && jaPassou(agendamento)) {
        throw new ErroHttp(409, "Este horário já passou. Faça um novo agendamento.");
    }

    banco.transacao(() => {
        exigirHorarioLivre({ data, horario, duracao: agendamento.duracao, ignorarAgendamento: id });
        banco.todos("UPDATE agendamentos SET data = ?, horario = ? WHERE id = ?", data, horario, id);
    });

    res.status(204).end();
}

function trocarStatus(agendamento, status) {
    banco.todos("UPDATE agendamentos SET status = ? WHERE id = ?", status, agendamento.id);
}

export function cancelar(req, res) {
    const agendamento = buscarPermitido(req.dados.id, req.usuario);

    exigirEmAberto(agendamento);

    if (req.usuario.tipo !== "admin" && jaPassou(agendamento)) {
        throw new ErroHttp(409, "Este horário já passou e não pode ser cancelado.");
    }

    trocarStatus(agendamento, "cancelado");
    res.status(204).end();
}

export function mudarStatus(req, res) {
    const { id, status } = req.dados;
    const agendamento = buscarPermitido(id, req.usuario);

    if (!TRANSICOES[agendamento.status].includes(status)) {
        throw new ErroHttp(409, `Um agendamento ${agendamento.status} não pode passar para ${status}.`);
    }

    if (status === "realizado" && agendamento.data > agora().data) {
        throw new ErroHttp(409, "Só dá para concluir o atendimento no dia marcado.");
    }

    trocarStatus(agendamento, status);
    res.status(204).end();
}
