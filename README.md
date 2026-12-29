<div align="center">

<img src="assets/banner.jpg" alt="autoTI — Automating IT Workflows & Infrastructure" width="100%" />

<br />

# autoTI

**Plataforma Open-Source e Self-Hosted de Automação Visual de TI, Infraestrutura, Service Desk e DevOps**

[![Node.js](https://img.shields.io/badge/Node.js-24%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-Native%20WAL-003B57?style=flat-square&logo=sqlite&logoColor=white)](#arquitetura--segurança)
[![Security](https://img.shields.io/badge/Vault-AES--256--GCM-4ADE80?style=flat-square)](#arquitetura--segurança)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white)](#deploy-com-docker)
[![License](https://img.shields.io/badge/License-MIT-84CC16?style=flat-square)](./LICENSE)

*Motor visual estilo n8n projetado sob medida para operações de TI — zero banco externo, cofre criptografado, monitoramento nativo, GLPI Kanban, Zabbix, SSH, LDAP e IA.*

</div>

---

## Sumário

- [Visão Geral](#visão-geral)
- [Arquitetura & Segurança](#arquitetura--segurança)
- [Catálogo de Nodes & Integrações](#catálogo-de-nodes--integrações)
- [Motor de Execução & Expressões](#motor-de-execução--expressões)
- [Módulos da Interface](#módulos-da-interface)
- [Início Rápido (Local)](#início-rápido-local)
- [Deploy com Docker](#deploy-com-docker)
- [Testes & Build](#testes--build)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Contribuição & Licença](#contribuição--licença)

---

## Visão Geral

O **autoTI** é uma plataforma visual *self-hosted* criada para unificar e automatizar o dia a dia de equipes de **Infraestrutura, NOC, Service Desk e DevOps**. Em vez de manter dezenas de scripts isolados em servidores diferentes, você desenha, agenda, monitora e audita fluxos operacionais em um único painel leve — pronto para rodar em minutos com **Node.js 24+** ou **Docker**.

```text
[ Triggers: Webhook • Cron • Form • IMAP • Manual ]
                        │
                        ▼
[ Motor autoTI: Fila Concorrente • Retry/Backoff • SSE ]
                        │
                        ▼
[ Nodes: SSH • HTTP/TCP/DNS/SSL • Zabbix • GLPI • AD/LDAP • IA ]
                        │
                        ▼
[ Persistência: SQLite Nativo (WAL) + Cofre AES-256-GCM ]
```

---

## Arquitetura & Segurança

| Pilar | Implementação |
| --- | --- |
| **Persistência Zero-Config** | Banco **SQLite nativo (`node:sqlite`) em modo WAL** — sem PostgreSQL/Redis obrigatórios, com alta concorrência, retenção automática de execuções e migração de dados legados. |
| **Cofre de Credenciais** | Credenciais e variáveis secretas (`$vars`) criptografadas em repouso com **AES-256-GCM**. |
| **Autenticação Robusta** | Setup administrativo guiado no primeiro acesso, senhas com `scrypt` + comparação `timingSafeEqual`, cookies `HttpOnly` assinados com **HMAC-SHA256** e proteção contra força bruta. |
| **API Keys com Escopos** | Chaves dedicadas (`readonly`, `execute`, `full`) para integrações seguras com Zabbix, pipelines CI/CD e scripts externos. |
| **Onboarding Guiado** | Fluxo inicial que identifica o perfil da equipe de TI e importa playbooks/templates sob medida. |

---

## Catálogo de Nodes & Integrações

| Categoria | Nodes & Protocolos Disponíveis |
| --- | --- |
| **Triggers** | Execução Manual, Webhook HTTP (`/webhook/:slug`), Agendamento Cron (`node-cron`), Formulários Web hospedados (`/form/:slug`) e IMAP. |
| **Infraestrutura & Redes** | Monitoramento **HTTP / TCP / DNS / SSL**, execução remota via **SSH (`ssh2`)**, Shell local e consultas SQLite. |
| **Lógica & Transformação** | JavaScript isolado (`node:vm`), Condição `IF`, Set / Transformação JSON e `Delay`. |
| **ITSM, Monitoramento & Diretório** | **GLPI**, **Jira**, **Zabbix (JSON-RPC)** e **Active Directory / LDAP**. |
| **Comunicação & IA** | HTTP Request, **SMTP (`nodemailer`)**, **Teams**, **Slack**, **Discord**, **Telegram**, **WhatsApp** e agentes de IA (**Gemini**, **Ollama**, **OpenAI**). |

---

## Motor de Execução & Expressões

- **Fila de Concorrência (`maxConcurrentRuns`):** controla execuções simultâneas com cancelamento em tempo real (`POST /api/executions/:id/cancel`).
- **Resiliência por Nó:** timeout configurável, retentativas automáticas com *backoff* exponencial (`retryOnFail`), `continueOnFail` e roteamento dedicado para ramo de erro (`sourceHandle: "error"`).
- **Observabilidade em Tempo Real:** stream de eventos via **Server-Sent Events (SSE)** em `GET /api/events`.
- **Expressões Dinâmicas Seguras:**

```text
{{ $input.campo }}            # Dado recebido do nó anterior
{{ $nodes["Nome"].campo }}    # Saída de um nó específico do fluxo
{{ $vars.CHAVE }}             # Variável/segredo do cofre
{{ $workflow.name }}          # Metadados do workflow atual
{{ $uuid() }}                 # Geração de UUID
{{ $base64("texto") }}        # Codificação Base64
```

---

## Módulos da Interface

- **Editor Visual de Fluxos:** canvas interativo com paleta de nós, inspetor lateral, notas adesivas (*Sticky Notes*) e **Command Palette** (`Ctrl+K`).
- **GLPI Kanban & Operações:** acompanhamento visual de chamados e operações de TI integrado ao workspace.
- **Form Studio & Portal:** criação de formulários web (`/form/:slug`) e portal de acionamento para usuários e equipes.
- **Console de Execuções & Histórico:** logs passo a passo em tempo real via SSE e auditoria completa de execuções.
- **Cofre de Credenciais & Playbooks:** gestão centralizada de segredos e biblioteca de templates prontos para uso.

---

## Início Rápido (Local)

**Pré-requisito:** [Node.js 24+](https://nodejs.org/)

```bash
# 1. Clone o repositório
git clone https://github.com/davidribeiro-ti/autoTI.git
cd autoTI

# 2. Configure variáveis de ambiente (opcional)
cp .env.example .env

# 3. Instale as dependências do backend e frontend
npm run install:all

# 4. Inicie o ambiente de desenvolvimento
npm run dev
```

- **Frontend (Editor & Painel):** `http://localhost:5173`
- **Backend (API, Webhooks & Formulários):** `http://localhost:3001`

> No primeiro acesso, o **autoTI** abrirá a tela de **Configuração Inicial** para criar a conta administrativa e, em seguida, o **Onboarding** para personalizar seu workspace.

---

## Deploy com Docker

O repositório inclui build multi-stage (`node:24-alpine`) pronto para produção:

```bash
docker compose up -d --build
```

- Acesse em `http://<IP-DO-SERVIDOR>:3001`.
- Os dados do SQLite e credenciais criptografadas ficam persistidos no volume `./opsflow-data`.

---

## Testes & Build

```bash
npm test       # Testes unitários do motor, criptografia, autenticação e SQLite
npm run build  # Typecheck TypeScript + build de produção do frontend
npm start      # Inicia o servidor backend em modo produção
```

---

## Estrutura do Projeto

```text
autoTI/
├── assets/
│   └── banner.jpg              # Banner oficial do projeto
├── .github/workflows/ci.yml    # Pipeline de integração contínua
├── backend/
│   └── src/
│       ├── db/database.js      # Persistência SQLite nativo (WAL)
│       ├── engine/             # Executor, fila, scheduler e motor de templates
│       ├── nodes/              # Catálogo e registro de nodes de TI
│       ├── security/           # Autenticação (scrypt/HMAC) e cofre AES-256-GCM
│       ├── playbooks.js        # Playbooks e templates iniciais
│       └── index.js            # Servidor HTTP, API REST, Webhooks e SSE
├── frontend/
│   └── src/
│       ├── components/         # Canvas, Inspector, GLPI Kanban, Form Studio, Portal, Vault
│       └── App.tsx             # Aplicação React + TypeScript + Vite
├── scripts/dev.js              # Orquestrador local (backend + frontend)
├── Dockerfile                  # Build multi-stage Node 24 Alpine
├── docker-compose.yml          # Orquestração pronta com volume persistente
├── DESIGN.md                   # Decisões de design e interface
├── CONTRIBUTING.md             # Guia de contribuição
└── LICENSE                     # Licença MIT
```

---

## Contribuição & Licença

Contribuições são muito bem-vindas! Consulte [CONTRIBUTING.md](./CONTRIBUTING.md) e [DESIGN.md](./DESIGN.md) antes de abrir seu Pull Request.

Distribuído sob a licença **MIT**. Veja [LICENSE](./LICENSE) para mais detalhes.
