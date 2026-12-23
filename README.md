# Barber Flow

Agenda online e painel de gestão para barbearia. O cliente escolhe o serviço, vê os horários livres e reserva; a equipe acompanha a agenda, os clientes, os serviços e o faturamento.

## O que o sistema faz

**Site**

- Tabela de preços e horários de funcionamento lidos do banco
- Reserva em uma página: serviço, dia e horário, só com opções realmente livres
- Conta do cliente para remarcar, cancelar e ver o histórico
- Troca de senha por código enviado ao e-mail

**Painel da equipe** (`/admin/`)

- Agenda por dia, semana ou mês; clique em um espaço livre para agendar
- Clientes com telefone, visitas e total gasto, inclusive quem não tem conta no site
- Serviços com preço, duração e opção de desativar
- Expediente por dia da semana, folgas e bloqueios
- Resultados do mês comparados com o mês anterior

## Tecnologias

Node.js, Express 5 e MySQL 8 no backend. HTML, CSS e JavaScript puro (módulos ES) no frontend, sem etapa de build. O próprio Express serve o site e a API.

## Como rodar

Requisitos: Node.js 20.12 ou mais novo e MySQL 8.

```bash
cd backend
npm install
cp .env.example .env      # preencha os dados do banco e o JWT_SECRET
npm run migrar            # cria ou atualiza as tabelas
npm run semear            # opcional: serviços e horários de exemplo
npm run dev
```

O banco indicado em `DB_NAME` precisa existir (`CREATE DATABASE barber_flow CHARACTER SET utf8mb4;`). Depois abra <http://localhost:3000>.

Para criar o primeiro administrador, cadastre-se pelo site e rode:

```bash
npm run tornar-admin -- email@exemplo.com
```

### Atualizando da versão 1

Faça um backup antes de migrar:

```bash
mysqldump -u root -p barber_flow > backup.sql
npm run migrar
```

A migração mantém contas, serviços e agendamentos. Os registros da tabela `clientes` são copiados para `usuarios`, sem login, e a tabela original permanece como estava. Depois de migrado, o banco não aceita novos agendamentos feitos pela versão 1.

## Testes

```bash
npm test
```

Os testes sobem a API contra bancos temporários (`barber_flow_teste_*`), criados e apagados por eles. O usuário do MySQL precisa de permissão para criar bancos.

## Estrutura

```text
backend
├── app.js                 Express: segurança, arquivos do site e API
├── server.js              inicialização
├── config/                variáveis de ambiente
├── controllers/           regras de cada recurso
├── database/              conexão, migrações e comando de migração
├── middleware/            sessão, validação, limites e erros
├── routes/                rotas e formato dos dados aceitos
├── scripts/               semear e tornar-admin
├── services/              disponibilidade, datas e e-mail
└── test/
frontend
├── *.html                 páginas do site
├── admin/                 painel
├── css/  js/  fontes/  imagens/
```

## API

Todas as rotas começam com `/api`. A sessão fica em um cookie `HttpOnly`.

| Método | Rota | Acesso |
|---|---|---|
| POST | `/usuarios`, `/usuarios/entrar`, `/usuarios/sair` | público |
| GET | `/usuarios/eu` | público (`null` sem sessão) |
| POST | `/usuarios/esqueci-senha`, `/usuarios/redefinir-senha` | público |
| GET | `/servicos` | público |
| GET | `/servicos/todos` | equipe |
| POST, PUT, DELETE | `/servicos`, `/servicos/:id` | equipe |
| GET | `/agenda/funcionamento`, `/agenda/proximo-livre` | público |
| GET | `/agenda/disponiveis?mes=2026-12&servico=1` | público |
| PUT | `/agenda/funcionamento/:dia` | equipe |
| GET, POST, DELETE | `/agenda/bloqueios`, `/agenda/bloqueios/:id` | equipe |
| GET | `/agendamentos?de=2026-12-01&ate=2026-12-31` | equipe |
| GET | `/agendamentos/meus` | cliente |
| POST | `/agendamentos`, `/agendamentos/:id/cancelar` | dono ou equipe |
| GET | `/agendamentos/:id/disponiveis?mes=2026-12` | dono ou equipe |
| PUT | `/agendamentos/:id/horario` | dono ou equipe |
| PUT | `/agendamentos/:id/status` | equipe |
| GET, POST, PUT, DELETE | `/clientes`, `/clientes/:id` | equipe |
| GET | `/painel/resumo?mes=2026-12` | equipe |

## Publicação

Defina `NODE_ENV=production`, use HTTPS (o cookie de sessão exige) e, se houver um proxy na frente, `PROXIES=1`.
