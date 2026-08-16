const conexao = require("../database/conexao");
const transporter = require("../config/email");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const SALT_ROUNDS = 12;


// ============================================================
// CRIAR USUÁRIO
// ============================================================

exports.criarUsuario = async (req, res) => {

    const {
        nome,
        email,
        senha,
        telefone
    } = req.body;


    // Validação

    if (!nome || !email || !senha) {

        return res.status(400).json({
            erro: "Nome, email e senha são obrigatórios"
        });

    }


    // Inserir usuário

    let senhaHash;

    try {
        senhaHash = await bcrypt.hash(senha, SALT_ROUNDS);
    } catch {
        return res.status(500).json({
            erro: "Erro ao proteger a senha"
        });
    }

    if (typeof nome !== "string" || typeof email !== "string" ||
        !/^\S+@\S+\.\S+$/.test(email) || typeof senha !== "string" || senha.length < 6) {
        return res.status(400).json({
            erro: "Informe nome, email v\u00e1lido e senha de pelo menos 6 caracteres"
        });
    }

    const sql = `

        INSERT INTO usuarios
        (nome, email, senha, telefone)

        VALUES (?, ?, ?, ?)

    `;


    conexao.query(
        sql,
        [nome, email, senhaHash, telefone],
        async (erro, resultado) => {


            // Email já cadastrado

            if (erro && erro.code === "ER_DUP_ENTRY") {

                return res.status(409).json({

                    erro: "Este email já está cadastrado."

                });

            }


            // Outro erro

            if (erro) {

                console.error(
                    "Erro ao criar usuário:",
                    erro
                );

                return res.status(500).json({

                    erro: "Erro ao criar usuário"

                });

            }


            // Sucesso

            return res.status(201).json({

                mensagem: "Usuário criado com sucesso!",

                id: resultado.insertId

            });

        }
    );

};



// ============================================================
// LOGIN
// ============================================================

exports.login = (req, res) => {

    const {
        email,
        senha
    } = req.body;


    if (!email || !senha) {

        return res.status(400).json({

            erro: "Email e senha são obrigatórios"

        });

    }

    if (typeof email !== "string" || typeof senha !== "string") {
        return res.status(400).json({
            erro: "Email e senha s\u00e3o obrigat\u00f3rios"
        });
    }


    const sql = `

        SELECT id, nome, tipo, senha
        FROM usuarios

        WHERE email = ?

    `;


    conexao.query(
        sql,
        [email],
        async (erro, resultado) => {


            if (erro) {

                console.error(
                    "Erro ao realizar login:",
                    erro
                );

                return res.status(500).json({

                    erro: "Erro ao realizar login"

                });

            }


            if (resultado.length === 0) {

                return res.status(401).json({

                    erro: "Email ou senha incorretos"

                });

            }


            const usuario = resultado[0];

            let senhaCorreta;

            try {
                senhaCorreta = await bcrypt.compare(senha, usuario.senha);
            } catch {
                return res.status(401).json({
                    erro: "Email ou senha incorretos"
                });
            }

            if (!senhaCorreta) {
                return res.status(401).json({
                    erro: "Email ou senha incorretos"
                });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({
                    erro: "Autenticação não configurada"
                });
            }

            const token = jwt.sign(
                { id: usuario.id, tipo: usuario.tipo },
                process.env.JWT_SECRET,
                { expiresIn: "8h" }
            );


            return res.json({

                mensagem: "Login realizado com sucesso!",

                token,

                usuario: {

                    id: usuario.id,

                    nome: usuario.nome,

                    tipo: usuario.tipo

                }

            });

        }
    );

};



// ============================================================
// ESQUECI SENHA
// ============================================================

