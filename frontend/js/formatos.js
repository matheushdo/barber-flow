// Datas são "AAAA-MM-DD" e horários "HH:MM", sempre no horário da barbearia.

const doisDigitos = (numero) => String(numero).padStart(2, "0");
const formatador = (opcoes) => new Intl.DateTimeFormat("pt-BR", opcoes);

const porExtenso = formatador({ weekday: "long", day: "numeric", month: "long" });
const curta = formatador({ weekday: "short", day: "numeric", month: "short" });
const numerica = formatador({ day: "2-digit", month: "2-digit", year: "numeric" });
const mesEAno = formatador({ month: "long", year: "numeric" });
const soMes = formatador({ month: "long" });
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const moedaRedonda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function paraTexto(data) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function paraData(texto) {
    const [ano, mes, dia] = texto.split("-").map(Number);
    return new Date(ano, mes - 1, dia || 1);
}

export const hoje = () => paraTexto(new Date());
export const mesDe = (data) => data.slice(0, 7);

export function somarDias(texto, dias) {
    const data = paraData(texto);
    data.setDate(data.getDate() + dias);
    return paraTexto(data);
}

export function somarMeses(mes, quantidade) {
    const data = paraData(mes);
    data.setMonth(data.getMonth() + quantidade);
    return mesDe(paraTexto(data));
}

export const paraMinutos = (horario) => {
    const [hora, minuto] = horario.split(":").map(Number);
    return hora * 60 + minuto;
};
export const paraHorario = (minutos) => `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;

export const maiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
export const dataPorExtenso = (texto) => maiuscula(porExtenso.format(paraData(texto)));
export const dataCurta = (texto) => curta.format(paraData(texto)).replaceAll(".", "");
export const dataNumerica = (texto) => numerica.format(paraData(texto));
export const nomeDoMes = (mes) => maiuscula(mesEAno.format(paraData(mes)));
export const nomeCurtoDoMes = (mes) => soMes.format(paraData(mes));

export function dataRelativa(texto) {
    if (texto === hoje()) return "hoje";
    if (texto === somarDias(hoje(), 1)) return "amanhã";
    return dataCurta(texto);
}

export const preco = (valor) => (Number.isInteger(valor) ? moedaRedonda : moeda).format(valor);

export function duracao(minutos) {
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    if (!horas) return `${minutos} min`;
    return resto ? `${horas}h${doisDigitos(resto)}` : `${horas}h`;
}

export function telefone(digitos) {
    if (!digitos) return "";
    const corte = digitos.length - 4;
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, corte)}-${digitos.slice(corte)}`;
}

export const plural = (quantidade, um, varios) => `${quantidade} ${quantidade === 1 ? um : varios}`;

// "9h às 11h45 e 13h30 às 19h15"
export const hora = (horario) => {
    const [h, m] = horario.split(":");
    return `${Number(h)}h${m === "00" ? "" : m}`;
};
export const periodosPorExtenso = (periodos) => (periodos.length
    ? periodos.map(({ inicio, fim }) => `${hora(inicio)} às ${hora(fim)}`).join(" e ")
    : "Fechado");
