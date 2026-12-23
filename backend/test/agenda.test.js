const test = require("node:test");
const assert = require("node:assert/strict");
const { preparar, limpar, pedir, contas, pool, diaUtil, proximoDomingo } = require("./apoio/ajuda");
const { agora, somarDias } = require("../services/datas");

test.before(preparar);
test.after(limpar);

const CORTE = 1;
const PLATINADO = 2;

const agendar = (cookie, data, horario, extras) => pedir(
    "POST", "/api/agendamentos", { servico_id: CORTE, data, horario, ...extras }, cookie
);

async function livres(data, servico = CORTE) {
    const { corpo } = await pedir("GET", `/api/agenda/disponiveis?mes=${data.slice(0, 7)}&servico=${servico}`);
    return corpo.find((dia) => dia.data === data)?.horarios || [];
}

test("recusa horário ocupado, sobreposto, fora do expediente e fora do prazo", async () => {
    const data = diaUtil(3);

    assert.equal((await agendar(contas.ana, data, "10:00")).status, 201);
    assert.equal((await agendar(contas.bia, data, "10:00")).status, 409);
    assert.equal((await agendar(contas.bia, data, "10:15")).status, 409);
    assert.equal((await agendar(contas.bia, data, "09:45")).status, 409);
    assert.equal((await agendar(contas.bia, data, "12:30")).status, 409);
    assert.equal((await agendar(contas.bia, data, "11:45")).status, 409);
    assert.equal((await agendar(contas.bia, data, "10:07")).status, 409);
    assert.equal((await agendar(contas.bia, proximoDomingo(), "10:00")).status, 409);
    assert.equal((await agendar(contas.bia, "2020-01-06", "10:00")).status, 409);
    assert.equal((await agendar(contas.bia, "2099-01-05", "10:00")).status, 409);
    assert.equal((await agendar(contas.bia, data, "10:30")).status, 201);

    const doPlatinado = await livres(data, PLATINADO);
    assert.ok(!doPlatinado.includes("09:00"));
    assert.ok(doPlatinado.includes("13:30"));
});

test("reservas simultâneas do mesmo horário: só uma é aceita", async () => {
    const data = diaUtil(4);
    const respostas = await Promise.all(Array.from({ length: 12 }, (_, i) => (
        agendar(i % 2 ? contas.ana : contas.bia, data, i % 3 ? "14:00" : "14:15")
    )));

    assert.equal(respostas.filter((item) => item.status === 201).length, 1);
    assert.equal(respostas.filter((item) => item.status === 409).length, 11);
});

test("cliente só enxerga e altera os próprios agendamentos", async () => {
    const data = diaUtil(5);
    const { corpo: { id } } = await agendar(contas.ana, data, "09:00", { usuario_id: 3 });

    const meus = await pedir("GET", "/api/agendamentos/meus", null, contas.ana);
    assert.ok(meus.corpo.some((item) => item.id === id), "cliente não agenda em nome de outro");
    assert.ok(meus.corpo.every((item) => item.usuario_id === 2));

    assert.equal((await pedir("POST", `/api/agendamentos/${id}/cancelar`, null, contas.bia)).status, 404);
    assert.equal((await pedir("PUT", `/api/agendamentos/${id}/horario`, { data, horario: "11:00" }, contas.bia)).status, 404);
    assert.equal((await pedir("PUT", `/api/agendamentos/${id}/status`, { status: "realizado" }, contas.ana)).status, 403);

    const opcoes = (cookie) => pedir("GET", `/api/agendamentos/${id}/disponiveis?mes=${data.slice(0, 7)}`, null, cookie);
    assert.equal((await opcoes(contas.bia)).status, 404);
    const doDia = (await opcoes(contas.ana)).corpo.find((dia) => dia.data === data);
    assert.ok(doDia.horarios.includes("09:15"), "o próprio horário conta como livre ao remarcar");
    assert.equal((await pedir("PUT", `/api/agendamentos/${id}/horario`, { data, horario: "09:15" }, contas.ana)).status, 204);
    assert.equal((await pedir("POST", `/api/agendamentos/${id}/cancelar`, null, contas.ana)).status, 204);
    assert.equal((await pedir("POST", `/api/agendamentos/${id}/cancelar`, null, contas.ana)).status, 409);
    assert.ok((await livres(data)).includes("09:15"), "cancelar libera o horário");
});

test("bloqueio fecha a agenda e avisa quantos clientes afeta", async () => {
    const data = diaUtil(6);
    await agendar(contas.ana, data, "09:30");

    const parcial = await pedir("POST", "/api/agenda/bloqueios", {
        tipo: "Curso", data_inicio: data, data_fim: data, dia_inteiro: false, hora_inicio: "09:00", hora_fim: "11:00"
    }, contas.admin);
    assert.equal(parcial.status, 201);
    assert.equal(parcial.corpo.afetados, 1);
    assert.equal((await livres(data))[0], "11:00");
    assert.ok(!(await livres(data, PLATINADO)).includes("10:00"));

    const inteiro = await pedir("POST", "/api/agenda/bloqueios", {
        tipo: "Feriado", data_inicio: data, data_fim: data
    }, contas.admin);
    assert.deepEqual(await livres(data), []);
    assert.equal((await pedir("DELETE", `/api/agenda/bloqueios/${inteiro.corpo.id}`, null, contas.admin)).status, 204);
    assert.equal((await livres(data))[0], "11:00");
});

