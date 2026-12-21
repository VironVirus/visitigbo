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
cp .env.example apps/web/.env
cp .env.example apps/worker/.env
docker compose up -d --wait
pnpm db:reset
pnpm db:migrate
pnpm db:seed
```

PostgreSQL and Redis run in Docker. The default Settings are seeded without overwriting values an administrator has changed. The local database credentials in `.env.example` are for development only.

The web app and worker validate core environment values at startup. Provider credentials are required when their `ENABLE_*` flag is true or when a production server starts. The Next.js build validates core values, then checks provider values when the server starts.

## Checks

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Browser tests begin when guest flows are added.
