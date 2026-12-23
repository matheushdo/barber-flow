class ErroHttp extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}

function rotaNaoEncontrada(req, res) {
    res.status(404).json({ erro: "Rota não encontrada." });
}

// eslint-disable-next-line no-unused-vars -- o Express reconhece o tratador pelos quatro parâmetros
function tratarErros(erro, req, res, next) {
    if (erro instanceof ErroHttp) {
        return res.status(erro.status).json({ erro: erro.message });
    }

    // Erros do próprio Express, como JSON malformado ou corpo grande demais.
    if (erro.status >= 400 && erro.status < 500) {
        return res.status(erro.status).json({ erro: "Requisição inválida." });
    }

    console.error(`${req.method} ${req.originalUrl}`, erro);
    res.status(500).json({ erro: "Algo deu errado por aqui. Tente de novo em instantes." });
}

module.exports = { ErroHttp, rotaNaoEncontrada, tratarErros };
