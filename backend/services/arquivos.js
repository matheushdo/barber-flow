// Os arquivos do site são servidos direto pelo Cloudflare. Só passa por aqui o que não existe.
//
// As regras de cache de _headers valem até para erros. Sem isto, um arquivo pedido
// durante uma publicação ficaria "ausente" no navegador por 30 dias.
export async function servirArquivo(pedido, assets) {
    const resposta = await assets.fetch(pedido);
    if (resposta.status !== 404) return resposta;

    const pagina = await assets.fetch(new Request(new URL("/404", pedido.url)));
    const headers = new Headers(pagina.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("ETag");
    return new Response(pagina.body, { status: 404, headers });
}
