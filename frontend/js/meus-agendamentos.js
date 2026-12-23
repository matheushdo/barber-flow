import { api } from "./api.js";
import { dataNumerica, dataPorExtenso, dataRelativa, duracao, hora, preco } from "./formatos.js";
import { comBotao, confirmar, esqueletos, html, mostrar, recado } from "./interface.js";

const proximos = document.querySelector("#proximos");
const historico = document.querySelector("#historico");
const SITUACAO = { pendente: "Aguardando confirmação", confirmado: "Confirmado", realizado: "Realizado", cancelado: "Cancelado" };

let agendamentos = [];

function desenhar() {
    // A API devolve do mais novo ao mais antigo; o próximo a acontecer vem primeiro.
    const abertos = agendamentos.filter((item) => item.aberto).reverse();
    const passados = agendamentos.filter((item) => !item.aberto);

    mostrar(proximos, abertos.length ? html`${abertos.map((item, i) => html`
        <article class="reserva-item">
            ${i === 0 ? html`<div class="bilhete">
                <p class="quando titulo">${dataPorExtenso(item.data)}, às ${hora(item.horario)}</p>
                <p class="detalhe">${item.servico} · ${duracao(item.duracao)} · ${preco(item.preco)}</p>
            </div>` : html`
                <strong>${dataPorExtenso(item.data)}, às ${hora(item.horario)}</strong>
                <p>${item.servico} · ${duracao(item.duracao)} · ${preco(item.preco)}</p>`}
            <div class="reserva-acoes">
                <span class="selo ${item.status}">${SITUACAO[item.status]}</span>
                <a class="link" href="/agendar?remarcar=${item.id}">Remarcar</a>
                <button type="button" class="link perigo" data-cancelar="${item.id}">Cancelar</button>
            </div>
        </article>`)}` : html`
        <div class="vazio">
            <strong>Você não tem horário marcado.</strong>
            <a class="botao" href="/agendar">Agendar horário</a>
        </div>`);

    historico.hidden = passados.length === 0;
    mostrar(document.querySelector("#lista-historico"), html`${passados.map((item) => html`
        <li>
            <strong>${item.servico}</strong>
            <span class="fim">
                <span class="numero">${preco(item.preco)}</span>
                <span class="selo ${item.status}">${["pendente", "confirmado"].includes(item.status) ? "Já passou" : SITUACAO[item.status]}</span>
            </span>
            <small>${dataNumerica(item.data)}, às ${hora(item.horario)}</small>
        </li>`)}`);
}

async function carregar() {
    try {
        agendamentos = await api.ler("/agendamentos/meus");
        desenhar();
    } catch (erro) {
        if (erro.status === 401) {
            location.href = "/login?voltar=/meus-agendamentos";
            return;
        }
        mostrar(proximos, html`<p class="aviso erro">${erro.message}</p>`);
    }
}

proximos.addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-cancelar]");
    if (!botao) return;

    const item = agendamentos.find((agendamento) => agendamento.id === Number(botao.dataset.cancelar));
    const certeza = await confirmar({
        titulo: "Cancelar este horário?",
        texto: `${item.servico}, ${dataRelativa(item.data)}, às ${hora(item.horario)}. O horário volta a ficar livre para outras pessoas.`,
        acao: "Cancelar horário",
        voltar: "Manter"
    });

    if (certeza) {
        await comBotao(botao, async () => {
            await api.criar(`/agendamentos/${item.id}/cancelar`);
            recado("Horário cancelado.");
            await carregar();
        });
    }
});

mostrar(proximos, esqueletos(2, "9rem"));
carregar();
