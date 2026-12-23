// Lidas na hora do uso: no Cloudflare e nos testes, as variáveis só existem
// depois que os módulos são carregados.
export const ambiente = {
    get segredoJwt() {
        if (!process.env.JWT_SECRET) {
            throw new Error("Configure o segredo JWT_SECRET (veja .env.example).");
        }
        return process.env.JWT_SECRET;
    },
    get admin() {
        return { login: process.env.ADMIN_LOGIN, senha: process.env.ADMIN_SENHA };
    },
    get email() {
        return { usuario: process.env.EMAIL_USER, senha: process.env.EMAIL_PASS };
    },
    get demonstracao() {
        return process.env.DADOS_DEMO === "sim";
    },
    // Toda a agenda trabalha no horário local da barbearia.
    fuso: "America/Sao_Paulo",
    // Até quantos dias à frente é possível agendar.
    diasDeAntecedencia: 60
};
