import { api } from "./api.js";
import { calendario } from "./calendario.js";
import { dataCurta, dataPorExtenso, duracao, hoje, hora, mesDe, preco, somarDias } from "./formatos.js";
import { fotoDe } from "./fotos.js";
import { esqueletos, html, mostrar } from "./interface.js";
import { sessao } from "./topo.js";

const RASCUNHO = "reserva";
const ultimoMes = mesDe(somarDias(hoje(), 60));
const $ = (seletor) => document.querySelector(seletor);

const parametros = new URLSearchParams(location.search);
const remarcando = Number(parametros.get("remarcar")) || null;

const escolha = { servico: null, dia: null, horario: null };
const agenda = new Map();
let servicos = [];
let mes = mesDe(hoje());
let usuario = null;

function lerInicio() {
    const rascunho = JSON.parse(sessionStorage.getItem(RASCUNHO) || "null");
    sessionStorage.removeItem(RASCUNHO);
    if (rascunho && !remarcando) return rascunho;
    return { servico: Number(parametros.get("servico")) || null, dia: parametros.get("dia"), horario: parametros.get("horario") };
}

function mostrarServicos() {
    mostrar($("#servicos"), html`${servicos.map((servico) => html`
        <label class="opcao">
            <input type="radio" name="servico" value="${servico.id}"
                ${servico.id === escolha.servico?.id ? "checked" : ""} ${remarcando ? "disabled" : ""}>
            <img src="${fotoDe(servico.nome)}" alt="" width="72" height="90">
            <strong>${servico.nome}</strong>
            <strong class="numero">${preco(servico.preco)}${servico.mensal && "/mês"}</strong>
            <small>${duracao(servico.duracao)}${servico.descricao && ` · ${servico.descricao}`}</small>
        </label>`)}`);
}

function mostrarCalendario() {
    if (!escolha.servico) {
        mostrar($("#calendario"), html`<p class="dica">Escolha um serviço para ver os dias com vaga.</p>`);
        return;
    }
    const livres = agenda.get(mes);
    mostrar($("#calendario"), html`
        ${calendario({ mes, livres, escolhido: escolha.dia, ultimoMes })}
        ${livres?.size === 0 && html`<p class="dica">Sem horários livres neste mês. Veja o próximo.</p>`}`);
}

function mostrarHorarios() {
    const area = $("#horarios");
    $("#passo-hora").hidden = !escolha.servico;

    if (!escolha.dia) {
        mostrar(area, html`<p class="dica">Escolha um dia para ver os horários.</p>`);
        return;
    }

    const horarios = agenda.get(mesDe(escolha.dia))?.get(escolha.dia) || [];
    const turnos = [
        ["Manhã", horarios.filter((item) => item < "12:00")],
        ["Tarde", horarios.filter((item) => item >= "12:00" && item < "18:00")],
        ["Noite", horarios.filter((item) => item >= "18:00")]
    ].filter(([, itens]) => itens.length > 0);

    mostrar(area, html`${turnos.map(([nome, itens]) => html`
        <div class="turno">
            <h3>${nome}</h3>
            <div>${itens.map((item) => html`
                <button type="button" data-horario="${item}" aria-pressed="${item === escolha.horario}">${item}</button>`)}
            </div>
        </div>`)}`);
}

function mostrarResumo() {
    const { servico, dia, horario } = escolha;
    const partes = [
        servico?.nome,
        dia && dataCurta(dia),
        horario && `às ${hora(horario)}`
    ].filter(Boolean);
    const falta = !servico ? "Escolha o serviço" : !dia ? "Falta o dia" : !horario ? "Falta o horário" : null;

    mostrar($("#resumo"), html`<strong>${partes.join(", ") || "Sua reserva"}</strong><br>
        ${falta || `${preco(servico.preco)} · ${duracao(servico.duracao)}`}`);

    const botao = $("#confirmar");
    botao.disabled = Boolean(falta);
    botao.textContent = remarcando ? "Remarcar" : usuario ? "Confirmar" : "Entrar e confirmar";
}

function mostrarTudo() {
    mostrarCalendario();
    mostrarHorarios();
    mostrarResumo();
}

function avisar(texto) {
    document.querySelector(".aviso")?.remove();
    if (!texto) return;
    const aviso = document.createElement("p");
    aviso.className = "aviso erro";
    aviso.setAttribute("role", "alert");
    aviso.textContent = texto;
    $("#reserva").before(aviso);
    aviso.scrollIntoView({ block: "center" });
}

async function carregarMes() {
    const servico = escolha.servico;
    const pedido = mes;
    mostrarTudo();
    if (!servico || agenda.has(pedido)) return;

    try {
        const dias = await api.ler(remarcando
            ? `/agendamentos/${remarcando}/disponiveis?mes=${pedido}`
            : `/agenda/disponiveis?mes=${pedido}&servico=${servico.id}`);
        if (servico !== escolha.servico) return;
        agenda.set(pedido, new Map(dias.map((dia) => [dia.data, dia.horarios])));
    } catch (erro) {
        avisar(erro.message);
        return;
    }

    // Mantém dia e horário só se ainda couberem no serviço escolhido.
    if (escolha.dia && mesDe(escolha.dia) === pedido) {
        const horarios = agenda.get(pedido).get(escolha.dia);
        if (!horarios) escolha.dia = null;
        if (!horarios?.includes(escolha.horario)) escolha.horario = null;
    }
    mostrarTudo();
}

