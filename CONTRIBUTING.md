# Contributing

This is the Roundtable frontend foundation. Feature screens land in follow-up pull requests on top of this structure.

## Where things go

```
src/
  app/            router, providers, layout, client store
  pages/          route-level screens; keep them thin
  features/
    tables/       table list, new table, first run
    conversation/ messages, discussion folding, composer, state machine
    decisions/    decision options and the undo window
    bots/         avatar, bot menu, add/create/edit bot
  components/ui/  shared primitives (Button, Dialog, Chip, …)
  services/       typed API interface and mock implementation
  styles/         tokens and global CSS
  lib/            small generic helpers
```

Each feature exposes a public API from `index.ts`. Import from that file, not from another feature’s internals.

Create a folder only when it holds real code.

## Naming

Use the product words: **table**, **bot**, **discussion**, **decision**. Do not call a table a room.

Name files after the thing they export: `BotAvatar.tsx`, `conversation.ts`, `mockRoundtableService.ts`.

## Rules

- TypeScript is strict. Do not use `any`.
- Colors, type, radii, and spacing come from `src/styles/tokens.css` and the Tailwind theme.
- Components render. Conversation and decision transitions live in pure functions with tests.
- Talk to data through `RoundtableService`. The mock is the current implementation; a real API should be able to replace it.
- The mock persists its snapshot in `localStorage`, so a reload keeps tables, bots, and conversation state.
- Composer messages are always chat. While a decision is open, a message gets a reply and the decision stays open. A custom decision comes only from `customAnswerDecision`.
- Keep UI copy in English.
- Do not add Sign in or an account avatar until that work is in scope.

## Adding a feature screen

1. Put domain transitions in the matching `features/<name>/model` module and cover them with tests.
2. Add UI in `features/<name>/components` and hooks in `features/<name>/hooks` when needed.
3. Compose the screen in `pages/`. Pages should load data and render feature components.
4. Reuse `components/ui` and `BotAvatar` instead of restyling primitives.

## Routes

- `/` first run
- `/tables` tables list
- `/tables/new` new table (always offers a way back)
- `/tables/:tableId` a table
- unknown paths render the not-found page
