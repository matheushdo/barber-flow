const express = require("express");
const router = express.Router();

const agendaController = require("../controllers/agendaController");
const { autenticar, exigirAdmin } = require("../middleware/autenticacao");

// Horários
router.get("/horarios", autenticar, exigirAdmin, agendaController.listarHorarios);
router.put("/horarios/:id", autenticar, exigirAdmin, agendaController.editarHorario);

// Bloqueios
router.get("/bloqueios", autenticar, exigirAdmin, agendaController.listarBloqueios);
router.post("/bloqueios", autenticar, exigirAdmin, agendaController.criarBloqueio);
router.put("/bloqueios/:id", autenticar, exigirAdmin, agendaController.editarBloqueio);
router.delete("/bloqueios/:id", autenticar, exigirAdmin, agendaController.excluirBloqueio);

// Disponibilidade
router.get("/disponiveis", agendaController.listarHorariosDisponiveis);

module.exports = router;
