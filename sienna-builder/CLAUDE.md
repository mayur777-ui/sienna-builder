# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Sienna Builder is a visual platform to build and deploy AI-powered chatbots that connect to REST APIs — no custom backend required. Users can configure chatbot projects from a web UI, connect any OpenAI-compatible model (GPT-4, Claude, Mistral, Ollama…), and define how their chatbot interacts with external APIs.

### Two Operational Modes

- **Flows** — Define structured intents, collect parameters, call an API, render a templated response
- **Agent** — Expose endpoints as tools and let the AI reason, chain actions, and respond autonomously

---

## Architecture

This is a **monorepo** with two packages:

```
sienna-builder/
├── backend/     # Express + TypeScript backend (port 3001)
└── frontend/    # React 19 + Vite frontend (port 5173)
```

### Backend (`backend/`)

**Tech Stack:** Express 4 · TypeScript 5.7 · Node.js 18+ · MongoDB 8 · Mongoose 8 · OpenAI SDK 4

**Structure:**
- `src/modules/` — Business features organized as: Routes → Controller → Service → Repository
- `src/models/` — Mongoose schemas (Project, Flow, Conversation, Message)
- `src/services/` — Core AI logic (`aiService.ts`) for flows + tool calling
- `src/config/` — Environment, logger, database

**Key Patterns:**
- All routes follow `Routes → Controller → Service → Repository` pattern
- Validation with Zod in `<module>.schema.ts`
- Error handling with `AppError` and `asyncHandler` middleware
- Logging with Pino (not `console.log`)
- Environment variables validated with `envalid`

**AI Service Core:**
- `evaluateTriggers()` — AI intent classification to match flows
- `extractParams()` — JSON-based parameter extraction from messages
- `generateAgentResponse()` — Tool-calling agent mode (autonomous endpoint chaining)
- Template rendering with Mustache for flow responses

### Frontend (`frontend/`)

**Tech Stack:** React 19 · Vite 6 · Tailwind CSS 3.4 · Zustand 5 · TanStack Query 5

**Structure:**
- `src/pages/` — Feature pages (Dashboard, Flows, Simulator, Logs, ConfigAI, Endpoints)
- `src/api/` — Axios config, custom hooks (`useApiGet`, `useApiSend`), and endpoint URLs
- `src/store/` — Zustand stores (project, simulator, toast)
- `src/components/` — UI components (Button, Input, Badge, etc.)

**Key Patterns:**
- HTTP requests via `useApiGet` / `useApiSend` hooks (never use Axios/fetch directly in components)
- Global state with Zustand slices pattern
- Forms with React Hook Form + Zod validation
- Tailwind CSS for styling (no CSS modules)
- Icons from Lucide React ONLY (no other icon libraries)

---

## Common Commands

### Backend Development

```bash
cd backend
pnpm install              # Install dependencies
cp .env.example .env      # Configure environment
pnpm dev                  # Start dev server (tsx watch) → http://localhost:3001
pnpm build                # Compile to dist/
pnpm test                 # Run Vitest suite
pnpm start                # Run production build
```

### Frontend Development

```bash
cd frontend
pnpm install              # Install dependencies
pnpm dev                  # Start Vite dev server → http://localhost:5173
pnpm build                # Type check + production build
pnpm test                 # Run Vitest + Testing Library suite
pnpm preview              # Preview production build
```

---

## Key Concepts

### Project Configuration Flow

1. **Create Project** — User configures AI provider credentials (API key + model + temperature)
2. **Add Endpoints** — Define external REST APIs with typed, labeled parameters
3. **Build Flows** (if mode=flows) — Create flows with trigger prompts, parameter mapping, API calls, and Mustache templates
4. **Chat** — Send messages to `POST /api/chat` (with `project_id`, `session_id`, `message` in body) — AI detects intent, calls endpoints, returns response

### Backend Module Pattern

When adding new features, follow the established pattern:

```
src/modules/<feature>/
├── <feature>.routes.ts       # Express router with endpoints
├── <feature>.controller.ts   # Request/response handling
├── <feature>.service.ts      # Business logic
├── <feature>.schema.ts       # Zod validation schemas
└── <feature>.service.ts      # (if needed)
```

### Frontend Feature Pattern

When adding new pages/features:

1. Create endpoints in `src/api/urls/<feature>.ts` using the `request` function
2. Create page in `src/pages/<Feature>/index.tsx`
3. Use `useApiGet` for data fetching and `useApiSend` for mutations
4. Wire up TanStack Query cache invalidation in `invalidateKey` parameter

---

## Environment Setup

### Backend `.env` Required Variables

```env
PORT=3001
MONGODB_URI=mongodb://localhost:27017/sienna-builder
LOG_LEVEL=info
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

**Note:** AI provider API keys are configured per-project from the UI — not in `.env`.

---

## Important Architectural Notes

- **AI Config is Per-Project:** Each project has its own AI configuration stored in MongoDB (not in `.env`). This allows isolation between different chatbot projects.
- **Two AI Modes:** The backend `aiService.ts` handles both "flows" (structured, templated responses) and "agent" (autonomous tool calling). The mode is selected per-project.
- **No Direct DB Access in Controllers:** All database operations go through the Service layer. Controllers should only handle HTTP concerns.
- **Frontend State Management:** Use Zustand for global state, avoid Context except for app-wide providers.
- **No CSS Modules:** Use Tailwind utility classes directly. Extend `tailwind.config.js` for new design tokens.

---

## Testing

- **Backend (`backend/`):** Vitest + Supertest (`pnpm test`) with mocked Mongoose/AI layers
- **Frontend (`frontend/`):** Vitest + Testing Library (`pnpm test`) with jsdom
