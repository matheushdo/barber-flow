import { api } from "./api.js";
import { html, icone, mostrar } from "./interface.js";

export const sessao = api.ler("/usuarios/eu").catch(() => null);

export async function sair() {
    await api.criar("/usuarios/sair");
    location.href = "/";
}

const conta = document.querySelector("[data-conta]");

if (conta) {
    sessao.then((usuario) => {
        if (!usuario) {
            mostrar(conta, html`<a class="topo-link" href="/login">Entrar</a>`);
            return;
        }

        mostrar(conta, html`
            <details class="menu-conta">
                <summary><span>${usuario.nome.split(" ")[0]}</span> ${icone("abaixo")}</summary>
                <div>
                    ${usuario.tipo === "admin" && html`<a href="/admin/">Painel da equipe</a>`}
                    <a href="/meus-agendamentos">Meus horários</a>
                    <button type="button" data-sair>Sair</button>
                </div>
            </details>`);

        const menu = conta.querySelector("details");
        conta.querySelector("[data-sair]").addEventListener("click", sair);
        document.addEventListener("click", (evento) => {
            if (!menu.contains(evento.target)) menu.open = false;
        });
        menu.addEventListener("keydown", (evento) => {
            if (evento.key === "Escape") {
                menu.open = false;
                menu.querySelector("summary").focus();
            }
        });
    });
}
