const API = "http://localhost:3000";


// ============================================================
// ELEMENTOS
// ============================================================

const proximosContainer =
    document.getElementById("proximosAgendamentos");

const historicoContainer =
    document.getElementById("historicoAgendamentos");

const logoutLink =
    document.getElementById("logoutLink");


// ============================================================
// VERIFICAR USUÁRIO LOGADO
// ============================================================

function obterUsuarioLogado() {

    const usuario =
        localStorage.getItem("usuario");

    if (!usuario) {

        window.location.href = "login.html";

        return null;

    }

    try {

        return JSON.parse(usuario);

    } catch (erro) {

        console.error(
            "Erro ao ler usuário:",
            erro
        );

        localStorage.removeItem("usuario");

        window.location.href = "login.html";

        return null;

    }

}


// ============================================================
// FORMATAR DATA
// ============================================================

function formatarData(data) {

    const partes = data.split("-");

    const ano = partes[0];
    const mes = partes[1];
    const dia = partes[2];

    return `${dia}/${mes}/${ano}`;

}


// ============================================================
// FORMATAR PREÇO
// ============================================================

function formatarPreco(preco) {

    return Number(preco).toLocaleString(
        "pt-BR",
        {
            style: "currency",
            currency: "BRL"
        }
    );

}


// ============================================================
// STATUS
// ============================================================

function formatarStatus(status) {

    if (status === "realizado") {

        return {
            texto: "Realizado",
            classe: "realizado"
        };

    }


    return {
        texto: "Agendado",
        classe: "agendado"
    };

}


// ============================================================
// CRIAR CARD
// ============================================================

function criarCard(agendamento, permitirCancelar) {

    const card =
        document.createElement("article");

    card.className = "agendamento-card";


    const status =
        formatarStatus(agendamento.status);


    card.innerHTML = `

        <div class="card-topo">

            <h3 class="servico">
                ${agendamento.servico}
            </h3>

            <span class="status ${status.classe}">
                ${status.texto}
            </span>

        </div>


        <div class="card-info">

            <div class="info-item">

                <span class="info-label">
                    Data
                </span>

                <span class="info-valor">
                    ${formatarData(agendamento.data)}
                </span>

            </div>


            <div class="info-item">

                <span class="info-label">
                    Horário
                </span>

                <span class="info-valor">
                    ${agendamento.horario}
                </span>

            </div>


            <div class="info-item">

                <span class="info-label">
                    Valor
                </span>

                <span class="info-valor preco">
                    ${formatarPreco(agendamento.preco)}
                </span>

            </div>

        </div>

    `;


    // ========================================================
    // BOTÃO CANCELAR
    // ========================================================

    if (
        permitirCancelar &&
        agendamento.status !== "realizado"
    ) {

        const botao =
            document.createElement("button");

        botao.className =
            "btn-cancelar";

        botao.textContent =
            "Cancelar agendamento";


        botao.addEventListener(
            "click",
            () => cancelarAgendamento(
                agendamento.id
            )
        );


        card.appendChild(botao);

    }


    return card;

}


// ============================================================
// MOSTRAR ESTADO VAZIO
// ============================================================

function mostrarVazio(
    container,
    tipo
) {

    if (tipo === "proximos") {

        container.innerHTML = `

            <div class="estado-vazio">

                <span class="vazio-icone">
                    📅
                </span>

                <h3>
                    Nenhum agendamento próximo
                </h3>

                <p>
                    Você ainda não possui horários
                    agendados. Que tal marcar seu
                    próximo corte?
                </p>

                <a
                    href="index.html#agendamento"
                    class="btn-agendar"
                >
                    Agendar horário
                </a>

            </div>

        `;

        return;

    }


    container.innerHTML = `

        <div class="estado-vazio">

            <span class="vazio-icone">
                🕘
            </span>

            <h3>
                Nenhum atendimento realizado
            </h3>

            <p>
                Seus atendimentos concluídos
                aparecerão aqui.
            </p>

        </div>

    `;

}


// ============================================================
// BUSCAR AGENDAMENTOS
// ============================================================

async function carregarAgendamentos() {

    const usuario =
        obterUsuarioLogado();


    if (!usuario) {
        return;
    }


    // Verificação defensiva
    if (!usuario.id) {

        console.error(
            "Usuário logado não possui ID."
        );

        localStorage.removeItem("usuario");

        window.location.href = "login.html";

        return;

    }


    try {

        const resposta =
            await fetch(
                `${API}/agendamentos/usuario/${usuario.id}`
            );


        if (!resposta.ok) {

            throw new Error(
                "Erro ao buscar agendamentos."
            );

        }


        const agendamentos =
            await resposta.json();


        proximosContainer.innerHTML = "";
        historicoContainer.innerHTML = "";


        const proximos =
            agendamentos.filter(
                agendamento =>
                    agendamento.status !== "realizado"
            );


        const historico =
            agendamentos.filter(
                agendamento =>
                    agendamento.status === "realizado"
            );


        // ====================================================
        // PRÓXIMOS
        // ====================================================

        if (proximos.length === 0) {

            mostrarVazio(
                proximosContainer,
                "proximos"
            );

        } else {

            proximos.forEach(
                agendamento => {

                    proximosContainer.appendChild(
                        criarCard(
                            agendamento,
                            true
                        )
                    );

                }
            );

        }


        // ====================================================
        // HISTÓRICO
        // ====================================================

        if (historico.length === 0) {

            mostrarVazio(
                historicoContainer,
                "historico"
            );

        } else {

            historico.forEach(
                agendamento => {

                    historicoContainer.appendChild(
                        criarCard(
                            agendamento,
                            false
                        )
                    );

                }
            );

        }

    } catch (erro) {

        console.error(erro);


        proximosContainer.innerHTML = `

            <div class="estado-vazio">

                <span class="vazio-icone">
                    ⚠️
                </span>

                <h3>
                    Não foi possível carregar
                </h3>

                <p>
                    Ocorreu um erro ao buscar seus
                    agendamentos. Tente novamente.
                </p>

            </div>

        `;


        historicoContainer.innerHTML = "";

    }

}


// ============================================================
// CANCELAR AGENDAMENTO
// ============================================================

async function cancelarAgendamento(id) {

    const confirmar =
        confirm(
            "Tem certeza que deseja cancelar este agendamento?"
        );


    if (!confirmar) {
        return;
    }


    try {

        const resposta =
            await fetch(
                `${API}/agendamentos/${id}`,
                {
                    method: "DELETE"
                }
            );


        const dados =
            await resposta.json();


        if (!resposta.ok) {

            throw new Error(
                dados.erro ||
                "Erro ao cancelar agendamento."
            );

        }


        alert(
            dados.mensagem ||
            "Agendamento cancelado com sucesso!"
        );


        carregarAgendamentos();


    } catch (erro) {

        console.error(erro);


        alert(
            erro.message ||
            "Não foi possível cancelar o agendamento."
        );

    }

}


// ============================================================
// LOGOUT
// ============================================================

logoutLink.addEventListener(
    "click",
    function (evento) {

        evento.preventDefault();


        localStorage.removeItem("usuario");


        window.location.href =
            "index.html";

    }
);


// ============================================================
// INICIALIZAÇÃO
// ============================================================

carregarAgendamentos();