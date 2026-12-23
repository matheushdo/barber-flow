import { DatabaseSync } from "node:sqlite";

export function abrirSqlite() {
    const sqlite = new DatabaseSync(":memory:");

    return {
        todos: (sql, valores) => sqlite.prepare(sql).all(...valores),
        executarScript: (sql) => sqlite.exec(sql),
        transacao: (tarefa) => {
            sqlite.exec("BEGIN");
            try {
                const resultado = tarefa();
                sqlite.exec("COMMIT");
                return resultado;
            } catch (erro) {
                sqlite.exec("ROLLBACK");
                throw erro;
            }
        }
    };
}
