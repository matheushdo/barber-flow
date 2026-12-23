import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

// O site não tem etapa de build: a pasta frontend é publicada como está.
export default defineConfig({
    publicDir: "../frontend",
    plugins: [cloudflare()]
});
