const { diasDeAntecedencia } = require("../config/ambiente");
const { agora, paraData, paraHorario, paraMinutos, somarDias } = require("./datas");

const INTERVALO = 15;

// Horários de início em que `duracao` minutos cabem inteiros dentro de um
// período de funcionamento, sem encostar em nada que já esteja ocupado.
function calcularLivres({ periodos, ocupados, duracao, aPartirDe = 0 }) {
    const livres = [];

    for (const periodo of periodos) {
        for (let inicio = periodo.inicio; inicio + duracao <= periodo.fim; inicio += INTERVALO) {
            const fim = inicio + duracao;
            const conflita = ocupados.some((item) => inicio < item.fim && fim > item.inicio);

            if (inicio >= aPartirDe && !conflita) {
                livres.push(paraHorario(inicio));
            }
        }
    }

    return livres;
}

const intervalo = (inicio, fim) => ({ inicio: paraMinutos(inicio), fim: paraMinutos(fim) });

// Horários livres de cada dia entre `de` e `ate`, com três consultas no total.
async function buscarLivres(conexao, { de, ate, duracao, ignorarAgendamento = 0 }) {
    const { data: hoje, minutos } = agora();
    const limite = somarDias(hoje, diasDeAntecedencia);

    const [horarios] = await conexao.query(
        "SELECT dia_semana, hora_inicio, hora_fim FROM horarios_funcionamento WHERE ativo = 1 ORDER BY hora_inicio"
    );
    const [agendamentos] = await conexao.query(
        `SELECT data, horario, duracao FROM agendamentos
         WHERE data BETWEEN ? AND ? AND status <> 'cancelado' AND id <> ?`,
        [de, ate, ignorarAgendamento]
    );
    const [bloqueios] = await conexao.query(
        `SELECT data_inicio, data_fim, dia_inteiro, hora_inicio, hora_fim FROM bloqueios_agenda
         WHERE ativo = 1 AND data_inicio <= ? AND data_fim >= ?`,
        [ate, de]
    );

    const dias = [];

    for (let data = de; data <= ate; data = somarDias(data, 1)) {
        const diaSemana = paraData(data).getDay();
        const periodos = horarios
            .filter((item) => item.dia_semana === diaSemana)
            .map((item) => intervalo(item.hora_inicio, item.hora_fim));

        const ocupados = [
            ...agendamentos
                .filter((item) => item.data === data)
                .map((item) => {
                    const inicio = paraMinutos(item.horario);
                    return { inicio, fim: inicio + item.duracao };
                }),
            ...bloqueios
                .filter((item) => item.data_inicio <= data && item.data_fim >= data)
                .map((item) => (item.dia_inteiro
                    ? { inicio: 0, fim: 24 * 60 }
                    : intervalo(item.hora_inicio, item.hora_fim)))
        ];

        const foraDoPrazo = data < hoje || data > limite;

        dias.push({
            data,
            horarios: foraDoPrazo ? [] : calcularLivres({
                periodos,
                ocupados,
                duracao,
                aPartirDe: data === hoje ? minutos + 1 : 0
            })
        });
    }

    return dias;
}

module.exports = { calcularLivres, buscarLivres };
