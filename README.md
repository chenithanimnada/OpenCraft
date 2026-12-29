# OpenCraft

OpenCraft is an independent, open-source workspace for documents, tasks, planning and integrations. It is inspired by familiar productivity patterns, but uses original code, styling and product identity. It is not affiliated with Craft.

## Current prototype

The app is a lightweight, no-build HTML/CSS/JavaScript project. It currently includes:

- A workspace sidebar and document library
- Editable documents with headings, lists, to-dos, quotes, callouts and slash commands
- Browser-local autosave for documents, folders, tasks and preferences
- Tasks with inbox, today, upcoming and all-task views
- A month calendar using task due dates
- Connection placeholders for MCP and API integrations
- Appearance settings, light/dark themes, accent colors and glass intensity
- Workspace JSON export and import

## Run locally

Open \`index.html\` in a modern browser. No build tools or package installation are required. Inter is loaded from Google Fonts when an internet connection is available; system sans-serif fonts are used as fallbacks.

## Important limitations

This version stores data in the current browser's local storage. It does not yet provide accounts, cloud sync, real MCP/API connections, file uploads, real-time collaboration or server-side storage. Those require a backend and authentication layer.

## Roadmap

- [ ] Cloudflare Worker API and D1 persistence
- [ ] Authentication and multi-device sync
- [ ] Richer block types, embeds, uploads and document styling
- [ ] Real API/MCP connection management
- [ ] Sharing and collaboration
- [ ] Search indexing and keyboard-command palette

## License

MIT. See [LICENSE](LICENSE).
