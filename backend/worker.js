import { DurableObject } from "cloudflare:workers";
import { handleAsNodeRequest } from "cloudflare:node";
import { criarApp } from "./app.js";
import { conectar } from "./database/conexao.js";
import { preparar } from "./database/preparar.js";
import { servirArquivo } from "./services/arquivos.js";

// Não é uma porta de rede: só identifica o servidor para handleAsNodeRequest.
const PORTA = 3000;

criarApp().listen(PORTA);

// A API inteira roda dentro de um único objeto, ao lado do banco. Isso dá
// transações de verdade para a agenda e tempo de CPU para o hash das senhas,
// que não cabe nos 10 ms de um Worker comum no plano gratuito.
export class Barbearia extends DurableObject {
    constructor(ctx, env) {
        super(ctx, env);

        const { sql } = ctx.storage;
        conectar({
            todos: (consulta, valores) => sql.exec(consulta, ...valores).toArray(),
            executarScript: (script) => { sql.exec(script).toArray(); },
            transacao: (tarefa) => ctx.storage.transactionSync(tarefa)
        });

        ctx.blockConcurrencyWhile(preparar);
    }

    fetch(request) {
        return handleAsNodeRequest(PORTA, request);
    }
}

export default {
    fetch(request, env, ctx) {
        if (!new URL(request.url).pathname.startsWith("/api/")) {
            return servirArquivo(request, env.ASSETS);
        }

        const objetos = ctx.exports.Barbearia;
        return objetos.get(objetos.idFromName("principal"), { locationHint: "sam" }).fetch(request);
    }
};
