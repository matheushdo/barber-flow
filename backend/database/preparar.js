import { ambiente } from "../config/ambiente.js";
import { gerarHash } from "../services/senhas.js";
import { paraBusca } from "../services/textos.js";
import { banco } from "./conexao.js";
import { criarDemonstracao } from "./demonstracao.js";
import { migrar } from "./migrar.js";

const SERVICOS = [
    ["Só máquina", 25, 15, 0], ["Corte degradê navalhado", 40, 30, 0], ["Barba", 40, 15, 0],
    ["Cabelo na máquina e barba", 60, 30, 0], ["Platinado/Nevou", 250, 120, 0],
    ["Cabelo mensal", 80, 30, 1], ["Cabelo e barba mensal", 165, 30, 1]
];

const HORARIOS = [1, 2, 3, 4, 5]
    .flatMap((dia) => [[dia, "09:00", "11:45"], [dia, "13:30", "19:15"]])
    .concat([[6, "08:00", "14:00"]]);

const vazia = (tabela) => !banco.um(`SELECT 1 FROM ${tabela} LIMIT 1`);

// Só no banco recém-criado: a equipe pode depois apagar qualquer um destes dados.
function semear() {
    banco.transacao(() => {
        for (const servico of SERVICOS) {
            banco.todos("INSERT INTO servicos (nome, preco, duracao, mensal) VALUES (?, ?, ?, ?)", ...servico);
        }
        for (const horario of HORARIOS) {
            banco.todos(
                "INSERT INTO horarios_funcionamento (dia_semana, hora_inicio, hora_fim) VALUES (?, ?, ?)",
                ...horario
            );
        }
    });

    if (ambiente.demonstracao) {
        criarDemonstracao();
    }
}

// O primeiro administrador vem de ADMIN_EMAIL e ADMIN_SENHA. Depois que existe
// algum, mudar essas variáveis não altera conta nenhuma.
async function criarPrimeiroAdmin() {
    const { email, senha } = ambiente.admin;

    if (!email || !senha || banco.um("SELECT 1 FROM usuarios WHERE tipo = 'admin' LIMIT 1")) {
        return;
    }

    const hash = await gerarHash(senha);
    banco.todos(
        "INSERT INTO usuarios (nome, nome_busca, email, senha, tipo) VALUES (?, ?, ?, ?, 'admin')",
        "Administrador", paraBusca("Administrador"), email.trim().toLowerCase(), hash
    );
}

export async function preparar() {
    migrar();

    if (vazia("servicos") && vazia("horarios_funcionamento") && vazia("usuarios")) {
        semear();
    }

    await criarPrimeiroAdmin();
}
