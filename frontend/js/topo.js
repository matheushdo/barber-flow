import { api } from "./api.js";
import { html, icone, mostrar } from "./interface.js";
import { botaoDeTema } from "./botao-tema.js";

export const sessao = api.ler("/usuarios/eu").catch(() => null);

export async function sair() {
    await api.criar("/usuarios/sair");
    location.href = "/";
}

const topo = document.querySelector("[data-topo]");

for (const lugar of document.querySelectorAll("[data-tema-aqui]")) lugar.append(botaoDeTema());

if (topo) montarTopo();

function montarTopo() {
    const conta = document.createElement("div");
    conta.className = "topo-conta";
    const menu = document.createElement("button");
    menu.type = "button";
    menu.className = "abrir-menu";
    menu.setAttribute("aria-haspopup", "dialog");
    mostrar(menu, html`<span class="riscos" aria-hidden="true"><i></i><i></i></span> Menu`);
    topo.prepend(conta, botaoDeTema());
    topo.append(menu);

    const tela = document.createElement("dialog");
    tela.className = "menu-tela escuro";
    tela.setAttribute("aria-label", "Menu");
    document.body.append(tela);

    const desenhar = (usuario) => {
        mostrar(tela, html`
        <div class="menu-topo">
            <a class="logo" href="/" aria-label="BarberFlow, página inicial"><svg viewBox="0 0 561.48 88.06" aria-hidden="true"><use href="/imagens/logo.svg#logo"/></svg></a>
            <div class="topo-acoes" data-tema-menu><button type="button" class="abrir-menu" data-fechar>${icone("fechar")} Fechar</button></div>
        </div>
        <nav class="titulo" aria-label="Menu">
            ${[["/agendar", "Agendar"], ["/#servicos", "Serviços"], ["/#planos", "Planos"], ["/#horarios", "Horários"]]
                .map(([href, nome], i) => html`<a href="${href}" data-css="--i:${i}">${nome}</a>`)}
        </nav>
        <div class="menu-conta">
            ${usuario ? html`
                <p>Olá, ${usuario.nome.split(" ")[0]}</p>
                ${usuario.tipo === "admin" && html`<a class="botao claro" href="/admin/">Painel da equipe</a>`}
                <a class="botao contorno" href="/meus-agendamentos">Meus horários</a>
                <button type="button" class="botao contorno" data-sair>Sair</button>` : html`
                <a class="botao claro" href="/login">Entrar</a>
                <a class="botao contorno" href="/cadastro">Criar conta</a>`}
        </div>`);
        tela.querySelector("[data-tema-menu]").prepend(botaoDeTema());
    };

    desenhar(null);
    menu.addEventListener("click", () => tela.showModal());
    tela.addEventListener("click", (evento) => {
        if (evento.target.closest("[data-sair]")) sair();
        else if (evento.target.closest("a, [data-fechar]")) tela.close();
    });

    sessao.then((usuario) => {
        desenhar(usuario);
        if (!usuario) {
            mostrar(conta, html`<a class="topo-link" href="/login">Entrar</a>`);
            return;
        }

        if (usuario.tipo === "admin") {
            const painel = document.createElement("a");
            painel.className = "botao contorno topo-painel";
            painel.href = "/admin/";
            mostrar(painel, html`${icone("resultados")} Painel`);
            conta.after(painel);
            topo.classList.add("com-painel");
        }

        mostrar(conta, html`
            <details>
                <summary><span>${usuario.nome.split(" ")[0]}</span> ${icone("abaixo")}</summary>
                <div>
                    <a href="/meus-agendamentos">Meus horários</a>
                    <button type="button">Sair</button>
                </div>
            </details>`);

        const lista = conta.querySelector("details");
        lista.querySelector("button").addEventListener("click", sair);
        document.addEventListener("click", (evento) => {
            if (!lista.contains(evento.target)) lista.open = false;
        });
        lista.addEventListener("keydown", (evento) => {
            if (evento.key === "Escape") {
                lista.open = false;
                lista.querySelector("summary").focus();
            }
        });
    });
}
