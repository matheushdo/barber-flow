import { api } from "../api.js";
import { dataNumerica, hoje, plural, preco, telefone } from "../formatos.js";
import {
    abrirDialogo, aoEnviar, comBotao, confirmar, esqueletos, html, icone, mascararTelefone, mostrar, recado
} from "../interface.js";
import { abrirReserva } from "./reserva.js";

export function telaClientes(tela) {
    let clientes = [];
    let pedido = 0;

    mostrar(tela, html`
        <div class="cabecalho">
            <div><h1>Clientes</h1><p data-total></p></div>
            <button type="button" class="botao" data-novo>${icone("mais")} Novo cliente</button>
        </div>
        <p><input class="entrada busca" type="search" placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente"></p>
        <div class="rolagem" data-lista></div>`);

    const lista = tela.querySelector("[data-lista]");
    const busca = tela.querySelector(".busca");

    async function carregar() {
        const numero = pedido += 1;
        try {
            const resultado = await api.ler(`/clientes?busca=${encodeURIComponent(busca.value.trim())}`);
            if (numero !== pedido) return;
            clientes = resultado.clientes;
            tela.querySelector("[data-total]").textContent = resultado.total > clientes.length
                ? `Mostrando ${clientes.length} de ${resultado.total}. Use a busca para achar os demais.`
                : plural(resultado.total, "cliente", "clientes");
            desenhar();
        } catch (erro) {
            if (numero === pedido) mostrar(lista, html`<p class="aviso erro">${erro.message}</p>`);
        }
    }

    function desenhar() {
        if (clientes.length === 0) {
            mostrar(lista, html`<div class="vazio">
                <strong>${busca.value ? "Nenhum cliente encontrado." : "Nenhum cliente ainda."}</strong>
                <p>Quem cria conta no site aparece aqui. Você também pode cadastrar quem liga ou chega sem hora.</p>
            </div>`);
            return;
        }

        mostrar(lista, html`
            <table class="tabela clientes">
                <thead><tr>
                    <th>Nome</th><th>Telefone</th>
                    <th class="direita some">Visitas</th><th class="some">Última visita</th><th class="direita some">Total gasto</th>
                    <th><span class="so-leitor">Ações</span></th>
                </tr></thead>
                <tbody>${clientes.map((item) => html`
                    <tr>
                        <td><strong>${item.nome}</strong>${item.email && html`<small>${item.email}</small>`}</td>
                        <td class="numero">${item.telefone
                            ? html`<a href="https://wa.me/55${item.telefone}" target="_blank" rel="noopener">${telefone(item.telefone)}</a>`
                            : "Sem telefone"}</td>
                        <td class="direita some">${item.visitas}</td>
                        <td class="numero some">${item.ultima_visita ? dataNumerica(item.ultima_visita) : "Nenhuma"}</td>
                        <td class="direita some">${preco(item.total_gasto)}</td>
                        <td><div class="acoes">
                            <button type="button" class="link" data-agendar="${item.id}">Agendar</button>
                            <button type="button" class="link" data-editar="${item.id}">Editar</button>
                        </div></td>
                    </tr>`)}
                </tbody>
            </table>`);
    }

    function abrirFormulario(cliente) {
        const dialogo = abrirDialogo(cliente ? "Editar cliente" : "Novo cliente", html`
            <form class="formulario">
                <div class="campo">
                    <label for="c-nome">Nome</label>
                    <input class="entrada" id="c-nome" name="nome" required minlength="2" maxlength="100" value="${cliente?.nome}">
                </div>
                <div class="campo">
                    <label for="c-telefone">Celular com DDD</label>
                    <input class="entrada" id="c-telefone" name="telefone" type="tel" inputmode="numeric" required value="${telefone(cliente?.telefone)}">
                </div>
                <div class="dialogo-acoes">
                    ${cliente && html`<button type="button" class="botao perigo" data-excluir>Excluir</button>`}
                    <button type="submit" class="botao">Salvar</button>
                </div>
            </form>`);
        const formulario = dialogo.querySelector("form");
        mascararTelefone(formulario.telefone);

        aoEnviar(formulario, async (dados) => {
            if (cliente) await api.salvar(`/clientes/${cliente.id}`, dados);
            else await api.criar("/clientes", dados);
            dialogo.close();
            recado("Cliente salvo.");
            carregar();
        });

        dialogo.querySelector("[data-excluir]")?.addEventListener("click", async (evento) => {
            const botao = evento.currentTarget;
            if (!await confirmar({
                titulo: "Excluir cliente?",
                texto: `${cliente.nome} perde o cadastro e o acesso ao site. Isso não pode ser desfeito.`,
                acao: "Excluir cliente"
            })) return;
            await comBotao(botao, async () => {
                await api.excluir(`/clientes/${cliente.id}`);
                dialogo.close();
                recado("Cliente excluído.");
                carregar();
            });
        });
    }

    let espera;
    busca.addEventListener("input", () => {
        clearTimeout(espera);
        espera = setTimeout(carregar, 200);
    });

    tela.addEventListener("click", (evento) => {
        const botao = evento.target.closest("button");
        if (!botao) return;
        const achar = (id) => clientes.find((item) => item.id === Number(id));
        if (botao.hasAttribute("data-novo")) abrirFormulario(null);
        else if (botao.dataset.editar) abrirFormulario(achar(botao.dataset.editar));
        else if (botao.dataset.agendar) abrirReserva({ cliente: achar(botao.dataset.agendar), data: hoje() });
    });

    mostrar(lista, esqueletos(6, "3rem"));
    carregar();
}
