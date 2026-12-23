import { api } from "../api.js";
import { DIAS, dataNumerica, hoje, hora, plural } from "../formatos.js";
import { aoEnviar, abrirDialogo, comBotao, confirmar, esqueletos, html, icone, mostrar, recado } from "../interface.js";

const TIPOS = ["Férias", "Feriado", "Curso", "Manutenção", "Outro"];

const linhaPeriodo = ({ inicio, fim } = {}) => html`
    <div class="periodo">
        <input class="entrada" type="time" step="900" required value="${inicio}" aria-label="Abre às">
        <span>às</span>
        <input class="entrada" type="time" step="900" required value="${fim}" aria-label="Fecha às">
        <button type="button" data-remover aria-label="Remover período">${icone("fechar")}</button>
    </div>`;

const quando = (item) => {
    const dias = item.data_inicio === item.data_fim
        ? dataNumerica(item.data_inicio)
        : `${dataNumerica(item.data_inicio)} a ${dataNumerica(item.data_fim)}`;
    return item.dia_inteiro ? `${dias}, dia inteiro` : `${dias}, ${hora(item.hora_inicio)} às ${hora(item.hora_fim)}`;
};

export function telaExpediente(tela) {
    mostrar(tela, html`
        <div class="cabecalho"><h1>Expediente</h1></div>
        <div class="expediente">
            <section>
                <div class="cabecalho"><div>
                    <h2>Semana</h2>
                    <p>Deixe um intervalo entre dois períodos para o almoço.</p>
                </div></div>
                <div data-semana></div>
            </section>
            <section>
                <div class="cabecalho">
                    <div><h2>Folgas e bloqueios</h2><p>Dias ou horas em que o site não aceita reserva.</p></div>
                    <button type="button" class="botao contorno" data-bloquear>${icone("mais")} Bloquear</button>
                </div>
                <ul class="bloqueios" data-bloqueios></ul>
            </section>
        </div>`);

    const semana = tela.querySelector("[data-semana]");
    const listaBloqueios = tela.querySelector("[data-bloqueios]");

    async function carregarSemana() {
        try {
            const funcionamento = await api.ler("/agenda/funcionamento");
            mostrar(semana, html`${[1, 2, 3, 4, 5, 6, 0].map((dia) => html`
                <form class="dia-expediente" data-dia="${dia}">
                    <strong>${DIAS[dia]}</strong>
                    <div class="periodos">
                        <span class="suave" ${funcionamento[dia].periodos.length ? "hidden" : ""} data-fechado>Fechado</span>
                        ${funcionamento[dia].periodos.map(linhaPeriodo)}
                    </div>
                    <div class="grupo">
                        <button type="button" class="link" data-adicionar>Adicionar</button>
                        <button type="submit" class="botao" hidden>Salvar</button>
                    </div>
                </form>`)}`);
        } catch (erro) {
            mostrar(semana, html`<p class="aviso erro">${erro.message}</p>`);
        }
    }

    async function carregarBloqueios() {
        try {
            const bloqueios = await api.ler("/agenda/bloqueios");
            mostrar(listaBloqueios, bloqueios.length ? html`${bloqueios.map((item) => html`
                <li>
                    <div><strong>${item.motivo || item.tipo}</strong><small>${quando(item)}</small></div>
                    <button type="button" class="link perigo" data-liberar="${item.id}">Remover</button>
                </li>`)}` : html`<li class="suave">Nenhum bloqueio marcado.</li>`);
        } catch (erro) {
            mostrar(listaBloqueios, html`<li class="aviso erro">${erro.message}</li>`);
        }
    }

    const marcarAlterado = (formulario) => {
        formulario.querySelector("[type=submit]").hidden = false;
        formulario.querySelector("[data-fechado]").hidden = formulario.querySelectorAll(".periodo").length > 0;
    };

    function abrirBloqueio() {
        const dialogo = abrirDialogo("Bloquear agenda", html`
            <form class="formulario">
                <div class="lado-a-lado">
                    <div class="campo"><label for="b-de">Do dia</label>
                        <input class="entrada" id="b-de" name="data_inicio" type="date" min="${hoje()}" value="${hoje()}" required></div>
                    <div class="campo"><label for="b-ate">Até o dia</label>
                        <input class="entrada" id="b-ate" name="data_fim" type="date" min="${hoje()}" value="${hoje()}" required></div>
                </div>
                <label class="marcador"><input type="checkbox" name="dia_inteiro" checked> Dia inteiro</label>
                <div class="lado-a-lado" data-horas hidden>
                    <div class="campo"><label for="b-inicio">Das</label>
                        <input class="entrada" id="b-inicio" name="hora_inicio" type="time" step="900"></div>
                    <div class="campo"><label for="b-fim">Às</label>
                        <input class="entrada" id="b-fim" name="hora_fim" type="time" step="900"></div>
                </div>
                <div class="campo"><label for="b-tipo">Tipo</label>
                    <select class="entrada" id="b-tipo" name="tipo">${TIPOS.map((tipo) => html`<option>${tipo}</option>`)}</select></div>
                <div class="campo"><label for="b-motivo">Motivo (opcional, só a equipe vê)</label>
                    <input class="entrada" id="b-motivo" name="motivo" maxlength="255"></div>
                <div class="dialogo-acoes">
                    <button type="button" class="botao contorno" data-fechar>Voltar</button>
                    <button type="submit" class="botao">Bloquear</button>
                </div>
            </form>`);
        const formulario = dialogo.querySelector("form");

        formulario.dia_inteiro.addEventListener("change", () => {
            const horas = formulario.querySelector("[data-horas]");
            horas.hidden = formulario.dia_inteiro.checked;
            formulario.hora_inicio.required = formulario.hora_fim.required = !horas.hidden;
        });
        formulario.data_inicio.addEventListener("change", () => {
            if (formulario.data_fim.value < formulario.data_inicio.value) formulario.data_fim.value = formulario.data_inicio.value;
        });

        aoEnviar(formulario, async (dados) => {
            const { afetados } = await api.criar("/agenda/bloqueios", {
                ...dados,
                dia_inteiro: "dia_inteiro" in dados,
                hora_inicio: dados.hora_inicio || null,
                hora_fim: dados.hora_fim || null
            });
            dialogo.close();
            carregarBloqueios();

            if (afetados > 0) {
                abrirDialogo("Agenda bloqueada, mas há clientes marcados", html`
                    <p>${plural(afetados, "atendimento continua marcado", "atendimentos continuam marcados")} nesse período. Remarque ou cancele pela agenda.</p>
                    <div class="dialogo-acoes"><a class="botao" href="#agenda" data-fechar>Abrir agenda</a></div>`);
            } else {
                recado("Agenda bloqueada.");
            }
        });
    }

    semana.addEventListener("input", (evento) => marcarAlterado(evento.target.closest("form")));

    semana.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const formulario = evento.target;
        const periodos = [...formulario.querySelectorAll(".periodo")].map((linha) => {
            const [inicio, fim] = linha.querySelectorAll("input");
            return { inicio: inicio.value, fim: fim.value };
        });
        const botao = formulario.querySelector("[type=submit]");
        await comBotao(botao, async () => {
            await api.salvar(`/agenda/funcionamento/${formulario.dataset.dia}`, { periodos });
            botao.hidden = true;
            recado(`${DIAS[formulario.dataset.dia]}: expediente salvo.`);
        });
    });

    tela.addEventListener("click", async (evento) => {
        const botao = evento.target.closest("button");
        if (!botao) return;
        const formulario = botao.closest("form");

        if (botao.hasAttribute("data-bloquear")) {
            abrirBloqueio();
        } else if (botao.hasAttribute("data-adicionar")) {
            const molde = document.createElement("div");
            mostrar(molde, linhaPeriodo());
            const linha = molde.firstElementChild;
            formulario.querySelector(".periodos").append(linha);
            marcarAlterado(formulario);
            linha.querySelector("input").focus();
        } else if (botao.hasAttribute("data-remover")) {
            botao.closest(".periodo").remove();
            marcarAlterado(formulario);
        } else if (botao.dataset.liberar) {
            if (!await confirmar({
                titulo: "Remover bloqueio?",
                texto: "O site volta a aceitar reservas nesse período.",
                acao: "Remover bloqueio"
            })) return;
            await comBotao(botao, async () => {
                await api.excluir(`/agenda/bloqueios/${botao.dataset.liberar}`);
                recado("Bloqueio removido.");
                await carregarBloqueios();
            });
        }
    });

    mostrar(semana, esqueletos(7, "3rem"));
    carregarSemana();
    carregarBloqueios();
}
