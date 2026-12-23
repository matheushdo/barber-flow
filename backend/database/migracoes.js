// Aplicadas em ordem, uma única vez cada. Para mudar o banco, acrescente uma
// migração ao final; nunca altere uma que já foi publicada.
export const migracoes = [
    {
        nome: "001_base",
        sql: `
            CREATE TABLE usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                nome_busca TEXT NOT NULL,
                email TEXT UNIQUE,
                telefone TEXT,
                senha TEXT,
                tipo TEXT NOT NULL DEFAULT 'cliente' CHECK (tipo IN ('cliente', 'admin')),
                versao_sessao INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX idx_usuarios_tipo_nome ON usuarios (tipo, nome_busca);

            CREATE TABLE servicos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                descricao TEXT,
                preco REAL NOT NULL,
                duracao INTEGER NOT NULL,
                mensal INTEGER NOT NULL DEFAULT 0,
                ativo INTEGER NOT NULL DEFAULT 1
            );

            -- Preço e duração ficam gravados no agendamento: reajustar um serviço
            -- não pode mudar o faturamento nem a agenda que já existem.
            CREATE TABLE agendamentos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario_id INTEGER NOT NULL REFERENCES usuarios (id),
                servico_id INTEGER NOT NULL REFERENCES servicos (id),
                data TEXT NOT NULL,
                horario TEXT NOT NULL,
                preco REAL NOT NULL,
                duracao INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'pendente'
                    CHECK (status IN ('pendente', 'confirmado', 'realizado', 'cancelado')),
                criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX idx_agendamentos_data ON agendamentos (data, horario);
            CREATE INDEX idx_agendamentos_usuario ON agendamentos (usuario_id, data);
            CREATE INDEX idx_agendamentos_servico ON agendamentos (servico_id);

            CREATE TABLE horarios_funcionamento (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                dia_semana INTEGER NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
                hora_inicio TEXT NOT NULL,
                hora_fim TEXT NOT NULL
            );

            CREATE TABLE bloqueios_agenda (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tipo TEXT NOT NULL,
                data_inicio TEXT NOT NULL,
                data_fim TEXT NOT NULL,
                dia_inteiro INTEGER NOT NULL DEFAULT 1,
                hora_inicio TEXT,
                hora_fim TEXT,
                motivo TEXT
            );

            -- expiracao e expira são milissegundos desde 1970.
            CREATE TABLE recuperacao_senha (
                usuario_id INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
                token TEXT NOT NULL,
                expiracao INTEGER NOT NULL,
                tentativas INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE limites (
                chave TEXT PRIMARY KEY,
                total INTEGER NOT NULL,
                expira INTEGER NOT NULL
            );
        `
    },
    {
        // A equipe pode entrar com um nome de usuário no lugar do e-mail.
        nome: "002_login",
        sql: `
            ALTER TABLE usuarios ADD COLUMN login TEXT;
            CREATE UNIQUE INDEX idx_usuarios_login ON usuarios (login);
        `
    }
];
