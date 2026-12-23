import { icone, html, mostrar, recado } from "../interface.js";
import { sair, sessao } from "../topo.js";
import { telaAgenda } from "./agenda.js";
import { telaClientes } from "./clientes.js";
import { telaExpediente } from "./expediente.js";
import { telaResultados } from "./resultados.js";
import { telaServicos } from "./servicos.js";

const telas = {
    agenda: telaAgenda,
    clientes: telaClientes,
    servicos: telaServicos,
    expediente: telaExpediente,
    resultados: telaResultados
};
const principal = document.querySelector("#tela");

for (const lugar of document.querySelectorAll("[data-icone]")) {
    mostrar(lugar, icone(lugar.dataset.icone));
}
document.querySelector("#sair").addEventListener("click", () => sair().catch((erro) => recado(erro.message, "erro")));

function abrirTela() {
    const nome = location.hash.slice(1) in telas ? location.hash.slice(1) : "agenda";

    for (const link of document.querySelectorAll("[data-aba]")) {
        if (link.dataset.aba === nome) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    }

    // Um elemento novo por tela descarta os ouvintes e respostas atrasadas da anterior.
    const tela = document.createElement("div");
    principal.replaceChildren(tela);
    telas[nome](tela);
}

const usuario = await sessao;

if (!usuario) {
    location.href = "/login?voltar=/admin/";
} else if (usuario.tipo !== "admin") {
    mostrar(principal, html`<div class="vazio">
        <strong>Área restrita à equipe da barbearia.</strong>
        <a class="botao" href="/">Ir para o site</a>
    </div>`);
} else {
    addEventListener("hashchange", abrirTela);
    abrirTela();
}
