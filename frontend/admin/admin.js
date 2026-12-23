const API = "http://localhost:3000";
let graficoServicos = null;

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "../login.html";
}

const fetchOriginal = window.fetch.bind(window);

window.fetch = (url, opcoes = {}) => fetchOriginal(url, {
    ...opcoes,
    headers: {
        ...opcoes.headers,
        Authorization: `Bearer ${token}`
    }
});


// ===============================
// PERÍODO DO DASHBOARD
// ===============================

let dashboardMes = new Date().getMonth() + 1; // 1-12
let dashboardAno = new Date().getFullYear();

const MESES_PT = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

function atualizarTextoPeriodo() {
    const el = document.getElementById("dashPeriodoTexto");
    if (el) {
        el.textContent = `${MESES_PT[dashboardMes - 1]} ${dashboardAno}`;
    }
}

function navegarPeriodo(delta) {
    dashboardMes += delta;
    if (dashboardMes > 12) {
        dashboardMes = 1;
        dashboardAno++;
    } else if (dashboardMes < 1) {
        dashboardMes = 12;
        dashboardAno--;
    }
    atualizarTextoPeriodo();
    carregarResumoDashboard();
    carregarGrafico();
}

const btnDashMesAnterior = document.getElementById("dashMesAnterior");
const btnDashMesProximo = document.getElementById("dashMesProximo");

if (btnDashMesAnterior) {
    btnDashMesAnterior.addEventListener("click", () => {
        navegarPeriodo(-1);
    });
}

if (btnDashMesProximo) {
    btnDashMesProximo.addEventListener("click", () => {
        navegarPeriodo(1);
    });
}


// ===============================
// RESUMO DASHBOARD
// ===============================

function carregarResumoDashboard() {

    fetch(`${API}/dashboard/resumo?mes=${dashboardMes}&ano=${dashboardAno}`)

        .then(res => res.json())

        .then(dados => {

            const clientes =
                document.getElementById("totalClientes");

            const agendamentos =
                document.getElementById("totalAgendamentos");

            const realizados =
                document.getElementById("totalRealizados");

            const faturamento =
                document.getElementById("faturamento");


            if (clientes) {

                clientes.innerHTML =
                    dados.clientes;

            }


            if (agendamentos) {

                agendamentos.innerHTML =
                    dados.agendamentos;

            }


            if (realizados) {

                realizados.innerHTML =
                    dados.realizados;

            }


            if (faturamento) {

                faturamento.innerHTML =
                    Number(dados.faturamento)
                        .toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL"
                        });

            }

        })

        .catch(err => {

            console.log(
                "Erro ao carregar resumo:",
                err
            );

        });

}


atualizarTextoPeriodo();
carregarResumoDashboard();


// ===============================
// CLIENTES
// ===============================


fetch(`${API}/clientes`)

    .then(res => res.json())

    .then(clientes => {


        const lista = document.getElementById("listaClientes");


        if (lista) {


            clientes.forEach(cliente => {


                lista.innerHTML += `

            <div class="cliente-card">

                <h3>
                    ${cliente.nome}
                </h3>

                <p>
                    Telefone: ${cliente.telefone}
                </p>


                <div class="acoes">
                    <button class="btn-editar" onclick="editarCliente(
                    ${cliente.id},
                    '${cliente.nome}',
                    '${cliente.telefone}'
                )">

                    Editar

                </button>


                    <button class="btn-excluir" onclick="excluirCliente(${cliente.id})">

                    Excluir

                    </button>

                </div>


            </div>

            `;


            });


        }




    })

    .catch(err => console.log(err));





// ===============================
// CADASTRAR CLIENTE
// ===============================


const formulario =
    document.getElementById("formCliente");


if (formulario) {


    formulario.addEventListener("submit", e => {


        e.preventDefault();



        const cliente = {


            nome:
                document.getElementById("nome").value,


            telefone:
                document.getElementById("telefone").value


        };



        fetch(`${API}/clientes`, {


            method: "POST",


            headers: {


                "Content-Type": "application/json"


            },


            body: JSON.stringify(cliente)


        })


            .then(res => res.json())


            .then(() => {


                alert("Cliente cadastrado!");


                location.reload();


            });


    });


}






// ===============================
// EDITAR CLIENTE
// ===============================


