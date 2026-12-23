// Sobe a API contra um SQLite na memória, com o mesmo SQL usado no Cloudflare.
import bcrypt from "bcryptjs";
import { abrirSqlite } from "./sqlite.js";
import { criarApp } from "../../app.js";
import { banco, conectar } from "../../database/conexao.js";
import { migrar } from "../../database/migrar.js";
import { agora, paraData, somarDias } from "../../services/datas.js";
import { correio } from "../../services/email.js";

process.env.JWT_SECRET = "segredo-usado-somente-nos-testes";

export { banco };
export const SENHA = "senha-de-teste";
export const contas = {};
export const emails = [];

correio.disponivel = () => true;
correio.enviarCodigo = async (destinatario, codigo) => { emails.push({ destinatario, codigo }); };

let servidor;
let endereco;

export async function pedir(metodo, rota, corpo, cookie) {
    const resposta = await fetch(`${endereco}${rota}`, {
        method: metodo,
        headers: {
            ...(corpo ? { "content-type": "application/json" } : {}),
            ...(cookie ? { cookie } : {})
        },
        body: corpo ? JSON.stringify(corpo) : undefined
    });
    const texto = await resposta.text();
    return {
        status: resposta.status,
        corpo: texto && resposta.headers.get("content-type")?.includes("json") ? JSON.parse(texto) : texto,
        cabecalhos: resposta.headers,
        cookie: resposta.headers.get("set-cookie")?.split(";")[0]
    };
}

export async function preparar() {
    conectar(abrirSqlite());
    migrar();

    const hash = bcrypt.hashSync(SENHA, 4);
    for (const [nome, telefone, tipo] of [
        ["Admin", "11900000001", "admin"], ["Ana", "11900000002", "cliente"], ["Bia", "11900000003", "cliente"]
    ]) {
        banco.todos(
            "INSERT INTO usuarios (nome, nome_busca, email, telefone, senha, tipo) VALUES (?, ?, ?, ?, ?, ?)",
            nome, nome.toLowerCase(), `${nome.toLowerCase()}@teste.com`, telefone, hash, tipo
        );
    }
    banco.todos("INSERT INTO servicos (nome, preco, duracao) VALUES ('Corte', 40, 30), ('Platinado', 250, 120)");
    for (const dia of [1, 2, 3, 4, 5, 6]) {
        banco.todos(
            `INSERT INTO horarios_funcionamento (dia_semana, hora_inicio, hora_fim)
             VALUES (?, '09:00', '12:00'), (?, '13:30', '19:00')`,
            dia, dia
        );
    }

    servidor = criarApp().listen(0);
    await new Promise((resolver) => servidor.once("listening", resolver));
    endereco = `http://127.0.0.1:${servidor.address().port}`;

    for (const nome of ["admin", "ana", "bia"]) {
        const { cookie } = await pedir("POST", "/api/usuarios/entrar", { email: `${nome}@teste.com`, senha: SENHA });
        contas[nome] = cookie;
    }
}

export function limpar() {
    servidor?.close();
    servidor?.closeAllConnections();
}

// Dia de semana `n` dias úteis à frente, para os testes não dependerem da data atual.
export function diaUtil(n) {
    let data = agora().data;
    for (let restantes = n; restantes > 0;) {
        data = somarDias(data, 1);
        if (![0, 6].includes(paraData(data).getDay())) restantes -= 1;
    }
    return data;
}

export function proximoDomingo() {
    let data = somarDias(agora().data, 1);
    while (paraData(data).getDay() !== 0) data = somarDias(data, 1);
    return data;
}
