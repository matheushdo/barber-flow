import assert from "node:assert/strict";
import { test } from "node:test";
import { servirArquivo } from "../services/arquivos.js";

const CACHE = "public, max-age=2592000, immutable";
const arquivos = {
    "/videos/poste.mp4": "0123456789",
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
const pedir = (caminho, headers = {}, method = "GET") =>
    servirArquivo(new Request(`https://site.test${caminho}`, { headers, method }), assets);

test("arquivo ausente responde 404 com a página própria e sem cache", async () => {
    const resposta = await pedir("/imagens/nao-existe.webp");
    assert.equal(resposta.status, 404);
    assert.equal(resposta.headers.get("Cache-Control"), "no-store");
    assert.equal(resposta.headers.get("ETag"), null);
    assert.equal(resposta.headers.get("X-Content-Type-Options"), "nosniff");
    assert.match(await resposta.text(), /foi cortada/);
});

test("arquivo inteiro mantém o cache e anuncia que aceita faixas", async () => {
    const resposta = await pedir("/videos/poste.mp4");
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("Cache-Control"), CACHE);
    assert.equal(resposta.headers.get("Accept-Ranges"), "bytes");
    assert.equal(await resposta.text(), "0123456789");
});

for (const [faixa, corpo, conteudo] of [
    ["bytes=0-1", "01", "bytes 0-1/10"],
    ["bytes=4-", "456789", "bytes 4-9/10"],
    ["bytes=-3", "789", "bytes 7-9/10"],
    ["bytes=8-50", "89", "bytes 8-9/10"]
]) {
    test(`vídeo atende à faixa ${faixa}`, async () => {
        const resposta = await pedir("/videos/poste.mp4", { Range: faixa });
        assert.equal(resposta.status, 206);
        assert.equal(resposta.headers.get("Content-Range"), conteudo);
        assert.equal(resposta.headers.get("Content-Length"), String(corpo.length));
        assert.equal(await resposta.text(), corpo);
    });
}

test("faixa fora do arquivo responde 416", async () => {
    const resposta = await pedir("/videos/poste.mp4", { Range: "bytes=10-" });
    assert.equal(resposta.status, 416);
    assert.equal(resposta.headers.get("Content-Range"), "bytes */10");
});

test("faixa que não dá para entender devolve o arquivo inteiro", async () => {
    for (const faixa of ["bytes=-", "bytes=5-2", "bytes=0-1,4-5"]) {
        assert.equal((await pedir("/videos/poste.mp4", { Range: faixa })).status, 200);
    }
});
