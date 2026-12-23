const { rateLimit } = require("express-rate-limit");

const MINUTO = 60 * 1000;

function criarLimite({ minutos, limite, mensagem, ...opcoes }) {
    return rateLimit({
        windowMs: minutos * MINUTO,
        limit: limite,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: { erro: mensagem },
        ...opcoes
    });
}

function criarLimites() {
    return {
        geral: criarLimite({
            minutos: 1,
            limite: 300,
            mensagem: "Muitas requisições. Aguarde um minuto."
        }),
        login: criarLimite({
            minutos: 15,
            limite: 10,
            skipSuccessfulRequests: true,
            mensagem: "Muitas tentativas de entrada. Aguarde 15 minutos ou troque a senha."
        }),
        cadastro: criarLimite({
            minutos: 60,
            limite: 10,
            mensagem: "Muitos cadastros a partir desta rede. Tente mais tarde."
        }),
        recuperacao: criarLimite({
            minutos: 60,
            limite: 15,
            mensagem: "Muitos pedidos de recuperação. Tente de novo em uma hora."
        })
    };
}

module.exports = { criarLimites };
