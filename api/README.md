# HelpDesk API

Backend do sistema **HelpDesk** — API REST responsável por autenticação, usuários, serviços e chamados de suporte.

O front-end (Next.js) fica na pasta `help-desk` e consome esta API.

## Repositórios e deploys

- Backend (este repo): https://github.com/Biurifin023/helpdesk-api
- Frontend: https://github.com/Biurifin023/helpdesk-frontend
- API: https://helpdesk-api-xeu1.onrender.com
- App: https://helpdesk-frontend-phi-eight.vercel.app

## Tecnologias

| Tecnologia | Uso |
|---|---|
| **Node.js** | Runtime |
| **Express 5** | Framework HTTP |
| **PostgreSQL 16** | Banco de dados |
| **Prisma** | ORM e migrations |
| **JWT** | Autenticação |
| **bcryptjs** | Hash de senhas |
| **Zod** | Validação de payloads |
| **Multer** | Upload de avatares |
| **Jest + Supertest** | Testes automatizados |
| **Docker Compose** | API + Postgres em containers |
| **Nodemon** | Hot reload em desenvolvimento |

## Papéis (roles)

- **ADMIN** — gerencia técnicos, clientes, serviços e vê todos os chamados
- **TECNICO** — vê chamados atribuídos, atualiza status e adiciona serviços
- **CLIENTE** — abre chamados, acompanha os próprios e gerencia o perfil

## Estrutura

```text
api/
├── prisma/           # Schema, migrations e seed
├── src/
│   ├── routes/       # auth, users, services, tickets, availability
│   ├── middlewares/  # JWT, roles, Zod, upload
│   ├── validations/  # Schemas Zod
│   ├── lib/          # Prisma, JWT, availability
│   ├── app.js        # App Express (sem listen)
│   └── server.js     # Entry point
├── __tests__/        # Jest + Supertest
├── docker-compose.yml
└── Dockerfile
```

## Pré-requisitos

- Node.js 20+ (recomendado 22)
- Docker Desktop **ou** PostgreSQL local
- npm

## Variáveis de ambiente

Copie o exemplo e ajuste se necessário:

```bash
cp .env.example .env
```

Principais variáveis:

| Variável | Descrição | Padrão |
|---|---|---|
| `PORT` | Porta da API | `3333` |
| `DATABASE_URL` | Connection string do Postgres | — |
| `POSTGRES_USER` / `PASSWORD` / `DB` | Usados pelo Docker Compose | `postgres` / `senha` / `helpdesk` |
| `JWT_SECRET` | Segredo do token | — |
| `JWT_EXPIRES_IN` | Validade do token | `8h` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Conta criada no seed | `admin@email.com` / `123456` |

> No Docker, o Postgres fica exposto em **5433** no host (evita conflito com Postgres local na 5432).

## Como rodar

### Opção 1 — Docker (recomendada)

Na pasta `api`:

```bash
npm run docker:up
```

Sobe:

- API em [http://localhost:3333](http://localhost:3333)
- Postgres no container (`5433` no host)

Migrations e seed rodam automaticamente na subida do container.

Para parar:

```bash
npm run docker:down
```

### Opção 2 — Local (sem Docker da API)

1. Suba um PostgreSQL e configure `DATABASE_URL` no `.env`
2. Instale e prepare o banco:

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run dev
```

API em [http://localhost:3333](http://localhost:3333).

## Contas do seed

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@email.com` | `123456` |
| Técnico | `ana.tecnico@email.com` | `123456` |
| Técnico | `bruno.tecnico@email.com` | `123456` |
| Técnico | `carla.tecnico@email.com` | `123456` |

Também são criados 5 serviços de catálogo.

## Endpoints principais

| Recurso | Prefixo | Exemplos |
|---|---|---|
| Saúde | `GET /health` | status da API |
| Auth | `/auth` | register, login, me, profile, password, avatar |
| Usuários | `/users` | admins, technicians, clients |
| Serviços | `/services` | CRUD + activate / deactivate |
| Chamados | `/tickets` | criar, listar, status, serviços adicionais |

Autenticação: header `Authorization: Bearer <token>`.

## Scripts

```bash
npm run dev          # API com nodemon
npm start            # API em produção
npm test             # Jest + Supertest
npm run prisma:studio
npm run docker:up
npm run docker:down
```

## Testes

```bash
npm test
```

Os testes de rota usam Prisma mockado + JWT real (não precisam do banco ligado).

## Deploy (produção)

- **Plataforma:** [Render](https://render.com)
- **URL pública da API:** [https://helpdesk-api-xeu1.onrender.com](https://helpdesk-api-xeu1.onrender.com)
- **Health check:** [https://helpdesk-api-xeu1.onrender.com/health](https://helpdesk-api-xeu1.onrender.com/health)

### Variáveis validadas em produção

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Connection string do PostgreSQL no Render |
| `JWT_SECRET` | Assinatura dos tokens |
| `JWT_EXPIRES_IN` | Validade do JWT (ex.: `8h`) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Conta admin criada no seed |
| `PORT` | Definida automaticamente pelo Render |

No serviço Docker do Render, use **Root Directory** = `api`.  
Migrations (`prisma migrate deploy`) e seed rodam no start do container.
