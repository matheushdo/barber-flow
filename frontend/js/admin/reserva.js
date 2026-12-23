import { api } from "../api.js";
import { duracao, hoje, mesDe, preco, somarDias, telefone } from "../formatos.js";
import { abrirDialogo, aoEnviar, html, mascararTelefone, mostrar, recado } from "../interface.js";

// Novo agendamento ou, com `remarcar`, mudança de dia e horário de um existente.
export async function abrirReserva({ remarcar = null, cliente = null, data, horario = null, aoSalvar }) {
    let servicos = [];

    if (!remarcar) {
        try {
            servicos = await api.ler("/servicos");
        } catch (erro) {
            recado(erro.message, "erro");
            return;
        }
    }

    const dialogo = abrirDialogo(remarcar ? `Remarcar ${remarcar.cliente}` : "Agendar", html`
        <form class="formulario">
            ${!remarcar && html`
                <div class="campo" data-cliente></div>
                <div class="campo">
                    <label for="r-servico">Serviço</label>
                    <select class="entrada" id="r-servico" name="servico" required>
                        ${servicos.map((item) => html`<option value="${item.id}">${item.nome}, ${duracao(item.duracao)}, ${preco(item.preco)}</option>`)}
                    </select>
                </div>`}
            <div class="lado-a-lado">
                <div class="campo">
                    <label for="r-data">Dia</label>
                    <input class="entrada" id="r-data" name="data" type="date" required value="${data < hoje() ? hoje() : data}"
                        min="${hoje()}" max="${somarDias(hoje(), 60)}">
                </div>
                <div class="campo">
                    <label for="r-horario">Horário</label>
                    <select class="entrada" id="r-horario" name="horario" required></select>
                </div>
            </div>
            <div class="dialogo-acoes">
                <button type="button" class="botao contorno" data-fechar>Voltar</button>
                <button type="submit" class="botao">${remarcar ? "Remarcar" : "Agendar"}</button>
            </div>
        </form>`);

    const formulario = dialogo.querySelector("form");
    const seletorHorario = formulario.horario;
    let desejado = horario || remarcar?.horario;
    let pedido = 0;

    async function carregarHorarios() {
        const numero = pedido += 1;
        const dia = formulario.data.value;
        if (!dia) return;
        seletorHorario.disabled = true;

        const rota = remarcar
            ? `/agendamentos/${remarcar.id}/disponiveis?mes=${mesDe(dia)}`
            : `/agenda/disponiveis?mes=${mesDe(dia)}&servico=${formulario.servico.value}`;

        try {
            const dias = await api.ler(rota);
            if (numero !== pedido) return;
            const livres = dias.find((item) => item.data === dia)?.horarios || [];
            mostrar(seletorHorario, livres.length
                ? html`<option value="">Escolha</option>${livres.map((item) => html`<option ${item === desejado ? "selected" : ""}>${item}</option>`)}`
                : html`<option value="">Sem vaga neste dia</option>`);
            seletorHorario.disabled = livres.length === 0;
        } catch (erro) {
            recado(erro.message, "erro");
        }
    }

    formulario.data.addEventListener("change", carregarHorarios);
    formulario.servico?.addEventListener("change", carregarHorarios);
    seletorHorario.addEventListener("change", () => { desejado = seletorHorario.value; });
    carregarHorarios();

    const areaCliente = formulario.querySelector("[data-cliente]");

    function mostrarCliente() {
        if (cliente) {
            mostrar(areaCliente, html`
                <span class="rotulo">Cliente</span>
                <div class="escolhido">${cliente.nome}<button type="button" class="link" data-trocar>Trocar</button></div>`);
            return;
        }

        mostrar(areaCliente, html`
            <label for="r-cliente">Cliente</label>
            <input class="entrada" id="r-cliente" type="search" autocomplete="off" placeholder="Nome ou telefone">
            <div data-sugestoes aria-live="polite"></div>`);
        const campo = areaCliente.querySelector("input");
        let espera;
        campo.addEventListener("input", () => {
            clearTimeout(espera);
            espera = setTimeout(() => sugerir(campo.value.trim()), 200);
        });
        campo.focus();
    }

    async function sugerir(texto) {
        const area = areaCliente.querySelector("[data-sugestoes]");
        if (!area) return;
        if (texto.length < 2) {
            mostrar(area, "");
            return;
        }
        const { clientes } = await api.ler(`/clientes?busca=${encodeURIComponent(texto)}`).catch(() => ({ clientes: [] }));
        if (areaCliente.querySelector("input")?.value.trim() !== texto) return;
        mostrar(area, html`
            <div class="sugestoes">
                ${clientes.slice(0, 5).map((item) => html`
                    <button type="button" data-id="${item.id}" data-nome="${item.nome}">
                        <span>${item.nome}</span><span class="suave numero">${telefone(item.telefone)}</span>
                    </button>`)}
                <button type="button" data-cadastrar="${texto}"><strong>Cadastrar "${texto}"</strong></button>
            </div>`);
    }

    function mostrarCadastro(texto) {
        const ehTelefone = /^[\d\s()+-]+$/.test(texto);
        mostrar(areaCliente, html`
            <label for="r-nome">Nome do cliente</label>
            <input class="entrada" id="r-nome" name="nome" required minlength="2" maxlength="100" value="${ehTelefone ? "" : texto}">
            <label for="r-telefone">Celular com DDD</label>
            <input class="entrada" id="r-telefone" name="telefone" type="tel" inputmode="numeric" required value="${ehTelefone ? texto : ""}">
            <div><button type="button" class="link" data-trocar>Buscar cliente já cadastrado</button></div>`);
        mascararTelefone(areaCliente.querySelector("#r-telefone"));
        areaCliente.querySelector(ehTelefone ? "#r-nome" : "#r-telefone").focus();
    }

    areaCliente?.addEventListener("click", (evento) => {
        const botao = evento.target.closest("button");
        if (!botao) return;
        if (botao.dataset.id) {
            cliente = { id: Number(botao.dataset.id), nome: botao.dataset.nome };
            mostrarCliente();
        } else if (botao.dataset.cadastrar) {
            mostrarCadastro(botao.dataset.cadastrar);
        } else {
            cliente = null;
            mostrarCliente();
        }
    });

    aoEnviar(formulario, async (dados) => {
        if (remarcar) {
            await api.salvar(`/agendamentos/${remarcar.id}/horario`, { data: dados.data, horario: dados.horario });
        } else {
            if (!cliente && !dados.nome) throw new Error("Escolha ou cadastre o cliente.");
            if (!cliente) {
                cliente = await api.criar("/clientes", { nome: dados.nome, telefone: dados.telefone });
                // Se o horário falhar a seguir, o cliente já criado não é cadastrado de novo.
                mostrarCliente();
            }
            await api.criar("/agendamentos", {
                usuario_id: cliente.id,
                servico_id: Number(dados.servico),
                data: dados.data,
                horario: dados.horario
            }).catch((erro) => {
                carregarHorarios();
                throw erro;
            });
        }

        dialogo.close();
        recado(remarcar ? "Atendimento remarcado." : "Horário agendado.");
        aoSalvar?.();
    });

    if (areaCliente) mostrarCliente();
}
