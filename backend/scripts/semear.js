// Preenche serviços e horários de exemplo em um banco vazio.
const { pool } = require("../database/conexao");

const servicos = [
    ["Só máquina", 25, 15, 0], ["Corte degradê navalhado", 40, 30, 0], ["Barba", 40, 15, 0],
    ["Cabelo na máquina e barba", 60, 30, 0], ["Platinado/Nevou", 250, 120, 0],
    ["Cabelo mensal", 80, 30, 1], ["Cabelo e barba mensal", 165, 30, 1]
];

const horarios = [1, 2, 3, 4, 5]
    .flatMap((dia) => [[dia, "09:00", "11:45"], [dia, "13:30", "19:15"]])
    .concat([[6, "08:00", "14:00"]]);

async function inserirSeVazia(tabela, colunas, linhas) {
    const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM ??", [tabela]);

    if (total > 0) {
        console.log(`${tabela}: já tem dados, nada foi alterado.`);
        return;
    }

    await pool.query("INSERT INTO ?? (??) VALUES ?", [tabela, colunas, linhas]);
    console.log(`${tabela}: ${linhas.length} registros criados.`);
}

async function semear() {
    await inserirSeVazia("servicos", ["nome", "preco", "duracao", "mensal"], servicos);
    await inserirSeVazia("horarios_funcionamento", ["dia_semana", "hora_inicio", "hora_fim"], horarios);
}

semear()
    .catch((erro) => { console.error(erro.message); process.exitCode = 1; })
    .finally(() => pool.end());
