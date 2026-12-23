const { pool } = require("../database/conexao");
const { limitesDoMes } = require("../services/datas");

// Filtra por intervalo de datas, e não MONTH()/YEAR(), para aproveitar o índice.
async function totais({ inicio, fim }) {
    const [[linha]] = await pool.query(
        `SELECT COALESCE(SUM(IF(status = 'realizado', preco, 0)), 0) AS faturamento,
                COUNT(IF(status = 'realizado', 1, NULL)) AS realizados,
                COUNT(IF(status = 'cancelado', 1, NULL)) AS cancelados,
                COUNT(IF(status IN ('pendente', 'confirmado'), 1, NULL)) AS em_aberto
         FROM agendamentos WHERE data >= ? AND data < ?`,
        [inicio, fim]
    );
    return linha;
}

exports.resumo = async (req, res) => {
    const periodo = limitesDoMes(req.dados.mes);
    const intervalo = [periodo.inicio, periodo.fim];

    const [atual, anterior, [porDia], [porServico]] = await Promise.all([
        totais(periodo),
        totais(limitesDoMes(req.dados.mes, -1)),
        pool.query(
            `SELECT data, SUM(preco) AS faturamento, COUNT(*) AS atendimentos
             FROM agendamentos WHERE status = 'realizado' AND data >= ? AND data < ?
             GROUP BY data ORDER BY data`,
            intervalo
        ),
        pool.query(
            `SELECT s.nome, COUNT(*) AS atendimentos, SUM(a.preco) AS faturamento
             FROM agendamentos a JOIN servicos s ON s.id = a.servico_id
             WHERE a.status = 'realizado' AND a.data >= ? AND a.data < ?
             GROUP BY s.id ORDER BY faturamento DESC, s.nome`,
            intervalo
        )
    ]);

    res.json({ atual, anterior, por_dia: porDia, por_servico: porServico });
};
