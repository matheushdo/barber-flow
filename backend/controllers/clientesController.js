const { pool } = require("../database/conexao");
const { ErroHttp } = require("../middleware/erros");

const LIMITE = 100;

exports.listar = async (req, res) => {
    const texto = `%${req.dados.busca.replace(/[\\%_]/g, "\\$&")}%`;
    const digitos = req.dados.busca.replace(/\D/g, "");
    const filtro = digitos ? "(u.nome LIKE ? OR u.telefone LIKE ?)" : "u.nome LIKE ?";
    const valores = digitos ? [texto, `%${digitos}%`] : [texto];

    const [clientes] = await pool.query(
        `SELECT u.id, u.nome, u.telefone, u.email,
                COUNT(a.id) AS visitas,
                COALESCE(SUM(a.preco), 0) AS total_gasto,
                MAX(a.data) AS ultima_visita
         FROM usuarios u
         LEFT JOIN agendamentos a ON a.usuario_id = u.id AND a.status = 'realizado'
         WHERE u.tipo = 'cliente' AND ${filtro}
         GROUP BY u.id
         ORDER BY u.nome
         LIMIT ?`,
        [...valores, LIMITE]
    );
    const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM usuarios u WHERE u.tipo = 'cliente' AND ${filtro}`,
        valores
    );

    res.json({ total, clientes });
};

exports.criar = async (req, res) => {
    const { nome, telefone } = req.dados;
    const [[existente]] = await pool.query(
        "SELECT nome FROM usuarios WHERE telefone = ? AND tipo = 'cliente' LIMIT 1",
        [telefone]
    );

    if (existente) {
        throw new ErroHttp(409, `Este telefone já é de ${existente.nome}.`);
    }

    const [{ insertId }] = await pool.query(
        "INSERT INTO usuarios (nome, telefone) VALUES (?, ?)",
        [nome, telefone]
    );
    res.status(201).json({ id: insertId, nome, telefone });
};

exports.atualizar = async (req, res) => {
    const { id, nome, telefone } = req.dados;
    const [resultado] = await pool.query(
        "UPDATE usuarios SET nome = ?, telefone = ? WHERE id = ? AND tipo = 'cliente'",
        [nome, telefone, id]
    );

    if (resultado.affectedRows === 0) {
        throw new ErroHttp(404, "Cliente não encontrado.");
    }

    res.status(204).end();
};

exports.excluir = async (req, res) => {
    try {
        const [resultado] = await pool.query(
            "DELETE FROM usuarios WHERE id = ? AND tipo = 'cliente'",
            [req.dados.id]
        );

        if (resultado.affectedRows === 0) {
            throw new ErroHttp(404, "Cliente não encontrado.");
        }
    } catch (erro) {
        if (erro.code === "ER_ROW_IS_REFERENCED_2") {
            throw new ErroHttp(409, "Este cliente tem agendamentos no histórico e não pode ser excluído.");
        }
        throw erro;
    }

    res.status(204).end();
};
