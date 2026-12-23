import { banco, violou } from "../database/conexao.js";
import { ErroHttp } from "../middleware/erros.js";
import { paraBusca } from "../services/textos.js";

const LIMITE = 100;

export function listar(req, res) {
    // instr, e não LIKE: não há curingas para escapar nem limite no tamanho do texto.
    const texto = paraBusca(req.dados.busca);
    const digitos = texto.replace(/\D/g, "");
    const filtro = digitos
        ? "(instr(u.nome_busca, ?) > 0 OR instr(u.telefone, ?) > 0)"
        : "instr(u.nome_busca, ?) > 0";
    const valores = digitos ? [texto, digitos] : [texto];

    const clientes = banco.todos(
        `SELECT u.id, u.nome, u.telefone, u.email,
                COUNT(a.id) AS visitas,
                COALESCE(ROUND(SUM(a.preco), 2), 0) AS total_gasto,
                MAX(a.data) AS ultima_visita
         FROM usuarios u
         LEFT JOIN agendamentos a ON a.usuario_id = u.id AND a.status = 'realizado'
         WHERE u.tipo = 'cliente' AND ${filtro}
         GROUP BY u.id
         ORDER BY u.nome_busca
         LIMIT ?`,
        ...valores, LIMITE
    );
    const { total } = banco.um(
        `SELECT COUNT(*) AS total FROM usuarios u WHERE u.tipo = 'cliente' AND ${filtro}`,
        ...valores
    );

    res.json({ total, clientes });
}

export function criar(req, res) {
    const { nome, telefone } = req.dados;
    const existente = banco.um(
        "SELECT nome FROM usuarios WHERE telefone = ? AND tipo = 'cliente' LIMIT 1",
        telefone
    );

    if (existente) {
        throw new ErroHttp(409, `Este telefone já é de ${existente.nome}.`);
    }

    const { id } = banco.um(
        "INSERT INTO usuarios (nome, nome_busca, telefone) VALUES (?, ?, ?) RETURNING id",
        nome, paraBusca(nome), telefone
    );
    res.status(201).json({ id, nome, telefone });
}

export function atualizar(req, res) {
    const { id, nome, telefone } = req.dados;
    const alterado = banco.um(
        `UPDATE usuarios SET nome = ?, nome_busca = ?, telefone = ?
         WHERE id = ? AND tipo = 'cliente' RETURNING id`,
        nome, paraBusca(nome), telefone, id
    );

    if (!alterado) {
        throw new ErroHttp(404, "Cliente não encontrado.");
    }

    res.status(204).end();
}

export function excluir(req, res) {
    try {
        const excluido = banco.um(
            "DELETE FROM usuarios WHERE id = ? AND tipo = 'cliente' RETURNING id",
            req.dados.id
        );

        if (!excluido) {
            throw new ErroHttp(404, "Cliente não encontrado.");
        }
    } catch (erro) {
        if (violou(erro, "FOREIGN KEY")) {
            throw new ErroHttp(409, "Este cliente tem agendamentos no histórico e não pode ser excluído.");
        }
        throw erro;
    }

    res.status(204).end();
}
