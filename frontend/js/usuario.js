const API = "http://localhost:3000";


// ============================================================
// FEEDBACK
// ============================================================

function mostrarFeedback(
    titulo,
    mensagem,
    sucesso = true,
    redirecionar = null
) {

    let feedback =
        document.getElementById("feedback");


    // Cria automaticamente caso não exista
    if (!feedback) {

        feedback =
            document.createElement("div");

        feedback.id = "feedback";

        document.body.appendChild(feedback);

    }


    feedback.innerHTML = `
        <strong>${titulo}</strong>
        <span>${mensagem}</span>
    `;


    feedback.className =
        sucesso
            ? "feedback sucesso"
            : "feedback erro";


    feedback.style.display = "flex";


    // Redirecionamento
    if (redirecionar) {

        setTimeout(() => {

            window.location.href =
                redirecionar;

        }, 2500);

    }

}


// ============================================================
// CADASTRO
// ============================================================

const cadastro =
    document.getElementById("formCadastro");


if (cadastro) {

    cadastro.addEventListener(
        "submit",
        async function (e) {

            e.preventDefault();


            console.log(
                "BOTÃO CRIAR CONTA CLICADO"
            );


            const nome =
                document
                    .getElementById("nome")
                    .value
                    .trim();


            const email =
                document
                    .getElementById("email")
                    .value
                    .trim();


            const telefone =
                document
                    .getElementById("telefone")
                    .value
                    .trim();


            const senha =
                document
                    .getElementById("senha")
                    .value;


            console.log(
                "Dados:",
                {
                    nome,
                    email,
                    telefone
                }
            );


            // ====================================================
            // VALIDAÇÕES
            // ====================================================

            if (!nome || !email || !senha) {

                mostrarFeedback(
                    "Campos obrigatórios",
                    "Preencha todos os campos obrigatórios.",
                    false
                );

                return;

            }


            if (senha.length < 6) {

                mostrarFeedback(
                    "Senha inválida",
                    "A senha deve ter pelo menos 6 caracteres.",
                    false
                );

                return;

            }


            const usuario = {

                nome: nome,

                email: email,

                telefone: telefone,

                senha: senha

            };


            console.log(
                "Enviando cadastro:",
                usuario
            );


            // ====================================================
            // BOTÃO
            // ====================================================

            const botao =
                cadastro.querySelector(
                    "button[type='submit']"
                );


            if (botao) {

                botao.disabled = true;

                botao.textContent =
                    "Criando conta...";

            }


            // ====================================================
            // API
            // ====================================================

            try {

                const resposta =
                    await fetch(
                        `${API}/usuarios`,
                        {

                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json"

                            },

                            body:
                                JSON.stringify(
                                    usuario
                                )

                        }
                    );


                console.log(
                    "Status da API:",
                    resposta.status
                );


                const resultado =
                    await resposta.json();


                console.log(
                    "Resposta da API:",
                    resultado
                );


                // =================================================
                // EMAIL JÁ CADASTRADO
                // =================================================

                if (
                    resposta.status ===
                    409
                ) {

                    mostrarFeedback(
                        "Email já cadastrado",
                        resultado.erro ||
                        "Este email já está cadastrado.",
                        false
                    );

                    return;

                }


                // =================================================
                // OUTRO ERRO
                // =================================================

                if (!resposta.ok) {

                    mostrarFeedback(
                        "Não foi possível criar a conta",
                        resultado.erro ||
                        "Ocorreu um erro ao criar sua conta.",
                        false
                    );

                    return;

                }


                // =================================================
                // SUCESSO
                // =================================================

                mostrarFeedback(
                    "Conta criada!",
                    "Sua conta foi criada com sucesso. Você será direcionado para o login.",
                    true,
                    "login.html"
                );

            }


            catch (erro) {

                console.error(
                    "ERRO NO CADASTRO:",
                    erro
                );


                mostrarFeedback(
                    "Erro de conexão",
                    "Não foi possível conectar com o servidor.",
                    false
                );

            }


            finally {

                if (botao) {

                    botao.disabled = false;

                    botao.textContent =
                        "Criar conta";

                }

            }

        }
    );

}


// ============================================================
// LOGIN
// ============================================================

const login =
    document.getElementById("formLogin");


if (login) {

    login.addEventListener(
        "submit",
        async function (e) {

            e.preventDefault();


            console.log(
                "BOTÃO ENTRAR CLICADO"
            );


            const email =
                document
                    .getElementById("emailLogin")
                    .value
                    .trim();


            const senha =
                document
                    .getElementById("senhaLogin")
                    .value;


            // =================================================
            // VALIDAÇÃO
            // =================================================

            if (!email || !senha) {

                mostrarFeedback(
                    "Campos obrigatórios",
                    "Informe seu email e senha.",
                    false
                );

                return;

            }


            const dados = {

                email: email,

                senha: senha

            };


            // =================================================
            // BOTÃO
            // =================================================

            const botao =
                login.querySelector(
                    "button[type='submit']"
                );


            if (botao) {

                botao.disabled = true;

                botao.textContent =
                    "Entrando...";

            }


            // =================================================
            // API
            // =================================================

            try {

                const resposta =
                    await fetch(
                        `${API}/usuarios/login`,
                        {

                            method: "POST",

                            headers: {

                                "Content-Type":
                                    "application/json"

                            },

                            body:
                                JSON.stringify(
                                    dados
                                )

                        }
                    );


                console.log(
                    "Status login:",
                    resposta.status
                );


                const resultado =
                    await resposta.json();


                console.log(
                    "Resposta login:",
                    resultado
                );


                // =================================================
                // LOGIN INVÁLIDO
                // =================================================

                if (!resposta.ok) {

                    mostrarFeedback(
                        "Login inválido",
                        resultado.erro ||
                        "Email ou senha incorretos.",
                        false
                    );

                    return;

                }


                // =================================================
                // SALVAR USUÁRIO
                // =================================================

                localStorage.setItem(
                    "usuario",
                    JSON.stringify(
                        resultado.usuario
                    )
                );

                localStorage.setItem(
                    "token",
                    resultado.token
                );


                // =================================================
                // ADMIN
                // =================================================

                if (
                    resultado.usuario.tipo ===
                    "admin"
                ) {

                    mostrarFeedback(
                        "Login realizado!",
                        "Bem-vindo ao painel administrativo.",
                        true
                    );


                    setTimeout(() => {

                        window.location.href =
                            "admin/admin.html";

                    }, 1200);


                    return;

                }


                // =================================================
                // CLIENTE
                // =================================================

                mostrarFeedback(
                    "Login realizado!",
                    `Bem-vindo, ${resultado.usuario.nome}!`,
                    true
                );


                setTimeout(() => {

                    window.location.href =
                        "index.html";

                }, 1200);

            }


            catch (erro) {

                console.error(
                    "ERRO NO LOGIN:",
                    erro
                );


                mostrarFeedback(
                    "Erro de conexão",
                    "Não foi possível conectar com o servidor.",
                    false
                );

            }


            finally {

                if (botao) {

                    botao.disabled = false;

                    botao.textContent =
                        "Entrar";

                }

            }

        }
    );

}
