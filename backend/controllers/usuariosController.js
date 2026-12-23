import crypto from "node:crypto";
import { ambiente } from "../config/ambiente.js";
import { banco, violou } from "../database/conexao.js";
import { iniciarSessao, encerrarSessao, identificar } from "../middleware/autenticacao.js";
import { ErroHttp } from "../middleware/erros.js";
import { correio } from "../services/email.js";
import { conferirSenha, gerarHash } from "../services/senhas.js";
import { paraBusca } from "../services/textos.js";

const MAX_TENTATIVAS = 5;
const VALIDADE_CODIGO = 15 * 60 * 1000;

const hashDoCodigo = (usuarioId, codigo) => crypto
    .createHmac("sha256", ambiente.segredoJwt)
    .update(`${usuarioId}:${codigo}`)
    .digest("hex");

const publico = ({ id, nome, email, telefone, tipo }) => ({ id, nome, email, telefone, tipo });

export async function criar(req, res) {
    const { nome, email, telefone, senha } = req.dados;
    const hash = await gerarHash(senha);
    let id;

    try {
        ({ id } = banco.um(
            `INSERT INTO usuarios (nome, nome_busca, email, telefone, senha)
             VALUES (?, ?, ?, ?, ?) RETURNING id`,
            nome, paraBusca(nome), email, telefone, hash
        ));
    } catch (erro) {
        if (violou(erro, "UNIQUE")) {
            throw new ErroHttp(409, "Já existe uma conta com este e-mail.");
        }
        throw erro;
    }

    const usuario = { id, nome, email, telefone, tipo: "cliente", versao_sessao: 0 };
    iniciarSessao(res, usuario);
    res.status(201).json(publico(usuario));
}

export async function entrar(req, res) {
    const { login, senha } = req.dados;
    const usuario = banco.um(
        "SELECT id, nome, email, telefone, tipo, senha, versao_sessao FROM usuarios WHERE email = ? OR login = ?",
        login, login
    );

    if (!await conferirSenha(senha, usuario?.senha)) {
        throw new ErroHttp(401, "Login ou senha incorretos.");
    }

    req.devolverTentativa();
    iniciarSessao(res, usuario);
    res.json(publico(usuario));
}

export function sair(req, res) {
    encerrarSessao(res);
    res.status(204).end();
}

// Responde null, e não 401, porque as páginas públicas também consultam a sessão.
export function eu(req, res) {
    res.json(identificar(req));
}

async function enviarNovoCodigo(email) {
    const usuario = banco.um("SELECT id, email FROM usuarios WHERE email = ? AND senha IS NOT NULL", email);

    if (!usuario) {
        return;
    }

    const codigo = String(crypto.randomInt(100000, 1000000));

    banco.todos(
        "INSERT OR REPLACE INTO recuperacao_senha (usuario_id, token, expiracao) VALUES (?, ?, ?)",
        usuario.id, hashDoCodigo(usuario.id, codigo), Date.now() + VALIDADE_CODIGO
    );

    await correio.enviarCodigo(usuario.email, codigo);
}

// Responde antes de enviar: nem o texto nem o tempo indicam se o e-mail existe.
export function esqueciSenha(req, res) {
    if (!correio.disponivel()) {
        throw new ErroHttp(503, "A troca de senha por e-mail está desligada. Fale com a barbearia.");
    }

    enviarNovoCodigo(req.dados.email).catch((erro) => {
        console.error("Falha ao enviar o código de recuperação:", erro.message);
    });

    res.json({ mensagem: "Se houver uma conta com este e-mail, o código chega em instantes." });
}

export async function redefinirSenha(req, res) {
    const { email, codigo, senha } = req.dados;
    const pedido = banco.um(
        `SELECT r.usuario_id, r.token, r.tentativas FROM recuperacao_senha r
         JOIN usuarios u ON u.id = r.usuario_id
         WHERE u.email = ? AND r.expiracao > ?`,
        email, Date.now()
    );

    if (!pedido) {
        throw new ErroHttp(400, "Código incorreto ou vencido. Peça um novo código.");
    }

    if (pedido.tentativas >= MAX_TENTATIVAS) {
        throw new ErroHttp(429, "Tentativas esgotadas. Peça um novo código.");
    }

    if (pedido.token !== hashDoCodigo(pedido.usuario_id, codigo)) {
        banco.todos(
            "UPDATE recuperacao_senha SET tentativas = tentativas + 1 WHERE usuario_id = ?",
            pedido.usuario_id
        );
        throw new ErroHttp(400, "Código incorreto ou vencido. Peça um novo código.");
    }

    // Apagado antes do hash, que é assíncrono: o mesmo código não serve a dois pedidos.
    banco.todos("DELETE FROM recuperacao_senha WHERE usuario_id = ?", pedido.usuario_id);

    banco.todos(
        "UPDATE usuarios SET senha = ?, versao_sessao = versao_sessao + 1 WHERE id = ?",
        await gerarHash(senha), pedido.usuario_id
    );

    res.json({ mensagem: "Senha alterada. Entre com a nova senha." });
}
