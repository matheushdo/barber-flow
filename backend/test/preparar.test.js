import test from "node:test";
import assert from "node:assert/strict";
import { abrirSqlite } from "./apoio/sqlite.js";
import { banco, conectar } from "../database/conexao.js";
import { preparar } from "../database/preparar.js";
import { agora } from "../services/datas.js";

const contar = (tabela, filtro = "1") => banco.um(`SELECT COUNT(*) AS total FROM ${tabela} WHERE ${filtro}`).total;

test("banco novo nasce com serviços, demonstração sem conflitos e um administrador", async () => {
    Object.assign(process.env, { DADOS_DEMO: "sim", ADMIN_LOGIN: "Dono@Teste.com", ADMIN_SENHA: "senha-do-dono" });
    conectar(abrirSqlite());
    await preparar();

    assert.equal(contar("servicos"), 7);
    assert.equal(contar("usuarios", "tipo = 'admin' AND email = 'dono@teste.com'"), 1);
    assert.ok(contar("agendamentos") > 100);

    const hoje = agora().data;
    assert.equal(contar("agendamentos", `data > '${hoje}' AND status = 'realizado'`), 0);
    assert.equal(contar("agendamentos", `data < '${hoje}' AND status IN ('pendente', 'confirmado')`), 0);
    assert.equal(banco.um(`
        SELECT COUNT(*) AS total FROM agendamentos a JOIN agendamentos b
        ON a.data = b.data AND a.id < b.id
        AND a.horario < strftime('%H:%M', b.horario, '+' || b.duracao || ' minutes')
        AND b.horario < strftime('%H:%M', a.horario, '+' || a.duracao || ' minutes')
    `).total, 0);
});

test("abrir de novo não repete dados nem recria o que a equipe apagou", async () => {
    const antes = contar("agendamentos");
    banco.todos("DELETE FROM horarios_funcionamento");
    await preparar();

    assert.equal(contar("agendamentos"), antes);
    assert.equal(contar("servicos"), 7);
    assert.equal(contar("horarios_funcionamento"), 0);
    assert.equal(contar("usuarios", "tipo = 'admin'"), 1);
});

test("outro ADMIN_LOGIN acrescenta um administrador com nome de usuário", async () => {
    process.env.ADMIN_LOGIN = "Maria.Silva";
    await preparar();
    await preparar();

    assert.equal(contar("usuarios", "tipo = 'admin'"), 2);
    assert.equal(contar("usuarios", "tipo = 'admin' AND login = 'maria.silva' AND nome = 'Maria Silva' AND email IS NULL"), 1);
});
