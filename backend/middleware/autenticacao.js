import jwt from "jsonwebtoken";
import { ambiente } from "../config/ambiente.js";
import { banco } from "../database/conexao.js";
import { ErroHttp } from "./erros.js";

const COOKIE = "sessao";
const DURACAO = 7 * 24 * 60 * 60;

// `secure` também funciona em http://localhost, que os navegadores tratam como seguro.
const opcoesDoCookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: true,
    path: "/api"
};

export function iniciarSessao(res, usuario) {
    const token = jwt.sign(
        { id: usuario.id, versao: usuario.versao_sessao },
        ambiente.segredoJwt,
        { algorithm: "HS256", expiresIn: DURACAO }
    );
    res.cookie(COOKIE, token, { ...opcoesDoCookie, maxAge: DURACAO * 1000 });
}

export function encerrarSessao(res) {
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
export function identificar(req) {
    const token = lerCookie(req);

    if (!token) {
        return null;
    }

    const segredo = ambiente.segredoJwt;
    let sessao;

    try {
        sessao = jwt.verify(token, segredo, { algorithms: ["HS256"] });
    } catch {
        return null;
    }

    const usuario = banco.um(
        "SELECT id, nome, email, telefone, tipo, versao_sessao FROM usuarios WHERE id = ?",
        sessao.id
    );

    if (!usuario || usuario.versao_sessao !== sessao.versao) {
        return null;
    }

    const { versao_sessao: _, ...dados } = usuario;
    return dados;
}

export function autenticar(req, res, next) {
    req.usuario = identificar(req);

    if (!req.usuario) {
        throw new ErroHttp(401, "Entre na sua conta para continuar.");
    }

    next();
}

export function exigirAdmin(req, res, next) {
    if (req.usuario.tipo !== "admin") {
        throw new ErroHttp(403, "Área restrita à equipe da barbearia.");
    }

    next();
}
