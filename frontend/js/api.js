export class ErroApi extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}

async function pedir(metodo, rota, corpo) {
    let resposta;

    try {
        resposta = await fetch(`/api${rota}`, {
            method: metodo,
            headers: corpo === undefined ? {} : { "Content-Type": "application/json" },
            body: corpo === undefined ? undefined : JSON.stringify(corpo)
        });
    } catch {
        throw new ErroApi(0, "Sem conexão com a barbearia. Verifique sua internet e tente de novo.");
    }

    const dados = resposta.status === 204 ? null : await resposta.json().catch(() => null);

    if (!resposta.ok) {
        throw new ErroApi(resposta.status, dados?.erro || "Algo deu errado. Tente de novo em instantes.");
    }

    return dados;
}

export const api = {
    ler: (rota) => pedir("GET", rota),
    criar: (rota, corpo = {}) => pedir("POST", rota, corpo),
    salvar: (rota, corpo) => pedir("PUT", rota, corpo),
    excluir: (rota) => pedir("DELETE", rota)
};
