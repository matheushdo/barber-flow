require("dotenv").config();

const express = require("express");

require("./database/conexao");

const app = express();

const PORT = process.env.PORT || 3000;

const cors = require("cors");

const origensPermitidas = (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((origem) => origem.trim())
    .filter(Boolean);

app.use(cors({
    origin(origem, callback) {
        const origemLocal =
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origem || "") || origem === "null";
        const permitida = !origem || origensPermitidas.includes(origem) ||
            (process.env.NODE_ENV !== "production" && origemLocal);
        callback(null, permitida);
    }
}));
app.use(express.json());

const clientesRoutes = require("./routes/clientes");
const agendamentosRoutes = require("./routes/agendamentos");
const servicosRoutes = require("./routes/servicos");
const usuariosRoutes = require("./routes/usuarios");
const dashboardRoutes = require("./routes/dashboards");
const agendaRoutes = require("./routes/agenda");
const usuariosController = require("./controllers/usuariosController");

app.use("/agenda", agendaRoutes);


app.use("/dashboard", dashboardRoutes);

app.use("/clientes", clientesRoutes);
app.use("/agendamentos", agendamentosRoutes);
app.use("/servicos", servicosRoutes);
app.use("/usuarios", usuariosRoutes);
app.use("/financeiro", require("./routes/financeiro"));

app.get("/", (req, res) => {
    res.send("API da Barber Flow funcionando!");
});

function iniciarServidor() {
    return usuariosController.migrarSenhasLegadas()
        .then(() => app.listen(PORT, () => {
            console.log(`Servidor rodando na porta ${PORT}`);
        }));
}

if (require.main === module) {
    iniciarServidor().catch((erro) => {
        console.error("Não foi possível preparar as senhas com segurança:", erro);
        process.exit(1);
    });
}

module.exports = { app, iniciarServidor };
