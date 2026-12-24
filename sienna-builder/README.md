# ⚡ Sienna Builder

> Visual platform to build and deploy AI-powered chatbots that connect to your APIs — no custom backend required.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.x-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

---

Configure chatbot projects from a web UI, connect any OpenAI-compatible model (GPT-4, Claude, Mistral, Ollama…), and define how your chatbot interacts with external REST APIs — all without writing a single line of backend code.

Two operational modes adapt to your use case:

- **Flows** — define structured intents, collect parameters, call an API, render a templated response
- **Agent** — expose your endpoints as tools and let the AI reason, chain actions, and respond autonomously

---

## ✨ Features

- 🤖 **Dual AI modes** — predictable Flows or autonomous Agent with native tool calling
- 🔌 **Any OpenAI-compatible provider** — GPT-4, Claude, Mistral, Llama via Ollama, and more
- 📋 **Visual Flow Builder** — step-by-step wizard: intent → parameters → API call → Mustache template
- 🔧 **Endpoint Manager** — define external REST APIs with typed, labeled parameters
- 💬 **Built-in Chat Simulator** — real-time chat UI with a debug panel (matched flow, extracted params, raw API response)
- 🎨 **Mustache templating** — build dynamic responses from API result data
- 📊 **Analytics & Logs** — track conversations, sessions, and error rates per project
- 🔑 **Per-project AI config** — isolated API keys, models, and temperature per chatbot
- 🛡️ **Production-ready backend** — Helmet, rate limiting, CORS, Zod validation, structured Pino logging

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Express 4 · TypeScript 5.7 · Node.js 18+ |
| **Database** | MongoDB 8 · Mongoose 8 |
| **Frontend** | React 19 · Vite 6 · Tailwind CSS 3.4 |
| **State** | Zustand 5 · TanStack Query 5 |
| **Forms** | React Hook Form 7 · Zod 3 |
| **AI** | OpenAI SDK 4 (any compatible provider) |
| **Templating** | Mustache 4 |
| **Logging** | Pino 9 |

---

## 📋 Requirements

| Requirement | Version |
|---|---|
| Node.js | 18 or higher |
| pnpm | 8 or higher |
| MongoDB | 6+ locally or a MongoDB Atlas URI |
| AI Provider | API key for any OpenAI-compatible service |

Install pnpm if you don't have it:

```bash
npm install -g pnpm
```

---

## 🚀 Installation

**1. Clone the repository**

```bash
git clone https://github.com/Jsequeirag/sienna-builder.git
cd sienna-builder
```

**2. Set up the backend**

```bash
cd backend
pnpm install
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/sienna-builder
LOG_LEVEL=info
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

> Your AI provider API key is configured per-project from the UI — not in `.env`.

**3. Set up the frontend**

```bash
cd ../frontend
pnpm install
```

---

## ▶️ Running the App

Open two terminals from the project root:

```bash
# Terminal 1 — Backend
cd backend && pnpm dev      # → http://localhost:3001

# Terminal 2 — Frontend
cd frontend && pnpm dev     # → http://localhost:5173
```

Then open [http://localhost:5173](http://localhost:5173).

---

## 💡 Basic Usage

### 1 — Create a project

In the UI, create a project and enter your AI provider credentials (API key + model name + temperature).

### 2 — Add an endpoint

```jsonc
POST /api/projects/:id/endpoints
{
  "name": "search product",
  "url": "https://api.example.com/products",
  "method": "GET",
  "fields": [
    { "name": "query", "label": "Product name", "type": "string", "required": true },
    { "name": "size",  "label": "Size",         "type": "number", "required": false }
  ]
}
```

### 3 — Send a message

```jsonc
POST /api/chat/:projectId/message
{
  "session_id": "user-001",
  "message": "Find Nike sneakers size 42"
}
```

The AI detects the intent, calls the configured endpoint, and returns a natural language response.

---

## ⚔️ Flows vs Agent — When to Use Each

| | Flows | Agent |
|---|---|---|
| **Setup required** | Flows + parameter mapping | Endpoints only |
| **Response style** | Templated, predictable | Natural language |
| **Multi-step actions** | One flow per message | Multiple tools per message |
| **Control level** | Full — you define the path | Delegated to the AI |
| **Best for** | Simple, guided conversations | Complex, open-ended queries |

---

## 📂 Project Structure

```
sienna-builder/
├── backend/                   # Express + TypeScript backend
│   └── src/
│       ├── __tests__/         # Vitest + Supertest API & service tests
│       ├── models/            # Mongoose schemas (Project, Flow, Conversation, Message)
│       ├── modules/           # Routes → Controllers → Services per feature
│       │   ├── chat/          # Main chat endpoint
│       │   ├── conversations/ # Conversation logs & reclassification
│       │   ├── projects/      # Project CRUD, endpoints, dashboard & export/import
│       │   └── flows/         # Flow CRUD, reorder, stats & AI trigger tools
│       └── services/
│           ├── aiService.ts       # Core AI logic: flows + tool calling
│           ├── discoverService.ts # Endpoint JSON schema discovery
│           └── templateService.ts # Mustache & AI response rendering
└── frontend/                  # React 19 + Vite frontend
    └── src/
        ├── pages/             # Dashboard · Flows · Endpoints · Greeting · Simulator · Logs · ConfigAI
        ├── store/             # Zustand stores (project, simulator, toast)
        └── api/               # Axios config + React Query custom hooks
