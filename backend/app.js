const path = require("node:path");
const express = require("express");
const compression = require("compression");
const helmet = require("helmet");
const { producao, proxies } = require("./config/ambiente");
const { rotaNaoEncontrada, tratarErros } = require("./middleware/erros");
const { criarRotas } = require("./routes");

const FRONTEND = path.join(__dirname, "..", "frontend");

function criarApp() {
    const app = express();

    app.set("trust proxy", proxies);

    app.use(helmet({
        strictTransportSecurity: producao,
        contentSecurityPolicy: {
            directives: {
                "default-src": ["'self'"],
                "script-src": ["'self'"],
                "style-src": ["'self'"],
                "font-src": ["'self'"],
                "img-src": ["'self'", "data:"],
                "upgrade-insecure-requests": producao ? [] : null
            }
        }
    }));
    app.use(compression());

    const semCache = (req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    };

    app.use("/api", semCache, express.json({ limit: "20kb" }), criarRotas(), rotaNaoEncontrada);

    // Fontes e imagens mudam de nome quando mudam de conteúdo; o resto é revalidado.
    const longo = { maxAge: "30d", immutable: true };
    app.use("/fontes", express.static(path.join(FRONTEND, "fontes"), longo));
    app.use("/imagens", express.static(path.join(FRONTEND, "imagens"), longo));
    app.use(express.static(FRONTEND, { extensions: ["html"] }));
    app.use((req, res) => res.status(404).sendFile(path.join(FRONTEND, "404.html")));

    app.use(tratarErros);

    return app;
}

module.exports = { criarApp };
