import { banco } from "../database/conexao.js";
import { ErroHttp } from "./erros.js";

const MINUTO = 60 * 1000;

// Um endereço IPv6 residencial troca de final à vontade; o começo identifica a rede.
function rede(req) {
    const ip = String(req.headers["cf-connecting-ip"] || "local");
    return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
}

// Fica no banco porque o objeto sai da memória segundos depois do último acesso,
// e uma contagem perdida daria novas tentativas a quem testa senhas.
function criarLimite({ nome, minutos, limite, mensagem }) {
    return (req, res, next) => {
        const agora = Date.now();
        const chave = `${nome}:${rede(req)}`;

        banco.todos("DELETE FROM limites WHERE expira <= ?", agora);

        const { total, expira } = banco.um(
            `INSERT INTO limites (chave, total, expira) VALUES (?, 1, ?)
             ON CONFLICT (chave) DO UPDATE SET total = total + 1
             RETURNING total, expira`,
            chave, agora + minutos * MINUTO
        );

        if (total > limite) {
            res.set("Retry-After", String(Math.ceil((expira - agora) / 1000)));
            throw new ErroHttp(429, mensagem);
        }

        // Quem acerta não gasta tentativa.
        req.devolverTentativa = () => {
            banco.todos("UPDATE limites SET total = total - 1 WHERE chave = ? AND total > 0", chave);
        };

        next();
    };
}

// O limite geral protege contra rajadas; por ser de um minuto, basta a memória.
function criarLimiteGeral({ limite, mensagem }) {
    let contagem = new Map();
    let fim = 0;

    return (req, res, next) => {
        const agora = Date.now();

        if (agora >= fim) {
            contagem = new Map();
            fim = agora + MINUTO;
        }

        const chave = rede(req);
        const total = (contagem.get(chave) || 0) + 1;
        contagem.set(chave, total);

        if (total > limite) {
            throw new ErroHttp(429, mensagem);
        }

        next();
    };
}

export function criarLimites() {
    return {
        geral: criarLimiteGeral({
            limite: 300,
            mensagem: "Muitas requisições. Aguarde um minuto."
        }),
        login: criarLimite({
            nome: "login",
            minutos: 15,
            limite: 10,
            mensagem: "Muitas tentativas de entrada. Aguarde 15 minutos ou troque a senha."
        }),
        cadastro: criarLimite({
            nome: "cadastro",
            minutos: 60,
            limite: 10,
            mensagem: "Muitos cadastros a partir desta rede. Tente mais tarde."
        }),
        recuperacao: criarLimite({
            nome: "recuperacao",
            minutos: 60,
            limite: 15,
            mensagem: "Muitos pedidos de recuperação. Tente de novo em uma hora."
        })
    };
}
