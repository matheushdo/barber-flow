import { api } from "../api.js";
import {
    DIAS_CURTOS, dataCurta, dataPorExtenso, duracao, hoje, hora, mesDe, nomeDoMes, paraData, paraHorario,
    paraMinutos, plural, preco, somarDias, somarMeses, telefone
} from "../formatos.js";
import { abrirDialogo, comBotao, confirmar, esqueletos, html, icone, mostrar, recado } from "../interface.js";
import { abrirReserva } from "./reserva.js";

const ALTURA_MINUTO = 1.6;
const SITUACAO = { pendente: "Pendente", confirmado: "Confirmado", realizado: "Realizado", cancelado: "Cancelado" };

const inicioDaSemana = (data) => somarDias(data, -((paraData(data).getDay() + 6) % 7));

function periodoVisivel(modo, data) {
    if (modo === "dia") return { de: data, ate: data };
    if (modo === "semana") {
        const de = inicioDaSemana(data);
        return { de, ate: somarDias(de, 6) };
    }
    const de = `${mesDe(data)}-01`;
    return { de, ate: somarDias(`${somarMeses(mesDe(data), 1)}-01`, -1) };
}

// Cabe na coluna da semana: "Eduardo L."
function nomeCurto(nome) {
    const [primeiro, ...resto] = nome.trim().split(/\s+/);
    return resto.length ? `${primeiro} ${resto.at(-1)[0]}.` : primeiro;
}

// Atendimentos que se cruzam (de dados antigos) dividem a largura da coluna.
function distribuir(itens) {
    const posicionados = [];
    let grupo = [];
    let fimDoGrupo = 0;

    const fechar = () => {
        const faixas = Math.max(0, ...grupo.map((item) => item.faixa)) + 1;
        posicionados.push(...grupo.map((item) => ({ ...item, faixas })));
        grupo = [];
    };

    for (const item of itens) {
        const inicio = paraMinutos(item.horario);
        if (inicio >= fimDoGrupo) fechar();
        const ocupadas = grupo.filter((outro) => outro.fim > inicio).map((outro) => outro.faixa);
        let faixa = 0;
        while (ocupadas.includes(faixa)) faixa += 1;
        const fim = inicio + item.duracao;
        grupo.push({ ...item, inicio, fim, faixa });
        fimDoGrupo = Math.max(fimDoGrupo, fim);
    }
    fechar();
    return posicionados;
}

