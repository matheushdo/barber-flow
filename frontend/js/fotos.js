// Foto de cada serviço pelo nome, já que a equipe cadastra os serviços sem imagem.
const REGRAS = [
    [/barba.*(cabelo|corte|m[aá]quina)|(cabelo|corte|m[aá]quina).*barba/i, "combo"],
    [/barba|bigode/i, "barba"],
    [/platinado|nevou|luzes|\bcor\b|tint|escova|progressiva|hidrata/i, "finalizar"],
    [/degrad|navalh|tesoura|social/i, "degrade"],
    [/m[aá]quina|cabelo/i, "maquina"],
    [/corte/i, "degrade"],
    [/limpeza|pele|sobrancelha/i, "navalha"]
];

export function fotoDe(nome) {
    const regra = REGRAS.find(([padrao]) => padrao.test(nome));
    return `/imagens/galeria/${regra ? regra[1] : "ferramentas"}.webp`;
}
