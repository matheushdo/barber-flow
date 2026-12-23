-- Clientes atendidos no balcão ou por telefone passam a ser usuários sem login,
-- para que qualquer cliente possa ter agendamentos e histórico.

ALTER TABLE usuarios
    MODIFY email VARCHAR(100) NULL,
    MODIFY senha VARCHAR(255) NULL,
    MODIFY tipo ENUM('cliente','admin') NOT NULL DEFAULT 'cliente',
    ADD COLUMN versao_sessao INT NOT NULL DEFAULT 0,
    ADD KEY idx_usuarios_tipo_nome (tipo, nome);

UPDATE usuarios SET telefone = NULLIF(REGEXP_REPLACE(telefone, '[^0-9]', ''), '')
WHERE telefone IS NOT NULL;

-- A tabela `clientes` é copiada e mantida como estava; o sistema deixa de usá-la.
INSERT INTO usuarios (nome, telefone, tipo)
SELECT c.nome, REGEXP_REPLACE(c.telefone, '[^0-9]', ''), 'cliente'
FROM clientes c
WHERE NOT EXISTS (
    SELECT 1 FROM usuarios u WHERE u.telefone = REGEXP_REPLACE(c.telefone, '[^0-9]', '')
);
