const express = require("express");

const router = express.Router();

const conexao = require("../database/conexao");
const { autenticar, exigirAdmin } = require("../middleware/autenticacao");

router.use(autenticar, exigirAdmin);


// ===============================
// RESUMO DASHBOARD
// ===============================

router.get("/resumo", (req, res) => {

    const sql = `

    SELECT

        (SELECT COUNT(*)
        FROM usuarios
        WHERE tipo = 'cliente') AS clientes,


        (SELECT COUNT(*)
FROM agendamentos
WHERE status IN ('pendente', 'confirmado')) AS agendamentos,


        (SELECT COUNT(*)
        FROM agendamentos
        WHERE status = 'realizado') AS realizados,


        COALESCE(

            (SELECT SUM(servicos.preco)

            FROM agendamentos

            INNER JOIN servicos

            ON agendamentos.servico_id = servicos.id

            WHERE agendamentos.status = 'realizado'
            AND MONTH(agendamentos.data) = MONTH(CURDATE())
            AND YEAR(agendamentos.data) = YEAR(CURDATE())),

        0) AS faturamento

    `;


    conexao.query(sql, (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({

                erro: "Erro ao buscar resumo"

            });

        }


        res.json(resultado[0]);

    });

});


// ===============================
// SERVIÇOS POPULARES
// ===============================

router.get("/servicos-populares", (req, res) => {

    const sql = `

    SELECT

        servicos.nome,

        COUNT(agendamentos.servico_id) AS quantidade

    FROM agendamentos

    INNER JOIN servicos

        ON agendamentos.servico_id = servicos.id

    WHERE agendamentos.status = 'realizado'

    AND MONTH(agendamentos.data) = MONTH(CURDATE())

    AND YEAR(agendamentos.data) = YEAR(CURDATE())

    GROUP BY servicos.nome

    ORDER BY quantidade DESC

    `;


    conexao.query(sql, (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({

                erro: "Erro ao buscar serviços"

            });

        }


        res.json(resultado);

    });

});

// ===============================
// PRÓXIMOS ATENDIMENTOS
// ===============================

router.get("/proximos-atendimentos", (req, res) => {

    const sql = `

    SELECT

        agendamentos.id,

        usuarios.nome AS cliente,

        servicos.nome AS servico,

        agendamentos.data,

        agendamentos.horario

    FROM agendamentos

    INNER JOIN usuarios

    ON agendamentos.usuario_id = usuarios.id

    INNER JOIN servicos

    ON agendamentos.servico_id = servicos.id

    WHERE agendamentos.status NOT IN ('cancelado','realizado')

    AND agendamentos.data >= CURDATE()

    ORDER BY agendamentos.data, agendamentos.horario

    LIMIT 5

    `;


    conexao.query(sql, (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({

                erro: "Erro ao buscar atendimentos"

            });

        }


        res.json(resultado);

    });

});


// ===============================
// FATURAMENTO
// ===============================

router.get("/faturamento", (req, res) => {

    const sql = `

        SELECT

            COALESCE(SUM(servicos.preco), 0) AS faturamento

        FROM agendamentos

        INNER JOIN servicos

        ON agendamentos.servico_id = servicos.id

        WHERE agendamentos.status = 'realizado'
        AND MONTH(agendamentos.data) = MONTH(CURDATE())
        AND YEAR(agendamentos.data) = YEAR(CURDATE())

    `;


    conexao.query(sql, (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({

                erro: "Erro ao calcular faturamento"

            });

        }


        res.json(resultado[0]);

    });

});


// ===============================
// AGENDA COMPLETA POR DATA
// ===============================

router.get("/agenda", (req, res) => {

    const { data } = req.query;


    if (!data) {

        return res.status(400).json({

            erro: "A data é obrigatória"

        });

    }


    const sql = `

        SELECT

            agendamentos.id,

            usuarios.nome AS cliente,

            servicos.nome AS servico,

            servicos.preco,

            DATE_FORMAT(agendamentos.data, '%Y-%m-%d') AS data,

            TIME_FORMAT(agendamentos.horario, '%H:%i') AS horario,

            agendamentos.status

        FROM agendamentos

        INNER JOIN usuarios

            ON agendamentos.usuario_id = usuarios.id

        INNER JOIN servicos

            ON agendamentos.servico_id = servicos.id

        WHERE agendamentos.data = ?

        ORDER BY agendamentos.horario ASC

    `;


    conexao.query(sql, [data], (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({

                erro: "Erro ao buscar agenda"

            });

        }


        res.json(resultado);

    });

});


module.exports = router;