// No celular os passos ficam empilhados: leva a pessoa ao próximo.
function irPara(seletor) {
    if (matchMedia("(max-width: 59.99rem)").matches) $(seletor).scrollIntoView();
}

function mostrarPronto() {
    const { servico, dia, horario } = escolha;
    document.title = "Horário reservado | BarberFlow";
    $("#titulo").textContent = remarcando ? "Horário remarcado" : "Horário reservado";
    const pronto = document.createElement("div");
    pronto.className = "pronto";
    mostrar(pronto, html`
        <div class="bilhete">
            <p class="quando titulo">${dataPorExtenso(dia)}, às ${hora(horario)}</p>
            <p class="detalhe">${servico.nome} · ${duracao(servico.duracao)} · ${preco(servico.preco)}</p>
        </div>
        <p>Se não puder vir, cancele ou remarque em Meus horários até a hora marcada.</p>
        <div class="pronto-acoes">
            <a class="botao" href="/meus-agendamentos">Ver meus horários</a>
            <a class="botao contorno" href="/">Voltar ao início</a>
        </div>`);
    $("#reserva").replaceWith(pronto);
    $("#titulo").tabIndex = -1;
    $("#titulo").focus({ preventScroll: true });
    scrollTo(0, 0);
}

$("#servicos").addEventListener("change", (evento) => {
    escolha.servico = servicos.find((item) => item.id === Number(evento.target.value));
    agenda.clear();
    carregarMes();
    irPara("#passo-dia");
});

$("#calendario").addEventListener("click", (evento) => {
    const botao = evento.target.closest("button");
    if (botao?.dataset.mes) {
        mes = botao.dataset.mes;
        carregarMes();
    } else if (botao?.dataset.dia) {
        const { dia } = botao.dataset;
        escolha.dia = dia;
        escolha.horario = null;
        mostrarTudo();
        $(`[data-dia="${dia}"]`).focus({ preventScroll: true });
        irPara("#passo-hora");
    }
});

$("#horarios").addEventListener("click", (evento) => {
    const horario = evento.target.closest("button")?.dataset.horario;
    if (!horario) return;
    escolha.horario = horario;
    mostrarHorarios();
    mostrarResumo();
    $(`[data-horario="${horario}"]`).focus({ preventScroll: true });
});

$("#reserva").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const { servico, dia, horario } = escolha;
    const guardarEEntrar = () => {
        sessionStorage.setItem(RASCUNHO, JSON.stringify({ servico: servico.id, dia, horario }));
        location.href = `/login?voltar=${encodeURIComponent(location.pathname + location.search)}`;
    };

    if (!usuario) {
        guardarEEntrar();
        return;
    }

    const botao = $("#confirmar");
    botao.disabled = true;
    avisar(null);

    try {
        if (remarcando) await api.salvar(`/agendamentos/${remarcando}/horario`, { data: dia, horario });
        else await api.criar("/agendamentos", { servico_id: servico.id, data: dia, horario });
        mostrarPronto();
    } catch (erro) {
        if (erro.status === 401) {
            guardarEEntrar();
            return;
        }
        avisar(erro.message);
        agenda.clear();
        await carregarMes();
    }
});

async function iniciar() {
    mostrar($("#servicos"), esqueletos(6));
    mostrarTudo();

    try {
        [servicos, usuario] = await Promise.all([api.ler("/servicos"), sessao]);

        if (remarcando) {
            if (!usuario) {
                location.href = `/login?voltar=${encodeURIComponent(location.pathname + location.search)}`;
                return;
            }
            const atual = (await api.ler("/agendamentos/meus")).find((item) => item.id === remarcando);
            if (!atual?.aberto) {
                location.href = "/meus-agendamentos";
                return;
            }
            $("#titulo").textContent = `Remarcar ${dataCurta(atual.data)}, às ${hora(atual.horario)}`;
            // Preço e duração são os combinados na reserva, mesmo que a tabela tenha mudado.
            escolha.servico = { id: atual.servico_id, nome: atual.servico, preco: atual.preco, duracao: atual.duracao };
            servicos = [escolha.servico];
        } else {
            const inicio = lerInicio();
            escolha.servico = servicos.find((item) => item.id === inicio.servico) || null;
            if (/^\d{4}-\d{2}-\d{2}$/.test(inicio.dia || "") && inicio.dia >= hoje()) {
                escolha.dia = inicio.dia;
                escolha.horario = inicio.horario || null;
                mes = mesDe(inicio.dia);
            }
        }
    } catch (erro) {
        mostrar($("#servicos"), html`<p class="dica">Não deu para carregar os serviços.</p>`);
        avisar(erro.message);
        return;
    }

    mostrarServicos();
    await carregarMes();
}

iniciar();
