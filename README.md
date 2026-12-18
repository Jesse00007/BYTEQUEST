# PRAXIS FITNESS

High-intensity Heavy Duty strength training, SBD progression, recovery scheduling, walking, nutrition estimation, and progress tracking.

## Prerequisites

- **Node.js `>= 22`** (see `.nvmrc`)
- **npm**

## Environment Variables

Configure these variables in `.env` (or `.env.local` for local dev) using `.env.example` as a template:

- `GEMINI_API_KEY`: Gemini API key used strictly on the server (`/api/ai/*`)
- `APP_URL`: Public origin URL for your deployment

Do not commit real secrets or `.env` files.

## Development

```bash
npm install
npm run dev
```

Starts the Express + Vite middleware development server on `http://localhost:3000`.

## Production Build & Start

`build` and `start` are intentionally separated:

```bash
npm run build
npm start
```

- `npm run build` compiles the Vite frontend (`dist/`) and bundles `server.ts` into `server.js`.
- `npm start` launches the compiled production server (`NODE_ENV=production node server.js`) on `PORT` (default `3000`).
