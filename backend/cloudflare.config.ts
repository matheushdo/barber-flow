import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
    worker: {
        name: "barberflow",
        entrypoint: "./worker.js",
        compatibilityDate: "2026-12-17",
        compatibilityFlags: ["nodejs_compat"],
        workersDev: true,
        assets: {
            // A página 404 e os vídeos saem de services/arquivos.js.
            notFoundHandling: "none",
            runWorkerFirst: ["/api/*", "/videos/*"]
        },
        env: {
            ASSETS: bindings.assets(),
            JWT_SECRET: bindings.secret(),
            ADMIN_LOGIN: bindings.secret(),
            ADMIN_SENHA: bindings.secret(),
            // Preenche um banco novo com clientes fictícios. Retire antes de usar de verdade.
            DADOS_DEMO: bindings.text("sim")
            // Para ligar a troca de senha por e-mail, declare também:
            // EMAIL_USER: bindings.secret(),
            // EMAIL_PASS: bindings.secret()
        },
        exports: {
            Barbearia: exports.durableObject({ storage: "sqlite" })
        },
        observability: {
            enabled: true,
            traces: { enabled: true }
        }
    }
});
