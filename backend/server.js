const { porta } = require("./config/ambiente");
const { criarApp } = require("./app");
const { pool } = require("./database/conexao");
const { listarPendentes } = require("./database/migrar");

async function iniciar() {
    const pendentes = await listarPendentes(pool);

    if (pendentes.length > 0) {
        throw new Error(`O banco precisa ser atualizado. Faça um backup e rode "npm run migrar" (${pendentes.length} pendentes).`);
    }

    const servidor = criarApp().listen(porta, (erro) => {
        if (erro) {
            console.error("Não foi possível abrir a porta:", erro.message);
            process.exit(1);
        }
        console.log(`Barber Flow em http://localhost:${porta}`);
    });

    const encerrar = () => servidor.close(() => pool.end().then(() => process.exit(0)));

    process.on("SIGINT", encerrar);
    process.on("SIGTERM", encerrar);
}

iniciar().catch((erro) => {
    console.error("Não foi possível iniciar:", erro.message);
    process.exit(1);
});
