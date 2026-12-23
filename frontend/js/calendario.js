import { DIAS_CURTOS, dataPorExtenso, hoje, nomeDoMes, paraData, paraTexto, somarMeses, mesDe } from "./formatos.js";
import { html, icone } from "./interface.js";

// Calendário de um mês. `livres` é null enquanto carrega.
export function calendario({ mes, livres, escolhido, ultimoMes }) {
    const primeiro = paraData(mes);
    const total = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate();
    const dias = Array.from({ length: total }, (_, i) => (
        paraTexto(new Date(primeiro.getFullYear(), primeiro.getMonth(), i + 1))
    ));

    return html`
        <div class="calendario-topo">
            <button type="button" class="botao contorno icone-so" data-mes="${somarMeses(mes, -1)}"
                aria-label="Mês anterior" ${mes <= mesDe(hoje()) ? "disabled" : ""}>${icone("esquerda")}</button>
            <h3 aria-live="polite">${nomeDoMes(mes)}</h3>
            <button type="button" class="botao contorno icone-so" data-mes="${somarMeses(mes, 1)}"
                aria-label="Próximo mês" ${mes >= ultimoMes ? "disabled" : ""}>${icone("direita")}</button>
        </div>
        <div class="calendario-semana" aria-hidden="true">${DIAS_CURTOS.map((dia) => html`<span>${dia}</span>`)}</div>
        <div class="calendario-dias ${livres ? "" : "carregando"}">
            ${dias.map((data, i) => {
                const livre = livres?.has(data);
                return html`<button type="button" data-dia="${data}"
                    data-css="${i === 0 ? `grid-column-start:${primeiro.getDay() + 1}` : ""}"
                    class="${data === hoje() ? "hoje" : ""}"
                    aria-pressed="${data === escolhido}"
                    aria-label="${dataPorExtenso(data)}${livre ? "" : ", sem horários"}"
                    ${livre ? "" : "disabled"}>${i + 1}</button>`;
            })}
        </div>`;
}
