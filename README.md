# Roundtable

Roundtable lets a solo founder describe a problem and get a table of AI bots that discuss it and ask the user to decide. This repository is the web frontend only: no backend, no real model calls, and no authentication.

## Setup

```bash
npm install
npx playwright install chromium
```

## Scripts

| Command             | What it does                       |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Start the Vite dev server          |
| `npm run build`     | Typecheck and build for production |
| `npm run preview`   | Serve the production build         |
| `npm run lint`      | Run ESLint                         |
| `npm run typecheck` | Run the TypeScript project build   |
| `npm test`          | Run unit and component tests       |
| `npm run test:e2e`  | Run the Playwright smoke test      |
| `npm run format`    | Format with Prettier               |

## Stack

Vite, React, TypeScript, Tailwind CSS v4, React Router, Zustand, Radix UI, React Hook Form, Zod, Vitest, Testing Library, and Playwright.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for architecture and naming.
