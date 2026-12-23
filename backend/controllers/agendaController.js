import { banco } from "../database/conexao.js";
import { ErroHttp } from "../middleware/erros.js";
import { buscarLivres } from "../services/disponibilidade.js";
import { agora, limitesDoMes, somarDias } from "../services/datas.js";

function buscarDuracao(servicoId) {
    const servico = banco.um(
        "SELECT duracao FROM servicos WHERE id = ? AND ativo = 1",
        servicoId
    );

    if (!servico) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    return servico.duracao;
}

export function listarFuncionamento(req, res) {
    const linhas = banco.todos(
        `SELECT dia_semana, hora_inicio, hora_fim FROM horarios_funcionamento
         ORDER BY dia_semana, hora_inicio`
    );

    res.json(Array.from({ length: 7 }, (_, dia) => ({
        dia,
        periodos: linhas
            .filter((linha) => linha.dia_semana === dia)
            .map((linha) => ({ inicio: linha.hora_inicio, fim: linha.hora_fim }))
    })));
}

export function salvarFuncionamento(req, res) {
    const { dia, periodos } = req.dados;
    const ordenados = [...periodos].sort((a, b) => a.inicio.localeCompare(b.inicio));

    if (ordenados.some((periodo, i) => i > 0 && periodo.inicio < ordenados[i - 1].fim)) {
        throw new ErroHttp(400, "Os períodos do mesmo dia não podem se sobrepor.");
    }

    banco.transacao(() => {
        banco.todos("DELETE FROM horarios_funcionamento WHERE dia_semana = ?", dia);

        for (const { inicio, fim } of ordenados) {
            banco.todos(
                "INSERT INTO horarios_funcionamento (dia_semana, hora_inicio, hora_fim) VALUES (?, ?, ?)",
                dia, inicio, fim
            );
        }
    });

    res.status(204).end();
}

// Horários livres de todos os dias do mês, para pintar o calendário de uma vez.
export function listarDisponiveis(req, res) {
    const { mes, servico } = req.dados;
    const { inicio, fim } = limitesDoMes(mes);
    const dias = buscarLivres({
        de: inicio,
        ate: somarDias(fim, -1),
        duracao: buscarDuracao(servico)
    });

    res.json(dias.filter((dia) => dia.horarios.length > 0));
}

// Primeiro horário livre das próximas duas semanas, mostrado na página inicial.
export function proximoLivre(req, res) {
    const { duracao } = banco.um("SELECT MIN(duracao) AS duracao FROM servicos WHERE ativo = 1");

    if (!duracao) {
        return res.json(null);
    }

    const { data } = agora();
    const dias = buscarLivres({ de: data, ate: somarDias(data, 14), duracao });
    const dia = dias.find((item) => item.horarios.length > 0);

    res.json(dia ? { data: dia.data, horario: dia.horarios[0] } : null);
}

export function listarBloqueios(req, res) {
    const de = req.dados.de || agora().data;
    const bloqueios = banco.todos(
        `SELECT id, tipo, data_inicio, data_fim, dia_inteiro, hora_inicio, hora_fim, motivo
         FROM bloqueios_agenda WHERE data_fim >= ? ORDER BY data_inicio, hora_inicio`,
        de
    );

    res.json(bloqueios.map((item) => ({ ...item, dia_inteiro: Boolean(item.dia_inteiro) })));
}

export function criarBloqueio(req, res) {
    const { tipo, data_inicio, data_fim, dia_inteiro, motivo } = req.dados;
    const horaInicio = dia_inteiro ? null : req.dados.hora_inicio;
    const horaFim = dia_inteiro ? null : req.dados.hora_fim;

    const { id } = banco.um(
        `INSERT INTO bloqueios_agenda
            (tipo, data_inicio, data_fim, dia_inteiro, hora_inicio, hora_fim, motivo)
         VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        tipo, data_inicio, data_fim, dia_inteiro, horaInicio, horaFim, motivo
    );

    // O bloqueio não cancela ninguém: avisa quantos clientes já estavam marcados.
    const { afetados } = banco.um(
        `SELECT COUNT(*) AS afetados FROM agendamentos
         WHERE data BETWEEN ? AND ? AND status IN ('pendente', 'confirmado')
           AND (? OR (horario < ? AND time(horario, '+' || duracao || ' minutes') > time(?)))`,
        data_inicio, data_fim, dia_inteiro, horaFim, horaInicio
    );

    res.status(201).json({ id, afetados });
}

export function excluirBloqueio(req, res) {
    if (!banco.um("DELETE FROM bloqueios_agenda WHERE id = ? RETURNING id", req.dados.id)) {
        throw new ErroHttp(404, "Bloqueio não encontrado.");
    }

    res.status(204).end();
}
