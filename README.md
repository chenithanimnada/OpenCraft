# OpenCraft

OpenCraft is an independent, open-source workspace for documents, tasks, planning and integrations. It is built independently with familiar productivity patterns as a reference.

## Current stack

- React + TypeScript + Vite
- Tailwind CSS v4
- shadcn/ui component conventions with Radix UI primitives
- Lucide icons
- Supabase (Postgres, Auth and Row Level Security) — database provisioned; app integration in progress
- Cloudflare Workers static assets

## Production URL

OpenCraft runs on https://opencraft.chenithaheremail.workers.dev. The Worker serves the app and its `/api/*` endpoints.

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

The React workspace shell, document cards/editor, tasks, calendar, connections, appearance settings and notification centre are implemented. Supabase email authentication and workspace/document/block/task/folder/notification-preference persistence are wired into the app. Task create, update and delete operations are persisted to the active workspace; task changes are broadcast over private workspace channels and reloaded through workspace RLS. Completed tasks have a dedicated view, and the Calendar shows dated tasks through the current month. Existing local documents and tasks are copied into a new account's workspace on its first sync. The editor supports paragraphs, headings, bullets, checklists, quotes and code blocks. Workspace invitations use expiring single-use links with editor/viewer roles; private attachments are stored in Supabase Storage with membership-based access and signed download links. In-app notifications use Supabase Realtime, with optional browser alerts. Browser storage remains a local fallback. Automated email delivery and Web Push still require a configured email provider and VAPID credentials.

Cloudflare Workers Builds is configured to deploy only the `main` branch. Preview deployments are disabled to avoid unnecessary builds; source/build path filters and build caching are enabled.

OpenCraft is MIT licensed.

Email invitations use the Cloudflare Worker `/api/send-invite` endpoint. Configure `RESEND_API_KEY` and `MAIL_FROM` as Worker secrets/vars to activate delivery. Until configured, the app offers a secure copyable invite link.

## BYOK agent

OpenCraft's document assistant includes an agent mode with OpenAI-compatible tool calling. NVIDIA NIM is the default endpoint; users can supply their own API key, model ID and compatible endpoint in the web app.

- Keyless public web search runs through the OpenCraft Worker. It tries DuckDuckGo, Bing, Google and Brave Search in sequence, then offers a clearly labelled Wikipedia-only fallback when those providers are unavailable. Search can still fail when providers block automated requests.
- Public page reading runs through the OpenCraft Worker and accepts public HTTPS pages only. It validates redirect destinations, limits downloaded pages to 1 MB and returns at most 18,000 characters of extracted text.
- The agent can search and read documents in the loaded workspace only when the user enables workspace tools. Reading the current document has its own separate opt-in.
- Task, document and webhook actions are disabled by default. Each has its own opt-in in Agent Tools and still requires a browser confirmation before execution.
- The agent can make up to six model/tool rounds and twelve tool executions per request.
- Tasks are stored locally for recovery and synced to the selected workspace. Offline deletions are retained as local tombstones until the workspace confirms deletion. Legacy device-only tasks are imported once into the first selected workspace; the original local cache is retained as a recovery copy.
- AI configuration is centralized under Settings → AI & Voice. Agent responses support browser speech (no API key required) or optional Gemini 3.8 Flash-Lite/Flash Cloud TTS through a separate Google Cloud key and project. Cloud TTS is usage-billed; the built-in browser engine is the free default.
- Microphone dictation uses the browser Speech Recognition API where available; browser support and recognition privacy/offline behavior vary. This provides turn-based voice interaction, not full-duplex Gemini Live dialogue. Gemini Live requires server-side OAuth/ADC credentials and a secure WebSocket proxy; it is not connected in this version.
- AI configuration lives under **Settings → AI & Voice**. The chat sidebar only displays the selected Brain model and a link to settings. Brain credentials are shared with the Writer/Refiner because they use the same OpenAI-compatible model endpoint.
- The document editor includes AI Writer actions (Write, Refine, Shorten, Elaborate, Summarize and Continue). Generated text is previewed first; users explicitly insert it or replace selected/document text.
- Browser speech is available without a key. Gemini 3.8 Flash TTS and Flash-Lite TTS can use either the Gemini Developer API (an API key, with no project ID) or Vertex AI (a Google Cloud project, region and compatible credential) through the same-origin Worker `/api/agent/tts` proxy. Usage may be billable. A Brain key can be reused for Gemini API TTS only when Brain is configured with Google’s OpenAI-compatible Gemini endpoint. NVIDIA NIM keys cannot authenticate to Google APIs.
- Live dialogue uses the Gemini Live Interactions API over browser WebRTC. The Worker creates a non-stored interaction and mints a short-lived, single-use token; the browser streams microphone audio directly to Google and receives audio plus transcript events. Live 1 is the default conversational model; Live Duplex 1 supports overlapping full-duplex speech but is optimized for English. Both require a paid-tier Gemini API key and are usage-billed. Microphone capture starts only after the user presses Start Live, and End Live stops the tracks.
- API keys are stored in browser session storage by default; users can opt in to local device storage. The browser sends the key in an Authorization header to the same-origin OpenCraft Worker, which forwards model requests to the configured provider endpoint. The Worker code does not persist the key.
- Web access is limited to public-page research. It does not sign into websites, access private browser sessions, execute arbitrary website scripts, or bypass paywalls. The selected model provider must support compatible tool/function calling.


## Progressive ChatGPT and WhatsApp sharing

- **ChatGPT handoff:** From Connections or a document's Export menu, OpenCraft copies a limited document prompt and opens ChatGPT. The user pastes it into their own signed-in ChatGPT conversation. This does not connect ChatGPT history or memories and requires no API key.
- **WhatsApp sharing:** Documents and tasks can be shared through click-to-chat links. The user chooses the recipient and confirms sending in WhatsApp; this is not a background bot.
- **Direct ChatGPT plan usage:** OpenAI documents a local callback flow for open-source/local clients; remote-hosted apps need partner approval for ChatGPT plan usage. OpenCraft's hosted site uses the explicit handoff until that approval exists.
- **WhatsApp bot:** Two-way automation requires Meta WhatsApp Cloud API setup, a business phone number, HTTPS webhooks and server-side token storage. Message charges may apply. Never place permanent Meta access tokens in browser storage.
