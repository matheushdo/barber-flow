const jwt = require("jsonwebtoken");
const { pool } = require("../database/conexao");
const { producao, segredoJwt } = require("../config/ambiente");
const { ErroHttp } = require("./erros");

const COOKIE = "sessao";
const DURACAO = 7 * 24 * 60 * 60;

const opcoesDoCookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: producao,
    path: "/api"
};

function iniciarSessao(res, usuario) {
    const token = jwt.sign(
        { id: usuario.id, versao: usuario.versao_sessao },
        segredoJwt,
        { algorithm: "HS256", expiresIn: DURACAO }
    );
    res.cookie(COOKIE, token, { ...opcoesDoCookie, maxAge: DURACAO * 1000 });
}

function encerrarSessao(res) {
    res.clearCookie(COOKIE, opcoesDoCookie);
}

function lerCookie(req) {
    const par = (req.headers.cookie || "")
        .split(";")
        .map((item) => item.trim())
        .find((item) => item.startsWith(`${COOKIE}=`));
    return par?.slice(COOKIE.length + 1);
}

// Consulta o usuário a cada requisição: trocar a senha ou o tipo da conta
// passa a valer na hora, sem esperar o token expirar.
async function identificar(req) {
    const token = lerCookie(req);

    if (!token) {
        return null;
    }

    let sessao;

    try {
        sessao = jwt.verify(token, segredoJwt, { algorithms: ["HS256"] });
    } catch {
        return null;
    }

    const [[usuario]] = await pool.query(
        "SELECT id, nome, email, telefone, tipo, versao_sessao FROM usuarios WHERE id = ?",
        [sessao.id]
    );

    if (!usuario || usuario.versao_sessao !== sessao.versao) {
        return null;
    }

    delete usuario.versao_sessao;
    return usuario;
}

async function autenticar(req, res, next) {
    req.usuario = await identificar(req);

    if (!req.usuario) {
        throw new ErroHttp(401, "Entre na sua conta para continuar.");
    }

    next();
}

function exigirAdmin(req, res, next) {
    if (req.usuario.tipo !== "admin") {
        throw new ErroHttp(403, "Área restrita à equipe da barbearia.");
    }

    next();
}

module.exports = { iniciarSessao, encerrarSessao, identificar, autenticar, exigirAdmin };
