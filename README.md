# BarberFlow

Agenda online e painel de gestão para barbearia. O cliente escolhe o serviço, vê os horários livres e reserva; a equipe acompanha a agenda, os clientes, os serviços e o faturamento.

## O que o sistema faz

**Site**

- Abertura em vídeo controlada pela rolagem, com versão estática para quem prefere menos movimento
- Modo claro e escuro, seguindo o sistema ou a escolha da pessoa
- Horários livres dos próximos dias já na página inicial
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

Express 5 e SQLite no backend, rodando em um Worker do Cloudflare com Durable Object. HTML, CSS e JavaScript puro (módulos ES) no frontend, sem etapa de build. Cabe no plano gratuito.

A API inteira roda dentro de um único Durable Object, ao lado do banco. Conferir um horário e gravar a reserva acontecem sem outro pedido no meio, então dois clientes não ficam com o mesmo horário.

## Como rodar

Requisito: Node.js 22.13 ou mais novo. Não é preciso instalar banco de dados.

```bash
cd backend
npm install
cp .env.example .dev.vars      # preencha os três primeiros valores
npm run dev
```

O terminal mostra o endereço. Depois de mudar um arquivo de `backend/`, reinicie o comando; mudanças em `frontend/` aparecem ao recarregar a página. No primeiro acesso o banco é criado com serviços, horários, clientes fictícios e a conta de administrador definida em `ADMIN_LOGIN` e `ADMIN_SENHA`. Para recomeçar do zero, apague `backend/.cloudflare/state`.

## Publicação

```bash
cd backend
npx cf auth login
cp .env.example .env.producao  # valores diferentes dos locais
npm run publicar
```

Antes de usar com clientes de verdade:

- retire `DADOS_DEMO` de `cloudflare.config.ts` antes da primeira publicação, para o banco nascer sem clientes fictícios;
- retire `X-Robots-Tag` de `frontend/_headers`, para o site aparecer nas buscas;
- configure `EMAIL_USER` e `EMAIL_PASS`; sem eles, a troca de senha por e-mail fica desligada.

Para acrescentar um administrador, troque `ADMIN_LOGIN` e `ADMIN_SENHA` e publique de novo. `ADMIN_LOGIN` aceita e-mail ou nome de usuário. Contas que já existem não mudam.

A versão 2, com MySQL, está na branch `reformulacao`. Não há importação automática dos dados dela.

## Testes

```bash
npm test
```

Os testes sobem a API contra um SQLite na memória, com as mesmas migrações e consultas da versão publicada.

## Estrutura

```text
backend
├── worker.js              entrada no Cloudflare: site, API e Durable Object
├── cloudflare.config.ts   nome, variáveis e recursos do Worker
├── app.js                 Express: segurança e rotas da API
├── config/                variáveis de ambiente
├── controllers/           regras de cada recurso
├── database/              conexão, migrações e dados iniciais
├── middleware/            sessão, validação, limites e erros
├── routes/                rotas e formato dos dados aceitos
├── services/              disponibilidade, datas, senhas e e-mail
└── test/
frontend
├── *.html                 páginas do site
├── admin/                 painel
├── _headers               cabeçalhos de segurança e cache
├── css/                   base (cores, temas, componentes), site e painel
├── js/                    módulos do site e, em admin/, do painel
├── fontes/
├── imagens/               logo, fotos e quadros da abertura
└── videos/
```

Arquivos de `fontes/`, `imagens/` e `videos/` ficam 30 dias no cache do navegador. Ao trocar um deles depois de publicado, use um nome novo.

## Créditos

Fotos e vídeo extraídos de clipes do [Mixkit](https://mixkit.co/license/), sob a Mixkit Stock Video Free License. Fonte: Archivo, sob a SIL Open Font License.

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
