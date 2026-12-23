-- Preço e duração ficam gravados no agendamento: reajustar um serviço
-- não pode mudar o faturamento nem a agenda que já existem.

ALTER TABLE agendamentos
    ADD COLUMN preco DECIMAL(10,2) NULL,
    ADD COLUMN duracao INT NULL;

UPDATE agendamentos a JOIN servicos s ON s.id = a.servico_id
SET a.preco = s.preco, a.duracao = s.duracao;

ALTER TABLE agendamentos
    MODIFY preco DECIMAL(10,2) NOT NULL,
    MODIFY duracao INT NOT NULL,
    MODIFY status ENUM('pendente','confirmado','realizado','cancelado') NOT NULL DEFAULT 'pendente',
    ADD KEY idx_agendamentos_data (data, horario),
    ADD KEY idx_agendamentos_usuario (usuario_id, data),
    ADD CONSTRAINT fk_agendamentos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id);
