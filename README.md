# autoTI — Plataforma Open-Source de Automação Visual de TI

Motor visual de automação de fluxos estilo **n8n**, projetado especificamente para **operações de TI, Infraestrutura, Service Desk e DevOps**. Leve, self-hosted, com banco **SQLite nativo em modo WAL** (`node:sqlite`), cofre de credenciais criptografado com **AES-256-GCM**, autenticação por sessão e pesquisa de onboarding no primeiro acesso.

## Arquitetura & Diferenciais

- **Persistência robusta e leve (`node:sqlite` + WAL)**: zero bancos externos para configurar, com suporte a concorrência, retenção automática de execuções e migração automática de dados legados.
- **Segurança de produção**:
  - **Cofre AES-256-GCM**: credenciais e variáveis secretas (`$vars`) criptografadas em repouso.
  - **Autenticação & Setup Inicial**: criação de conta administrativa no primeiro acesso, senhas com `scrypt` + comparação `timingSafeEqual`, cookies `HttpOnly` assinados com HMAC-SHA256 e proteção contra força bruta.
  - **Chaves de API com escopos (`readonly`, `execute`, `full`)** para integrações externas (Zabbix, CI/CD, scripts).
  - **Onboarding no primeiro login**: pesquisa guiada para entender o papel na TI, objetivos de automação e importar modelos iniciais sob medida.
- **Motor de Execução estilo n8n**:
  - **Fila de Concorrência (`maxConcurrentRuns`)** com cancelamento em tempo real (`POST /api/executions/:id/cancel`).
  - **Resiliência por nó**: timeout configurável, retentativas automáticas com backoff exponencial (`retryOnFail`), `continueOnFail` e roteamento de ramo de erro (`sourceHandle: "error"`).
  - **Eventos em tempo real (SSE)** via `GET /api/events`.
  - **Expressões seguras**: `{{ $input.campo }}`, `{{ $nodes["Nome"].campo }}`, `{{ $vars.CHAVE }}`, `{{ $workflow.name }}`, `{{ $uuid() }}`, `{{ $base64(...) }}`.
- **Nodes focados em TI**:
  - **Triggers**: Manual, Webhook HTTP (`/webhook/:slug`), Agendamento Cron (`node-cron`), Formulários Web hospedados (`/form/:slug`) e IMAP.
  - **Infraestrutura**: Monitoramento HTTP/TCP/DNS/SSL, SSH remoto (`ssh2`), Shell local e SQLite.
  - **Lógica & Código**: JavaScript isolado (`node:vm`), Condição IF, Set/Transformação JSON e Delay.
  - **Comunicação & ITSM**: HTTP Request, SMTP (`nodemailer`), Teams/Slack/Discord/Telegram/WhatsApp, Active Directory/LDAP, GLPI/Jira, Zabbix JSON-RPC e IA (Gemini/Ollama/OpenAI).

## Como rodar localmente

Requisitos: **Node.js 24+**

```bash
npm run install:all
npm run dev
```

- **Frontend (Editor & Painel)**: `http://localhost:5173`
- **Backend API, Webhooks & Formulários**: `http://localhost:3001`

No primeiro acesso, o sistema abrirá a tela de **Configuração Inicial** para criar sua conta administrativa e, em seguida, o **Onboarding** para personalizar seu workspace.

## Testes & Build

```bash
npm test       # Testes unitários do motor, criptografia, auth e SQLite
npm run build  # Typecheck TypeScript + build de produção do frontend
```

## Deploy com Docker

```bash
docker compose up -d --build
```

Acesse em `http://<IP-DO-SERVIDOR>:3001`. Os dados ficam persistidos no volume `./opsflow-data`.

## Licença

Distribuído sob a licença **MIT**. Veja [LICENSE](LICENSE) para mais detalhes. Contribuições são bem-vindas — consulte [CONTRIBUTING.md](CONTRIBUTING.md).
