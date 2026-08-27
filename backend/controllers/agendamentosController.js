const conexao = require("../database/conexao");


// Listar agendamentos
exports.listarAgendamentos = (req, res) => {

    const sql = `
        SELECT 
            agendamentos.id,
            agendamentos.usuario_id,
            usuarios.nome AS cliente,
            servicos.nome AS servico,
            DATE_FORMAT(agendamentos.data, '%Y-%m-%d') AS data,
            TIME_FORMAT(agendamentos.horario, '%H:%i') AS horario,
            agendamentos.criado_em

        FROM agendamentos

        INNER JOIN usuarios
        ON agendamentos.usuario_id = usuarios.id

        INNER JOIN servicos
ON agendamentos.servico_id = servicos.id
    `;


    conexao.query(sql, (erro, resultado) => {

        if (erro) {
            console.log(erro);
            return res.status(500).json({
                erro: "Erro ao buscar agendamentos"
            });
        }

        res.json(resultado);

    });

};



// Buscar agendamento por ID
exports.buscarAgendamentoPorId = (req, res) => {

    const { id } = req.params;


    const sql = `
        SELECT 
            agendamentos.id,
            agendamentos.usuario_id,
            usuarios.nome AS cliente,
            servicos.nome AS servico,
            DATE_FORMAT(agendamentos.data, '%Y-%m-%d') AS data,
            TIME_FORMAT(agendamentos.horario, '%H:%i') AS horario,
            agendamentos.criado_em

        FROM agendamentos

        INNER JOIN usuarios
        ON agendamentos.usuario_id = usuarios.id

        INNER JOIN servicos
        ON agendamentos.servico_id = servicos.id

        WHERE agendamentos.id = ?
    `;


    conexao.query(sql, [id], (erro, resultado) => {

        if (erro) {
            console.log(erro);
            return res.status(500).json({
                erro: "Erro ao buscar agendamento"
            });
        }


        if (resultado.length === 0) {
            return res.status(404).json({
                erro: "Agendamento não encontrado"
            });
        }


        if (
            req.usuario.tipo !== "admin" &&
            resultado[0].usuario_id !== req.usuario.id
        ) {
            return res.status(403).json({
                erro: "Você não tem permissão para acessar este agendamento"
            });
        }

        delete resultado[0].usuario_id;

        res.json(resultado[0]);

    });

};


// Verifica se o horário do agendamento já passou
function horarioJaPassou(data, horario) {

    const agora = new Date();

    // Data atual no formato YYYY-MM-DD
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");

    const dataHoje = `${ano}-${mes}-${dia}`;

    // Se a data escolhida for anterior a hoje
    if (data < dataHoje) {
        return true;
    }

    // Se for outro dia futuro, está liberado
    if (data > dataHoje) {
        return false;
    }

    // Se for hoje, compara o horário
    const [horaAgendamento, minutoAgendamento] =
        horario.split(":").map(Number);

    const minutosAgendamento =
        horaAgendamento * 60 + minutoAgendamento;

    const minutosAgora =
        agora.getHours() * 60 + agora.getMinutes();

    return minutosAgendamento <= minutosAgora;
}


// Criar agendamento
exports.criarAgendamento = (req, res) => {

    const {
        servico_id,
        data,
        horario
    } = req.body;



    if (!servico_id || !data || !horario) {

        return res.status(400).json({
            erro: "Usuário, serviço, data e horário são obrigatórios"
        });

    }


    // Impede agendamento para horário que já passou
    if (horarioJaPassou(data, horario)) {

        return res.status(400).json({
            erro: "Não é possível agendar para um horário que já passou"
        });

    }



    const verificarSql = `
        SELECT * FROM agendamentos
        WHERE data = ? AND horario = ?
    `;



    conexao.query(
        verificarSql,
        [data, horario],
        (erro, resultado) => {


            if (erro) {

                console.log(erro);

                return res.status(500).json({
                    erro: "Erro ao verificar horário"
                });

            }



            if (resultado.length > 0) {

                return res.status(400).json({
                    erro: "Horário já ocupado"
                });

            }




            const sql = `
                INSERT INTO agendamentos
                (usuario_id, servico_id, data, horario)
                VALUES (?, ?, ?, ?)
            `;



            conexao.query(
                sql,
                [
                    req.usuario.id,
                    servico_id,
                    data,
                    horario
                ],
                (erro, resultado) => {


                    if (erro) {

                        console.log(erro);

                        return res.status(500).json({
                            erro: "Erro ao criar agendamento"
                        });

                    }



                    res.json({

                        mensagem:
                            "Agendamento realizado com sucesso!",

                        id:
                            resultado.insertId

                    });


                }
            );


        }
    );


};




