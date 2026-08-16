const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "teste-jwt-segredo-longo";

const state = {
    usuarios: [
        { id: 1, nome: "Admin", email: "admin@barber.test", tipo: "admin", senha: bcrypt.hashSync("Admin123", 12) },
        { id: 2, nome: "Ana", email: "ana@barber.test", tipo: "cliente", senha: bcrypt.hashSync("Cliente123", 12) },
        { id: 3, nome: "Bia", email: "bia@barber.test", tipo: "cliente", senha: bcrypt.hashSync("Cliente123", 12) }
    ],
    servicos: [{ id: 1, nome: "Corte", preco: 50, duracao: 30 }],
    clientes: [],
    agendamentos: [{ id: 1, usuario_id: 2, servico_id: 1, data: "2099-12-20", horario: "10:00", status: "pendente" }],
    recuperacoes: []
};

function rowsForAppointment(agendamento) {
    if (!agendamento) return [];
    const usuario = state.usuarios.find((item) => item.id === agendamento.usuario_id);
    const servico = state.servicos.find((item) => item.id === agendamento.servico_id);
    return [{ ...agendamento, cliente: usuario.nome, servico: servico.nome, preco: servico.preco }];
}

const connection = {
    connect(callback) { callback(null); },
    query(sql, parameters, callback) {
        if (typeof parameters === "function") { callback = parameters; parameters = []; }
        const query = sql.replace(/\s+/g, " ").trim();
        let result = [];
        if (query === "SELECT id, senha FROM usuarios") result = state.usuarios;
        else if (query.includes("FROM usuarios") && query.includes("WHERE email = ?") && query.includes("senha")) {
            result = state.usuarios.filter((item) => item.email === parameters[0]).map(({ id, nome, tipo, senha }) => ({ id, nome, tipo, senha }));
        } else if (query.startsWith("INSERT INTO usuarios")) {
            if (state.usuarios.some((item) => item.email === parameters[1])) return callback({ code: "ER_DUP_ENTRY" });
            const id = state.usuarios.length + 1;
            state.usuarios.push({ id, nome: parameters[0], email: parameters[1], senha: parameters[2], telefone: parameters[3], tipo: "cliente" });
            result = { insertId: id };
        } else if (query === "SELECT * FROM servicos") result = state.servicos;
        else if (query.includes("FROM servicos") && query.includes("WHERE id = ?")) result = state.servicos.filter((item) => item.id === Number(parameters[0]));
        else if (query.startsWith("INSERT INTO servicos")) { const id = state.servicos.length + 1; state.servicos.push({ id, nome: parameters[0], preco: parameters[1], duracao: parameters[2] }); result = { insertId: id }; }
        else if (query === "SELECT * FROM clientes") result = state.clientes;
        else if (query.startsWith("INSERT INTO clientes")) { const id = state.clientes.length + 1; state.clientes.push({ id, nome: parameters[0], telefone: parameters[1] }); result = { insertId: id }; }
        else if (query.startsWith("SELECT * FROM agendamentos WHERE data = ? AND horario = ?")) result = state.agendamentos.filter((item) => item.data === parameters[0] && item.horario === parameters[1]);
        else if (query.startsWith("INSERT INTO agendamentos")) { const id = state.agendamentos.length + 1; state.agendamentos.push({ id, usuario_id: parameters[0], servico_id: Number(parameters[1]), data: parameters[2], horario: parameters[3], status: "pendente" }); result = { insertId: id }; }
        else if (query.includes("FROM agendamentos") && query.includes("WHERE agendamentos.id = ?")) result = rowsForAppointment(state.agendamentos.find((item) => item.id === Number(parameters[0])));
        else if (query.includes("WHERE agendamentos.usuario_id = ?")) result = state.agendamentos.filter((item) => item.usuario_id === Number(parameters[0])).map((item) => rowsForAppointment(item)[0]);
        else if (query.startsWith("DELETE FROM agendamentos")) { const index = state.agendamentos.findIndex((item) => item.id === Number(parameters[0]) && (!parameters[1] || item.usuario_id === Number(parameters[1]))); if (index >= 0) state.agendamentos.splice(index, 1); result = { affectedRows: index >= 0 ? 1 : 0 }; }
        else if (query.includes("AS clientes") || query.includes("AS faturamentoMes")) result = [{ clientes: 0, agendamentos: 0, realizados: 0, faturamento: 0, faturamentoMes: 0, atendimentosMes: 0, ticketMedio: 0 }];
        else if (query.includes("COUNT(*) AS quantidade") || query.includes("SUM(servicos.preco) AS faturamento")) result = [];
        else if (query.includes("SELECT id, email") && query.includes("FROM usuarios")) result = state.usuarios.filter((item) => item.email === parameters[0]).map(({ id, email }) => ({ id, email }));
        else if (query.startsWith("DELETE FROM recuperacao_senha WHERE usuario_id")) { state.recuperacoes = state.recuperacoes.filter((item) => item.usuario_id !== parameters[0]); result = { affectedRows: 1 }; }
        else if (query.startsWith("INSERT INTO recuperacao_senha")) { state.recuperacoes.push({ id: state.recuperacoes.length + 1, usuario_id: parameters[0], token: parameters[1], expiracao: parameters[2], tentativas: 0 }); result = { insertId: state.recuperacoes.length }; }
        else if (query.includes("FROM recuperacao_senha") && query.includes("usuarios.email = ?")) { const user = state.usuarios.find((item) => item.email === parameters[0]); const recovery = user && state.recuperacoes.find((item) => item.usuario_id === user.id && item.expiracao > new Date()); result = recovery ? [{ ...recovery, email: user.email }] : []; }
        else if (query.startsWith("UPDATE recuperacao_senha SET tentativas")) { const item = state.recuperacoes.find((entry) => entry.id === parameters[1]); if (item) item.tentativas = parameters[0]; result = { affectedRows: 1 }; }
        else if (query.startsWith("UPDATE usuarios SET senha")) { const item = state.usuarios.find((entry) => entry.id === parameters[1]); item.senha = parameters[0]; result = { affectedRows: 1 }; }
        else if (query.startsWith("DELETE FROM recuperacao_senha WHERE id")) { state.recuperacoes = state.recuperacoes.filter((item) => item.id !== parameters[0]); result = { affectedRows: 1 }; }
        else result = [];
        callback(null, result);
    }
};

