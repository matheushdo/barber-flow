import { ambiente } from "../config/ambiente.js";

// Datas trafegam como "AAAA-MM-DD" e horários como "HH:MM", sempre locais.

const doisDigitos = (numero) => String(numero).padStart(2, "0");

export function paraTexto(data) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

export function paraData(texto) {
    const [ano, mes, dia] = texto.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
}

export function somarDias(texto, dias) {
    const data = paraData(texto);
    data.setDate(data.getDate() + dias);
    return paraTexto(data);
}

export function paraMinutos(horario) {
    const [hora, minuto] = horario.split(":").map(Number);
    return hora * 60 + minuto;
}

export function paraHorario(minutos) {
    return `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;
}

// O servidor roda em UTC; "agora" é o relógio da barbearia. O formato sueco é "AAAA-MM-DD HH:MM".
const relogio = new Intl.DateTimeFormat("sv-SE", {
    timeZone: ambiente.fuso, dateStyle: "short", timeStyle: "short"
});

export function agora() {
    const [data, horario] = relogio.format(new Date()).split(" ");
    return { data, minutos: paraMinutos(horario) };
}

// "2026-12" -> primeiro dia do mês e primeiro dia do mês seguinte.
export function limitesDoMes(mes, deslocamento = 0) {
    const [ano, numero] = mes.split("-").map(Number);
    return {
        inicio: paraTexto(new Date(ano, numero - 1 + deslocamento, 1)),
        fim: paraTexto(new Date(ano, numero + deslocamento, 1))
    };
}
