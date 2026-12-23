import { api } from "./api.js";
import { DIAS, dataRelativa, duracao, hora, paraMinutos, periodosPorExtenso, preco } from "./formatos.js";
import { esqueletos, html, mostrar } from "./interface.js";

const tabela = document.querySelector("#tabela");
const semana = document.querySelector("#semana");
const aberto = document.querySelector("#aberto");
const proximo = document.querySelector("#proximo");

const linha = (servico) => html`
    <li><a class="preco" href="/agendar?servico=${servico.id}">
        <strong>${servico.nome}</strong>
        <span class="valor">${preco(servico.preco)}${servico.mensal && html`<i>/mês</i>`}</span>
        <small>${servico.descricao && `${servico.descricao} · `}${duracao(servico.duracao)}</small>
    </a></li>`;

async function mostrarServicos() {
    mostrar(tabela, esqueletos(5));

    try {
        const servicos = await api.ler("/servicos");
        const avulsos = servicos.filter((item) => !item.mensal);
        const mensais = servicos.filter((item) => item.mensal);

        mostrar(tabela, html`
            <ul class="precos">${avulsos.map(linha)}</ul>
            ${mensais.length > 0 && html`
                <h3 class="precos-grupo">Planos mensais</h3>
                <ul class="precos">${mensais.map(linha)}</ul>`}`);
    } catch (erro) {
        mostrar(tabela, html`<p class="aviso erro">Não deu para carregar os preços. ${erro.message}</p>`);
    }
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
    try {
        const funcionamento = await api.ler("/agenda/funcionamento");
        const diaDeHoje = new Date().getDay();
        const ordem = [1, 2, 3, 4, 5, 6, 0].map((dia) => funcionamento[dia]);

        aberto.textContent = situacaoAgora(funcionamento);
        mostrar(semana, html`${ordem.map(({ dia, periodos }) => html`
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
        mostrar(proximo, html`Próximo livre:
            <a href="/agendar?dia=${livre.data}">${dataRelativa(livre.data)}, às ${hora(livre.horario)}</a>`);
    }
}

mostrarServicos();
mostrarHorarios();
mostrarProximo();
