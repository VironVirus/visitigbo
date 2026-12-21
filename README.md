# Travel Igbo

Foundation for a South East Nigeria hotel booking marketplace. `Travel Igbo` is a working name and is not the final brand.

## Requirements

- Node.js 24 or newer
- pnpm 11
- Docker Desktop

## Run

```sh
pnpm install
pnpm dev
```

The public web app starts at [http://localhost:3000](http://localhost:3000). The worker starts alongside it and reports that it is ready. Database services are available locally; queue jobs follow in later tickets.

## Local database

```sh
cp .env.example packages/db/.env
docker compose up -d --wait
pnpm db:reset
pnpm db:migrate
pnpm db:seed
```

PostgreSQL and Redis run in Docker. The default Settings are seeded without overwriting values an administrator has changed. The local database credentials in `.env.example` are for development only.

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Browser tests begin when guest flows are added.
