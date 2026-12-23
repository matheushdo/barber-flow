import assert from "node:assert/strict";
import { test } from "node:test";
import { servirArquivo } from "../services/arquivos.js";

const CACHE = "public, max-age=2592000, immutable";
const arquivos = {
    "/js/topo.js": "0123456789",
    "/404": "<h1>Esta página foi cortada.</h1>"
};
const assets = {
    fetch: async (pedido) => {
        const { pathname } = new URL(pedido.url ?? pedido);
        const corpo = arquivos[pathname];
        return new Response(corpo ?? null, {
            status: corpo ? 200 : 404,
            headers: { "Cache-Control": CACHE, "X-Content-Type-Options": "nosniff", ETag: '"a"' }
        });
    }
};
const pedir = (caminho) => servirArquivo(new Request(`https://site.test${caminho}`), assets);

test("arquivo ausente responde 404 com a página própria e sem cache", async () => {
    const resposta = await pedir("/imagens/nao-existe.webp");
    assert.equal(resposta.status, 404);
    assert.equal(resposta.headers.get("Cache-Control"), "no-store");
    assert.equal(resposta.headers.get("ETag"), null);
    assert.equal(resposta.headers.get("X-Content-Type-Options"), "nosniff");
    assert.match(await resposta.text(), /foi cortada/);
});

test("arquivo que existe passa sem mudança", async () => {
    const resposta = await pedir("/js/topo.js");
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("Cache-Control"), CACHE);
    assert.equal(await resposta.text(), "0123456789");
});
