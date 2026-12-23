const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST ||= "x";
process.env.DB_USER ||= "x";
process.env.DB_NAME ||= "x";
process.env.JWT_SECRET ||= "x";

const { calcularLivres } = require("../services/disponibilidade");

const manha = { inicio: 9 * 60, fim: 11 * 60 };

test("oferece inícios de 15 em 15 minutos que cabem no período", () => {
    assert.deepEqual(
        calcularLivres({ periodos: [manha], ocupados: [], duracao: 60 }),
        ["09:00", "09:15", "09:30", "09:45", "10:00"]
    );
});

test("não oferece início livre cujo término invade o próximo atendimento", () => {
    const ocupados = [{ inicio: 10 * 60, fim: 10 * 60 + 30 }];
    assert.deepEqual(
        calcularLivres({ periodos: [manha], ocupados, duracao: 30 }),
        ["09:00", "09:15", "09:30", "10:30"]
    );
});

test("serviço longo não atravessa o almoço", () => {
    const periodos = [manha, { inicio: 13 * 60, fim: 15 * 60 }];
    assert.deepEqual(calcularLivres({ periodos, ocupados: [], duracao: 120 }), ["09:00", "13:00"]);
});

test("descarta horários que já passaram", () => {
    assert.deepEqual(
        calcularLivres({ periodos: [manha], ocupados: [], duracao: 30, aPartirDe: 10 * 60 + 1 }),
        ["10:15", "10:30"]
    );
});
