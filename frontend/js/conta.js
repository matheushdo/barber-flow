import { api } from "./api.js";
import { aoEnviar, mascararTelefone } from "./interface.js";

const parametros = new URLSearchParams(location.search);

// Só volta para páginas deste site.
function destino(padrao) {
    const voltar = parametros.get("voltar");
    if (!voltar) return padrao;
    try {
        const url = new URL(voltar, location.origin);
        return url.origin === location.origin ? url.pathname + url.search : padrao;
    } catch {
        return padrao;
    }
}

for (const link of document.querySelectorAll("[data-manter]")) {
    link.href += location.search;
}

const login = document.querySelector("#login");
const cadastro = document.querySelector("#cadastro");
const pedirCodigo = document.querySelector("#pedir-codigo");

if (login) {
    if (parametros.has("senha-nova")) {
        const aviso = document.querySelector("#aviso");
        aviso.textContent = "Senha alterada. Entre com a nova senha.";
        aviso.hidden = false;
    }

    aoEnviar(login, async (dados) => {
        const usuario = await api.criar("/usuarios/entrar", dados);
        location.href = destino(usuario.tipo === "admin" ? "/admin/" : "/");
    });
}

if (cadastro) {
    mascararTelefone(cadastro.telefone);
    aoEnviar(cadastro, async (dados) => {
        await api.criar("/usuarios", dados);
        location.href = destino("/agendar");
    });
}

if (pedirCodigo) {
    const novaSenha = document.querySelector("#nova-senha");
    let email = "";

    aoEnviar(pedirCodigo, async (dados) => {
        await api.criar("/usuarios/esqueci-senha", dados);
        email = dados.email;
        document.querySelector("#email-enviado").textContent = email;
        pedirCodigo.hidden = true;
        novaSenha.hidden = false;
        novaSenha.codigo.focus();
    });

    aoEnviar(novaSenha, async (dados) => {
        await api.criar("/usuarios/redefinir-senha", { ...dados, email });
        location.href = "/login?senha-nova";
    });

    document.querySelector("#outro-codigo").addEventListener("click", () => {
        novaSenha.reset();
        novaSenha.hidden = true;
        pedirCodigo.hidden = false;
    });
}
