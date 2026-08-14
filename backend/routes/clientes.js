const express = require("express");
const router = express.Router();

const clientesController = require("../controllers/clientesController");
const { autenticar, exigirAdmin } = require("../middleware/autenticacao");

router.use(autenticar, exigirAdmin);

router.get("/", clientesController.listarClientes);

router.post("/", clientesController.criarCliente);

router.get("/:id", clientesController.buscarClientePorId);

router.put("/:id", clientesController.editarCliente);

router.delete("/:id", clientesController.excluirCliente);

module.exports = router;
