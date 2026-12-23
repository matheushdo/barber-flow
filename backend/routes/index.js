import express from "express";
import { autenticar, exigirAdmin } from "../middleware/autenticacao.js";
import { criarLimites } from "../middleware/limites.js";
import { validar, z, campos } from "../middleware/validar.js";
import * as agenda from "../controllers/agendaController.js";
import * as agendamentos from "../controllers/agendamentosController.js";
import * as clientes from "../controllers/clientesController.js";
import * as painel from "../controllers/painelController.js";
import * as servicos from "../controllers/servicosController.js";
import * as usuarios from "../controllers/usuariosController.js";

const porId = z.object({ id: campos.id() });

const textoOpcional = (limite) => z.string()
    .trim()
    .max(limite, { error: `Use até ${limite} caracteres.` })
    .nullish()
    .transform((valor) => valor || null);

const servico = z.object({
    nome: campos.nome,
    descricao: textoOpcional(160),
    preco: z.number({ error: "Informe o preço." })
        .positive({ error: "O preço precisa ser maior que zero." })
        .max(99999, { error: "Preço alto demais." }),
    duracao: z.number({ error: "Informe a duração." })
        .int({ error: "Duração inválida." })
        .min(5, { error: "A duração mínima é de 5 minutos." })
        .max(480, { error: "A duração máxima é de 8 horas." }),
    mensal: z.boolean().default(false),
    ativo: z.boolean().default(true)
});

const cliente = z.object({ nome: campos.nome, telefone: campos.telefone });

const periodo = z.object({ inicio: campos.horario, fim: campos.horario })
    .refine(({ inicio, fim }) => inicio < fim, { error: "O fechamento precisa ser depois da abertura." });

const bloqueio = z.object({
    tipo: z.enum(["Férias", "Feriado", "Curso", "Manutenção", "Outro"], { error: "Tipo inválido." }),
    data_inicio: campos.data,
    data_fim: campos.data,
    dia_inteiro: z.boolean().default(true),
    hora_inicio: campos.horario.nullish(),
    hora_fim: campos.horario.nullish(),
    motivo: textoOpcional(255)
})
    .refine((item) => item.data_inicio <= item.data_fim, {
        error: "A data final precisa ser igual ou posterior à inicial."
    })
    .refine((item) => item.dia_inteiro
        || (item.hora_inicio && item.hora_fim && item.hora_inicio < item.hora_fim), {
        error: "Informe o início e o fim do bloqueio."
    });

const intervaloDeDatas = z.object({ de: campos.data, ate: campos.data })
    .refine(({ de, ate }) => de <= ate && (new Date(ate) - new Date(de)) / 86400000 <= 45, {
        error: "Consulte no máximo 45 dias por vez."
    });

export function criarRotas() {
    const rotas = express.Router();
    const limites = criarLimites();
    const admin = [autenticar, exigirAdmin];

    rotas.use(limites.geral);

    // Conta
    rotas.post("/usuarios", limites.cadastro, validar({
        body: z.object({
            nome: campos.nome,
            email: campos.email,
            telefone: campos.telefone,
            senha: campos.senha
        })
    }), usuarios.criar);
    rotas.post("/usuarios/entrar", limites.login, validar({
        body: z.object({
            login: z.string({ error: "Informe o e-mail ou usuário." })
                .trim()
                .toLowerCase()
                .min(1, { error: "Informe o e-mail ou usuário." })
                .max(100, { error: "Login inválido." }),
            senha: z.string({ error: "Informe a senha." }).min(1, { error: "Informe a senha." })
        })
    }), usuarios.entrar);
    rotas.post("/usuarios/sair", usuarios.sair);
    rotas.get("/usuarios/eu", usuarios.eu);
    rotas.post("/usuarios/esqueci-senha", limites.recuperacao, validar({
        body: z.object({ email: campos.email })
    }), usuarios.esqueciSenha);
    rotas.post("/usuarios/redefinir-senha", limites.recuperacao, validar({
        body: z.object({
            email: campos.email,
            codigo: z.string({ error: "Informe o código." })
                .trim()
                .regex(/^\d{6}$/, { error: "O código tem 6 números." }),
            senha: campos.senha
        })
    }), usuarios.redefinirSenha);

    // Serviços
    rotas.get("/servicos", servicos.listar);
    rotas.get("/servicos/todos", admin, servicos.listarTodos);
    rotas.post("/servicos", admin, validar({ body: servico }), servicos.criar);
    rotas.put("/servicos/:id", admin, validar({ params: porId, body: servico }), servicos.atualizar);
    rotas.delete("/servicos/:id", admin, validar({ params: porId }), servicos.excluir);

    // Agenda
    rotas.get("/agenda/funcionamento", agenda.listarFuncionamento);
    rotas.put("/agenda/funcionamento/:dia", admin, validar({
        params: z.object({ dia: z.coerce.number().int().min(0).max(6) }),
        body: z.object({
            periodos: z.array(periodo, { error: "Informe os períodos." })
                .max(4, { error: "Use até 4 períodos por dia." })
        })
    }), agenda.salvarFuncionamento);
    rotas.get("/agenda/disponiveis", validar({
        query: z.object({ mes: campos.mes, servico: campos.id("Serviço") })
    }), agenda.listarDisponiveis);
    rotas.get("/agenda/proximo-livre", agenda.proximoLivre);
    rotas.get("/agenda/bloqueios", admin, validar({
        query: z.object({ de: campos.data.optional() })
    }), agenda.listarBloqueios);
    rotas.post("/agenda/bloqueios", admin, validar({ body: bloqueio }), agenda.criarBloqueio);
    rotas.delete("/agenda/bloqueios/:id", admin, validar({ params: porId }), agenda.excluirBloqueio);

    // Agendamentos
    rotas.get("/agendamentos", admin, validar({ query: intervaloDeDatas }), agendamentos.listar);
    rotas.get("/agendamentos/meus", autenticar, agendamentos.listarMeus);
    rotas.post("/agendamentos", autenticar, validar({
        body: z.object({
            servico_id: campos.id("Serviço"),
            data: campos.data,
            horario: campos.horario,
            usuario_id: campos.id("Cliente").optional()
        })
    }), agendamentos.criar);
    rotas.get("/agendamentos/:id/disponiveis", autenticar, validar({
        params: porId,
        query: z.object({ mes: campos.mes })
    }), agendamentos.listarOpcoes);
    rotas.put("/agendamentos/:id/horario", autenticar, validar({
        params: porId,
        body: z.object({ data: campos.data, horario: campos.horario })
    }), agendamentos.remarcar);
    rotas.post("/agendamentos/:id/cancelar", autenticar, validar({ params: porId }), agendamentos.cancelar);
    rotas.put("/agendamentos/:id/status", admin, validar({
        params: porId,
        body: z.object({
            status: z.enum(["confirmado", "realizado", "cancelado"], { error: "Status inválido." })
        })
    }), agendamentos.mudarStatus);

    // Clientes
    rotas.get("/clientes", admin, validar({
        query: z.object({ busca: z.string().trim().max(100).default("") })
    }), clientes.listar);
    rotas.post("/clientes", admin, validar({ body: cliente }), clientes.criar);
    rotas.put("/clientes/:id", admin, validar({ params: porId, body: cliente }), clientes.atualizar);
    rotas.delete("/clientes/:id", admin, validar({ params: porId }), clientes.excluir);

    // Resultados
    rotas.get("/painel/resumo", admin, validar({ query: z.object({ mes: campos.mes }) }), painel.resumo);

    return rotas;
}

