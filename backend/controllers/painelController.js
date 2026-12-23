import { banco } from "../database/conexao.js";
import { limitesDoMes } from "../services/datas.js";

// Filtra por intervalo de datas, e não por mês e ano extraídos da data, para aproveitar o índice.
function totais({ inicio, fim }) {
    return banco.um(
        `SELECT COALESCE(ROUND(SUM(preco) FILTER (WHERE status = 'realizado'), 2), 0) AS faturamento,
                COUNT(*) FILTER (WHERE status = 'realizado') AS realizados,
                COUNT(*) FILTER (WHERE status = 'cancelado') AS cancelados,
                COUNT(*) FILTER (WHERE status IN ('pendente', 'confirmado')) AS em_aberto
         FROM agendamentos WHERE data >= ? AND data < ?`,
        inicio, fim
    );
}

export function resumo(req, res) {
    const periodo = limitesDoMes(req.dados.mes);
    const { inicio, fim } = periodo;

    res.json({
        atual: totais(periodo),
        anterior: totais(limitesDoMes(req.dados.mes, -1)),
        por_dia: banco.todos(
            `SELECT data, ROUND(SUM(preco), 2) AS faturamento, COUNT(*) AS atendimentos
             FROM agendamentos WHERE status = 'realizado' AND data >= ? AND data < ?
             GROUP BY data ORDER BY data`,
            inicio, fim
        ),
        por_servico: banco.todos(
            `SELECT s.nome, COUNT(*) AS atendimentos, ROUND(SUM(a.preco), 2) AS faturamento
             FROM agendamentos a JOIN servicos s ON s.id = a.servico_id
             WHERE a.status = 'realizado' AND a.data >= ? AND a.data < ?
             GROUP BY s.id ORDER BY faturamento DESC, s.nome`,
            inicio, fim
        )
    });
}
