const express = require("express");
const router = express.Router();

const servicosController = require("../controllers/servicosController");
const { autenticar, exigirAdmin } = require("../middleware/autenticacao");

router.get("/", servicosController.listarServicos);

router.get("/:id", servicosController.buscarServico);

router.post("/", autenticar, exigirAdmin, servicosController.criarServico);

router.put("/:id", autenticar, exigirAdmin, servicosController.atualizarServico);

router.delete("/:id", autenticar, exigirAdmin, servicosController.deletarServico);

module.exports = router;
