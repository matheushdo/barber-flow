const mysql = require("mysql2/promise");
const { banco } = require("../config/ambiente");

const pool = mysql.createPool({
    ...banco,
    connectionLimit: 10,
    // DATE e TIME chegam como texto, sem conversão de fuso; DECIMAL como número.
    dateStrings: true,
    decimalNumbers: true
});

// Executa `tarefa` numa transação, desfazendo tudo se ela falhar.
async function transacao(tarefa) {
    const conexao = await pool.getConnection();

    try {
        await conexao.beginTransaction();
        const resultado = await tarefa(conexao);
        await conexao.commit();
        return resultado;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

module.exports = { pool, transacao };
