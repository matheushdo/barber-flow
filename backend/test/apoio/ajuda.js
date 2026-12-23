// Sobe a API contra um banco temporário, criado e apagado pelo próprio teste.
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");

const BANCO = `barber_flow_teste_${crypto.randomBytes(4).toString("hex")}`;
process.env.DB_NAME = BANCO;
process.env.JWT_SECRET = "segredo-usado-somente-nos-testes";

const mysql = require("mysql2/promise");
const { banco } = require("../../config/ambiente");
const { migrar } = require("../../database/migrar");
const { agora, paraData, somarDias } = require("../../services/datas");
const servicoEmail = require("../../services/email");

const emails = [];
servicoEmail.enviarCodigo = async (destinatario, codigo) => { emails.push({ destinatario, codigo }); };

const { pool } = require("../../database/conexao");
const { criarApp } = require("../../app");

const SENHA = "senha-de-teste";
const contas = {};
let servidor;
let endereco;

async function executarSemBanco(sql) {
    const { database, ...acesso } = banco;
    const conexao = await mysql.createConnection(acesso);
    await conexao.query(sql, [database]);
    await conexao.end();
}

async function pedir(metodo, rota, corpo, cookie) {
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

async function preparar() {
    await executarSemBanco("CREATE DATABASE ?? CHARACTER SET utf8mb4");
    await migrar();

    const hash = bcrypt.hashSync(SENHA, 4);
    await pool.query("INSERT INTO usuarios (nome, email, telefone, senha, tipo) VALUES ?", [[
        ["Admin", "admin@teste.com", "11900000001", hash, "admin"],
        ["Ana", "ana@teste.com", "11900000002", hash, "cliente"],
        ["Bia", "bia@teste.com", "11900000003", hash, "cliente"]
    ]]);
    await pool.query("INSERT INTO servicos (nome, preco, duracao) VALUES ?", [[
        ["Corte", 40, 30], ["Platinado", 250, 120]
    ]]);
    await pool.query("INSERT INTO horarios_funcionamento (dia_semana, hora_inicio, hora_fim) VALUES ?", [
        [1, 2, 3, 4, 5, 6].flatMap((dia) => [[dia, "09:00", "12:00"], [dia, "13:30", "19:00"]])
    ]);

    servidor = criarApp().listen(0);
    await new Promise((resolver) => servidor.once("listening", resolver));
    endereco = `http://127.0.0.1:${servidor.address().port}`;

    for (const nome of ["admin", "ana", "bia"]) {
        const { cookie } = await pedir("POST", "/api/usuarios/entrar", { email: `${nome}@teste.com`, senha: SENHA });
        contas[nome] = cookie;
    }
}

async function limpar() {
    servidor?.close();
    servidor?.closeAllConnections();
    await pool.end();
    await executarSemBanco("DROP DATABASE IF EXISTS ??");
}

// Dia de semana `n` dias úteis à frente, para os testes não dependerem da data atual.
function diaUtil(n) {
    let data = agora().data;
    for (let restantes = n; restantes > 0;) {
        data = somarDias(data, 1);
        if (![0, 6].includes(paraData(data).getDay())) restantes -= 1;
    }
    return data;
}

function proximoDomingo() {
    let data = somarDias(agora().data, 1);
    while (paraData(data).getDay() !== 0) data = somarDias(data, 1);
    return data;
}

module.exports = { preparar, limpar, pedir, contas, emails, pool, diaUtil, proximoDomingo, SENHA };
