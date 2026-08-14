const API = "http://localhost:3000";


// ============================================================
// BOTÕES
// ============================================================

const botao = document.querySelectorAll(".btn");

botao.forEach(function (button) {

    button.addEventListener("click", function () {

        alert("Obrigado pelo contato! Em breve entraremos em contato.");

    });

});


// ============================================================
// ELEMENTOS DO AGENDAMENTO
// ============================================================

const formularioAgendamento =
    document.getElementById("formAgendamento");

const selectServico =
    document.getElementById("servicoAgendamento");

const diasCalendario =
    document.getElementById("diasCalendario");

const mesAtualElemento =
    document.getElementById("mesAtual");

const mesAnterior =
    document.getElementById("mesAnterior");

const mesProximo =
    document.getElementById("proximoMes");

const horariosElemento =
    document.getElementById("horarios");

const dataSelecionadaElemento =
    document.getElementById("dataSelecionada");

const calendarioElemento =
    document.getElementById("calendario");

const horariosArea =
    document.getElementById("horariosArea");

const alterarData =
    document.getElementById("alterarData");


// ============================================================
// VARIÁVEIS DO CALENDÁRIO
// ============================================================

let dataAtualCalendario = new Date();

let dataSelecionada = null;

let horarioSelecionado = null;


// ============================================================
// DATA MÍNIMA
// ============================================================

const hoje = new Date();

hoje.setHours(0, 0, 0, 0);


// ============================================================
// NOMES DOS MESES
// ============================================================

const nomesMeses = [

    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro"

];


// ============================================================
// BUSCAR SERVIÇOS
// ============================================================

fetch(`${API}/servicos`)

    .then(resposta => {

        if (!resposta.ok) {

            throw new Error("Erro ao buscar serviços.");

        }

        return resposta.json();

    })

    .then(servicos => {

        console.log("Serviços:", servicos);

        if (!selectServico) {
            return;
        }

        servicos.forEach(servico => {

            const option = document.createElement("option");

            option.value = servico.id;

            option.textContent =
                `${servico.nome} - R$ ${servico.preco}`;

            selectServico.appendChild(option);

        });

    })

    .catch(erro => {

        console.log("Erro ao buscar serviços:", erro);

    });


// ============================================================
// RENDERIZAR CALENDÁRIO
// ============================================================

function renderizarCalendario() {

    if (!diasCalendario || !mesAtualElemento) {
        return;
    }


    const ano =
        dataAtualCalendario.getFullYear();

    const mes =
        dataAtualCalendario.getMonth();


    mesAtualElemento.textContent =
        `${nomesMeses[mes]} ${ano}`;


    diasCalendario.innerHTML = "";


    const primeiroDia =
        new Date(ano, mes, 1).getDay();


    const quantidadeDias =
        new Date(ano, mes + 1, 0).getDate();


    // ========================================================
    // ESPAÇOS ANTES DO PRIMEIRO DIA
    // ========================================================

    for (let i = 0; i < primeiroDia; i++) {

        const vazio =
            document.createElement("div");

        vazio.classList.add("dia-vazio");

        diasCalendario.appendChild(vazio);

    }


    // ========================================================
    // DIAS
    // ========================================================

    for (let dia = 1; dia <= quantidadeDias; dia++) {

        const elemento =
            document.createElement("button");


        elemento.type = "button";

        elemento.classList.add("dia-calendario");


        const dataDia =
            new Date(ano, mes, dia);

        dataDia.setHours(0, 0, 0, 0);


        elemento.textContent = dia;


        // ====================================================
        // DATA PASSADA
        // ====================================================

        if (dataDia < hoje) {

            elemento.disabled = true;

            elemento.classList.add("indisponivel");

        }


        // ====================================================
        // DOMINGO
        // ====================================================

        if (dataDia.getDay() === 0) {

            elemento.disabled = true;

            elemento.classList.add("indisponivel");

        }


        // ====================================================
        // DATA SELECIONADA
        // ====================================================

        if (
            dataSelecionada &&
            dataDia.getTime() === dataSelecionada.getTime()
        ) {

            elemento.classList.add("selecionado");

        }


        // ====================================================
        // CLIQUE
        // ====================================================

        if (!elemento.disabled) {

            elemento.addEventListener(
                "click",
                function () {

                    selecionarData(dataDia);

                }
            );

        }


        diasCalendario.appendChild(elemento);

    }


    // ========================================================
    // CONTROLE DO MÊS ANTERIOR
    // ========================================================

    const primeiroDiaMes =
        new Date(
            ano,
            mes,
            1
        );

    primeiroDiaMes.setHours(0, 0, 0, 0);


    if (
        primeiroDiaMes.getFullYear() <
        hoje.getFullYear()
    ) {

        mesAnterior.disabled = true;

    } else if (
        primeiroDiaMes.getFullYear() ===
        hoje.getFullYear() &&
        primeiroDiaMes.getMonth() <=
        hoje.getMonth()
    ) {

        mesAnterior.disabled = true;

    } else {

        mesAnterior.disabled = false;

    }

}