function grade({ de, ate, agendamentos, funcionamento, bloqueios }) {
    const dias = [];
    for (let data = de; data <= ate; data = somarDias(data, 1)) dias.push(data);

    const periodos = funcionamento.flatMap((dia) => dia.periodos);
    const inicios = [...periodos.map((item) => paraMinutos(item.inicio)), ...agendamentos.map((item) => paraMinutos(item.horario))];
    const fins = [...periodos.map((item) => paraMinutos(item.fim)), ...agendamentos.map((item) => paraMinutos(item.horario) + item.duracao)];
    const abre = Math.floor(Math.min(...inicios, 9 * 60) / 60) * 60;
    const fecha = Math.ceil(Math.max(...fins, 18 * 60) / 60) * 60;
    const horas = Array.from({ length: (fecha - abre) / 60 + 1 }, (_, i) => abre + i * 60);
    const topo = (minutos) => (minutos - abre) * ALTURA_MINUTO;
    const caixa = (inicio, fim) => {
        const de = Math.max(inicio, abre);
        return `top:${topo(de)}px;height:${Math.max(0, Math.min(fim, fecha) - de) * ALTURA_MINUTO}px`;
    };
    const momento = new Date();
    const minutosAgora = momento.getHours() * 60 + momento.getMinutes();

    return html`
        <div class="grade ${dias.length > 1 ? "semana" : ""}" data-css="--dias:${dias.length}" tabindex="0" role="region" aria-label="Agenda">
            <div class="grade-canto"></div>
            ${dias.map((data) => {
                const rotulo = html`${DIAS_CURTOS[paraData(data).getDay()]} <strong>${paraData(data).getDate()}</strong>`;
                const classe = `grade-dia ${data === hoje() ? "hoje" : ""}`;
                return dias.length > 1
                    ? html`<button type="button" class="${classe}" data-ir="${data}" aria-label="Abrir ${dataPorExtenso(data)}">${rotulo}</button>`
                    : html`<div class="${classe}">${rotulo}</div>`;
            })}
            <div class="grade-horas" data-css="height:${topo(fecha)}px">
                ${horas.slice(0, -1).map((minutos) => html`<span data-css="top:${topo(minutos)}px">${hora(paraHorario(minutos))}</span>`)}
            </div>
            ${dias.map((data) => html`
                <div class="coluna" data-coluna="${data}" data-abre="${abre}">
                    ${funcionamento[paraData(data).getDay()].periodos.map((item) => html`
                        <div class="aberta" data-css="${caixa(paraMinutos(item.inicio), paraMinutos(item.fim))}"></div>`)}
                    ${horas.slice(1, -1).map((minutos) => html`<div class="linha-hora" data-css="top:${topo(minutos)}px"></div>`)}
                    ${bloqueios.filter((item) => item.data_inicio <= data && item.data_fim >= data).map((item) => html`
                        <div class="bloqueio" data-css="${item.dia_inteiro ? caixa(abre, fecha) : caixa(paraMinutos(item.hora_inicio), paraMinutos(item.hora_fim))}">
                            ${item.motivo || item.tipo}</div>`)}
                    ${data === hoje() && minutosAgora >= abre && minutosAgora <= fecha
                        && html`<div class="agora" data-css="top:${topo(minutosAgora)}px"></div>`}
                    ${distribuir(agendamentos.filter((item) => item.data === data)).map((item) => html`
                        <button type="button" class="atendimento ${item.status} ${item.duracao < 30 && "curto"}" data-agendamento="${item.id}"
                            title="${item.horario} ${item.cliente}, ${item.servico}"
                            aria-label="${item.horario}, ${item.cliente}, ${item.servico}, ${SITUACAO[item.status]}"
                            data-css="${caixa(item.inicio, item.fim)};left:calc(${(item.faixa / item.faixas) * 100}% + 2px);width:calc(${100 / item.faixas}% - 4px)">
                            <strong>${item.horario} ${dias.length > 1 ? nomeCurto(item.cliente) : item.cliente}</strong><span>${item.servico}</span>
                        </button>`)}
                </div>`)}
        </div>
        <div class="legenda" aria-label="Legenda">
            <span class="selo pendente">Pendente</span>
            <span class="selo confirmado">Confirmado</span>
            <span class="selo realizado">Realizado</span>
        </div>`;
}

function mesInteiro({ de, ate, agendamentos }) {
    const primeiro = inicioDaSemana(de);
    const dias = [];
    for (let data = primeiro; data <= ate || dias.length % 7; data = somarDias(data, 1)) dias.push(data);

    return html`
        <div class="mes">
            ${[1, 2, 3, 4, 5, 6, 0].map((dia) => html`<span>${DIAS_CURTOS[dia]}</span>`)}
            ${dias.map((data) => {
                if (data < de || data > ate) return html`<div class="fora"></div>`;
                const total = agendamentos.filter((item) => item.data === data).length;
                return html`
                    <button type="button" data-ir="${data}" class="${data === hoje() ? "hoje" : ""}"
                        aria-label="${dataPorExtenso(data)}, ${plural(total, "atendimento", "atendimentos")}">
                        <strong>${paraData(data).getDate()}</strong>
                        ${total > 0 && html`<span class="quantos">${total}<i> ${total === 1 ? "atendimento" : "atendimentos"}</i></span>`}
                    </button>`;
            })}
        </div>`;
}

