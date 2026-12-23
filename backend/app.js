import express from "express";
import helmet from "helmet";
import { rotaNaoEncontrada, tratarErros } from "./middleware/erros.js";
import { criarRotas } from "./routes/index.js";

// Só a API passa por aqui. O site é entregue direto pelo Cloudflare, com os
// cabeçalhos de frontend/_headers.
export function criarApp() {
    const app = express();

    app.use(helmet());
    app.use((req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });
    app.use("/api", express.json({ limit: "20kb" }), criarRotas());
    app.use(rotaNaoEncontrada);
    app.use(tratarErros);

    return app;
}