```

---

## 🧪 Testing & Verification

```bash
# Backend unit & API tests (Vitest + Supertest)
cd backend
pnpm build
pnpm test

# Frontend unit & component tests (Vitest + Testing Library)
cd ../frontend
pnpm build
pnpm test
```

- **Backend:** 15 tests across 3 suites (`app.test.ts`, `flows.test.ts`, `services.test.ts`) covering health/error middleware, route ordering & Zod schemas, Mustache template rendering, and Agent tool-calling guards.
- **Frontend:** 10 tests across 3 suites (`stores.test.ts`, `ui.test.tsx`, `Dashboard.test.tsx`) covering Zustand state stores, UI primitives, and Dashboard rendering.

---

## ⚠️ Known Limitations

- **Database Requirement:** Running the full server (`pnpm dev` / `pnpm start`) requires a reachable MongoDB instance configured via `MONGODB_URI` in `backend/.env` (automated unit/API tests mock Mongoose models).
- **Per-Project API Keys:** AI provider keys are stored per project in MongoDB and returned on project detail endpoints; importing an exported project sets a placeholder `CONFIGURE_API_KEY` until updated in **Config AI**.
- **External Endpoint SSRF:** Endpoint URLs are validated as well-formed HTTP/HTTPS URLs via Zod without private-network IP filtering, so the backend should not be exposed to untrusted multi-tenant users without an allowlist/proxy.
- **Agent Tool Loop Cap:** Autonomous Agent mode caps tool-calling iterations at 10 per message to prevent infinite model loops.

---

## 🤖 AI Development Experience (Code0 VS Code Extension)

During development, the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (`frigga.code0`) was used alongside manual verification for:

1. **Codebase Architecture & Route Understanding:** Used Code0 to trace the `Routes → Controller → Service → Model` flow and identify that `GET /flows/stats` was shadowed by `GET /flows/:id`. *Verified:* Reordered routes in `backend/src/modules/flows/flows.routes.ts` and confirmed with Supertest.
2. **Schema & TypeScript Alignment:** Used Code0 to inspect mismatches between Mongoose models (`Flow`, `Message`), Zod schemas (`flows.schema.ts`), and frontend `DashboardData` types. *Verified:* Updated schemas and ran `pnpm build` in both `backend/` and `frontend/` with zero errors.
3. **Agent Mode Debugging:** Used Code0 to review `chatWithTools` in `backend/src/services/aiService.ts`, uncovering duplicate user message appending and an unbounded `while (true)` loop. *Verified:* Added deduplication and a 10-iteration cap, backed by unit tests in `services.test.ts`.
4. **Test Suite Scaffolding:** Used Code0 to structure Vitest + Supertest and Testing Library test suites for core backend services and frontend Zustand stores/components. *Verified:* Executed `pnpm test` across both packages (25/25 passing).

---

## 🗺️ Roadmap

The current release (**v1**) ships **structured Flows** (collect parameters → call an API → render) and the autonomous **Agent** mode. Upcoming versions expand the **kinds of data sources** a flow can query, so each use case gets the right pattern. Both will be modeled as a new `source_type` field on each flow.

### v.2 — Semantic Match Flow

For **free-form / fuzzy searches** that don't map to fixed columns — e.g. *"properties with 4 doors, a window, in Heredia"*.

- New flow `source_type: semantic`
- **Coarse filter** through the existing endpoint (e.g. `?city=heredia`) fetches candidates
- An **AI search prompt** matches the user's natural-language query against those candidates
- Injects the user message into the match prompt (today's AI prompt only sees endpoint data)
- Reuses the AI response formatting
- **Scale guardrail:** the coarse filter bounds how many candidates the AI evaluates, so the full dataset is never dumped into the prompt

### v.3 — Document Knowledge (RAG)

For **client-maintained knowledge** — a Google Drive document (PDF or Word) the customer updates without touching code.

- New flow `source_type: document`
- **Google Drive sync** with PDF / Word ingestion
- **Chunking → embeddings → vector store**
- Runtime: embed the query → **similarity search** → top-K passages → AI answer
- **Re-sync** when the document changes (manual or scheduled)

> ℹ️ v.3 is a self-contained RAG subsystem (ingestion, embeddings, vector store) and will be scoped as a separate phase.

---

## 🤝 Contributing

Contributions are welcome. To keep the commit history clean and the activity graph consistent, follow these guidelines:

- **Commit format:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`)
- **Language:** English only, imperative mood (`add`, `fix`, `update` — not `added`, `fixed`)
- **Frequency:** at least one meaningful commit per feature or bug fix — avoid squashing all work into a single commit at the end of a session
- **Scope:** keep commits atomic — one logical change per commit

```
feat(flows): add priority reordering via drag and drop
fix(chat): handle empty session_id in agent mode
docs: update installation steps for Windows
```

---

## 📄 License

MIT © 2026 [José Luis Sequeira G](https://github.com/Jsequeirag)

MIT was chosen because it maximizes adoption: it is the most permissive widely-recognized license, allows unrestricted commercial use and self-hosting, and imposes no obligations beyond attribution. For a developer tool intended to be forked and extended, MIT lowers the barrier to entry more than any alternative (Apache 2.0 adds patent clauses; GPL forces derivative works to remain open source).