function abrirFicha(item, aoMudar) {
    const emAberto = ["pendente", "confirmado"].includes(item.status);
    const dialogo = abrirDialogo(item.cliente, html`
        <dl class="ficha">
            <dt>Serviço</dt><dd>${item.servico}</dd>
            <dt>Quando</dt><dd>${dataPorExtenso(item.data)}, às ${hora(item.horario)} (${duracao(item.duracao)})</dd>
            <dt>Valor</dt><dd>${preco(item.preco)}</dd>
            <dt>Telefone</dt><dd>${item.telefone
                ? html`<a href="https://wa.me/55${item.telefone}" target="_blank" rel="noopener">${telefone(item.telefone)}</a>`
                : "Não informado"}</dd>
            <dt>Situação</dt><dd><span class="selo ${item.status}">${SITUACAO[item.status]}</span></dd>
        </dl>
        <div class="dialogo-acoes">
            ${emAberto && html`
                <button type="button" class="botao perigo" data-status="cancelado">Cancelar</button>
                <button type="button" class="botao contorno" data-remarcar>Remarcar</button>`}
            ${item.status === "pendente" && html`<button type="button" class="botao" data-status="confirmado">Confirmar</button>`}
            ${emAberto && item.data <= hoje() && html`<button type="button" class="botao" data-status="realizado">Concluir atendimento</button>`}
            ${item.status === "realizado" && html`<button type="button" class="botao contorno" data-status="confirmado">Desfazer conclusão</button>`}
        </div>`);

    dialogo.addEventListener("click", async (evento) => {
        const botao = evento.target.closest("button");
        if (botao?.hasAttribute("data-remarcar")) {
            dialogo.close();
            abrirReserva({ remarcar: item, data: item.data, aoSalvar: aoMudar });
            return;
        }

        const status = botao?.dataset.status;
        if (!status) return;

        if (status === "cancelado" && !await confirmar({
            titulo: "Cancelar atendimento?",
            texto: `${item.cliente}, ${dataCurta(item.data)}, às ${hora(item.horario)}. O cliente não é avisado automaticamente.`,
            acao: "Cancelar atendimento",
            voltar: "Manter"
        })) return;

        await comBotao(botao, async () => {
            await api.salvar(`/agendamentos/${item.id}/status`, { status });
            dialogo.close();
            recado({ confirmado: "Atendimento confirmado.", realizado: "Atendimento concluído.", cancelado: "Atendimento cancelado." }[status]);
            await aoMudar();
        });
    });
}

