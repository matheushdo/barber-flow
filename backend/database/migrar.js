const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { banco } = require("../config/ambiente");

const PASTA = path.join(__dirname, "migracoes");

async function listarPendentes(conexao) {
    const arquivos = (await fs.readdir(PASTA)).filter((nome) => nome.endsWith(".sql")).sort();
    const [tabela] = await conexao.query("SHOW TABLES LIKE 'migracoes'");

    if (tabela.length === 0) {
        return arquivos;
    }

    const [aplicadas] = await conexao.query("SELECT nome FROM migracoes");
    const nomes = new Set(aplicadas.map((linha) => linha.nome));
    return arquivos.filter((nome) => !nomes.has(nome));
}

async function migrar({ avisar = () => {} } = {}) {
    const conexao = await mysql.createConnection({ ...banco, multipleStatements: true });

    try {
        const pendentes = await listarPendentes(conexao);

        await conexao.query(`
            CREATE TABLE IF NOT EXISTS migracoes (
                nome VARCHAR(100) NOT NULL PRIMARY KEY,
                aplicada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        `);

        for (const nome of pendentes) {
            await conexao.query(await fs.readFile(path.join(PASTA, nome), "utf8"));
            await conexao.query("INSERT INTO migracoes (nome) VALUES (?)", [nome]);
            avisar(`Aplicada: ${nome}`);
        }

        return pendentes;
    } finally {
        await conexao.end();
    }
}

module.exports = { migrar, listarPendentes };

if (require.main === module) {
    migrar({ avisar: console.log })
        .then((aplicadas) => {
            console.log(aplicadas.length ? "Banco atualizado." : "O banco já estava atualizado.");
        })
        .catch((erro) => {
            console.error("Falha na migração:", erro.message);
            process.exit(1);
        });
}
