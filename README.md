# Travel Igbo

Foundation for a South East Nigeria hotel booking marketplace. `Travel Igbo` is a working name and is not the final brand.

## Requirements

- Node.js 24 or newer
- pnpm 11

## Run

```sh
pnpm install
pnpm dev
```

The public web app starts at [http://localhost:3000](http://localhost:3000). The worker starts alongside it and reports that it is ready. Database and queue integration follow in T-002 and subsequent tickets.

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The `db:*` scripts are explicit placeholders until T-002. Browser tests begin when guest flows are added.