// ============================================================
// SELECIONAR DATA
// ============================================================

function selecionarData(data) {

    dataSelecionada = new Date(data);

    dataSelecionada.setHours(0, 0, 0, 0);

    horarioSelecionado = null;


    const dataFormatada =
        formatarDataAPI(dataSelecionada);


    // ========================================================
    // MOSTRAR A DATA ESCOLHIDA
    // ========================================================

    dataSelecionadaElemento.textContent =
        `Data selecionada: ${formatarDataBrasil(dataSelecionada)}`;


    // ========================================================
    // ESCONDER CALENDÁRIO
    // ========================================================

    if (calendarioElemento) {

        calendarioElemento.classList.add("oculto");

    }


    // ========================================================
    // MOSTRAR HORÁRIOS
    // ========================================================

    if (horariosArea) {

        horariosArea.classList.add("ativa");

    }


    // ========================================================
    // BUSCAR HORÁRIOS
    // ========================================================

    buscarHorarios(dataFormatada);

}


// ============================================================
// FORMATAR DATA PARA API
// ============================================================

function formatarDataAPI(data) {

    const ano =
        data.getFullYear();

    const mes =
        String(data.getMonth() + 1).padStart(2, "0");

    const dia =
        String(data.getDate()).padStart(2, "0");


    return `${ano}-${mes}-${dia}`;

}


// ============================================================
// FORMATAR DATA BRASILEIRA
// ============================================================

function formatarDataBrasil(data) {

    return data.toLocaleDateString(
        "pt-BR",
        {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }
    );

}


// ============================================================
// BUSCAR HORÁRIOS
// ============================================================

function buscarHorarios(data) {

    if (!selectServico.value) {

        horariosElemento.innerHTML = `

            <p class="horarios-mensagem">
                Escolha um serviço para visualizar os horários.
            </p>

        `;

        return;

    }


    horariosElemento.innerHTML = `

        <p class="horarios-mensagem">
            Carregando horários...
        </p>

    `;


    const servico =
        selectServico.value;


    fetch(
        `${API}/agenda/disponiveis?data=${data}&servico=${servico}`
    )

        .then(resposta => {

            if (!resposta.ok) {

                throw new Error(
                    "Erro ao buscar horários."
                );

            }

            return resposta.json();

        })

        .then(resultado => {

            console.log(
                "Horários disponíveis:",
                resultado
            );


            horariosElemento.innerHTML = "";


            if (
                !resultado.horarios ||
                resultado.horarios.length === 0
            ) {

                horariosElemento.innerHTML = `

                    <p class="horarios-mensagem">
                        Não há horários disponíveis para esta data.
                    </p>

                `;

                return;

            }


            resultado.horarios.forEach(horario => {

                // Verifica se a data selecionada é hoje
                const agora = new Date();

                const hojeFormatado = formatarDataAPI(agora);

                let horarioDisponivel = true;

                if (data === hojeFormatado) {

                    const [hora, minuto] =
                        horario.split(":").map(Number);

                    const minutosHorario =
                        hora * 60 + minuto;

                    const minutosAgora =
                        agora.getHours() * 60 + agora.getMinutes();

                    // Remove horários que já passaram
                    if (minutosHorario <= minutosAgora) {
                        horarioDisponivel = false;
                    }
                }


                // Se o horário já passou, não cria o botão
                if (!horarioDisponivel) {
                    return;
                }


                const botao =
                    document.createElement("button");

                botao.type = "button";

                botao.classList.add("horario");

                botao.textContent = horario;


                botao.addEventListener(
                    "click",
                    function () {

                        selecionarHorario(
                            horario,
                            botao
                        );

                    }
                );


                horariosElemento.appendChild(botao);

            });

        })

        .catch(erro => {

            console.log(
                "Erro ao buscar horários:",
                erro
            );


            horariosElemento.innerHTML = `

                <p class="horarios-mensagem erro">
                    Não foi possível carregar os horários.
                </p>

            `;

        });

}


// ============================================================
// SELECIONAR HORÁRIO
// ============================================================

function selecionarHorario(
    horario,
    botao
) {

    horarioSelecionado = horario;


    document
        .querySelectorAll(".horario")
        .forEach(elemento => {

            elemento.classList.remove(
                "selecionado"
            );

        });


    botao.classList.add("selecionado");


    console.log(
        "Horário selecionado:",
        horarioSelecionado
    );

}

// ============================================================
// ALTERAR DATA
// ============================================================

if (alterarData) {

    alterarData.addEventListener(
        "click",
        function () {

            // Volta para o calendário
            if (calendarioElemento) {

                calendarioElemento.classList.remove("oculto");

            }


            // Esconde os horários
            if (horariosArea) {

                horariosArea.classList.remove("ativa");

            }


            // Limpa o horário selecionado
            horarioSelecionado = null;

        }
    );

}


