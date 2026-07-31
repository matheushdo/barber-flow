// ============================================================
// REDEFINIR SENHA
// ============================================================

const form =
    document.getElementById("formRedefinirSenha");


const mensagem =
    document.getElementById("mensagem");


// ============================================================
// FORMULÁRIO
// ============================================================

if (form) {

    form.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();


            // ==================================================
            // PEGAR DADOS
            // ==================================================

            const email =
                document
                    .getElementById("email")
                    .value
                    .trim();


            const codigo =
                document
                    .getElementById("codigo")
                    .value
                    .trim();


            const novaSenha =
                document
                    .getElementById("novaSenha")
                    .value;


            const confirmarSenha =
                document
                    .getElementById("confirmarSenha")
                    .value;


            // ==================================================
            // VALIDAR EMAIL
            // ==================================================

            if (!email) {

                mostrarFeedback(
                    "Email obrigatório",
                    "Digite seu email para continuar.",
                    false
                );

                return;

            }


            // ==================================================
            // VALIDAR CÓDIGO
            // ==================================================

            if (!/^\d{6}$/.test(codigo)) {

                mostrarFeedback(
                    "Código inválido",
                    "Digite um código válido de 6 dígitos.",
                    false
                );

                return;

            }


            // ==================================================
            // VALIDAR SENHA
            // ==================================================

            if (novaSenha.length < 6) {

                mostrarFeedback(
                    "Senha inválida",
                    "A senha deve ter pelo menos 6 caracteres.",
                    false
                );

                return;

            }


            // ==================================================
            // CONFIRMAR SENHA
            // ==================================================

            if (novaSenha !== confirmarSenha) {

                mostrarFeedback(
                    "Senhas diferentes",
                    "As senhas informadas não coincidem.",
                    false
                );

                return;

            }


            // ==================================================
            // MENSAGEM DE PROCESSAMENTO
            // ==================================================

            if (mensagem) {

                mensagem.textContent =
                    "Alterando senha...";

                mensagem.className =
                    "mensagem";

            }


            // ==================================================
            // ENVIAR PARA API
            // ==================================================

            try {

                const resposta =
                    await fetch(
                        "http://localhost:3000/usuarios/redefinir-senha",
                        {

                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json"

                            },

                            body: JSON.stringify({

                                email:
                                    email,

                                codigo:
                                    codigo,

                                novaSenha:
                                    novaSenha

                            })

                        }
                    );


                // ==================================================
                // LER RESPOSTA
                // ==================================================

                const dados =
                    await resposta.json();


                // ==================================================
                // ERRO DA API
                // ==================================================

                if (!resposta.ok) {

                    mostrarFeedback(
                        "Senha não alterada",
                        dados.erro ||
                        "Não foi possível alterar a senha.",
                        false
                    );

                    return;

                }


                // ==================================================
                // SUCESSO
                // ==================================================

                mostrarFeedback(
                    "Senha alterada!",
                    "Sua senha foi alterada com sucesso.",
                    true,
                    "login.html"
                );


            } catch (erro) {

                console.error(
                    "Erro ao redefinir senha:",
                    erro
                );


                // ==================================================
                // ERRO DE CONEXÃO
                // ==================================================

                mostrarFeedback(
                    "Erro de conexão",
                    "Não foi possível conectar ao servidor.",
                    false
                );

            }

        }
    );

}