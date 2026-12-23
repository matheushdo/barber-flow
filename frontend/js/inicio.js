import { api } from "./api.js";
import {
    DIAS, DIAS_CURTOS, dataPorExtenso, dataRelativa, duracao, hoje, hora, mesDe, paraData, paraMinutos,
    periodosPorExtenso, preco, somarMeses
} from "./formatos.js";
import { fotoDe } from "./fotos.js";
import { esqueletos, html, icone, mostrar } from "./interface.js";

const $ = (seletor) => document.querySelector(seletor);
const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Marca o que entrou na tela; o movimento em si fica no CSS.
const vigia = new IntersectionObserver((itens) => {
    for (const { target, isIntersecting } of itens) {
        if (!isIntersecting) continue;
        target.classList.add("entrou");
        vigia.unobserve(target);
    }
}, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
const observar = (raiz = document) => raiz.querySelectorAll("[data-entra]").forEach((item) => vigia.observe(item));

const painelDeServico = (servico, i) => html`
    <li data-css="--i:${i}">
        <a class="painel-servico" href="/agendar?servico=${servico.id}">
            <img src="${fotoDe(servico.nome)}" alt="" width="720" height="900" loading="lazy">
            <span class="painel-texto">
                <strong class="titulo">${servico.nome}</strong>
                <small>${servico.descricao && `${servico.descricao} · `}${duracao(servico.duracao)}</small>
                <span class="painel-preco titulo">${preco(servico.preco)}</span>
                <span class="painel-ir">Agendar ${icone("seta")}</span>
            </span>
        </a>
    </li>`;

const linhaDePlano = (plano) => html`
    <li><a href="/agendar?servico=${plano.id}">
        <span><strong class="titulo">${plano.nome.replace(/\s+mensal$/i, "")}</strong>
            <small>${plano.descricao || `${duracao(plano.duracao)} por visita`}</small></span>
        <span class="plano-preco titulo">${preco(plano.preco)}<i>/mês</i></span>
        ${icone("seta")}
    </a></li>`;

async function mostrarServicos() {
    const vitrine = $("#vitrine");
    mostrar(vitrine, html`<div class="vitrine-espera">${esqueletos(5, "100%")}</div>`);

    try {
        const servicos = await api.ler("/servicos");
        const avulsos = servicos.filter((item) => !item.mensal);
        const planos = servicos.filter((item) => item.mensal);

        mostrar(vitrine, html`<ul class="vitrine" data-entra="vitrine">${avulsos.map(painelDeServico)}</ul>`);
        observar(vitrine);
        if (planos.length > 0) {
            mostrar($("#lista-planos"), html`${planos.map(linhaDePlano)}`);
            $("#planos").hidden = false;
        }
        if (avulsos.length > 0) mostrarLivres(avulsos);
        else $("#livres").hidden = true;
    } catch (erro) {
        mostrar(vitrine, html`<p class="aviso erro">Não deu para carregar os preços. ${erro.message}</p>`);
        $("#livres").hidden = true;
    }
}

// Mini agenda com os horários livres dos próximos dias.
function mostrarLivres(servicos) {
    const painel = $("#painel-livres");
    let servico = servicos[0];
    let dias = null;
    let dia = null;
    let pedido = 0;

    const desenhar = () => {
        const escolhido = dias?.find((item) => item.data === dia);
        mostrar(painel, html`
            <div class="pilulas" role="group" aria-label="Serviço">
                ${servicos.map((item) => html`<button type="button" data-servico="${item.id}" aria-pressed="${item === servico}">${item.nome}</button>`)}
            </div>
            ${!dias ? html`<div class="livres-espera">${esqueletos(3, "3.2rem")}</div>` : dias.length === 0
                ? html`<p class="dica">Sem vagas nos próximos dias para este serviço.</p>` : html`
                <div class="dias-livres" role="group" aria-label="Dia">
                    ${dias.map(({ data }) => html`
                        <button type="button" data-dia="${data}" aria-pressed="${data === dia}" aria-label="${dataPorExtenso(data)}">
                            <span>${data === hoje() ? "Hoje" : DIAS_CURTOS[paraData(data).getDay()]}</span>
                            <strong class="titulo">${paraData(data).getDate()}</strong>
                        </button>`)}
                </div>
                <div class="horas-livres" aria-live="polite">
                    ${escolhido.horarios.map((horario, i) => html`
                        <a data-css="--i:${Math.min(i, 20)}" href="/agendar?servico=${servico.id}&dia=${dia}&horario=${horario}">${horario}</a>`)}
                </div>`}`);
    };

    async function carregar() {
        const numero = pedido += 1;
        dias = null;
        desenhar();
        try {
            let achados = [];
            for (let i = 0; i < 2 && achados.length < 6; i += 1) {
                const mes = somarMeses(mesDe(hoje()), i);
                achados = achados.concat(await api.ler(`/agenda/disponiveis?mes=${mes}&servico=${servico.id}`));
            }
            if (numero !== pedido) return;
            dias = achados.filter((item) => item.horarios.length > 0).slice(0, 6);
            dia = dias.some((item) => item.data === dia) ? dia : dias[0]?.data;
            desenhar();
        } catch (erro) {
            if (numero === pedido) mostrar(painel, html`<p class="aviso erro">${erro.message}</p>`);
        }
    }

    painel.addEventListener("click", (evento) => {
        const botao = evento.target.closest("button");
        if (!botao) return;
        const { servico: id, dia: data } = botao.dataset;
        if (id) {
            servico = servicos.find((item) => item.id === Number(id));
            carregar();
        } else {
            dia = data;
            desenhar();
        }
        painel.querySelector(id ? `[data-servico="${id}"]` : `[data-dia="${data}"]`)?.focus({ preventScroll: true });
    });
    carregar();
}

function situacaoAgora(funcionamento) {
    const agora = new Date();
    const minutos = agora.getHours() * 60 + agora.getMinutes();
    const { periodos } = funcionamento[agora.getDay()];
    const atual = periodos.find((item) => minutos >= paraMinutos(item.inicio) && minutos < paraMinutos(item.fim));
    const seguinte = periodos.find((item) => minutos < paraMinutos(item.inicio));

    if (atual) return `Aberto agora, até ${hora(atual.fim)}.`;
    if (seguinte) return `Fechado agora. Abre hoje às ${hora(seguinte.inicio)}.`;

    for (let i = 1; i <= 7; i += 1) {
        const dia = funcionamento[(agora.getDay() + i) % 7];
        if (dia.periodos.length > 0) {
            const quando = i === 1 ? "amanhã" : DIAS[dia.dia].toLowerCase();
            return `Fechado agora. Abre ${quando} às ${hora(dia.periodos[0].inicio)}.`;
        }
    }
    return "Fechado no momento.";
}

async function mostrarHorarios() {
    const aberto = $("#aberto");
    try {
        const funcionamento = await api.ler("/agenda/funcionamento");
        const diaDeHoje = new Date().getDay();
        const ordem = [1, 2, 3, 4, 5, 6, 0].map((dia) => funcionamento[dia]);

        aberto.textContent = situacaoAgora(funcionamento);
        aberto.classList.toggle("sim", aberto.textContent.startsWith("Aberto"));
        mostrar($("#semana"), html`${ordem.map(({ dia, periodos }) => html`
            <div class="${dia === diaDeHoje ? "hoje" : ""}">
                <dt>${DIAS[dia]}${dia === diaDeHoje && " (hoje)"}</dt>
                <dd>${periodosPorExtenso(periodos)}</dd>
            </div>`)}`);
    } catch {
        aberto.textContent = "Não deu para carregar os horários agora.";
    }
}

async function mostrarProximo() {
    const livre = await api.ler("/agenda/proximo-livre").catch(() => null);
    if (livre) {
        mostrar($("#proximo"), html`<a href="/agendar?dia=${livre.data}">Próximo horário livre:
            <strong>${dataRelativa(livre.data)}, às ${hora(livre.horario)}</strong></a>`);
    }
}

// As palavras acendem conforme o texto sobe pela tela.
function acenderManifesto() {
    const texto = $("#manifesto");
    if (parado) return;
    const palavras = texto.textContent.trim().split(/\s+/);
    mostrar(texto, html`${palavras.map((palavra) => html`<span>${palavra}</span> `)}`);
    const itens = [...texto.children];
    const atualizar = () => {
        const { top, height } = texto.getBoundingClientRect();
        const parte = (innerHeight * 0.82 - top) / (innerHeight * 0.4 + height);
        itens.forEach((item, i) => item.classList.toggle("aceso", parte * itens.length > i));
    };
    addEventListener("scroll", atualizar, { passive: true });
    atualizar();
}

// O vídeo só carrega e toca enquanto aparece.
function tocarVideo() {
    const video = $(".planos-video video");
    if (parado || navigator.connection?.saveData) return;
    new IntersectionObserver(([item]) => {
        if (item.isIntersecting) video.play().catch(() => {});
        else video.pause();
    }).observe(video);
}

observar();
acenderManifesto();
tocarVideo();
mostrarServicos();
mostrarHorarios();
mostrarProximo();