// ============================================================
// ALTERAR MÊS
// ============================================================

if (mesAnterior) {

    mesAnterior.addEventListener(
        "click",
        function () {

            dataAtualCalendario.setMonth(
                dataAtualCalendario.getMonth() - 1
            );

            renderizarCalendario();

        }
    );

}


if (mesProximo) {

    mesProximo.addEventListener(
        "click",
        function () {

            dataAtualCalendario.setMonth(
                dataAtualCalendario.getMonth() + 1
            );

            renderizarCalendario();

        }
    );

}


// ============================================================
// ALTERAÇÃO DO SERVIÇO
// ============================================================

if (selectServico) {

    selectServico.addEventListener(
        "change",
        function () {

            horarioSelecionado = null;


            if (dataSelecionada) {

                buscarHorarios(
                    formatarDataAPI(dataSelecionada)
                );

            } else {

                horariosElemento.innerHTML = `

                    <p class="horarios-mensagem">
                        Escolha uma data para ver os horários.
                    </p>

                `;

            }

        }
    );

}


// ============================================================
// FORMULÁRIO DE AGENDAMENTO
// ============================================================

if (formularioAgendamento) {

    formularioAgendamento.addEventListener(
        "submit",
        function (event) {

            event.preventDefault();


            const usuario =
                JSON.parse(
                    localStorage.getItem("usuario")
                );


            // ==================================================
            // LOGIN
            // ==================================================

            if (!usuario) {

                alert(
                    "Faça login para agendar um horário."
                );

                window.location.href =
                    "login.html";

                return;

            }


            // ==================================================
            // SERVIÇO
            // ==================================================

            if (!selectServico.value) {

                alert(
                    "Escolha um serviço."
                );

                return;

            }


            // ==================================================
            // DATA
            // ==================================================

            if (!dataSelecionada) {

                alert(
                    "Escolha uma data."
                );

                return;

            }


            // ==================================================
            // HORÁRIO
            // ==================================================

            if (!horarioSelecionado) {

                alert(
                    "Escolha um horário."
                );

                return;

            }


            // ==================================================
            // AGENDAMENTO
            // ==================================================

            const agendamento = {
                servico_id:
                    selectServico.value,

                data:
                    formatarDataAPI(
                        dataSelecionada
                    ),

                horario:
                    horarioSelecionado

            };


            console.log(
                "Enviando agendamento:",
                agendamento
            );


            fetch(
                `${API}/agendamentos`,
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/json",

                        "Authorization":
                            `Bearer ${localStorage.getItem("token")}`

                    },

                    body:
                        JSON.stringify(
                            agendamento
                        )

                }
            )

                .then(resposta =>
                    resposta.json()
                )

                .then(resultado => {

                    console.log(
                        "Resultado:",
                        resultado
                    );


                    if (resultado.erro) {

                        mostrarFeedback(
                            "Agendamento não realizado",
                            resultado.erro,
                            false
                        );

                        return;

                    }


                    mostrarFeedback(
                        "Agendamento realizado!",
                        resultado.mensagem || "Seu horário foi reservado com sucesso.",
                        true,
                        "index.html"
                    );


                })

                .catch(erro => {

                    console.log(
                        "Erro ao realizar agendamento:",
                        erro
                    );


                    mostrarFeedback(
                        "Agendamento não realizado",
                        "Não foi possível conectar ao servidor. Tente novamente.",
                        false
                    );

                });

        }
    );

}


// ============================================================
// INICIAR CALENDÁRIO
// ============================================================

renderizarCalendario();


// ============================================================
// USUÁRIO LOGADO NO MENU
// ============================================================

const usuario =
    JSON.parse(
        localStorage.getItem("usuario")
    );


const loginLink =
    document.getElementById("loginLink");

const adminLink =
    document.getElementById("adminLink");

const logoutLink =
    document.getElementById("logoutLink");


if (usuario) {

    if (loginLink) {

        loginLink.innerHTML =
            `Olá, ${usuario.nome} 👋`;

        loginLink.href = "#";

    }


    if (
        usuario.tipo === "admin" &&
        adminLink
    ) {

        adminLink.style.display =
            "inline-block";

    }


    if (logoutLink) {

        logoutLink.style.display =
            "inline-block";

    }

}


if (logoutLink) {

    logoutLink.addEventListener(
        "click",
        function (e) {

            e.preventDefault();

            localStorage.removeItem(
                "usuario"
            );

            localStorage.removeItem(
                "token"
            );

            window.location.href =
                "login.html";

        }
    );

}


// ============================================================
// EFEITO MOUSE
// ============================================================

document.addEventListener(
    "mousemove",
    (e) => {

        document.body.style.setProperty(
            "--mouse-x",
            e.clientX + "px"
        );

        document.body.style.setProperty(
            "--mouse-y",
            e.clientY + "px"
        );

    }
);
