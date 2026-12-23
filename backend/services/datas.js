// Datas trafegam como "AAAA-MM-DD" e horários como "HH:MM", sempre locais.

const doisDigitos = (numero) => String(numero).padStart(2, "0");

function paraTexto(data) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

function paraData(texto) {
    const [ano, mes, dia] = texto.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
}

function somarDias(texto, dias) {
    const data = paraData(texto);
    data.setDate(data.getDate() + dias);
    return paraTexto(data);
}

function paraMinutos(horario) {
    const [hora, minuto] = horario.split(":").map(Number);
    return hora * 60 + minuto;
}

function paraHorario(minutos) {
    return `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`;
}

function agora() {
    const momento = new Date();
    return {
        data: paraTexto(momento),
        minutos: momento.getHours() * 60 + momento.getMinutes()
    };
}

// "2026-12" -> primeiro dia do mês e primeiro dia do mês seguinte.
function limitesDoMes(mes, deslocamento = 0) {
    const [ano, numero] = mes.split("-").map(Number);
    return {
        inicio: paraTexto(new Date(ano, numero - 1 + deslocamento, 1)),
        fim: paraTexto(new Date(ano, numero + deslocamento, 1))
    };
}

module.exports = { paraTexto, paraData, somarDias, paraMinutos, paraHorario, agora, limitesDoMes };
