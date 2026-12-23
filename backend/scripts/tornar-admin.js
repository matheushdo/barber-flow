// Uso: npm run tornar-admin -- email@exemplo.com
const { pool } = require("../database/conexao");

async function tornarAdmin(email) {
    if (!email) {
        throw new Error("Informe o e-mail de uma conta já cadastrada.");
    }

    const [resultado] = await pool.query("UPDATE usuarios SET tipo = 'admin' WHERE email = ?", [email]);

    if (resultado.affectedRows === 0) {
        throw new Error("Nenhuma conta com esse e-mail.");
    }

    console.log(`${email} agora é administrador.`);
}

tornarAdmin(process.argv[2])
    .catch((erro) => { console.error(erro.message); process.exitCode = 1; })
    .finally(() => pool.end());
