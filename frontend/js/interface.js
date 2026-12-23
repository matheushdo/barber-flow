const ICONES = {
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    lua: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    esquerda: '<path d="m15 18-6-6 6-6"/>',
    direita: '<path d="m9 18 6-6-6-6"/>',
    abaixo: '<path d="m6 9 6 6 6-6"/>',
    fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    agenda: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
    clientes: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
    servicos: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
    expediente: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    resultados: '<path d="M3 3v18h18M8 17v-4M13 17V8M18 17v-7"/>',
    site: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
};

class Marcacao {
    constructor(texto) { this.texto = texto; }
    toString() { return this.texto; }
}

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function converter(valor) {
    if (valor instanceof Marcacao) return valor.texto;
    if (Array.isArray(valor)) return valor.map(converter).join("");
    if (valor === null || valor === undefined || valor === false) return "";
    return String(valor).replace(/[&<>"']/g, (letra) => ESCAPES[letra]);
}

// Todo valor interpolado é escapado; só outro html`...` entra como marcação.
export function html(partes, ...valores) {
    return new Marcacao(partes.reduce((texto, parte, i) => texto + converter(valores[i - 1]) + parte));
}

export const icone = (nome) => new Marcacao(
    `<svg class="icone ${nome}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`
);

// A política de segurança do site proíbe style="..."; data-css é aplicado por aqui.
export function mostrar(elemento, conteudo) {
    elemento.innerHTML = converter(conteudo);
    for (const item of elemento.querySelectorAll("[data-css]")) {
        item.style.cssText = item.dataset.css;
    }
}

export const esqueletos = (quantidade, altura = "3.5rem") => html`${Array.from({ length: quantidade }, () => (
    html`<span class="esqueleto" data-css="height:${altura};margin-bottom:.6rem"></span>`
))}`;

export function recado(texto, tipo = "ok") {
    let area = document.querySelector(".recados");

    if (!area) {
        area = document.createElement("div");
        area.className = "recados";
        area.setAttribute("role", "status");
        area.popover = "manual";
        document.body.append(area);
    }

    // Reabrir coloca o recado acima de qualquer diálogo aberto.
    if (area.matches(":popover-open")) area.hidePopover();
    area.showPopover();

    const item = document.createElement("p");
    item.className = `recado ${tipo}`;
    item.textContent = texto;
    area.append(item);
    setTimeout(() => item.remove(), tipo === "erro" ? 6000 : 3500);
}

export function abrirDialogo(titulo, conteudo) {
    const dialogo = document.createElement("dialog");
    dialogo.className = "dialogo";
    dialogo.setAttribute("aria-label", titulo);
    mostrar(dialogo, html`
        <div class="dialogo-topo">
            <h2>${titulo}</h2>
            <button type="button" data-fechar aria-label="Fechar">${icone("fechar")}</button>
        </div>
        <div class="dialogo-corpo">${conteudo}</div>`);

    dialogo.addEventListener("click", (evento) => {
        if (evento.target.closest("[data-fechar]")) dialogo.close();
    });
    dialogo.addEventListener("close", () => dialogo.remove());
    document.body.append(dialogo);
    dialogo.showModal();
    return dialogo;
}

export function confirmar({ titulo, texto, acao, voltar = "Voltar" }) {
    return new Promise((resolver) => {
        const dialogo = abrirDialogo(titulo, html`
            <p>${texto}</p>
            <div class="dialogo-acoes">
                <button type="button" class="botao contorno" data-fechar>${voltar}</button>
                <button type="button" class="botao perigo" data-confirmar>${acao}</button>
            </div>`);
        let resposta = false;
        dialogo.querySelector("[data-confirmar]").addEventListener("click", () => {
            resposta = true;
            dialogo.close();
        });
        dialogo.addEventListener("close", () => resolver(resposta));
    });
}

// Impede clique duplo enquanto a tarefa roda e mostra o erro como recado.
export async function comBotao(botao, tarefa) {
    if (botao.disabled) return;
    botao.disabled = true;
    botao.classList.add("ocupado");
    try {
        await tarefa();
    } catch (erro) {
        recado(erro.message, "erro");
    } finally {
        botao.disabled = false;
        botao.classList.remove("ocupado");
    }
}

// Envia o formulário mostrando o erro da API junto dos campos.
export function aoEnviar(formulario, tarefa) {
    const aviso = document.createElement("p");
    aviso.className = "aviso erro";
    aviso.setAttribute("role", "alert");
    aviso.hidden = true;
    formulario.prepend(aviso);

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const botao = formulario.querySelector("[type=submit]");
        if (botao.disabled) return;
        aviso.hidden = true;
        botao.disabled = true;
        botao.classList.add("ocupado");

        try {
            await tarefa(Object.fromEntries(new FormData(formulario)));
        } catch (erro) {
            aviso.textContent = erro.message;
            aviso.hidden = false;
            aviso.scrollIntoView({ block: "nearest" });
        } finally {
            botao.disabled = false;
            botao.classList.remove("ocupado");
        }
    });
}

export function mascararTelefone(campo) {
    campo.addEventListener("input", () => {
        if (campo.selectionStart !== campo.value.length) return;
        const n = campo.value.replace(/\D/g, "").slice(0, 11);
        const corte = n.length > 10 ? 7 : 6;
        campo.value = n.length <= 2 ? n
            : `(${n.slice(0, 2)}) ${n.slice(2, corte)}${n.length > corte ? `-${n.slice(corte)}` : ""}`;
    });
}
