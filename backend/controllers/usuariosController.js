const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const { pool, transacao } = require("../database/conexao");
const { segredoJwt } = require("../config/ambiente");
const { ErroHttp } = require("../middleware/erros");
const { iniciarSessao, encerrarSessao, identificar } = require("../middleware/autenticacao");
const servicoEmail = require("../services/email");

const CUSTO = 12;
const MAX_TENTATIVAS = 5;
const VALIDADE_CODIGO = 15 * 60 * 1000;

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar isso.
const HASH_FALSO = bcrypt.hashSync(crypto.randomUUID(), CUSTO);

const hashDoCodigo = (usuarioId, codigo) => crypto
    .createHmac("sha256", segredoJwt)
    .update(`${usuarioId}:${codigo}`)
    .digest("hex");

const publico = ({ id, nome, email, telefone, tipo }) => ({ id, nome, email, telefone, tipo });

exports.criar = async (req, res) => {
    const { nome, email, telefone, senha } = req.dados;
    const senhaHash = await bcrypt.hash(senha, CUSTO);

    try {
        const [{ insertId }] = await pool.query(
            "INSERT INTO usuarios (nome, email, telefone, senha) VALUES (?, ?, ?, ?)",
            [nome, email, telefone, senhaHash]
        );
        const usuario = { id: insertId, nome, email, telefone, tipo: "cliente", versao_sessao: 0 };

        iniciarSessao(res, usuario);
        res.status(201).json(publico(usuario));
    } catch (erro) {
        if (erro.code === "ER_DUP_ENTRY") {
            throw new ErroHttp(409, "Já existe uma conta com este e-mail.");
        }
        throw erro;
    }
};

exports.entrar = async (req, res) => {
    const { email, senha } = req.dados;
    const [[usuario]] = await pool.query(
        "SELECT id, nome, email, telefone, tipo, senha, versao_sessao FROM usuarios WHERE email = ?",
        [email]
    );
    const senhaCorreta = await bcrypt.compare(senha, usuario?.senha || HASH_FALSO);

    if (!usuario?.senha || !senhaCorreta) {
        throw new ErroHttp(401, "E-mail ou senha incorretos.");
    }

    iniciarSessao(res, usuario);
    res.json(publico(usuario));
};

exports.sair = (req, res) => {
    encerrarSessao(res);
    res.status(204).end();
};

// Responde null, e não 401, porque as páginas públicas também consultam a sessão.
exports.eu = async (req, res) => {
    res.json(await identificar(req));
};

async function gerarCodigo(email) {
    const [[usuario]] = await pool.query(
        "SELECT id, email FROM usuarios WHERE email = ? AND senha IS NOT NULL",
        [email]
    );

    if (!usuario) {
        return;
    }

    const codigo = String(crypto.randomInt(100000, 1000000));

    await transacao(async (conexao) => {
        await conexao.query("DELETE FROM recuperacao_senha WHERE usuario_id = ?", [usuario.id]);
        await conexao.query(
            "INSERT INTO recuperacao_senha (usuario_id, token, expiracao) VALUES (?, ?, ?)",
            [usuario.id, hashDoCodigo(usuario.id, codigo), new Date(Date.now() + VALIDADE_CODIGO)]
        );
    });

    await servicoEmail.enviarCodigo(usuario.email, codigo);
}

// Responde antes de enviar: nem o texto nem o tempo indicam se o e-mail existe.
exports.esqueciSenha = (req, res) => {
    gerarCodigo(req.dados.email).catch((erro) => {
        console.error("Falha ao enviar o código de recuperação:", erro.message);
    });

    res.json({ mensagem: "Se houver uma conta com este e-mail, o código chega em instantes." });
};

exports.redefinirSenha = async (req, res) => {
    const { email, codigo, senha } = req.dados;
    const [[pedido]] = await pool.query(
        `SELECT r.id, r.usuario_id, r.token FROM recuperacao_senha r
         JOIN usuarios u ON u.id = r.usuario_id
         WHERE u.email = ? AND r.expiracao > ?`,
        [email, new Date()]
    );

    if (!pedido) {
        throw new ErroHttp(400, "Código incorreto ou vencido. Peça um novo código.");
    }

    // Conta a tentativa antes de comparar, para que pedidos simultâneos não furem o limite.
    const [contagem] = await pool.query(
        "UPDATE recuperacao_senha SET tentativas = tentativas + 1 WHERE id = ? AND tentativas < ?",
        [pedido.id, MAX_TENTATIVAS]
    );

    if (contagem.affectedRows === 0) {
        throw new ErroHttp(429, "Tentativas esgotadas. Peça um novo código.");
    }

    if (pedido.token !== hashDoCodigo(pedido.usuario_id, codigo)) {
        throw new ErroHttp(400, "Código incorreto ou vencido. Peça um novo código.");
    }

    const senhaHash = await bcrypt.hash(senha, CUSTO);

    await transacao(async (conexao) => {
        const [uso] = await conexao.query("DELETE FROM recuperacao_senha WHERE id = ?", [pedido.id]);

        if (uso.affectedRows === 0) {
            throw new ErroHttp(400, "Este código já foi usado. Peça um novo código.");
        }

        await conexao.query(
            "UPDATE usuarios SET senha = ?, versao_sessao = versao_sessao + 1 WHERE id = ?",
            [senhaHash, pedido.usuario_id]
        );
    });

    res.json({ mensagem: "Senha alterada. Entre com a nova senha." });
};
