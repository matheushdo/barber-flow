import { banco, violou } from "../database/conexao.js";
import { ErroHttp } from "../middleware/erros.js";

const COLUNAS = "id, nome, descricao, preco, duracao, mensal, ativo";

const formatar = (servico) => ({
    ...servico,
    mensal: Boolean(servico.mensal),
    ativo: Boolean(servico.ativo)
});

export function listar(req, res) {
    const servicos = banco.todos(
        `SELECT ${COLUNAS} FROM servicos WHERE ativo = 1 ORDER BY mensal, preco, nome`
    );
    res.json(servicos.map(formatar));
}

export function listarTodos(req, res) {
    const servicos = banco.todos(
        `SELECT ${COLUNAS} FROM servicos ORDER BY ativo DESC, mensal, preco, nome`
    );
    res.json(servicos.map(formatar));
}

export function criar(req, res) {
    const { nome, descricao, preco, duracao, mensal } = req.dados;
    const { id } = banco.um(
        "INSERT INTO servicos (nome, descricao, preco, duracao, mensal) VALUES (?, ?, ?, ?, ?) RETURNING id",
        nome, descricao, preco, duracao, mensal
    );
    res.status(201).json({ id });
}

export function atualizar(req, res) {
    const { id, nome, descricao, preco, duracao, mensal, ativo } = req.dados;
    const alterado = banco.um(
        `UPDATE servicos SET nome = ?, descricao = ?, preco = ?, duracao = ?, mensal = ?, ativo = ?
         WHERE id = ? RETURNING id`,
        nome, descricao, preco, duracao, mensal, ativo, id
    );

    if (!alterado) {
        throw new ErroHttp(404, "Serviço não encontrado.");
    }

    res.status(204).end();
}

export function excluir(req, res) {
    try {
        if (!banco.um("DELETE FROM servicos WHERE id = ? RETURNING id", req.dados.id)) {
            throw new ErroHttp(404, "Serviço não encontrado.");
        }
    } catch (erro) {
        if (violou(erro, "FOREIGN KEY")) {
            throw new ErroHttp(409, "Este serviço já tem atendimentos. Desative-o para tirá-lo do site.");
        }
        throw erro;
    }

    res.status(204).end();
}