export function telaAgenda(tela) {
    let modo = matchMedia("(max-width: 48rem)").matches ? "dia" : "semana";
    let data = hoje();
    let agendamentos = [];
    let pedido = 0;

    const titulo = () => {
        if (modo === "dia") return dataPorExtenso(data);
        if (modo === "mes") return nomeDoMes(mesDe(data));
        const { de, ate } = periodoVisivel(modo, data);
        return `${dataCurta(de).split(", ").pop()} a ${dataCurta(ate).split(", ").pop()}`;
    };

    mostrar(tela, html`
        <div class="cabecalho">
            <div>
                <h1 aria-live="polite"></h1>
                <p data-resumo></p>
            </div>
            <div class="grupo">
                <button type="button" class="botao contorno icone-so" data-passo="-1" aria-label="Anterior">${icone("esquerda")}</button>
                <button type="button" class="botao contorno" data-hoje>Hoje</button>
                <button type="button" class="botao contorno icone-so" data-passo="1" aria-label="Próximo">${icone("direita")}</button>
                <div class="segmentos" role="group" aria-label="Visualização">
                    <button type="button" data-modo="dia">Dia</button>
                    <button type="button" data-modo="semana">Semana</button>
                    <button type="button" data-modo="mes">Mês</button>
                </div>
                <button type="button" class="botao" data-novo>${icone("mais")} Agendar</button>
            </div>
        </div>
        <div data-area></div>`);

    const area = tela.querySelector("[data-area]");

    async function carregar({ manterRolagem = false } = {}) {
        const numero = pedido += 1;
        const rolagem = area.querySelector(".grade")?.scrollTop;
        const { de, ate } = periodoVisivel(modo, data);

        tela.querySelector("h1").textContent = titulo();
        for (const botao of tela.querySelectorAll("[data-modo]")) {
            botao.setAttribute("aria-pressed", botao.dataset.modo === modo);
        }
        if (!manterRolagem) mostrar(area, esqueletos(1, "28rem"));

        try {
            const [todos, funcionamento, bloqueios] = await Promise.all([
                api.ler(`/agendamentos?de=${de}&ate=${ate}`),
                api.ler("/agenda/funcionamento"),
                api.ler(`/agenda/bloqueios?de=${de}`)
            ]);
            if (numero !== pedido) return;

            agendamentos = todos.filter((item) => item.status !== "cancelado");
            const cancelados = todos.length - agendamentos.length;
            const soma = agendamentos.reduce((total, item) => total + item.preco, 0);

            tela.querySelector("[data-resumo]").textContent = [
                plural(agendamentos.length, "atendimento", "atendimentos"),
                agendamentos.length > 0 && `${preco(soma)} no total`,
                cancelados > 0 && plural(cancelados, "cancelado", "cancelados")
            ].filter(Boolean).join(" · ");

            mostrar(area, modo === "mes"
                ? mesInteiro({ de, ate, agendamentos })
                : grade({ de, ate, agendamentos, funcionamento, bloqueios }));

            const elemento = area.querySelector(".grade");
            if (elemento) {
                const agora = elemento.querySelector(".agora");
                elemento.scrollTop = manterRolagem ? rolagem : agora ? agora.offsetTop - 160 : 0;
            }
        } catch (erro) {
            if (numero === pedido) mostrar(area, html`<p class="aviso erro">${erro.message}</p>`);
        }
    }

    const recarregar = () => carregar({ manterRolagem: true });

    tela.addEventListener("click", (evento) => {
        const alvo = evento.target;
        const botao = alvo.closest("button");
        const coluna = alvo.closest(".coluna");

        if (botao?.dataset.agendamento) {
            abrirFicha(agendamentos.find((item) => item.id === Number(botao.dataset.agendamento)), recarregar);
        } else if (botao?.dataset.ir) {
            data = botao.dataset.ir;
            modo = "dia";
            carregar();
        } else if (botao?.dataset.modo) {
            modo = botao.dataset.modo;
            carregar();
        } else if (botao?.dataset.passo) {
            const passo = Number(botao.dataset.passo);
            data = modo === "mes" ? `${somarMeses(mesDe(data), passo)}-01` : somarDias(data, passo * (modo === "semana" ? 7 : 1));
            carregar();
        } else if (botao?.hasAttribute("data-hoje")) {
            data = hoje();
            carregar();
        } else if (botao?.hasAttribute("data-novo")) {
            abrirReserva({ data: modo === "dia" && data >= hoje() ? data : hoje(), aoSalvar: recarregar });
        } else if (coluna && !alvo.closest(".bloqueio") && coluna.dataset.coluna >= hoje()) {
            const minutos = Number(coluna.dataset.abre) + (evento.clientY - coluna.getBoundingClientRect().top) / ALTURA_MINUTO;
            abrirReserva({
                data: coluna.dataset.coluna,
                horario: paraHorario(Math.floor(minutos / 15) * 15),
                aoSalvar: recarregar
            });
        }
    });

    // Reservas feitas pelo site aparecem sem precisar atualizar a página.
    const relogio = setInterval(() => {
        if (!tela.isConnected) clearInterval(relogio);
        else if (!document.hidden && !document.querySelector("dialog[open]")) recarregar();
    }, 60000);

    carregar();
}