function editarCliente(id, nome, telefone) {


    const novoNome =
        prompt("Novo nome:", nome);



    if (novoNome === null)
        return;



    const novoTelefone =
        prompt("Novo telefone:", telefone);



    if (novoTelefone === null)
        return;



    fetch(`${API}/clientes/${id}`, {


        method: "PUT",


        headers: {


            "Content-Type": "application/json"


        },


        body: JSON.stringify({


            nome: novoNome,


            telefone: novoTelefone


        })


    })


        .then(res => res.json())


        .then(() => {


            location.reload();


        });



}





// ===============================
// EXCLUIR CLIENTE
// ===============================


function excluirCliente(id) {


    fetch(`${API}/clientes/${id}`, {


        method: "DELETE"


    })


        .then(res => res.json())


        .then(resultado => {


            alert(resultado.mensagem);


            location.reload();


        });


}
// ===============================
// SERVIÇOS
// ===============================


fetch(`${API}/servicos`)

    .then(res => res.json())

    .then(servicos => {


        const lista =
            document.getElementById("listaServicos");



        if (lista) {


            servicos.forEach(servico => {


                lista.innerHTML += `


            <div class="servico-card">


                <h3>
                    ${servico.nome}
                </h3>


                <p>
                    💰 R$ ${servico.preco}
                </p>


                <p>
                    ⏱ ${servico.duracao} minutos
                </p>


            </div>


            `;


            });


        }




        const totalServicos =
            document.getElementById("totalServicos");


        if (totalServicos) {


            totalServicos.innerHTML =
                servicos.length;


        }


    })

    .catch(err => console.log(err));


// ===============================
// GRÁFICO SERVIÇOS POPULARES
// ===============================

function carregarGrafico() {


    fetch(`${API}/dashboard/servicos-populares?mes=${dashboardMes}&ano=${dashboardAno}`)


        .then(res => res.json())


        .then(dados => {


            const canvas =
                document.getElementById("graficoServicos");


            if (!canvas)
                return;



            const nomes =
                dados.map(item => item.nome);



            const quantidades =
                dados.map(item => item.quantidade);



            // apaga gráfico antigo
            if (graficoServicos) {

                graficoServicos.destroy();

            }



            graficoServicos = new Chart(
                canvas.getContext("2d"),
                {


                    type: "pie",


                    data: {


                        labels: nomes,


                        datasets: [{


                            data: quantidades,


                            backgroundColor: [

                                "#00aaff",
                                "#22d3ee",
                                "#006eff",
                                "#00c853",
                                "#ff9800",
                                "#9c27b0"

                            ]


                        }]


                    },


                    options: {


                        responsive: true,


                        maintainAspectRatio: false,


                        plugins: {


                            legend: {


                                position: "bottom"


                            }


                        }


                    }


                }
            );


        })


        .catch(err => console.log(err));


}


carregarGrafico();




// ===============================
// PRÓXIMOS ATENDIMENTOS
// ===============================


fetch(`${API}/dashboard/proximos-atendimentos`)


    .then(res => res.json())


    .then(atendimentos => {


        const lista =
            document.getElementById("listaAtendimentos");



        if (!lista)
            return;



        lista.innerHTML = "";



        if (atendimentos.length === 0) {


            lista.innerHTML = `

        <p>
            Nenhum atendimento próximo.
        </p>

        `;


            return;


        }





        atendimentos.forEach(atendimento => {


            lista.innerHTML += `


        <div class="atendimento-card">


            <h3>
                ${atendimento.cliente}
            </h3>


            <p>
                ✂ ${atendimento.servico}
            </p>


            <p>
                📅 ${new Date(atendimento.data)
                    .toLocaleDateString("pt-BR")}
            </p>


            <p>
                ⏰ ${atendimento.horario}
            </p>



           <button 
class="btn-realizado" 
data-id="${atendimento.id}">
    ✅ Realizado
</button>


        </div>


        `;


        });

        document.querySelectorAll(".btn-realizado").forEach(botao => {


            botao.addEventListener("click", () => {


                const id = botao.dataset.id;


                const card = botao.closest(".atendimento-card");


                marcarRealizado(id, card);


            });


        });



    })

    .catch(err => console.log(err));

