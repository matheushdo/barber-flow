# 💈 Barber Flow

Sistema de gerenciamento para barbearias, desenvolvido para facilitar o controle de clientes, serviços, usuários e agendamentos.

O projeto oferece controle de agenda, horários disponíveis, bloqueios, serviços realizados e acompanhamento por meio de um painel administrativo.

---

# 🚀 Tecnologias utilizadas

## Frontend

- HTML5
- CSS3
- JavaScript

## Backend

- Node.js
- Express.js

## Banco de dados

- MySQL 8.0

## Ferramentas

- Git e GitHub
- Insomnia
- MySQL Workbench
- VS Code

---

# 📁 Estrutura do projeto

```text
barber-flow
├── backend
│   ├── controllers
│   │   ├── agendaController.js
│   │   ├── agendamentosController.js
│   │   ├── clientesController.js
│   │   ├── servicosController.js
│   │   └── usuariosController.js
│   ├── database
│   │   └── conexao.js
│   ├── routes
│   │   ├── agenda.js
│   │   ├── agendamentos.js
│   │   ├── clientes.js
│   │   ├── dashboards.js
│   │   ├── financeiro.js
│   │   ├── servicos.js
│   │   └── usuarios.js
│   ├── package.json
│   ├── package-lock.json
│   └── server.js
└── frontend
    ├── admin
    │   ├── admin.html
    │   ├── admin.css
    │   └── admin.js
    ├── css
    │   ├── cadastro.css
    │   ├── login.css
    │   └── style.css
    ├── imagens
    │   ├── barbearia-interior.jpg
    │   └── barbearia.jpg
    ├── js
    │   ├── script.js
    │   └── usuario.js
    ├── cadastro.html
    ├── index.html
    └── login.html
```

---

# 🗄️ Banco de dados

O sistema utiliza MySQL com tabelas responsáveis pelo gerenciamento da aplicação.

## Usuários

Responsável pelo gerenciamento de usuários e pela diferenciação entre clientes e administradores por meio do campo `tipo`.

Campos principais:

- `id`
- `nome`
- `email`
- `senha`
- `telefone`
- `tipo` (`cliente` ou `admin`)

## Serviços

Armazena os serviços oferecidos pela barbearia.

Campos principais:

- `id`
- `nome`
- `preco`
- `duracao`

| Serviço | Valor | Duração |
|---|---:|---:|
| Barba | R$ 40,00 | 15 minutos |
| Cabelo mensal | R$ 80,00 | 30 minutos |
| Cabelo e barba mensal | R$ 165,00 | 30 minutos |
| Corte degradê navalhado | R$ 40,00 | 30 minutos |
| Cabelo na máquina e barba | R$ 60,00 | 30 minutos |
| Platinado/Nevou | R$ 250,00 | 120 minutos |
| Só máquina | R$ 25,00 | 15 minutos |

## Agendamentos

Responsável pelo controle dos horários marcados.

Campos principais:

- `id`
- `usuario_id`
- `servico_id`
- `data`
- `horario`
- `status`

Status disponíveis:

- `pendente`
- `confirmado`
- `realizado`
- `cancelado`

## Controle de agenda

Utiliza as tabelas `horarios_funcionamento` e `bloqueios_agenda` para permitir:

- Controle do horário de funcionamento
- Pausa para almoço
- Bloqueio de horários específicos
- Bloqueio de dias completos

Tipos de bloqueio previstos: férias, feriado, curso, manutenção e outro.

---

# ⚙️ Como executar o projeto

## Backend

Entre na pasta do backend:

```bash
cd backend
```

Instale as dependências:

```bash
npm install
```

Execute o servidor:

```bash
npm start
```

## Banco de dados

Crie o banco:

```sql
CREATE DATABASE barber_flow;
```

Configure as credenciais do MySQL em `backend/database/conexao.js`.

## Frontend

Abra o arquivo abaixo no navegador ou utilize uma extensão como Live Server no VS Code:

```text
frontend/index.html
```

---

# ✅ Funcionalidades atuais

## Clientes

- [x] Cadastro, listagem, busca por ID, atualização e exclusão
- [x] Validação de campos obrigatórios e de telefone

## Serviços

