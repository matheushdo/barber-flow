const express = require("express");

const router = express.Router();

const usuariosController =
require("../controllers/usuariosController");


router.post("/", usuariosController.criarUsuario);

router.post("/login", usuariosController.login);

router.post(
    "/esqueci-senha",
    usuariosController.esqueciSenha
);


router.post(
    "/redefinir-senha",
    usuariosController.redefinirSenha
);


module.exports = router;