exports.esqueciSenha = (req, res) => {

    const { email } = req.body;


    if (!email) {

        return res.status(400).json({

            erro: "Email é obrigatório"

        });

    }

    if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({
            erro: "Email inv\u00e1lido"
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

                console.error(erro);

                return res.status(500).json({

                    erro: "Erro ao solicitar recuperação"

                });

            }


            if (resultado.length === 0) {

                return res.json({ mensagem: "Se o email estiver cadastrado, um código será enviado." });

            }


            const usuario = resultado[0];


            // Gerar código de 6 dígitos

            const codigo = crypto.randomInt(100000, 1000000).toString();


            // Expiração: 15 minutos

            const expiracao = new Date(
                Date.now() + 15 * 60 * 1000
            );


            // Excluir códigos antigos

            const sqlExcluir = `

                DELETE FROM recuperacao_senha

                WHERE usuario_id = ?

            `;


            conexao.query(
                sqlExcluir,
                [usuario.id],
                (erro) => {


                    if (erro) {

                        console.error(erro);

                        return res.status(500).json({

                            erro: "Erro ao preparar recuperação"

                        });

                    }


                    // Criar novo código

                    bcrypt.hash(codigo, SALT_ROUNDS).then((codigoHash) => {
                    const sqlToken = `

                        INSERT INTO recuperacao_senha
                        (usuario_id, token, expiracao, tentativas)

                        VALUES (?, ?, ?, 0)

                    `;


                    conexao.query(
                        sqlToken,
                        [
                            usuario.id,
                            codigoHash,
                            expiracao
                        ],
                        (erro) => {


                            if (erro) {

                                console.error(erro);

                                return res.status(500).json({

                                    erro: "Erro ao gerar código"

                                });

                            }


                            // Email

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


                            // Enviar email

                            transporter.sendMail(
                                mailOptions,
                                (erro) => {


                                    if (erro) {

                                        console.error(erro);

                                        return res.status(500).json({

                                            erro:
                                                "Não foi possível enviar o email"

                                        });

                                    }


                                    return res.json({

                                        mensagem:
                                            "Código de recuperação enviado para seu email."

                                    });

                                }
                            );

                        }
                    );
                    }).catch(() => res.status(500).json({ erro: "Erro ao proteger código de recuperação" }));

                }
            );

        }
    );

};



// ============================================================
// REDEFINIR SENHA
// ============================================================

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


    if (typeof codigo !== "string" || typeof novaSenha !== "string" || novaSenha.length < 6) {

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
        async (erro, resultado) => {


            if (erro) {

                console.error(erro);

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


            // Limite de tentativas

            if (recuperacao.tentativas >= 5) {

                return res.status(429).json({

                    erro:
                        "Número máximo de tentativas atingido. Solicite um novo código."

                });

            }


            // Código incorreto

            const codigoCorreto = recuperacao.token.startsWith("$2")
                ? await bcrypt.compare(codigo, recuperacao.token)
                : recuperacao.token === codigo;

            if (!codigoCorreto) {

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

                            console.error(erro);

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


                        return res.status(400).json({

                            erro:
                                "Código incorreto",

                            tentativasRestantes:
                                5 - novasTentativas

                        });

                    }
                );

                return;

            }


            // ==================================================
            // CÓDIGO CORRETO
            // ==================================================

            let senhaHash;

            try {
                senhaHash = await bcrypt.hash(novaSenha, SALT_ROUNDS);
            } catch {
                return res.status(500).json({
                    erro: "Erro ao proteger a senha"
                });
            }

            const sqlSenha = `

                UPDATE usuarios

                SET senha = ?

                WHERE id = ?

            `;


            conexao.query(
                sqlSenha,
                [
                    senhaHash,
                    recuperacao.usuario_id
                ],
                (erro) => {


                    if (erro) {

                        console.error(erro);

                        return res.status(500).json({

                            erro:
                                "Erro ao atualizar senha"

                        });

                    }


                    // Apagar código utilizado

                    const sqlExcluir = `

                        DELETE FROM recuperacao_senha

                        WHERE id = ?

                    `;


                    conexao.query(
                        sqlExcluir,
                        [recuperacao.id],
                        (erro) => {


                            if (erro) {

                                console.error(erro);

                            }


                            return res.json({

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


// Migra senhas existentes em texto puro sem registrar seus valores em logs.
exports.migrarSenhasLegadas = () => new Promise((resolve, reject) => {
    conexao.query("SELECT id, senha FROM usuarios", async (erro, usuarios) => {
        if (erro) {
            return reject(erro);
        }

        try {
            for (const usuario of usuarios) {
                if (typeof usuario.senha === "string" && !usuario.senha.startsWith("$2")) {
                    const senhaHash = await bcrypt.hash(usuario.senha, SALT_ROUNDS);

                    await new Promise((resolveAtualizacao, rejectAtualizacao) => {
                        conexao.query(
                            "UPDATE usuarios SET senha = ? WHERE id = ?",
                            [senhaHash, usuario.id],
                            (erroAtualizacao) => {
                                if (erroAtualizacao) {
                                    rejectAtualizacao(erroAtualizacao);
                                    return;
                                }

                                resolveAtualizacao();
                            }
                        );
                    });
                }
            }

            resolve();
        } catch (erroMigracao) {
            reject(erroMigracao);
        }
    });
});
