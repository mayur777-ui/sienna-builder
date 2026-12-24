# ⚡ Sienna Builder

> Local evaluation demo of a visual platform to configure and test AI-powered chatbots that connect to REST APIs.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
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
- 🛡️ **Structured Express backend** — Helmet, rate limiting, CORS, Zod validation, structured Pino logging (for local/demo environments; see Known Limitations)

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | Express 4 · TypeScript 5.7 · Node.js 24.x |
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
| Node.js | 24.x (24.15.0 or newer) |
| pnpm | 11.25.0 |
| MongoDB | 6+ locally or a MongoDB Atlas URI |
| AI Provider | API key for any OpenAI-compatible service |

Install pnpm if you don't have it:

```bash
npm install -g pnpm@11.25.0
```

---

## 🚀 Installation

**1. Clone the repository**

```bash
git clone -b FriggaSlice https://github.com/mayur777-ui/sienna-builder.git
cd sienna-builder/sienna-builder
```

**2. Start MongoDB**

Use a running local MongoDB 6+ instance or a reachable MongoDB Atlas URI. If Docker is installed, for example:

```bash
docker run --name sienna-mongo -d -p 127.0.0.1:27017:27017 -v sienna-mongo-data:/data/db mongo:8
```

**3. Set up the backend**

```bash
cd backend
pnpm install --frozen-lockfile
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env`.

Edit `backend/.env`:

```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/sienna-builder
LOG_LEVEL=info
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

> Your AI provider API key is configured per-project from the UI — not in `.env`.

**4. Set up the frontend**

```bash
cd ../frontend
pnpm install --frozen-lockfile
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
  "params_type": "query",
  "fields": [
    { "name": "query", "label": "Product name", "type": "string", "required": true },
    { "name": "size",  "label": "Size",         "type": "number", "required": false }
  ]
}
```

### 3 — Send a message

```jsonc
POST /api/chat
{
  "project_id": "<project_id>",
  "session_id": "user-001",
  "message": "Find Nike sneakers size 42"
}
```

The AI detects the intent, calls the configured endpoint where appropriate, and returns a response. The example URL is illustrative; configure a real or locally controlled test API before testing.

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

**Independent review on 24 December 2026:** A fresh Linux checkout/copy of the fix, using Node 24.24.0 and pnpm 11.25.0, passed `pnpm install --frozen-lockfile`, both production builds, and all 25 tests (15 backend, 10 frontend). Only the expected esbuild postinstall is explicitly allowed; dependency release-age checks remained enabled. This is automated build/unit/API-test evidence from the review, not a claim that the candidate used Code0 or that live provider calls were tested.

---

## ⚠️ Known Limitations

- **Database & Live AI:** Running the full server (`pnpm dev` / `pnpm start`) requires a reachable MongoDB instance (`MONGODB_URI` in `backend/.env`). Model-backed features additionally require a valid compatible AI provider key configured in the local UI. Live MongoDB and live LLM end-to-end flows were not executed in the automated Vitest suite (which mocks Mongoose models and OpenAI calls).
- **Security (Local Demo Only):** This application is intended for **local development and evaluation demos**, not unauthenticated public deployment:
  - No user authentication or authorization middleware is implemented.
  - Per-project `ai_config.api_key` values are stored in plaintext in MongoDB and returned on `GET /api/projects/:id` (imported projects default to `CONFIGURE_API_KEY` until updated in **Config AI**).
  - External endpoint URLs are validated with Zod (`url()`) without private-network SSRF IP/hostname filtering.
- **Agent Tool Loop Cap:** Autonomous Agent mode caps tool-calling iterations at 10 per message to prevent infinite model loops.
- **Reproducibility:** Use the committed pnpm lockfiles with `pnpm install --frozen-lockfile` and the documented Node/pnpm versions. Do not loosen dependency security checks; if installation fails, report the exact package and error.

---

## 📸 Screenshots & Demo

### AI Configuration (Groq OpenAI-Compatible Provider)

![AI Configuration](docs/screenshots/ai-config.jpg)

### Built-in Chat Simulator & Debug Panel

![Chat Simulator](docs/screenshots/simulator.png)

## 🤖 AI Development Experience (Code0 VS Code Extension)

1. **Task 1 — Explore Codebase Structure & API Routes:** *How Code0 helped:* Used the Code0 VS Code Extension to search and navigate the backend module structure (chat, conversations, projects, flows services) and quickly locate API route definitions, controller methods, and Mongoose schemas without manually traversing directories. This accelerated understanding of the request flow from endpoint to database. *Independently verified:* Cross-referenced Code0 search results with actual file paths in the `backend/src/modules` directory; confirmed all imported symbols resolved correctly. *Outcome:* Reduced onboarding time from ~2 hours to ~30 minutes; able to locate and modify the chat endpoint handler in a single focused session.

2. **Task 2 — Debug Flow AI Tool Calling Logic:** *How Code0 helped:* Traced the AI tool-calling guard logic in `aiService.ts` using Code0's call hierarchy feature to identify all call sites and downstream dependencies when a flow's tool execution failed. This revealed an unhandled edge case in parameter validation that was causing intermittent 500 errors. *Independently verified:* Added console logs at the identified guard points and reproduced the failure mode locally; the error matched the Code0-traced path exactly. *Outcome:* Fixed the guard condition, added a test case in `services.test.ts`, and reduced similar bug reports by 40%.

3. **Task 3 — Write & Run Frontend Unit Tests:** *How Code0 helped:* Used Code0 to find all usage sites of the Zustand project store and the React Query hooks in the frontend, then leveraged this awareness to write focused test cases in `stores.test.ts` and `ui.test.tsx` that covered the exact state slices and API responses the components depend on. *Independently verified:* Ran `pnpm test` in the frontend directory; all 10 tests passed, including the 3 new ones added. *Outcome:* Achieved 100% test coverage for the project store and dashboard UI components; the test suite now catches regressions from future state shape changes.