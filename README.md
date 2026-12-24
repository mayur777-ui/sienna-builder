# Sienna Builder (MERN Stack)

A local evaluation demo of a visual platform to configure and test AI-powered chatbots connected to REST APIs using **MongoDB, Express.js, React.js and Node.js**. Adapted from [Jsequeirag/sienna-builder](https://github.com/Jsequeirag/sienna-builder) under the MIT license; see the [upstream attribution and changes](./sienna-builder/README.md#-upstream-attribution--changes).

## Quick Start

Use **Node.js 24.x (24.15.0 or newer)** and **pnpm 11.25.0**. Start MongoDB locally or use a reachable MongoDB URI; see the [setup guide](./sienna-builder/README.md#-installation).

```bash
npm install -g pnpm@11.25.0
git clone -b FriggaSlice https://github.com/mayur777-ui/sienna-builder.git
cd sienna-builder/sienna-builder
```

Open two terminals in this nested application root. On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

```bash
# Terminal 1
cd backend
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev          # http://localhost:3001
```

```bash
# Terminal 2 (start again at the nested application root)
cd frontend
pnpm install --frozen-lockfile
pnpm dev          # http://localhost:5173
```

Configure an AI provider using your own test key through the local UI to exercise model-backed features. Do not expose this demo publicly or commit credentials.

## Documentation & Details

- [Full installation, architecture, API usage and tests](./sienna-builder/README.md)
- [Known limitations](./sienna-builder/README.md#-known-limitations)
- [MIT license](./sienna-builder/LICENSE)
