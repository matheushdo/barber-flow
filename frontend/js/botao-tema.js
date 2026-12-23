import { html, icone, mostrar } from "./interface.js";

export function botaoDeTema() {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "trocar-tema";
    mostrar(botao, html`${icone("sol")}${icone("lua")}`);

    const nomear = () => {
        const escuro = document.documentElement.dataset.tema === "escuro";
        botao.setAttribute("aria-label", escuro ? "Usar tema claro" : "Usar tema escuro");
        botao.title = botao.getAttribute("aria-label");
    };
    nomear();
    new MutationObserver(nomear).observe(document.documentElement, { attributeFilter: ["data-tema"] });
    botao.addEventListener("click", () => window.trocarTema());
    return botao;
}
