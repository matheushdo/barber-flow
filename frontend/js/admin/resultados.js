import { api } from "../api.js";
import { DIAS, dataCurta, hoje, mesDe, nomeCurtoDoMes, nomeDoMes, paraData, plural, preco, somarMeses } from "../formatos.js";
import { esqueletos, html, icone, mostrar } from "../interface.js";

const ALTURA = 240;
const MARGEM = { esquerda: 56, baixo: 24, topo: 12 };

// Topo do eixo em um número redondo, com quatro divisões.
function topoRedondo(maximo) {
    const base = 10 ** Math.floor(Math.log10(maximo));
    return [1, 2, 4, 6, 8, 10].map((n) => n * base).find((valor) => valor >= maximo);
}

// Os números sobem até o valor final, junto com as barras.
function contar(raiz) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const lugar of raiz.querySelectorAll("[data-conta]")) {
        const fim = lugar.textContent;
        const valor = Number(lugar.dataset.conta);
        const formatar = lugar.hasAttribute("data-preco") ? preco : String;
        const inicio = performance.now();
        const passo = (agora) => {
            const parte = Math.min(1, (agora - inicio) / 900);
            lugar.textContent = parte < 1 ? formatar(Math.round(valor * (1 - (1 - parte) ** 3))) : fim;
            if (parte < 1 && lugar.isConnected) requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
    }
}

// Quanto rende, em média, cada dia da semana com atendimento concluído.
function mediaPorDiaDaSemana(porDia) {
    const medias = [1, 2, 3, 4, 5, 6, 0].map((dia) => {
        const itens = porDia.filter((item) => paraData(item.data).getDay() === dia);
        const soma = itens.reduce((total, item) => total + item.faturamento, 0);
        return { dia, media: itens.length ? Math.round(soma / itens.length) : 0 };
    }).filter((item) => item.media > 0);
    const maior = Math.max(...medias.map((item) => item.media));

    return html`<dl class="medias">${medias.map(({ dia, media }, i) => html`
        <div><dt>${DIAS[dia]}</dt>
            <dd><span class="proporcao" data-css="--i:${i};width:${(media / maior) * 100}%"></span></dd>
            <dd class="numero">${preco(media)}</dd></div>`)}</dl>`;
}

// Desenhado na largura real da tela, para o texto não esticar nem encolher.
function graficoPorDia(mes, porDia, largura) {
    const data = paraData(mes);
    const dias = new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate();
    const valores = new Map(porDia.map((item) => [Number(item.data.slice(8)), item]));
    const topo = topoRedondo(Math.max(...porDia.map((item) => item.faturamento)));
    const passo = (largura - MARGEM.esquerda) / dias;
    const barra = Math.min(22, passo - 2);
    const chao = ALTURA - MARGEM.baixo;
    const y = (valor) => chao - (valor / topo) * (chao - MARGEM.topo);

    return html`
        <svg viewBox="0 0 ${largura} ${ALTURA}" role="group" aria-label="Faturamento por dia">
            ${[0, 0.5, 1].map((parte) => html`
                <line class="eixo" x1="${MARGEM.esquerda}" x2="${largura}" y1="${y(topo * parte)}" y2="${y(topo * parte)}"/>
                <text x="${MARGEM.esquerda - 8}" y="${y(topo * parte) + 4}" text-anchor="end">${preco(topo * parte)}</text>`)}
            ${Array.from({ length: dias }, (_, i) => {
                const dia = i + 1;
                const item = valores.get(dia);
                const x = MARGEM.esquerda + i * passo;
                const centro = x + passo / 2;
                const rotulo = dia === 1 || dia % 5 === 0;
                const texto = item && `${dataCurta(item.data)}: ${preco(item.faturamento)}, ${plural(item.atendimentos, "atendimento", "atendimentos")}`;
                const alto = item ? y(item.faturamento) : chao;
                const raio = Math.min(4, chao - alto, barra / 2);
                const esquerda = centro - barra / 2;
                return html`<g ${item ? "data-valor" : ""} data-texto="${texto}" data-centro="${centro}">
                    ${item && html`
                        <path class="barra" data-css="--i:${i}" d="M${esquerda} ${chao}V${alto + raio}q0 ${-raio} ${raio} ${-raio}h${barra - 2 * raio}q${raio} 0 ${raio} ${raio}V${chao}z"/>
                        <rect class="alvo" x="${x}" y="${MARGEM.topo}" width="${passo}" height="${chao - MARGEM.topo}" tabindex="0" role="img" aria-label="${texto}"/>`}
                    ${rotulo && html`<text x="${centro}" y="${ALTURA - 6}" text-anchor="middle">${dia}</text>`}
                </g>`;
            })}
        </svg>
        <div class="balao" hidden></div>`;
}

function comparar(atual, anterior, mesAnterior, formatar) {
    if (anterior === 0) return `Nada em ${mesAnterior}`;
    const diferenca = atual - anterior;
    if (diferenca === 0) return `Igual a ${mesAnterior}`;
    return `${formatar(Math.abs(diferenca))} a ${diferenca > 0 ? "mais" : "menos"} que em ${mesAnterior}`;
}

