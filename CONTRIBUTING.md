# Contribuindo com o autoTI

Obrigado pelo interesse em contribuir com o **autoTI**! Este projeto open-source tem como objetivo ser uma plataforma leve, segura e poderosa de automação visual focada em operações de TI.

## Como rodar o ambiente de desenvolvimento

Requisitos:
- **Node.js 24+** (utiliza `node:sqlite` nativo em modo WAL e `node:test`)

```bash
npm run install:all
npm run dev
```

- Frontend (React + Vite): `http://localhost:5173`
- Backend (Express + SQLite): `http://localhost:3001`

## Testes e Build

Antes de abrir um Pull Request, execute:

```bash
npm test
npm run build
```

## Diretrizes para Pull Requests

1. Crie uma branch descritiva (`feat/novo-node-proxmox`, `fix/timeout-ssh`, etc.).
2. Mantenha o backend leve, evitando dependências nativas pesadas quando APIs built-in do Node.js resolvem o problema.
3. Nunca faça commit de credenciais, arquivos `.db`, `.master.key` ou `.env`.
4. Adicione testes em `backend/tests/` para novas regras do motor de execução, segurança ou armazenamento.
