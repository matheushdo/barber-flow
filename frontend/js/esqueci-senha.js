const form = document.getElementById("formRecuperarSenha");
const mensagem = document.getElementById("mensagem");


form.addEventListener("submit", async function (event) {

    event.preventDefault();


    const email = document.getElementById("emailRecuperacao").value.trim();


    if (!email) {

        mensagem.textContent = "Digite seu email.";
        mensagem.className = "mensagem erro";

        return;

    }


    mensagem.textContent = "Processando...";
    mensagem.className = "mensagem";


});