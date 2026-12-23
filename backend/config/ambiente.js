const path = require("node:path");

require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });

// Toda a agenda trabalha no horário local da barbearia.
process.env.TZ = process.env.FUSO_HORARIO || "America/Sao_Paulo";

const obrigatorias = ["DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET"];
const ausentes = obrigatorias.filter((nome) => !process.env[nome]);

if (ausentes.length > 0) {
    throw new Error(`Configure no backend/.env: ${ausentes.join(", ")} (veja .env.example)`);
}

module.exports = {
    producao: process.env.NODE_ENV === "production",
    porta: Number(process.env.PORT) || 3000,
    // Quantos proxies existem na frente da aplicação (0 = acesso direto).
    proxies: Number(process.env.PROXIES) || 0,
    segredoJwt: process.env.JWT_SECRET,
    banco: {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    },
    email: {
        usuario: process.env.EMAIL_USER,
        senha: process.env.EMAIL_PASS
    },
    // Até quantos dias à frente é possível agendar.
    diasDeAntecedencia: 60
};
