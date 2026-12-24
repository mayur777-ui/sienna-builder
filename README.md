# Sienna Builder (MERN Stack)

Full-stack MERN (**MongoDB, Express.js, React.js, Node.js**) visual platform to build and test AI-powered chatbots connected to external REST APIs.

> **Repository Layout:** The application source lives in [`sienna-builder/`](./sienna-builder/README.md) (`sienna-builder/backend` and `sienna-builder/frontend`).

## Quick Start

```bash
git clone -b FriggaSlice https://github.com/mayur777-ui/sienna-builder.git
cd sienna-builder/sienna-builder

# Backend (requires MongoDB)
cd backend
pnpm install
cp .env.example .env
pnpm dev          # http://localhost:3001

# Frontend (new terminal)
cd ../frontend
pnpm install
pnpm dev          # http://localhost:5173
```

## Documentation & Details

See [`sienna-builder/README.md`](./sienna-builder/README.md) for full documentation, API examples, architecture, test commands, upstream attribution, and known limitations.
