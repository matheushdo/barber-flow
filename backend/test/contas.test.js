import test from "node:test";
import assert from "node:assert/strict";
import { preparar, limpar, pedir, contas, emails, banco, SENHA } from "./apoio/ajuda.js";
import { correio } from "../services/email.js";

test.before(preparar);
test.after(limpar);

const entrar = (login, senha) => pedir("POST", "/api/usuarios/entrar", { login, senha });

async function esperarEmail(quantidade) {
    for (let i = 0; i < 100 && emails.length < quantidade; i += 1) {
        await new Promise((resolver) => setTimeout(resolver, 20));
    }
    return emails[quantidade - 1];
}

test("cadastro valida os dados, inicia a sessão e recusa e-mail repetido", async () => {
    const conta = { nome: "Caio", email: "Caio@Teste.com", telefone: "(11) 98888-7777", senha: "senha-forte" };

    assert.equal((await pedir("POST", "/api/usuarios", { ...conta, senha: "curta" })).status, 400);
    assert.equal((await pedir("POST", "/api/usuarios", { ...conta, email: "invalido" })).status, 400);

    const criada = await pedir("POST", "/api/usuarios", { ...conta, tipo: "admin" });
    assert.equal(criada.status, 201);
    assert.equal(criada.corpo.email, "caio@teste.com");
    assert.equal(criada.corpo.telefone, "11988887777");
    assert.equal(criada.corpo.tipo, "cliente");
    assert.match(criada.cabecalhos.get("set-cookie"), /HttpOnly.*SameSite=Strict/);
    assert.equal((await pedir("GET", "/api/usuarios/eu", null, criada.cookie)).corpo.nome, "Caio");

    assert.equal((await pedir("POST", "/api/usuarios", conta)).status, 409);
});

test("login recusa senha errada, conta inexistente e cliente sem senha com a mesma mensagem", async () => {
    banco.todos("INSERT INTO usuarios (nome, nome_busca, email) VALUES ('Sem Senha', 'sem senha', 'semsenha@teste.com')");
    const respostas = await Promise.all([
        entrar("ana@teste.com", "errada"),
        entrar("ninguem@teste.com", "errada"),
        entrar("semsenha@teste.com", "errada")
    ]);
    for (const { status, corpo } of respostas) {
        assert.equal(status, 401);
        assert.equal(corpo.erro, "Login ou senha incorretos.");
    }
});

test("rotas da equipe recusam visitante e cliente", async () => {
    const rotas = ["/clientes", "/servicos/todos", "/agenda/bloqueios", "/painel/resumo?mes=2026-01",
        "/agendamentos?de=2026-01-01&ate=2026-01-02"];

    for (const rota of rotas) {
        assert.equal((await pedir("GET", `/api${rota}`)).status, 401, rota);
        assert.equal((await pedir("GET", `/api${rota}`, null, contas.ana)).status, 403, rota);
        assert.equal((await pedir("GET", `/api${rota}`, null, contas.admin)).status, 200, rota);
    }
    assert.equal((await pedir("GET", "/api/usuarios/eu", null, "sessao=adulterada")).corpo, null);
});

test("código de recuperação troca a senha uma vez e derruba sessões antigas", async () => {
    const pedido = await pedir("POST", "/api/usuarios/esqueci-senha", { email: "bia@teste.com" });
    const inexistente = await pedir("POST", "/api/usuarios/esqueci-senha", { email: "ninguem@teste.com" });
    assert.deepEqual(pedido.corpo, inexistente.corpo);

    const { codigo } = await esperarEmail(1);
    const troca = { email: "bia@teste.com", codigo, senha: "outra-senha" };
    const errado = codigo === "111111" ? "222222" : "111111";

    assert.equal((await pedir("POST", "/api/usuarios/redefinir-senha", { ...troca, codigo: errado })).status, 400);
    assert.equal((await pedir("POST", "/api/usuarios/redefinir-senha", troca)).status, 200);
    assert.equal((await pedir("POST", "/api/usuarios/redefinir-senha", troca)).status, 400);
    assert.equal((await pedir("GET", "/api/usuarios/eu", null, contas.bia)).corpo, null);
    assert.equal((await entrar("bia@teste.com", "outra-senha")).status, 200);
});

test("código é invalidado depois de cinco erros", async () => {
    await pedir("POST", "/api/usuarios/esqueci-senha", { email: "ana@teste.com" });
    const { codigo } = await esperarEmail(2);
    const errado = codigo === "111111" ? "222222" : "111111";
    const tentar = (valor) => pedir("POST", "/api/usuarios/redefinir-senha", {
        email: "ana@teste.com", codigo: valor, senha: "outra-senha"
    });

    for (let i = 0; i < 5; i += 1) assert.equal((await tentar(errado)).status, 400);
    assert.equal((await tentar(codigo)).status, 429);
    assert.equal((await entrar("ana@teste.com", SENHA)).status, 200);
});

test("muitas senhas erradas bloqueiam novas tentativas", async () => {
    let ultima;
    for (let i = 0; i < 11; i += 1) ultima = await entrar("ana@teste.com", "errada");
    assert.equal(ultima.status, 429);
});

test("troca de senha avisa quando o envio de e-mail está desligado", async () => {
    correio.disponivel = () => false;
    assert.equal((await pedir("POST", "/api/usuarios/esqueci-senha", { email: "ana@teste.com" })).status, 503);
});

test("a equipe entra com nome de usuário, sem diferenciar maiúsculas", async () => {
    banco.todos("DELETE FROM limites");
    banco.todos("UPDATE usuarios SET login = 'chefe' WHERE id = 1");
    assert.equal((await entrar(" Chefe ", SENHA)).corpo.tipo, "admin");
    assert.equal((await entrar("chefe", "errada")).status, 401);
});
