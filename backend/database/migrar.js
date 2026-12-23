import { banco } from "./conexao.js";
import { migracoes } from "./migracoes.js";

export function migrar() {
    banco.executarScript("CREATE TABLE IF NOT EXISTS migracoes (nome TEXT PRIMARY KEY)");

    const aplicadas = new Set(banco.todos("SELECT nome FROM migracoes").map((linha) => linha.nome));

    for (const { nome, sql } of migracoes.filter((item) => !aplicadas.has(item.nome))) {
        banco.transacao(() => {
            banco.executarScript(sql);
            banco.todos("INSERT INTO migracoes (nome) VALUES (?)", nome);
        });
    }
}
