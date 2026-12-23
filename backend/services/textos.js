// "João" e "joao" precisam se encontrar na busca; o SQLite não ignora acentos.
export const paraBusca = (texto) => texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