test("expediente recusa períodos sobrepostos e muda a disponibilidade", async () => {
    const data = proximoDomingo();
    const salvar = (periodos) => pedir("PUT", "/api/agenda/funcionamento/0", { periodos }, contas.admin);

    assert.equal((await salvar([{ inicio: "09:00", fim: "12:00" }, { inicio: "11:00", fim: "14:00" }])).status, 400);
    assert.equal((await salvar([{ inicio: "12:00", fim: "09:00" }])).status, 400);
    assert.equal((await salvar([{ inicio: "09:00", fim: "10:00" }])).status, 204);
    assert.deepEqual(await livres(data), ["09:00", "09:15", "09:30"]);
    assert.equal((await salvar([])).status, 204);
    assert.deepEqual(await livres(data), []);
});

test("status segue o fluxo e o faturamento guarda o preço da época", async () => {
    const hoje = agora().data;
    const [{ insertId }] = await pool.query(
        `INSERT INTO agendamentos (usuario_id, servico_id, data, horario, preco, duracao) VALUES (2, 1, ?, '08:00', 40, 30)`,
        [hoje]
    );
    const mudar = (id, status) => pedir("PUT", `/api/agendamentos/${id}/status`, { status }, contas.admin);
    const resumo = async () => (await pedir("GET", `/api/painel/resumo?mes=${hoje.slice(0, 7)}`, null, contas.admin)).corpo;

    assert.equal((await mudar(insertId, "realizado")).status, 204);
    assert.equal((await resumo()).atual.faturamento, 40);

    await pedir("PUT", "/api/servicos/1", { nome: "Corte", preco: 90, duracao: 30 }, contas.admin);
    assert.equal((await resumo()).atual.faturamento, 40);

    assert.equal((await mudar(insertId, "cancelado")).status, 409);
    assert.equal((await mudar(insertId, "confirmado")).status, 204);
    assert.equal((await mudar(insertId, "cancelado")).status, 204);
    assert.equal((await mudar(insertId, "confirmado")).status, 409);

    const futuro = await agendar(contas.admin, diaUtil(7), "15:00", { usuario_id: 2 });
    assert.equal((await mudar(futuro.corpo.id, "realizado")).status, 409);
});

test("clientes: cadastro sem login, busca, edição e proteção do histórico", async () => {
    const novo = await pedir("POST", "/api/clientes", { nome: "João Balcão", telefone: "(11) 97777-0000" }, contas.admin);
    assert.equal(novo.status, 201);
    assert.equal((await pedir("POST", "/api/clientes", { nome: "Outro", telefone: "11977770000" }, contas.admin)).status, 409);
    assert.equal((await pedir("POST", "/api/clientes", { nome: "Zé", telefone: "123" }, contas.admin)).status, 400);

    const busca = async (texto) => (await pedir("GET", `/api/clientes?busca=${encodeURIComponent(texto)}`, null, contas.admin)).corpo;
    assert.equal((await busca("joao")).total, 1);
    assert.equal((await busca("7777-0000")).clientes[0].nome, "João Balcão");
    assert.equal((await busca("%")).total, 0);

    const rota = `/api/clientes/${novo.corpo.id}`;
    assert.equal((await pedir("PUT", rota, { nome: "João B.", telefone: "11977770000" }, contas.admin)).status, 204);
    assert.equal((await pedir("DELETE", rota, null, contas.admin)).status, 204);
    assert.equal((await pedir("DELETE", "/api/clientes/1", null, contas.admin)).status, 404, "não apaga admin");

    await agendar(contas.ana, diaUtil(8), "16:00");
    assert.equal((await pedir("DELETE", "/api/clientes/2", null, contas.admin)).status, 409);
});

test("serviço usado não é excluído, só desativado", async () => {
    await agendar(contas.ana, diaUtil(9), "16:00");
    assert.equal((await pedir("DELETE", "/api/servicos/1", null, contas.admin)).status, 409);
    assert.equal((await pedir("POST", "/api/servicos", { nome: "Grátis", preco: 0, duracao: 30 }, contas.admin)).status, 400);

    const novo = await pedir("POST", "/api/servicos", { nome: "Sobrancelha", preco: 15, duracao: 15 }, contas.admin);
    await pedir("PUT", `/api/servicos/${novo.corpo.id}`, { nome: "Sobrancelha", preco: 15, duracao: 15, ativo: false }, contas.admin);
    assert.ok((await pedir("GET", "/api/servicos")).corpo.every((item) => item.id !== novo.corpo.id));
    assert.equal((await agendar(contas.ana, diaUtil(9), "17:00", { servico_id: novo.corpo.id })).status, 404);
    assert.equal((await pedir("DELETE", `/api/servicos/${novo.corpo.id}`, null, contas.admin)).status, 204);
});

test("entradas malformadas recebem 400, nunca 500", async () => {
    assert.equal((await pedir("GET", "/api/agenda/disponiveis?mes=2026-13&servico=1")).status, 400);
    assert.equal((await pedir("GET", "/api/agenda/disponiveis?mes=2026-10&servico=abc")).status, 400);
    assert.equal((await agendar(contas.ana, "2026-02-31", "10:00")).status, 400);
    assert.equal((await agendar(contas.ana, somarDias(agora().data, 1), "25:00")).status, 400);
    assert.equal((await pedir("GET", "/api/nada")).status, 404);
});
