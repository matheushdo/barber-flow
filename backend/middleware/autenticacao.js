const jwt = require("jsonwebtoken");

function obterSegredoJwt() {
    return process.env.JWT_SECRET;
}

function autenticar(req, res, next) {
    const cabecalho = req.headers.authorization;

    if (!cabecalho || !cabecalho.startsWith("Bearer ")) {
        return res.status(401).json({ erro: "Token de autenticação obrigatório" });
    }

    const token = cabecalho.slice(7);
    const segredo = obterSegredoJwt();

    if (!segredo) {
        return res.status(500).json({ erro: "Autenticação não configurada" });
    }

    try {
        req.usuario = jwt.verify(token, segredo);
        next();
    } catch {
        return res.status(401).json({ erro: "Token inválido ou expirado" });
    }
}

function exigirAdmin(req, res, next) {
    if (req.usuario.tipo !== "admin") {
        return res.status(403).json({ erro: "Acesso restrito a administradores" });
    }

    next();
}

module.exports = {
    autenticar,
    exigirAdmin
};