require.cache[require.resolve("mysql2")] = { exports: { createConnection: () => connection } };
const transporter = require("../config/email");
let ultimoEmail;
transporter.sendMail = (options, callback) => { ultimoEmail = options.html; callback(null, { accepted: ["test"] }); };
const { app } = require("../server");

let server;
let baseUrl;
async function request(method, url, body, token) {
    const response = await fetch(`${baseUrl}${url}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
}
test.before(async () => { server = app.listen(0); await new Promise((resolve) => server.once("listening", resolve)); baseUrl = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

test("cadastro, login e JWT", async () => {
    assert.equal((await request("POST", "/usuarios", { nome: "Caio", email: "caio@barber.test", senha: "Senha123" })).status, 201);
    assert.equal((await request("POST", "/usuarios", { nome: "C", email: "invalido", senha: "123" })).status, 400);
    const login = await request("POST", "/usuarios/login", { email: "caio@barber.test", senha: "Senha123" });
    assert.equal(login.status, 200); assert.equal(jwt.verify(login.body.token, process.env.JWT_SECRET).tipo, "cliente");
    assert.equal((await request("POST", "/usuarios/login", { email: "caio@barber.test", senha: "errada" })).status, 401);
});

test("tokens ausente, inválido e expirado são recusados", async () => {
    assert.equal((await request("GET", "/clientes")).status, 401);
    assert.equal((await request("GET", "/clientes", undefined, "invalido")).status, 401);
    const expired = jwt.sign({ id: 1, tipo: "admin" }, process.env.JWT_SECRET, { expiresIn: -1 });
    assert.equal((await request("GET", "/clientes", undefined, expired)).status, 401);
});

test("CORS aceita somente origens locais no desenvolvimento", async () => {
    const local = await fetch(`${baseUrl}/servicos`, { headers: { origin: "http://localhost:5500" } });
    assert.equal(local.headers.get("access-control-allow-origin"), "http://localhost:5500");
    const externo = await fetch(`${baseUrl}/servicos`, { headers: { origin: "https://origem-nao-autorizada.test" } });
    assert.equal(externo.headers.get("access-control-allow-origin"), null);
});

test("permissões de cliente e admin", async () => {
    const admin = jwt.sign({ id: 1, tipo: "admin" }, process.env.JWT_SECRET);
    const cliente = jwt.sign({ id: 2, tipo: "cliente" }, process.env.JWT_SECRET);
    assert.equal((await request("POST", "/servicos", { nome: "Barba", preco: 30, duracao: 20 }, cliente)).status, 403);
    assert.equal((await request("POST", "/servicos", { nome: "Barba", preco: 30, duracao: 20 }, admin)).status, 200);
    assert.equal((await request("GET", "/dashboard/resumo", undefined, cliente)).status, 403);
    assert.equal((await request("GET", "/dashboard/resumo", undefined, admin)).status, 200);
    assert.equal((await request("GET", "/financeiro/resumo", undefined, admin)).status, 200);
});

test("agendamentos permanecem isolados por usuário", async () => {
    const ana = jwt.sign({ id: 2, tipo: "cliente" }, process.env.JWT_SECRET);
    const bia = jwt.sign({ id: 3, tipo: "cliente" }, process.env.JWT_SECRET);
    assert.equal((await request("GET", "/agendamentos/1", undefined, ana)).status, 200);
    assert.equal((await request("GET", "/agendamentos/1", undefined, bia)).status, 403);
    const lista = await request("GET", "/agendamentos/usuario/2", undefined, bia);
    assert.equal(lista.status, 200); assert.ok(lista.body.every((item) => item.usuario_id === 3));
    assert.equal((await request("DELETE", "/agendamentos/1", undefined, bia)).status, 404);
    assert.equal((await request("POST", "/agendamentos", { servico_id: 1, data: "2099-12-21", horario: "11:00" }, bia)).status, 200);
});

test("clientes, serviços e validações", async () => {
    const admin = jwt.sign({ id: 1, tipo: "admin" }, process.env.JWT_SECRET);
    assert.equal((await request("POST", "/clientes", { nome: "João", telefone: "123" }, admin)).status, 400);
    assert.equal((await request("POST", "/clientes", { nome: "João", telefone: "11999999999" }, admin)).status, 200);
    assert.equal((await request("POST", "/servicos", { nome: "Inválido", preco: 0, duracao: 30 }, admin)).status, 400);
    assert.equal((await request("GET", "/servicos")).status, 200);
});

test("recuperação e redefinição de senha", async () => {
    assert.equal((await request("POST", "/usuarios/esqueci-senha", { email: "invalido" })).status, 400);
    assert.equal((await request("POST", "/usuarios/esqueci-senha", { email: "ana@barber.test" })).status, 200);
    const codigo = ultimoEmail.match(/font-weight: bold;[\s\S]*?>\s*(\d{6})/)[1];
    assert.equal((await request("POST", "/usuarios/redefinir-senha", { email: "ana@barber.test", codigo, novaSenha: "123" })).status, 400);
    assert.equal((await request("POST", "/usuarios/redefinir-senha", { email: "ana@barber.test", codigo: "000000", novaSenha: "NovaSenha123" })).status, 400);
    assert.equal((await request("POST", "/usuarios/redefinir-senha", { email: "ana@barber.test", codigo, novaSenha: "NovaSenha123" })).status, 200);
    assert.equal((await request("POST", "/usuarios/login", { email: "ana@barber.test", senha: "NovaSenha123" })).status, 200);
});
