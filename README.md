# OpenCraft

OpenCraft is an independent, open-source workspace for documents, tasks, planning and integrations. It is built independently with familiar productivity patterns as a reference.

## Current stack

- React + TypeScript + Vite
- Tailwind CSS v4
- shadcn/ui component conventions with Radix UI primitives
- Lucide icons
- Supabase (Postgres, Auth and Row Level Security) — database provisioned; app integration in progress
- Cloudflare Workers static assets

## Production hosting

The production Pages project is connected to this repository's `main` branch and builds the Vite app from `dist/`.

- Pages URL: https://opencraft-d1p.pages.dev
- The original Worker endpoint remains available at https://opencraft.chenithaheremail.workers.dev
- The Pages Function under `functions/api/` forwards app API requests to the existing Worker.

Cloudflare assigned the Pages subdomain `opencraft-d1p.pages.dev`; the shorter `opencraft.pages.dev` hostname was not available in the Pages namespace.

## Development

```bash
npm install
npm run dev
```

Create a local `.env` from `.env.example` and add the Supabase project URL and publishable key. Never commit private or service-role keys.

## Build and deploy

```bash
npm run build
npm run deploy
```

The Cloudflare Worker serves the Vite build from `dist/`. Configure the Cloudflare account and deployment permissions before deploying.

## Database

The initial schema is in `supabase/migrations/0001_workspace_and_notifications.sql`; private function hardening is in `0002_harden_private_functions.sql`. The dedicated Singapore project has both migrations applied and verified. It establishes workspace membership, folders, documents, document blocks, tasks, notification inbox rows and per-user notification preferences with Row Level Security.

Notifications are scaffolded as an in-app inbox first. Browser notifications remain opt-in; email and push delivery will be implemented in a later phase.

## Current implementation status

The React workspace shell, document cards/editor, tasks, calendar, connections, appearance settings and notification centre are implemented. Supabase email authentication and workspace/document/block/task/folder/notification-preference persistence are wired into the app. Existing local documents and tasks are copied into a new account's workspace on its first sync. The editor supports paragraphs, headings, bullets, checklists, quotes and code blocks. Workspace invitations use expiring single-use links with editor/viewer roles; private attachments are stored in Supabase Storage with membership-based access and signed download links. In-app notifications use Supabase Realtime, with optional browser alerts. Browser storage remains a local fallback. Automated email delivery and Web Push still require a configured email provider and VAPID credentials.

Cloudflare Workers Builds is configured to deploy only the `main` branch. Preview deployments are disabled to avoid unnecessary builds; source/build path filters and build caching are enabled.

OpenCraft is MIT licensed.

Email invitations use the Cloudflare Worker `/api/send-invite` endpoint. Configure `RESEND_API_KEY` and `MAIL_FROM` as Worker secrets/vars to activate delivery. Until configured, the app offers a secure copyable invite link.

## BYOK agent

OpenCraft's document assistant includes an agent mode with OpenAI-compatible tool calling. NVIDIA NIM is the default endpoint; users can supply their own API key, model ID and compatible endpoint in the web app.

- Public web research uses Jina Search and Jina Reader. Search and page-reading tools are enabled by default and do not require a second search API key.
- The agent can search and read documents in the loaded workspace only when the user enables workspace tools. Reading the current document has its own separate opt-in.
- Task creation requires a browser confirmation before a task is added.
- The agent can make up to six model/tool rounds and twelve tool executions per request.
- API keys are stored in browser session storage by default; users can opt in to local device storage. Keys are sent directly to the configured model endpoint, not to the OpenCraft backend.
- Web access is for public-page research. It does not sign into websites, access private browser sessions, execute arbitrary website scripts, or bypass paywalls. Provider support for function calling and browser CORS is required.

The Jina Search/Reader services are third-party services. Queries and requested public URLs are sent to those services to perform the user's requested research.


## Progressive ChatGPT and WhatsApp sharing

- **ChatGPT handoff:** From Connections or a document's Export menu, OpenCraft copies a limited document prompt and opens ChatGPT. The user pastes it into their own signed-in ChatGPT conversation. This does not connect ChatGPT history or memories and requires no API key.
- **WhatsApp sharing:** Documents and tasks can be shared through click-to-chat links. The user chooses the recipient and confirms sending in WhatsApp; this is not a background bot.
- **Direct ChatGPT plan usage:** OpenAI documents a local callback flow for open-source/local clients; remote-hosted apps need partner approval for ChatGPT plan usage. OpenCraft's hosted site uses the explicit handoff until that approval exists.
- **WhatsApp bot:** Two-way automation requires Meta WhatsApp Cloud API setup, a business phone number, HTTPS webhooks and server-side token storage. Message charges may apply. Never place permanent Meta access tokens in browser storage.