export function telaResultados(tela) {
    let mes = mesDe(hoje());
    let pedido = 0;
    let desenharGrafico = () => {};

    mostrar(tela, html`
        <div class="cabecalho">
            <h1 aria-live="polite"></h1>
            <div class="grupo">
                <button type="button" class="botao contorno icone-so" data-passo="-1" aria-label="Mês anterior">${icone("esquerda")}</button>
                <button type="button" class="botao contorno" data-atual>Mês atual</button>
                <button type="button" class="botao contorno icone-so" data-passo="1" aria-label="Próximo mês">${icone("direita")}</button>
            </div>
        </div>
        <div data-area></div>`);
    const area = tela.querySelector("[data-area]");

    async function carregar() {
        const numero = pedido += 1;
        tela.querySelector("h1").textContent = `Resultados de ${nomeDoMes(mes).toLowerCase()}`;

        try {
            const { atual, anterior, por_dia: porDia, por_servico: porServico } = await api.ler(`/painel/resumo?mes=${mes}`);
            if (numero !== pedido) return;
            const antes = nomeCurtoDoMes(somarMeses(mes, -1));
            const ticket = (item) => (item.realizados ? Math.round((item.faturamento / item.realizados) * 100) / 100 : 0);
            const maior = Math.max(...porServico.map((item) => item.faturamento), 1);

            mostrar(area, html`
                <dl class="indicadores numero">
                    <div><dt>Faturamento</dt><dd class="total" data-conta="${atual.faturamento}" data-preco>${preco(atual.faturamento)}</dd>
                        <small>${comparar(atual.faturamento, anterior.faturamento, antes, preco)}</small></div>
                    <div><dt>Atendimentos</dt><dd class="total" data-conta="${atual.realizados}">${atual.realizados}</dd>
                        <small>${comparar(atual.realizados, anterior.realizados, antes, String)}</small></div>
                    <div><dt>Valor médio</dt><dd class="total" data-conta="${ticket(atual)}" data-preco>${preco(ticket(atual))}</dd>
                        <small>${ticket(anterior) ? `${preco(ticket(anterior))} em ${antes}` : "Por atendimento"}</small></div>
                    <div><dt>Cancelados</dt><dd class="total" data-conta="${atual.cancelados}">${atual.cancelados}</dd>
                        <small>${plural(atual.em_aberto, "ainda em aberto", "ainda em aberto")}</small></div>
                </dl>
                ${porDia.length === 0 ? html`<div class="vazio">
                    <strong>Nenhum atendimento concluído neste mês.</strong>
                    <p>O faturamento conta quando você abre um atendimento na agenda e escolhe Concluir.</p>
                </div>` : html`<div class="resultados">
                    <section class="cartao">
                        <h2>Faturamento por dia</h2>
                        <div class="grafico cresce"></div>
                    </section>
                    <section class="cartao">
                        <h2>Média por dia da semana</h2>
                        ${mediaPorDiaDaSemana(porDia)}
                    </section>
                    <section class="cartao">
                        <h2>Por serviço</h2>
                        <table class="tabela">
                            <thead><tr><th>Serviço</th><th class="some"><span class="so-leitor">Proporção</span></th>
                                <th class="direita">Atendimentos</th><th class="direita">Faturamento</th></tr></thead>
                            <tbody>${porServico.map((item, i) => html`<tr>
                                <td><strong>${item.nome}</strong></td>
                                <td class="some" data-css="width:40%"><span class="proporcao" data-css="--i:${i};width:${(item.faturamento / maior) * 100}%"></span></td>
                                <td class="direita">${item.atendimentos}</td>
                                <td class="direita">${preco(item.faturamento)}</td>
                            </tr>`)}</tbody>
                        </table>
                    </section>
                </div>`}`);
            let larguraAtual = 0;
            desenharGrafico = () => {
                const lugar = area.querySelector(".grafico");
                if (!lugar || lugar.clientWidth === larguraAtual) return;
                // As barras só crescem na chegada dos dados, não ao mudar o tamanho da janela.
                if (larguraAtual > 0) lugar.classList.remove("cresce");
                larguraAtual = lugar.clientWidth;
                mostrar(lugar, graficoPorDia(mes, porDia, larguraAtual));
            };
            desenharGrafico();
            contar(area);
        } catch (erro) {
            if (numero === pedido) mostrar(area, html`<p class="aviso erro">${erro.message}</p>`);
        }
    }

    const apontar = (evento) => {
        const balao = area.querySelector(".balao");
        if (!balao) return;
        const grupo = evento.target.closest?.("[data-valor]");
        balao.hidden = !grupo;
        if (grupo) {
            balao.textContent = grupo.dataset.texto;
            const largura = area.querySelector(".grafico").clientWidth;
            const metade = balao.offsetWidth / 2;
            const centro = Number(grupo.dataset.centro);
            balao.style.left = `${Math.min(Math.max(centro, metade), largura - metade)}px`;
        }
    };
    area.addEventListener("pointerover", apontar);
    area.addEventListener("focusin", apontar);

    tela.addEventListener("click", (evento) => {
        const botao = evento.target.closest("button");
        if (!botao) return;
        mes = botao.dataset.passo ? somarMeses(mes, Number(botao.dataset.passo)) : mesDe(hoje());
        carregar();
    });

    const observador = new ResizeObserver(() => {
        if (tela.isConnected) desenharGrafico();
        else observador.disconnect();
    });
    observador.observe(area);

    mostrar(area, esqueletos(1, "6rem"));
    carregar();
}