// Editar agendamento
exports.editarAgendamento = (req, res) => {


    const { id } = req.params;


    const {
        usuario_id,
        servico_id,
        data,
        horario
    } = req.body;



    if (!usuario_id || !servico_id || !data || !horario) {

        return res.status(400).json({

            erro:
                "Usuário, serviço, data e horário são obrigatórios"

        });
    }

    if (horarioJaPassou(data, horario)) {

        return res.status(400).json({
            erro: "Não é possível agendar para um horário que já passou"
        });

    }



    const sql = `

        UPDATE agendamentos

        SET usuario_id = ?, servico_id = ?, data = ?, horario = ?

        WHERE id = ?

    `;



    conexao.query(

        sql,

        [
            usuario_id,
            servico_id,
            data,
            horario,
            id
        ],

        (erro, resultado) => {



            if (erro) {

                console.log(erro);

                return res.status(500).json({

                    erro:
                        "Erro ao atualizar agendamento"

                });

            }



            if (resultado.affectedRows === 0) {

                return res.status(404).json({

                    erro:
                        "Agendamento não encontrado"

                });

            }



            res.json({

                mensagem:
                    "Agendamento atualizado com sucesso!"

            });


        }

    );


};




// Excluir agendamento
exports.excluirAgendamento = (req, res) => {


    const { id } = req.params;


    const sql = req.usuario.tipo === "admin"
        ? "DELETE FROM agendamentos WHERE id = ?"
        : "DELETE FROM agendamentos WHERE id = ? AND usuario_id = ?";

    const parametros = req.usuario.tipo === "admin"
        ? [id]
        : [id, req.usuario.id];



    conexao.query(

        sql,

        parametros,

        (erro, resultado) => {


            if (erro) {

                console.log(erro);

                return res.status(500).json({

                    erro:
                        "Erro ao excluir agendamento"

                });

            }



            if (resultado.affectedRows === 0) {

                return res.status(404).json({

                    erro:
                        "Agendamento não encontrado"

                });

            }



            res.json({

                mensagem:
                    "Agendamento cancelado com sucesso!"

            });



        }

    );


};




// Verificar horário
exports.verificarHorario = (req, res) => {


    const {
        data,
        horario
    } = req.params;



    const sql = `

        SELECT *

        FROM agendamentos

        WHERE data = ? AND horario = ?

    `;



    conexao.query(

        sql,

        [
            data,
            horario
        ],

        (erro, resultado) => {


            if (erro) {

                console.log(erro);

                return res.status(500).json({

                    erro:
                        "Erro ao verificar horário"

                });

            }



            res.json({

                disponivel:
                    resultado.length === 0

            });



        }

    );


};

// Marcar agendamento como realizado
exports.realizarAgendamento = (req, res) => {

    const id = req.params.id;

    const sql = `
        UPDATE agendamentos
        SET status = 'realizado'
        WHERE id = ?
    `;

    conexao.query(sql, [id], (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({
                erro: "Erro ao atualizar agendamento"
            });

        }

        if (resultado.affectedRows === 0) {

            return res.status(404).json({
                erro: "Agendamento não encontrado"
            });

        }

        res.json({
            mensagem: "Agendamento realizado com sucesso!"
        });

    });

};

// Listar agendamentos de um usuário específico
exports.listarAgendamentosPorUsuario = (req, res) => {

    const usuarioId = req.usuario.tipo === "admin"
        ? req.params.usuario_id
        : req.usuario.id;

    const sql = `
        SELECT 
            agendamentos.id,
            servicos.nome AS servico,
            servicos.preco,
            DATE_FORMAT(agendamentos.data, '%Y-%m-%d') AS data,
            TIME_FORMAT(agendamentos.horario, '%H:%i') AS horario,
            agendamentos.status,
            agendamentos.criado_em

        FROM agendamentos

        INNER JOIN servicos
        ON agendamentos.servico_id = servicos.id

        WHERE agendamentos.usuario_id = ?

        ORDER BY agendamentos.data ASC, agendamentos.horario ASC
    `;

    conexao.query(sql, [usuarioId], (erro, resultado) => {

        if (erro) {

            console.log(erro);

            return res.status(500).json({
                erro: "Erro ao buscar agendamentos do usuário"
            });

        }

        res.json(resultado);

    });

};
