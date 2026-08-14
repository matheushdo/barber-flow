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

const token = localStorage.getItem("token");


// ============================================================
// VERIFICAR USUÁRIO LOGADO
// ============================================================

function obterUsuarioLogado() {

    const usuario =
        localStorage.getItem("usuario");

    if (!usuario || !token) {

        window.location.href = "login.html";

        return null;

    }

    try {

        return JSON.parse(usuario);

    } catch (erro) {

        console.error("Erro ao ler usuário:", erro);

        localStorage.removeItem("usuario");

        window.location.href = "login.html";

        return null;

    }

}


// ============================================================
// FEEDBACK
// ============================================================

function mostrarFeedback(
    titulo,
    mensagem,
    sucesso = true
) {

    let feedback =
        document.getElementById("feedback");


    if (!feedback) {

        feedback =
            document.createElement("div");

        feedback.id = "feedback";

        document.body.appendChild(feedback);

    }


    feedback.innerHTML = `

        <div class="feedback-caixa ${sucesso ? "sucesso" : "erro"}">

            <strong>
                ${titulo}
            </strong>

            <span>
                ${mensagem}
            </span>

        </div>

    `;


    setTimeout(() => {

        feedback.innerHTML = "";

    }, 4000);

}


// ============================================================
// FORMATAR DATA
// ============================================================

function formatarData(data) {

    if (!data) {
        return "-";
    }


    const partes = data.split("-");


    if (partes.length !== 3) {
        return data;
    }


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

function criarCard(
    agendamento,
    permitirCancelar
) {

    const card =
        document.createElement("article");


    card.className =
        "agendamento-card";


    const status =
        formatarStatus(
            agendamento.status
        );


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
                    ${formatarData(
        agendamento.data
    )}
                </span>

            </div>


            <div class="info-item">

                <span class="info-label">
                    Horário
                </span>

                <span class="info-valor">
                    ${agendamento.horario || "-"}
                </span>

            </div>


            <div class="info-item">

                <span class="info-label">
                    Valor
                </span>

                <span class="info-valor preco">
                    ${formatarPreco(
        agendamento.preco
    )}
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


        botao.type =
            "button";


        botao.className =
            "btn-cancelar";


        botao.textContent =
            "Cancelar agendamento";


        botao.addEventListener(
            "click",
            () => {

                cancelarAgendamento(
                    agendamento.id,
                    botao
                );

            }
        );


        card.appendChild(botao);

    }


    return card;

}


// ============================================================
// ESTADO VAZIO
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
// CARREGAR AGENDAMENTOS
// ============================================================

async function carregarAgendamentos() {

    const usuario =
        obterUsuarioLogado();


    if (!usuario) {
        return;
    }


    if (!usuario.id) {

        localStorage.removeItem("usuario");

        window.location.href =
            "login.html";

        return;

    }


    try {

        const resposta =
            await fetch(
                `${API}/agendamentos/usuario/${usuario.id}`,
                {
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                }
            );


        if (!resposta.ok) {

            throw new Error(
                "Não foi possível buscar seus agendamentos."
            );

        }


        const agendamentos =
            await resposta.json();


        proximosContainer.innerHTML = "";

        historicoContainer.innerHTML = "";


        // ====================================================
        // SEPARAR AGENDAMENTOS
        // ====================================================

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

        console.error(
            "Erro ao carregar agendamentos:",
            erro
        );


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
                    agendamentos.
                </p>

                <button
                    type="button"
                    class="btn-agendar"
                    onclick="carregarAgendamentos()"
                >
                    Tentar novamente
                </button>

            </div>

        `;


        historicoContainer.innerHTML = "";

    }

}


// ============================================================
// MODAL DE CONFIRMAÇÃO
// ============================================================

function mostrarModalConfirmacao(callback) {

    let modal =
        document.getElementById("modalConfirmacao");


    if (!modal) {

        modal =
            document.createElement("div");

        modal.id =
            "modalConfirmacao";

        modal.innerHTML = `

            <div class="modal-overlay">

                <div class="modal-caixa">

                    <div class="modal-icone">
                        ?
                    </div>

                    <h3>
                        Cancelar agendamento?
                    </h3>

                    <p>
                        Tem certeza que deseja cancelar
                        este agendamento?
                    </p>

                    <div class="modal-acoes">

                        <button
                            type="button"
                            class="modal-voltar"
                            id="modalVoltar"
                        >
                            Voltar
                        </button>

                        <button
                            type="button"
                            class="modal-confirmar"
                            id="modalConfirmar"
                        >
                            Cancelar agendamento
                        </button>

                    </div>

                </div>

            </div>

        `;

        document.body.appendChild(modal);

    }


    modal.classList.add("aberto");


    const voltar =
        document.getElementById("modalVoltar");

    const confirmar =
        document.getElementById("modalConfirmar");


    voltar.onclick = function () {

        modal.classList.remove("aberto");

    };


    confirmar.onclick = function () {

        modal.classList.remove("aberto");

        callback();

    };


    const overlay =
        modal.querySelector(".modal-overlay");


    overlay.onclick = function (evento) {

        if (
            evento.target === overlay
        ) {

            modal.classList.remove("aberto");

        }

    };

}


// ============================================================
// CANCELAR AGENDAMENTO
// ============================================================

async function cancelarAgendamento(
    id,
    botao
) {

    mostrarModalConfirmacao(
        async function () {

            try {

                botao.disabled = true;

                botao.textContent =
                    "Cancelando...";


                const resposta =
                    await fetch(
                        `${API}/agendamentos/${id}`,
                        {
                            method: "DELETE",
                            headers: {
                                "Authorization": `Bearer ${token}`
                            }
                        }
                    );


                let dados = {};

                try {

                    dados =
                        await resposta.json();

                } catch {

                    dados = {};

                }


                if (!resposta.ok) {

                    throw new Error(
                        dados.erro ||
                        dados.mensagem ||
                        "Não foi possível cancelar o agendamento."
                    );

                }


                mostrarFeedback(
                    "Agendamento cancelado",
                    dados.mensagem ||
                    "Seu agendamento foi cancelado com sucesso.",
                    true
                );


                await carregarAgendamentos();


            } catch (erro) {

                console.error(
                    "Erro ao cancelar:",
                    erro
                );


                mostrarFeedback(
                    "Erro",
                    erro.message ||
                    "Não foi possível cancelar o agendamento.",
                    false
                );


                botao.disabled = false;

                botao.textContent =
                    "Cancelar agendamento";

            }

        }
    );

}


// ============================================================
// LOGOUT
// ============================================================

if (logoutLink) {

    logoutLink.addEventListener(
        "click",
        function (evento) {

            evento.preventDefault();


            localStorage.removeItem(
                "usuario"
            );

            localStorage.removeItem(
                "token"
            );


            window.location.href =
                "index.html";

        }
    );

}


// ============================================================
// INICIALIZAÇÃO
// ============================================================

carregarAgendamentos();
