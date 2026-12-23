// Clientes e atendimentos fictícios, para o painel não abrir vazio.
import { agora, paraData, paraHorario, paraMinutos, somarDias } from "../services/datas.js";
import { paraBusca } from "../services/textos.js";
import { banco } from "./conexao.js";

const NOMES = [
    "André Tavares", "Bruno Siqueira", "Caio Menezes", "Danilo Prado", "Eduardo Lins", "Fábio Nogueira",
    "Gustavo Peixoto", "Heitor Vasques", "Igor Sampaio", "João Vitor Amaral", "Kauê Barreto", "Leandro Pires",
    "Márcio Teles", "Nathan Queiroz", "Otávio Rangel", "Paulo Henrique Dias", "Rafael Moura", "Samuel Freire",
    "Tiago Bastos", "Vinícius Coelho", "Wesley Brandão", "Yuri Falcão"
];

const DIAS_PASSADOS = 60;
const DIAS_FUTUROS = 12;

// Sequência pseudoaleatória fixa: a demonstração nasce sempre parecida.
function criarSorteio(semente) {
    let estado = semente;
    return () => {
        estado = (estado * 48271) % 2147483647;
        return estado / 2147483647;
    };
}

function sortearStatus(sorteio, passou) {
    const valor = sorteio();
    if (passou) {
        return valor < 0.92 ? "realizado" : "cancelado";
    }
    return valor < 0.65 ? "confirmado" : "pendente";
}

export function criarDemonstracao() {
    const sorteio = criarSorteio(2026);
    const escolher = (lista) => lista[Math.floor(sorteio() * lista.length)];
    const { data: hoje, minutos } = agora();

    banco.transacao(() => {
        const clientes = NOMES.map((nome, i) => banco.um(
            "INSERT INTO usuarios (nome, nome_busca, telefone) VALUES (?, ?, ?) RETURNING id",
            nome, paraBusca(nome), `119000001${String(i).padStart(2, "0")}`
        ).id);
        const servicos = banco.todos("SELECT id, preco, duracao FROM servicos WHERE mensal = 0");
        const comuns = servicos.filter((servico) => servico.duracao <= 30);
        const periodos = banco.todos("SELECT dia_semana, hora_inicio, hora_fim FROM horarios_funcionamento");
        const fim = somarDias(hoje, DIAS_FUTUROS);

        for (let data = somarDias(hoje, -DIAS_PASSADOS); data <= fim; data = somarDias(data, 1)) {
            const diaSemana = paraData(data).getDay();
            const ocupacao = data <= hoje ? 0.6 : 0.35;

            for (const periodo of periodos.filter((item) => item.dia_semana === diaSemana)) {
                const limite = paraMinutos(periodo.hora_fim);

                for (let inicio = paraMinutos(periodo.hora_inicio); inicio < limite;) {
                    const servico = sorteio() < 0.05 ? escolher(servicos) : escolher(comuns);
                    const termino = inicio + servico.duracao;

                    if (sorteio() > ocupacao || termino > limite) {
                        inicio += 30;
                        continue;
                    }

                    const passou = data < hoje || (data === hoje && termino <= minutos);
                    banco.todos(
                        `INSERT INTO agendamentos (usuario_id, servico_id, data, horario, preco, duracao, status)
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        escolher(clientes), servico.id, data, paraHorario(inicio),
                        servico.preco, servico.duracao, sortearStatus(sorteio, passou)
                    );
                    inicio = termino;
                }
            }
        }
    });
}
