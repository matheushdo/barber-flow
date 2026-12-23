// O SQLite do Durable Object e o do Node têm chamadas diferentes. Cada um entra
// aqui como um driver, e o resto do sistema só conhece `banco`.
//
// As consultas são síncronas: nenhum outro pedido é atendido entre duas delas
// quando não há `await` no meio.

let driver;

export function conectar(novoDriver) {
    driver = novoDriver;
}

const paraSqlite = (valor) => {
    if (typeof valor === "boolean") {
        return Number(valor);
    }
    return valor ?? null;
};

export const banco = {
    todos: (sql, ...valores) => driver.todos(sql, valores.map(paraSqlite)),
    um: (sql, ...valores) => driver.todos(sql, valores.map(paraSqlite))[0],
    executarScript: (sql) => driver.executarScript(sql),
    // Desfaz tudo se `tarefa` lançar um erro. `tarefa` não pode ser assíncrona.
    transacao: (tarefa) => driver.transacao(tarefa)
};

// tipo: "UNIQUE" ou "FOREIGN KEY"
export const violou = (erro, tipo) => String(erro?.message).includes(`${tipo} constraint failed`);
