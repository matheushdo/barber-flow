const { pool } = require("../database/conexao");
const { ErroHttp } = require("../middleware/erros");

const COLUNAS = "id, nome, descricao, preco, duracao, mensal, ativo";

const formatar = (servico) => ({
    ...servico,
    mensal: Boolean(servico.mensal),
    ativo: Boolean(servico.ativo)
});

exports.listar = async (req, res) => {
    const [servicos] = await pool.query(
        `SELECT ${COLUNAS} FROM servicos WHERE ativo = 1 ORDER BY mensal, preco, nome`
    );
    res.json(servicos.map(formatar));
};

exports.listarTodos = async (req, res) => {
    const [servicos] = await pool.query(
        `SELECT ${COLUNAS} FROM servicos ORDER BY ativo DESC, mensal, preco, nome`
    );
    res.json(servicos.map(formatar));
};

exports.criar = async (req, res) => {
    const { nome, descricao, preco, duracao, mensal } = req.dados;
    const [{ insertId }] = await pool.query(
        "INSERT INTO servicos (nome, descricao, preco, duracao, mensal) VALUES (?, ?, ?, ?, ?)",
        [nome, descricao, preco, duracao, mensal]
    );
    res.status(201).json({ id: insertId });
};

exports.atualizar = async (req, res) => {
    const { id, nome, descricao, preco, duracao, mensal, ativo } = req.dados;
    const [resultado] = await pool.query(
        `UPDATE servicos SET nome = ?, descricao = ?, preco = ?, duracao = ?, mensal = ?, ativo = ?
         WHERE id = ?`,
        [nome, descricao, preco, duracao, mensal, ativo, id]
    );

    if (resultado.affectedRows === 0) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    res.status(204).end();
};

exports.excluir = async (req, res) => {
    try {
        const [resultado] = await pool.query("DELETE FROM servicos WHERE id = ?", [req.dados.id]);

        if (resultado.affectedRows === 0) {
            throw new ErroHttp(404, "Serviço não encontrado.");
        }
    } catch (erro) {
        if (erro.code === "ER_ROW_IS_REFERENCED_2") {
            throw new ErroHttp(409, "Este serviço já tem atendimentos. Desative-o para tirá-lo do site.");
        }
        throw erro;
    }

    res.status(204).end();
};
