# OpenCraft

OpenCraft is an independent, open-source workspace for documents, tasks, planning and integrations. It is built independently with familiar productivity patterns as a reference.

## Current stack

- React + TypeScript + Vite
- Tailwind CSS v4
- shadcn/ui component conventions with Radix UI primitives
- Lucide icons
- Supabase (Postgres, Auth, Storage and Realtime) — integration scaffold
- Cloudflare Workers static assets

## Development

```bash
npm install
npm run dev
```

Create a local `.env` from `.env.example` and add the Supabase project URL and publishable key once the dedicated project has been provisioned.

## Build and deploy

```bash
npm run build
npm run deploy
```

The Cloudflare Worker serves the Vite build from `dist/`. Configure the Cloudflare account and deployment permissions before deploying.

## Database

The initial schema is in `supabase/migrations/0001_workspace_and_notifications.sql`. It establishes workspace membership, folders, documents, document blocks, tasks, notification inbox rows and per-user notification preferences with Row Level Security.

Notifications are scaffolded as an in-app inbox first. Browser notifications remain opt-in; email and push delivery will be implemented in a later phase.

## Current implementation status

The React workspace shell, document cards/editor, tasks, calendar, connections, appearance settings and notification centre are currently frontend scaffolds. Local browser storage is used until the dedicated Supabase project is provisioned and the data layer is connected.

OpenCraft is MIT licensed.