// Os arquivos do site são servidos direto pelo Cloudflare. Passam por aqui só os
// vídeos e o que não existe.

export async function servirArquivo(pedido, assets) {
    const resposta = await assets.fetch(pedido);

    if (resposta.status === 404) return naoEncontrado(pedido, assets);
    if (resposta.status !== 200) return resposta;
    return servirFaixa(pedido, resposta);
}

// As regras de cache de _headers valem até para erros. Sem isto, um arquivo pedido
// durante uma publicação ficaria "ausente" no navegador por 30 dias.
async function naoEncontrado(pedido, assets) {
    const pagina = await assets.fetch(new Request(new URL("/404", pedido.url)));
    const headers = new Headers(pagina.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("ETag");
    return new Response(pagina.body, { status: 404, headers });
}

// O Safari só toca vídeo de quem responde a pedidos por faixa de bytes.
async function servirFaixa(pedido, resposta) {
    const headers = new Headers(resposta.headers);
    headers.set("Accept-Ranges", "bytes");

    const faixa = /^bytes=(\d*)-(\d*)$/.exec(pedido.headers.get("Range") ?? "");
    const [, de, ate] = faixa ?? [];
    const inteiro = () => new Response(resposta.body, { status: 200, headers });
    if (pedido.method !== "GET" || (!de && !ate) || (de && ate && Number(de) > Number(ate))) return inteiro();

    const bytes = await resposta.arrayBuffer();
    const total = bytes.byteLength;
    const inicio = de ? Number(de) : Math.max(0, total - Number(ate));
    const fim = de && ate ? Math.min(Number(ate), total - 1) : total - 1;

    if (inicio > fim) {
        headers.delete("Content-Length");
        headers.set("Content-Range", `bytes */${total}`);
        return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${inicio}-${fim}/${total}`);
    headers.set("Content-Length", String(fim - inicio + 1));
    return new Response(bytes.slice(inicio, fim + 1), { status: 206, headers });
}
