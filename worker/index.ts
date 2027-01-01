export interface Env {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}

function publicHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
        host.endsWith(".internal") || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) return null;
    return url;
  } catch { return null; }
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return value.replace(/&(#x[0-9a-f]+|#\\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, entity: string) => {
    if (entity[0] !== "#") return named[entity.toLowerCase()] || all;
    const n = entity[1]?.toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}
function htmlText(html: string): string {
  return decodeEntities(html.replace(/<(script|style|noscript|svg|nav|footer|header|form)\\b[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
    .replace(/<\\/(p|div|li|h[1-6]|article|section|br)>|<br\\s*\\/?\\s*>/gi, "\\n")
    .replace(/<[^>]+>/g, " ")).replace(/[ \\t]+/g, " ").replace(/\\n\\s*\\n/g, "\\n").trim();
}

async function agentApi(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!sameOrigin(request)) return json({ error: "Cross-origin requests are not allowed" }, 403);
  const action = new URL(request.url).pathname.slice("/api/agent/".length);
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return json({ error: "Invalid JSON request body" }, 400); }

  if (action === "search") {
    const query = String(body.query || "").trim();
    if (!query || query.length > 500) return json({ error: "Search query must be between 1 and 500 characters" }, 400);
    try {
      const upstream = await fetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query), {
        headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; OpenCraft/1.0)" },
        signal: request.signal
      });
      if (!upstream.ok) return json({ error: "Search provider unavailable. Try again later." }, 502);
      const html = await upstream.text();
      if (/anomaly-modal|challenge-form|bots use duckduckgo/i.test(html)) return json({ error: "Search provider blocked this request. Try again later." }, 502);
      const results: string[] = [];
      const pattern = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      for (const match of html.matchAll(pattern)) {
        let href = decodeEntities(match[1]);
        try {
          const link = new URL(href, "https://duckduckgo.com");
          href = link.searchParams.get("uddg") || link.href;
          if (!publicHttpsUrl(href)) continue;
        } catch { continue; }
        results.push(htmlText(match[2]) + "\\n" + href);
        if (results.length >= 10) break;
      }
      if (!results.length) return json({ error: "No search results found, or search provider blocked the request." }, 502);
      return new Response(results.join("\\n\\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    } catch { return json({ error: "Search provider could not be reached." }, 502); }
  }

  if (action === "read") {
    let target = publicHttpsUrl(String(body.url || ""));
    if (!target) return json({ error: "Only public HTTPS web pages can be read" }, 400);
    try {
      for (let i = 0; i < 5; i++) {
        const upstream = await fetch(target.href, {
          headers: { Accept: "text/html, text/plain", "User-Agent": "Mozilla/5.0 (compatible; OpenCraft/1.0)" },
          redirect: "manual", signal: request.signal
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get("Location");
          if (!location) break;
          target = publicHttpsUrl(new URL(location, target).href);
          if (!target) return json({ error: "Redirect to a non-public URL was blocked" }, 400);
          continue;
        }
        if (!upstream.ok) return json({ error: `Page returned HTTP ${upstream.status}` }, 502);
        const type = upstream.headers.get("Content-Type") || "";
        if (!/text\\/|application\\/xhtml/i.test(type)) return json({ error: "Page is not readable text" }, 400);
        const html = await upstream.text();
        const content = htmlText(html.slice(0, 1000000)).slice(0, 18000);
        if (!content) return json({ error: "Page contains no readable text" }, 502);
        return new Response(content, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
      }
      return json({ error: "Too many redirects" }, 502);
    } catch { return json({ error: "Page could not be reached." }, 502); }
  }

  if (action !== "models" && action !== "chat") return json({ error: "Unknown agent API action" }, 404);
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ") || authorization.length < 12) return json({ error: "A provider API key is required" }, 401);
  const endpoint = publicHttpsUrl(String(body.endpoint || ""));
  if (!endpoint) return json({ error: "Provider endpoint must be a public HTTPS URL on port 443" }, 400);
  endpoint.pathname = endpoint.pathname.replace(/\/+$/, "");
  endpoint.search = "";
  endpoint.hash = "";
  const target = new URL(endpoint.href + (action === "models" ? "/models" : "/chat/completions"));
  const init: RequestInit = {
    method: "GET", headers: { Authorization: authorization, Accept: "application/json" },
    redirect: "manual", signal: request.signal
  };
  if (action === "chat") {
    if (!body.request || typeof body.request !== "object" || Array.isArray(body.request)) return json({ error: "Chat request payload is missing" }, 400);
    init.method = "POST";
    init.headers = { Authorization: authorization, Accept: "application/json", "Content-Type": "application/json" };
    init.body = JSON.stringify(body.request);
  }
  try {
    const upstream = await fetch(target, init);
    const headers = new Headers();
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
    headers.set("Cache-Control", "no-store");
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch { return json({ error: "Could not connect to the selected AI provider. Check the endpoint and try again." }, 502); }
}


const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("");

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

async function sendInvite(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "Sign in first" }, 401);
  if (!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return json({ error: "Supabase is not configured" }, 503);

  const userResponse = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth }
  });
  if (!userResponse.ok) return json({ error: "Your session is not valid" }, 401);
  const user = await userResponse.json() as { id: string; email?: string };

  let body: { inviteId?: string; token?: string; email?: string };
  try { body = await request.json() as typeof body; } catch { return json({ error: "Invalid request body" }, 400); }
  if (!body.inviteId || !body.token || !body.email) return json({ error: "Missing invitation details" }, 400);

  const tokenHash = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body.token)));
  const query = new URL(env.SUPABASE_URL + "/rest/v1/workspace_invites");
  query.searchParams.set("id", "eq." + body.inviteId);
  query.searchParams.set("select", "id,email,token_hash,invited_by,expires_at,accepted_at");
  const inviteResponse = await fetch(query, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: auth }
  });
  if (!inviteResponse.ok) return json({ error: "Could not verify the invitation" }, 400);
  const rows = await inviteResponse.json() as Array<{ id: string; email: string; token_hash: string; invited_by: string; expires_at: string; accepted_at: string | null }>;
  const invite = rows[0];
  if (!invite || invite.invited_by !== user.id || invite.email.toLowerCase() !== body.email.toLowerCase() ||
      invite.token_hash !== tokenHash || invite.accepted_at || Date.parse(invite.expires_at) <= Date.now()) {
    return json({ error: "Invitation could not be verified" }, 403);
  }
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) {
    return json({ emailSent: false, reason: "Email sender is not configured. Copy the invitation link instead." }, 503);
  }

  const origin = new URL(request.url).origin;
  const inviteUrl = origin + "/?invite=" + encodeURIComponent(body.token);
  const safeEmail = escapeHtml(body.email);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [body.email],
      subject: "You're invited to an OpenCraft workspace",
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:32px auto;color:#30352d"><h2>You've been invited to OpenCraft</h2><p>${safeEmail}, you've been invited to collaborate in an OpenCraft workspace.</p><p><a href="${inviteUrl}" style="display:inline-block;background:#343a34;color:white;text-decoration:none;padding:12px 18px;border-radius:9px">Accept invitation</a></p><p style="color:#858b7f;font-size:13px">This invitation expires in seven days and can only be accepted by the invited email account.</p></div>`
    })
  });
  if (!response.ok) return json({ emailSent: false, reason: "The email provider rejected the message. Copy the invitation link instead." }, 502);
  return json({ emailSent: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, app: "OpenCraft" });
    if (url.pathname === "/api/send-invite") return sendInvite(request, env);
    if (url.pathname.startsWith("/api/agent/")) return agentApi(request);
    return env.ASSETS.fetch(request);
  }
};
