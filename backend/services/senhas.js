import bcrypt from "bcryptjs";

export const CUSTO_DA_SENHA = 12;

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar isso.
// É o hash de um valor aleatório descartado.
const HASH_FALSO = "$2b$12$1sHUcvE6fqdZo7BHSTYlzefY22OC9zKmQ7UsPr3ePlUYGqeC//NOO";

export const gerarHash = (senha) => bcrypt.hash(senha, CUSTO_DA_SENHA);

export async function conferirSenha(senha, hash) {
    const correta = await bcrypt.compare(senha, hash || HASH_FALSO);
    return Boolean(hash) && correta;
}
