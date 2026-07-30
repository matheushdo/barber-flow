const conexao = require("../database/conexao");
const crypto = require("crypto");
const transporter = require("../config/email");


// Criar usuário

exports.criarUsuario = (req, res) => {


    const {
        nome,
        email,
        senha,
        telefone
    } = req.body;



    if (!nome || !email || !senha) {

        return res.status(400).json({
            erro: "Nome, email e senha são obrigatórios"
        });

    }



    const sql = `

        INSERT INTO usuarios
        (nome, email, senha, telefone)

        VALUES (?, ?, ?, ?)

    `;



    conexao.query(
        sql,
        [nome, email, senha, telefone],
        (erro, resultado) => {


            if (erro) {

                console.log(erro);


                return res.status(500).json({
                    erro: "Erro ao criar usuário"
                });

            }



            res.json({

                mensagem:
                    "Usuário criado com sucesso!",

                id:
                    resultado.insertId

            });


        }
    );


};





// Login

exports.login = (req, res) => {


    const {
        email,
        senha
    } = req.body;



    if (!email || !senha) {

        return res.status(400).json({

            erro:
                "Email e senha são obrigatórios"

        });

    }



    const sql = `

        SELECT *
        FROM usuarios

        WHERE email = ?
        AND senha = ?

    `;



    conexao.query(
        sql,
        [email, senha],
        (erro, resultado) => {


            if (erro) {

                console.log(erro);

                return res.status(500).json({

                    erro:
                        "Erro ao realizar login"

                });

            }



            if (resultado.length === 0) {

                return res.status(401).json({

                    erro:
                        "Email ou senha incorretos"

                });

            }



            const usuario = resultado[0];


            res.json({

                mensagem:
                    "Login realizado com sucesso!",


                usuario: {

                    id: usuario.id,

                    nome: usuario.nome,

                    tipo: usuario.tipo

                }


            });


        }
    );


};

// ================= RECUPERAÇÃO DE SENHA =================

exports.esqueciSenha = (req, res) => {

    const { email } = req.body;


    if (!email) {

        return res.status(400).json({
            erro: "Email é obrigatório"
        });

    }


    const sqlUsuario = `
        SELECT id, email
        FROM usuarios
        WHERE email = ?
    `;


    conexao.query(
        sqlUsuario,
        [email],
        (erro, resultado) => {

            if (erro) {

                console.log(erro);

                return res.status(500).json({
                    erro: "Erro ao solicitar recuperação"
                });

            }


            if (resultado.length === 0) {

                return res.status(404).json({
                    erro: "Email não encontrado"
                });

            }


            const usuario = resultado[0];


            // Gera código aleatório de 6 dígitos

            const codigo = Math.floor(
                100000 + Math.random() * 900000
            ).toString();


            // Código válido por 15 minutos

            const expiracao = new Date(
                Date.now() + 15 * 60 * 1000
            );


            // Remove códigos anteriores desse usuário

            const sqlExcluir = `
                DELETE FROM recuperacao_senha
                WHERE usuario_id = ?
            `;


            conexao.query(
                sqlExcluir,
                [usuario.id],
                (erro) => {

                    if (erro) {

                        console.log(erro);

                        return res.status(500).json({
                            erro: "Erro ao preparar recuperação"
                        });

                    }


                    // Cria novo código

                    const sqlToken = `
                        INSERT INTO recuperacao_senha
                        (usuario_id, token, expiracao, tentativas)

                        VALUES (?, ?, ?, 0)
                    `;


                    conexao.query(
                        sqlToken,
                        [
                            usuario.id,
                            codigo,
                            expiracao
                        ],
                        (erro) => {

                            if (erro) {

                                console.log(erro);

                                return res.status(500).json({
                                    erro: "Erro ao gerar código"
                                });

                            }


                            // Configuração do email

                            const mailOptions = {

                                from:
                                `"Barber Flow" <${process.env.EMAIL_USER}>`,

                                to: usuario.email,

                                subject:
                                "Código para recuperação de senha - Barber Flow",

                                html: `

                                    <div style="
                                        font-family: Arial, sans-serif;
                                        max-width: 500px;
                                        margin: auto;
                                        padding: 30px;
                                        background: #111827;
                                        color: white;
                                        border-radius: 12px;
                                    ">

                                        <h1 style="text-align: center;">
                                            Barber
                                            <span style="color: #22d3ee;">
                                                Flow
                                            </span>
                                        </h1>


                                        <p>
                                            Você solicitou a recuperação
                                            da sua senha.
                                        </p>


                                        <p>
                                            Seu código de recuperação é:
                                        </p>


                                        <div style="
                                            text-align: center;
                                            font-size: 32px;
                                            font-weight: bold;
                                            letter-spacing: 8px;
                                            padding: 20px;
                                            color: #22d3ee;
                                        ">

                                            ${codigo}

                                        </div>


                                        <p>
                                            Este código é válido por
                                            <strong>
                                                15 minutos
                                            </strong>.
                                        </p>


                                        <p>
                                            Se você não solicitou essa
                                            recuperação, ignore este email.
                                        </p>


                                        <hr>


                                        <p style="
                                            text-align: center;
                                            color: #888;
                                        ">

                                            Barber Flow

                                        </p>

                                    </div>

                                `

                            };


                            // Envia o email

                            transporter.sendMail(
                                mailOptions,
                                (erro) => {

                                    if (erro) {

                                        console.log(erro);

                                        return res.status(500).json({
                                            erro:
                                            "Não foi possível enviar o email"
                                        });

                                    }


                                    res.json({

                                        mensagem:
                                        "Código de recuperação enviado para seu email."

                                    });

                                }
                            );

                        }
                    );

                }
            );

        }
    );

};