// ===============================
// FEEDBACK VISUAL (TOAST)
// ===============================

function mostrarToast(mensagem, tipo = "sucesso") {

    let container =
        document.getElementById("toastContainer");

    if (!container) {

        container =
            document.createElement("div");

        container.id =
            "toastContainer";

        container.className =
            "toast-container";

        document.body.appendChild(container);

    }

    const toast =
        document.createElement("div");

    toast.className =
        `toast toast-${tipo}`;

    const icone =
        tipo === "sucesso"
            ? `<svg class="toast-icone" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
            : `<svg class="toast-icone" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;

    toast.innerHTML = `
        <div class="toast-icone-box">
            ${icone}
        </div>
        <span class="toast-texto">${mensagem}</span>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add("visivel");
    });

    setTimeout(() => {
        toast.classList.remove("visivel");
        setTimeout(() => {
            toast.remove();
        }, 350);
    }, 3500);

}


// ===============================
// MARCAR COMO REALIZADO
// ===============================


function marcarRealizado(id, card) {

    fetch(`${API}/agendamentos/${id}/realizado`, {

        method: "PUT"

    })

        .then(resposta =>
            resposta.json().then(resultado => ({
                ok: resposta.ok,
                dados: resultado
            }))
        )

        .then(({ ok, dados }) => {

            if (!ok) {

                throw new Error(
                    dados.erro ||
                    "Erro ao marcar atendimento"
                );

            }


            console.log(
                dados.mensagem
            );


            // Remove da lista de próximos atendimentos
            if (card) {

                card.remove();

            }


            // Atualiza os cards do dashboard
            carregarResumoDashboard();


            // Atualiza gráfico
            carregarGrafico();


            // Atualiza agenda
            if (
                typeof agendaModo !== "undefined"
            ) {

                if (agendaModo === "dia") {

                    carregarAgendaDia();

                }

                else if (
                    agendaModo === "semana"
                ) {

                    carregarAgendaSemana();

                }

                else if (
                    agendaModo === "mes"
                ) {

                    carregarAgendaMes();

                }

            }

            // Notificação visual de sucesso
            mostrarToast("Agendamento realizado com sucesso!", "sucesso");

        })

        .catch(erro => {

            console.log(
                "Erro ao marcar realizado:",
                erro
            );

            mostrarToast(
                erro.message || "Erro ao marcar atendimento como realizado",
                "erro"
            );

        });

}

function irParaPainelCliente() {
    window.location.href = "../index.html";
}






// ===============================
// EFEITO LUZ DO MOUSE
// ===============================


document.addEventListener("mousemove", (e) => {


    document.documentElement.style.setProperty(

        "--mouse-x",

        e.clientX + "px"

    );


    document.documentElement.style.setProperty(

        "--mouse-y",

        e.clientY + "px"

    );


});


// ============================================================
// AGENDA ADMINISTRATIVA
// ============================================================

let agendaModo = "dia";

let agendaDataAtual = new Date();


// ------------------------------------------------------------
// ELEMENTOS
// ------------------------------------------------------------

const agendaDia = document.getElementById("agendaDia");
const agendaSemana = document.getElementById("agendaSemana");
const agendaMes = document.getElementById("agendaMes");

const agendaTitulo = document.getElementById("agendaTitulo");
const agendaPeriodo = document.getElementById("agendaPeriodo");

const agendaAnterior = document.getElementById("agendaAnterior");
const agendaHoje = document.getElementById("agendaHoje");
const agendaProximo = document.getElementById("agendaProximo");

const agendaSemanaGrid =
    document.getElementById("agendaSemanaGrid");

const calendarioMes =
    document.getElementById("calendarioMes");

const botoesAgendaModo =
    document.querySelectorAll(".agenda-modo");


// ------------------------------------------------------------
// FORMATADORES
// ------------------------------------------------------------

function dataParaString(data) {

    const ano = data.getFullYear();

    const mes = String(data.getMonth() + 1)
        .padStart(2, "0");

    const dia = String(data.getDate())
        .padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}


function formatarDataCompleta(data) {

    return data.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}


function formatarDataCurta(data) {

    return data.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit"
    });
}


function nomeDiaSemana(data) {

    return data.toLocaleDateString("pt-BR", {
        weekday: "short"
    }).replace(".", "");
}


function nomeMes(data) {

    return data.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
    });
}


function normalizarData(dataString) {

    const partes = dataString.split("-");

    return new Date(
        Number(partes[0]),
        Number(partes[1]) - 1,
        Number(partes[2])
    );
}


// ------------------------------------------------------------
// CORES / STATUS
// ------------------------------------------------------------

function classeStatus(status) {

    switch (status) {

        case "confirmado":
            return "status-confirmado";

        case "realizado":
            return "status-realizado";

        case "cancelado":
            return "status-cancelado";

        default:
            return "status-pendente";
    }
}


function textoStatus(status) {

    switch (status) {

        case "confirmado":
            return "Confirmado";

        case "realizado":
            return "Realizado";

        case "cancelado":
            return "Cancelado";

        default:
            return "Pendente";
    }
}


// ------------------------------------------------------------
// BUSCAR AGENDA DE UMA DATA
// ------------------------------------------------------------

async function buscarAgendaPorData(data) {

    const dataString = dataParaString(data);

    const resposta = await fetch(
        `${API}/dashboard/agenda?data=${dataString}`
    );

    if (!resposta.ok) {

        throw new Error(
            "Erro ao buscar agenda"
        );

    }

    return await resposta.json();
}


// ------------------------------------------------------------
// RENDERIZAR AGENDAMENTO
// ------------------------------------------------------------

function criarAgendamentoHTML(atendimento) {

    const statusClasse =
        classeStatus(atendimento.status);

    const statusTexto =
        textoStatus(atendimento.status);

    let botao = "";

    if (
        atendimento.status !== "realizado" &&
        atendimento.status !== "cancelado"
    ) {

        botao = `
            <button
                class="agenda-realizado-btn"
                onclick="marcarRealizadoAgenda(${atendimento.id})">
                ✓ Marcar como realizado
            </button>
        `;

    }


    return `

        <div class="agenda-atendimento">

            <div class="agenda-horario">

                ${atendimento.horario}

            </div>


            <div class="agenda-detalhes">

                <h3>
                    ${atendimento.cliente}
                </h3>

                <p class="agenda-servico">
                    ✂ ${atendimento.servico}
                </p>

                <p class="agenda-preco">
                    R$ ${Number(atendimento.preco)
                        .toFixed(2)
                        .replace(".", ",")}
                </p>

            </div>


            <div class="agenda-acoes">

                <span class="agenda-status ${statusClasse}">
                    ${statusTexto}
                </span>

                ${botao}

            </div>

        </div>

    `;

}


// ------------------------------------------------------------
// VISUALIZAÇÃO DIÁRIA
// ------------------------------------------------------------

async function carregarAgendaDia() {

    agendaDia.innerHTML = `
        <div class="agenda-loading">
            Carregando...
        </div>
    `;


    try {

        const atendimentos =
            await buscarAgendaPorData(
                agendaDataAtual
            );


        agendaTitulo.textContent =
            formatarDataCompleta(
                agendaDataAtual
            );

        agendaPeriodo.textContent =
            "Visualização diária";


        if (atendimentos.length === 0) {

            agendaDia.innerHTML = `

                <div class="agenda-vazia">

                    <div class="agenda-vazia-icone">
                        📅
                    </div>

                    <h3>
                        Nenhum atendimento
                    </h3>

                    <p>
                        Não existem agendamentos para este dia.
                    </p>

                </div>

            `;

            return;

        }


        agendaDia.innerHTML =
            atendimentos
                .map(criarAgendamentoHTML)
                .join("");

    }

    catch (erro) {

        console.error(
            "Erro ao carregar agenda:",
            erro
        );

        agendaDia.innerHTML = `

            <div class="agenda-vazia">

                <h3>
                    Não foi possível carregar a agenda.
                </h3>

            </div>

        `;

    }

}


// ------------------------------------------------------------
// SEMANA
// ------------------------------------------------------------

function obterInicioSemana(data) {

    const resultado =
        new Date(data);

    const dia =
        resultado.getDay();

    resultado.setDate(
        resultado.getDate() - dia
    );

    return resultado;

}


async function carregarAgendaSemana() {

    agendaSemanaGrid.innerHTML = `
        <div class="agenda-loading">
            Carregando semana...
        </div>
    `;


    const inicio =
        obterInicioSemana(
            agendaDataAtual
        );


    const dias = [];


    for (let i = 0; i < 7; i++) {

        const data =
            new Date(inicio);

        data.setDate(
            inicio.getDate() + i
        );

        dias.push(data);

    }


    agendaTitulo.textContent =
        `${formatarDataCurta(dias[0])} - ${formatarDataCurta(dias[6])}`;

    agendaPeriodo.textContent =
        "Visualização semanal";


    try {

        const resultados =
            await Promise.all(
                dias.map(
                    data => buscarAgendaPorData(data)
                )
            );


        agendaSemanaGrid.innerHTML = dias
            .map((data, indice) => {

                const atendimentos =
                    resultados[indice];

                const hoje =
                    dataParaString(data) ===
                    dataParaString(new Date());


                return `

                    <div
                        class="semana-dia
                        ${hoje ? "semana-dia-hoje" : ""}">

                        <div class="semana-dia-topo">

                            <span class="semana-nome">
                                ${nomeDiaSemana(data)}
                            </span>

                            <strong>
                                ${data.getDate()}
                            </strong>

                        </div>


                        <div class="semana-atendimentos">

                            ${
                                atendimentos.length === 0

                                ?

                                `
                                    <div class="semana-vazio">
                                        Livre
                                    </div>
                                `

                                :

                                atendimentos
                                    .map(atendimento => `

                                        <div
                                            class="semana-evento
                                            ${classeStatus(
                                                atendimento.status
                                            )}"

                                            onclick="
                                                irParaDiaAgenda(
                                                    '${dataParaString(data)}'
                                                )
                                            ">

                                            <strong>
                                                ${atendimento.horario}
                                            </strong>

                                            <span>
                                                ${atendimento.cliente}
                                            </span>

                                            <small>
                                                ${atendimento.servico}
                                            </small>

                                        </div>

                                    `)
                                    .join("")

                            }

                        </div>

                    </div>

                `;

            })
            .join("");

    }

    catch (erro) {

        console.error(
            "Erro ao carregar semana:",
            erro
        );

        agendaSemanaGrid.innerHTML = `
            <div class="agenda-vazia">
                Erro ao carregar a semana.
            </div>
        `;

    }

}


// ------------------------------------------------------------
// MÊS
// ------------------------------------------------------------

async function carregarAgendaMes() {

    calendarioMes.innerHTML = `
        <div class="agenda-loading">
            Carregando calendário...
        </div>
    `;


    const ano =
        agendaDataAtual.getFullYear();

    const mes =
        agendaDataAtual.getMonth();


    agendaTitulo.textContent =
        nomeMes(agendaDataAtual);

    agendaPeriodo.textContent =
        "Visualização mensal";


    const primeiroDia =
        new Date(
            ano,
            mes,
            1
        );


    const ultimoDia =
        new Date(
            ano,
            mes + 1,
            0
        );


    const quantidadeDias =
        ultimoDia.getDate();


    const diasAntes =
        primeiroDia.getDay();


    const datas = [];


    for (let i = 0; i < quantidadeDias; i++) {

        datas.push(
            new Date(
                ano,
                mes,
                i + 1
            )
        );

    }


    try {

        const resultados =
            await Promise.all(
                datas.map(
                    data => buscarAgendaPorData(data)
                )
            );


        let html = "";


        for (
            let i = 0;
            i < diasAntes;
            i++
        ) {

            html += `
                <div class="calendario-dia calendario-vazio">
                </div>
            `;

        }


        datas.forEach((data, indice) => {

            const atendimentos =
                resultados[indice];


            const hoje =
                dataParaString(data) ===
                dataParaString(new Date());


            html += `

                <button
                    class="
                        calendario-dia
                        ${hoje ? "calendario-hoje" : ""}
                        ${atendimentos.length > 0
                            ? "calendario-com-evento"
                            : ""}
                    "
                    onclick="
                        irParaDiaAgenda(
                            '${dataParaString(data)}'
                        )
                    ">

                    <span class="calendario-numero">
                        ${data.getDate()}
                    </span>

                    ${
                        atendimentos.length > 0

                        ?

                        `
                            <span class="calendario-eventos">
                                ${atendimentos.length}
                                atendimento${atendimentos.length > 1 ? "s" : ""}
                            </span>
                        `

                        :

                        `
                            <span class="calendario-sem-evento">
                                —
                            </span>
                        `
                    }

                </button>

            `;

        });


        calendarioMes.innerHTML = html;

    }

    catch (erro) {

        console.error(
            "Erro ao carregar mês:",
            erro
        );

        calendarioMes.innerHTML = `
            <div class="agenda-vazia">
                Erro ao carregar calendário.
            </div>
        `;

    }

}


// ------------------------------------------------------------
// IR PARA UM DIA ESPECÍFICO
// ------------------------------------------------------------

function irParaDiaAgenda(dataString) {

    agendaDataAtual =
        normalizarData(dataString);

    alterarModoAgenda("dia");

}


// ------------------------------------------------------------
// ALTERAR MODO
// ------------------------------------------------------------

function alterarModoAgenda(modo) {

    agendaModo = modo;


    botoesAgendaModo.forEach(botao => {

        botao.classList.toggle(
            "ativo",
            botao.dataset.modo === modo
        );

    });


    agendaDia.classList.toggle(
        "agenda-oculto",
        modo !== "dia"
    );

    agendaSemana.classList.toggle(
        "agenda-oculto",
        modo !== "semana"
    );

    agendaMes.classList.toggle(
        "agenda-oculto",
        modo !== "mes"
    );


    if (modo === "dia") {

        carregarAgendaDia();

    }


    if (modo === "semana") {

        carregarAgendaSemana();

    }


    if (modo === "mes") {

        carregarAgendaMes();

    }

}


// ------------------------------------------------------------
// NAVEGAÇÃO
// ------------------------------------------------------------

function navegarAgenda(direcao) {

    if (agendaModo === "dia") {

        agendaDataAtual.setDate(
            agendaDataAtual.getDate() + direcao
        );

        carregarAgendaDia();

        return;
    }


    if (agendaModo === "semana") {

        agendaDataAtual.setDate(
            agendaDataAtual.getDate() + (7 * direcao)
        );

        carregarAgendaSemana();

        return;
    }


    if (agendaModo === "mes") {

        agendaDataAtual.setMonth(
            agendaDataAtual.getMonth() + direcao
        );

        carregarAgendaMes();

    }

}


// ------------------------------------------------------------
// EVENTOS DOS BOTÕES
// ------------------------------------------------------------

botoesAgendaModo.forEach(botao => {

    botao.addEventListener(
        "click",
        () => {

            alterarModoAgenda(
                botao.dataset.modo
            );

        }
    );

});


if (agendaAnterior) {

    agendaAnterior.addEventListener(
        "click",
        () => navegarAgenda(-1)
    );

}


if (agendaProximo) {

    agendaProximo.addEventListener(
        "click",
        () => navegarAgenda(1)
    );

}


if (agendaHoje) {

    agendaHoje.addEventListener(
        "click",
        () => {

            agendaDataAtual =
                new Date();

            alterarModoAgenda(
                agendaModo
            );

        }
    );

}


// ------------------------------------------------------------
// MARCAR COMO REALIZADO NA AGENDA
// ------------------------------------------------------------

async function marcarRealizadoAgenda(id) {

    try {

        const resposta =
            await fetch(
                `${API}/agendamentos/${id}/realizado`,
                {
                    method: "PUT"
                }
            );


        const resultado =
            await resposta.json();


        if (!resposta.ok) {

            throw new Error(
                resultado.erro ||
                "Erro ao marcar atendimento"
            );

        }


        if (agendaModo === "dia") {

            carregarAgendaDia();

        }

        else if (agendaModo === "semana") {

            carregarAgendaSemana();

        }

        else {

            carregarAgendaMes();

        }


        carregarResumoDashboard();

        carregarGrafico();

        // Notificação visual de sucesso
        mostrarToast("Agendamento realizado com sucesso!", "sucesso");

    }

    catch (erro) {

        console.error(
            "Erro ao marcar realizado:",
            erro
        );

        mostrarToast(
            erro.message || "Não foi possível marcar o atendimento como realizado.",
            "erro"
        );

    }

}


// ------------------------------------------------------------
// INICIALIZAÇÃO
// ------------------------------------------------------------

alterarModoAgenda("dia");