- [x] Cadastro, listagem, busca por ID, atualização e exclusão pela API
- [x] Controle de preço e duração

## Agendamentos

- [x] Criação, listagem, busca por ID, atualização e exclusão
- [x] Verificação de horários disponíveis
- [x] Bloqueio de horários duplicados
- [x] Controle da duração dos serviços e validação de conflitos
- [x] Marcação de agendamentos como realizados no painel administrativo

## Controle de agenda

- [x] Cadastro e alteração de horários de funcionamento
- [x] Geração automática de horários disponíveis em intervalos de 15 minutos
- [x] Controle de pausa para almoço
- [x] Bloqueio de horários específicos e de dias completos

## Usuários

- [x] Cadastro de usuários
- [x] Login básico por e-mail e senha
- [x] Separação entre cliente e administrador
- [x] Relacionamento entre usuários e agendamentos

## Painel administrativo

- [x] Dashboard com totais de clientes, serviços, agendamentos e faturamento
- [x] Gráfico de serviços mais realizados
- [x] Próximos atendimentos
- [x] Cadastro, edição e exclusão de clientes
- [x] Listagem de serviços

## Interface administrativa

O painel administrativo possui layout responsivo para desktop e celular. As listas de Clientes e Serviços são exibidas em grid, com cards que se adaptam à largura disponível.

- Cards de Clientes e Serviços com espaçamento interno e quebra de texto para evitar cortes de conteúdo
- Botões **Editar** e **Excluir** adaptados para desktop e empilhados em telas menores
- Formulário de cadastro de clientes com campos e botão espaçados; em telas menores, os controles são organizados em uma coluna
- Seções do painel separadas visualmente, mantendo o tema escuro da aplicação

---

# 🔗 Endpoints da API

## Clientes

```http
GET    /clientes
POST   /clientes
GET    /clientes/:id
PUT    /clientes/:id
DELETE /clientes/:id
```

## Serviços

```http
GET    /servicos
POST   /servicos
GET    /servicos/:id
PUT    /servicos/:id
DELETE /servicos/:id
```

## Agendamentos

```http
GET    /agendamentos
POST   /agendamentos
GET    /agendamentos/:id
PUT    /agendamentos/:id
DELETE /agendamentos/:id
PUT    /agendamentos/:id/realizado
```

## Agenda

### Horários

```http
GET /agenda/horarios
PUT /agenda/horarios/:id
```

### Bloqueios

```http
GET    /agenda/bloqueios
POST   /agenda/bloqueios
PUT    /agenda/bloqueios/:id
DELETE /agenda/bloqueios/:id
```

### Disponibilidade

```http
GET /agenda/disponiveis
```

Exemplo:

```text
/agenda/disponiveis?data=2026-07-24&servico=44
```

Retorno:

```json
{
  "duracao": 120,
  "horarios": ["09:00", "09:15", "14:30"]
}
```

---

# 🔄 Próximas funcionalidades

- [ ] Autenticação JWT
- [ ] Controle de permissões no backend
- [ ] Calendário visual de agendamentos
- [ ] Seleção de horários pelo cliente por meio de calendário
- [ ] Confirmação automática e notificações
- [ ] Cadastro de barbeiros
- [ ] Deploy

---

# 📌 Objetivo

Projeto desenvolvido para estudo de desenvolvimento web, aplicando conceitos de frontend, backend, banco de dados e APIs REST. O objetivo é simular um sistema de gerenciamento para uma barbearia, com foco em organização da agenda, automação de horários, controle de serviços e experiência do cliente.

# 👨‍💻 Desenvolvimento

O projeto utiliza uma arquitetura baseada em API REST, separando responsabilidades entre frontend, backend e banco de dados.

Conceitos aplicados:

- Desenvolvimento web
- Banco de dados relacionais
- CRUD
- APIs REST
- Validações e regras de negócio
- Relacionamentos SQL
- Versionamento com Git

---

# 📍 Status do projeto

🚧 Em desenvolvimento ativo.

As funcionalidades principais de cadastro, login básico, agendamentos, controle de disponibilidade, serviços e painel administrativo estão implementadas. O projeto ainda não possui autenticação JWT, controle de permissões no backend ou deploy configurado.