// ================= REDEFINIR SENHA =================

exports.redefinirSenha = (req, res) => {

    const {
        email,
        codigo,
        novaSenha
    } = req.body;


    if (!email || !codigo || !novaSenha) {

        return res.status(400).json({
            erro:
            "Email, código e nova senha são obrigatórios"
        });

    }


    if (novaSenha.length < 6) {

        return res.status(400).json({
            erro:
            "A senha deve ter pelo menos 6 caracteres"
        });

    }


    const sqlRecuperacao = `
        SELECT
            recuperacao_senha.*,
            usuarios.email

        FROM recuperacao_senha

        INNER JOIN usuarios
        ON usuarios.id = recuperacao_senha.usuario_id

        WHERE usuarios.email = ?

        AND recuperacao_senha.expiracao > NOW()

        LIMIT 1
    `;


    conexao.query(
        sqlRecuperacao,
        [email],
        (erro, resultado) => {

            if (erro) {

                console.log(erro);

                return res.status(500).json({
                    erro:
                    "Erro ao validar recuperação"
                });

            }


            if (resultado.length === 0) {

                return res.status(400).json({
                    erro:
                    "Código inválido ou expirado"
                });

            }


            const recuperacao = resultado[0];


            // Verifica limite de tentativas

            if (recuperacao.tentativas >= 5) {

                return res.status(429).json({

                    erro:
                    "Número máximo de tentativas atingido. Solicite um novo código."

                });

            }


            // Verifica o código

            if (recuperacao.token !== codigo) {

                const novasTentativas =
                    recuperacao.tentativas + 1;


                const sqlTentativa = `
                    UPDATE recuperacao_senha

                    SET tentativas = ?

                    WHERE id = ?
                `;


                conexao.query(
                    sqlTentativa,
                    [
                        novasTentativas,
                        recuperacao.id
                    ],
                    (erro) => {

                        if (erro) {

                            console.log(erro);

                            return res.status(500).json({
                                erro:
                                "Erro ao registrar tentativa"
                            });

                        }


                        if (novasTentativas >= 5) {

                            return res.status(429).json({

                                erro:
                                "Número máximo de tentativas atingido. Solicite um novo código."

                            });

                        }


                        res.status(400).json({

                            erro:
                            "Código incorreto",

                            tentativasRestantes:
                            5 - novasTentativas

                        });

                    }
                );

                return;

            }


            // Código correto
            // Atualiza a senha

            const sqlSenha = `
                UPDATE usuarios

                SET senha = ?

                WHERE id = ?
            `;


            conexao.query(
                sqlSenha,
                [
                    novaSenha,
                    recuperacao.usuario_id
                ],
                (erro) => {

                    if (erro) {

                        console.log(erro);

                        return res.status(500).json({

                            erro:
                            "Erro ao atualizar senha"

                        });

                    }


                    // Código utilizado → apagar

                    const sqlExcluir = `
                        DELETE FROM recuperacao_senha

                        WHERE id = ?
                    `;


                    conexao.query(
                        sqlExcluir,
                        [recuperacao.id],
                        (erro) => {

                            if (erro) {

                                console.log(erro);

                            }


                            res.json({

                                mensagem:
                                "Senha alterada com sucesso!"

                            });

                        }
                    );

                }
            );

        }
    );

};