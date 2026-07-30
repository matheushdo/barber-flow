const form =
    document.getElementById("formRedefinirSenha");


const mensagem =
    document.getElementById("mensagem");


form.addEventListener("submit", async function (event) {

    event.preventDefault();


    const email =
        document.getElementById("email").value.trim();


    const codigo =
        document.getElementById("codigo").value.trim();


    const novaSenha =
        document.getElementById("novaSenha").value;


    const confirmarSenha =
        document.getElementById("confirmarSenha").value;



    // Verifica se as senhas são iguais

    if (novaSenha !== confirmarSenha) {

        mensagem.textContent =
            "As senhas não coincidem.";

        mensagem.className =
            "mensagem erro";

        return;

    }



    // Verifica tamanho da senha

    if (novaSenha.length < 6) {

        mensagem.textContent =
            "A senha deve ter pelo menos 6 caracteres.";

        mensagem.className =
            "mensagem erro";

        return;

    }



    // Verifica código

    if (!/^\d{6}$/.test(codigo)) {

        mensagem.textContent =
            "Digite um código válido de 6 dígitos.";

        mensagem.className =
            "mensagem erro";

        return;

    }



    mensagem.textContent =
        "Alterando senha...";

    mensagem.className =
        "mensagem";



    try {

        const resposta = await fetch(
            "http://localhost:3000/usuarios/redefinir-senha",
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    email: email,

                    codigo: codigo,

                    novaSenha: novaSenha

                })

            }
        );


        const dados =
            await resposta.json();



        if (!resposta.ok) {

            mensagem.textContent =
                dados.erro ||
                "Não foi possível alterar a senha.";

            mensagem.className =
                "mensagem erro";

            return;

        }



        mensagem.textContent =
            "Senha alterada com sucesso!";

        mensagem.className =
            "mensagem sucesso";



        setTimeout(() => {

            window.location.href =
                "login.html";

        }, 2000);



    } catch (erro) {

        console.error(erro);


        mensagem.textContent =
            "Erro ao conectar com o servidor.";

        mensagem.className =
            "mensagem erro";

    }

});