import { api } from "../api.js";
import { duracao, preco } from "../formatos.js";
import { abrirDialogo, aoEnviar, comBotao, confirmar, esqueletos, html, icone, mostrar, recado } from "../interface.js";

export function telaServicos(tela) {
    let servicos = [];

    mostrar(tela, html`
        <div class="cabecalho">
            <div><h1>Serviços</h1><p>O que está ativo aparece no site e pode ser agendado.</p></div>
            <button type="button" class="botao" data-novo>${icone("mais")} Novo serviço</button>
        </div>
        <div class="rolagem" data-lista></div>`);
    const lista = tela.querySelector("[data-lista]");

    async function carregar() {
        try {
            servicos = await api.ler("/servicos/todos");
        } catch (erro) {
            mostrar(lista, html`<p class="aviso erro">${erro.message}</p>`);
            return;
        }

        mostrar(lista, servicos.length === 0
            ? html`<div class="vazio"><strong>Nenhum serviço cadastrado.</strong><p>Cadastre o primeiro para abrir a agenda do site.</p></div>`
            : html`
                <table class="tabela">
                    <thead><tr>
                        <th>Serviço</th><th class="some">Duração</th><th class="direita">Preço</th>
                        <th class="some">No site</th><th><span class="so-leitor">Ações</span></th>
                    </tr></thead>
                    <tbody>${servicos.map((item) => html`
                        <tr class="${item.ativo ? "" : "inativo"}">
                            <td><strong>${item.nome}</strong>${item.descricao && html`<small>${item.descricao}</small>`}</td>
                            <td class="some">${duracao(item.duracao)}</td>
                            <td class="direita">${preco(item.preco)}${item.mensal && "/mês"}</td>
                            <td class="some">${item.ativo ? "Ativo" : "Desativado"}</td>
                            <td><div class="acoes"><button type="button" class="link" data-editar="${item.id}">Editar</button></div></td>
                        </tr>`)}
                    </tbody>
                </table>`);
    }

    function abrirFormulario(servico) {
        const dialogo = abrirDialogo(servico ? "Editar serviço" : "Novo serviço", html`
            <form class="formulario">
                <div class="campo">
                    <label for="s-nome">Nome</label>
                    <input class="entrada" id="s-nome" name="nome" required minlength="2" maxlength="100" value="${servico?.nome}">
                </div>
                <div class="campo">
                    <label for="s-descricao">Descrição (opcional)</label>
                    <input class="entrada" id="s-descricao" name="descricao" maxlength="160" value="${servico?.descricao}">
                </div>
                <div class="lado-a-lado">
                    <div class="campo">
                        <label for="s-preco">Preço (R$)</label>
                        <input class="entrada" id="s-preco" name="preco" type="number" min="1" max="99999" step="0.01" inputmode="decimal" required value="${servico?.preco}">
                    </div>
                    <div class="campo">
                        <label for="s-duracao">Duração (min)</label>
                        <input class="entrada" id="s-duracao" name="duracao" type="number" min="5" max="480" step="5" required value="${servico?.duracao}">
                    </div>
                </div>
                <div>
                    <label class="marcador"><input type="checkbox" name="mensal" ${servico?.mensal ? "checked" : ""}> É um plano mensal</label>
                    <label class="marcador"><input type="checkbox" name="ativo" ${servico && !servico.ativo ? "" : "checked"}> Mostrar no site</label>
                </div>
                ${servico && html`<p class="suave">Preço e duração novos valem para os próximos agendamentos.</p>`}
                <div class="dialogo-acoes">
                    ${servico && html`<button type="button" class="botao perigo" data-excluir>Excluir</button>`}
                    <button type="submit" class="botao">Salvar</button>
                </div>
            </form>`);

        aoEnviar(dialogo.querySelector("form"), async (dados) => {
            const corpo = {
                nome: dados.nome,
                descricao: dados.descricao,
                preco: Number(dados.preco),
                duracao: Number(dados.duracao),
                mensal: "mensal" in dados,
                ativo: "ativo" in dados
            };
            if (servico) await api.salvar(`/servicos/${servico.id}`, corpo);
            else await api.criar("/servicos", corpo);
            dialogo.close();
            recado("Serviço salvo.");
            carregar();
        });

        dialogo.querySelector("[data-excluir]")?.addEventListener("click", async (evento) => {
            const botao = evento.currentTarget;
            if (!await confirmar({
                titulo: "Excluir serviço?",
                texto: `${servico.nome} sai do sistema de vez. Se já teve atendimentos, prefira desativar.`,
                acao: "Excluir serviço"
            })) return;
            await comBotao(botao, async () => {
                await api.excluir(`/servicos/${servico.id}`);
                dialogo.close();
                recado("Serviço excluído.");
                carregar();
            });
        });
    }

    tela.addEventListener("click", (evento) => {
        const botao = evento.target.closest("button");
        if (botao?.hasAttribute("data-novo")) abrirFormulario(null);
        else if (botao?.dataset.editar) abrirFormulario(servicos.find((item) => item.id === Number(botao.dataset.editar)));
    });

    mostrar(lista, esqueletos(6, "3rem"));
    carregar();
}
