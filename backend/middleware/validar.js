const { z } = require("zod");
const { ErroHttp } = require("./erros");

// Valida params, query e body; o resultado limpo fica em req.dados.
function validar(formatos) {
    return (req, res, next) => {
        req.dados = {};

        for (const [parte, formato] of Object.entries(formatos)) {
            const resultado = formato.safeParse(req[parte] ?? {});

            if (!resultado.success) {
                throw new ErroHttp(400, resultado.error.issues[0].message);
            }

            Object.assign(req.dados, resultado.data);
        }

        next();
    };
}

const id = (nome = "Identificador") => z.coerce.number({ error: `${nome} inválido.` })
    .int({ error: `${nome} inválido.` })
    .positive({ error: `${nome} inválido.` });

const data = z.iso.date({ error: "Data inválida." });

const mes = z.string({ error: "Informe o mês." })
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: "Mês inválido." });

const horario = z.string({ error: "Informe o horário." })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Horário inválido." });

const nome = z.string({ error: "Informe o nome." })
    .trim()
    .min(2, { error: "Informe o nome." })
    .max(100, { error: "O nome pode ter até 100 caracteres." });

const email = z.string({ error: "Informe o e-mail." })
    .trim()
    .toLowerCase()
    .max(100, { error: "E-mail inválido." })
    .pipe(z.email({ error: "E-mail inválido." }));

const telefone = z.string({ error: "Informe o telefone." })
    .transform((valor) => valor.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{10,11}$/, { error: "Informe o telefone com DDD." }));

// O bcrypt só considera os primeiros 72 bytes.
const senha = z.string({ error: "Informe a senha." })
    .min(8, { error: "A senha precisa ter pelo menos 8 caracteres." })
    .refine((valor) => Buffer.byteLength(valor) <= 72, { error: "Essa senha é longa demais." });

module.exports = { validar, z, campos: { id, data, mes, horario, nome, email, telefone, senha } };
