const express = require("express");

const router = express.Router();

const agendamentosController = require("../controllers/agendamentosController");
const { autenticar, exigirAdmin } = require("../middleware/autenticacao");


// listar
router.get("/", autenticar, exigirAdmin, agendamentosController.listarAgendamentos);


// listar agendamentos por usuário
router.get(
    "/usuario/:usuario_id",
    autenticar,
    agendamentosController.listarAgendamentosPorUsuario
);


// criar agendamento
router.post("/", autenticar, agendamentosController.criarAgendamento);


// buscar por id
router.get("/:id", autenticar, agendamentosController.buscarAgendamentoPorId);


// editar
router.put("/:id", autenticar, exigirAdmin, agendamentosController.editarAgendamento);


// excluir
router.delete("/:id", autenticar, agendamentosController.excluirAgendamento);


// verificar horário
router.get(
    "/horario/:data/:horario",
    agendamentosController.verificarHorario
);


// agendamento realizado
router.put(
    "/:id/realizado",
    autenticar,
    exigirAdmin,
    agendamentosController.realizarAgendamento
);


module.exports = router;
