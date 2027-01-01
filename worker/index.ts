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
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, entity: string) => {
    if (entity[0] !== "#") return named[entity.toLowerCase()] || all;
    const n = entity[1]?.toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}
function htmlText(html: string): string {
  return decodeEntities(html.replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|article|section|br)>|<br\s*\/?\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\n\s*\n/g, "\n").trim();
}


function htmlAttribute(tag: string, name: string): string {
  const pattern = new RegExp("(?:^|\\\\s)" + name + "\\\\s*=\\\\s*(?:\\\"([^\\\"]*)\\\"|'([^']*)'|([^\\\\s>]+))", "i");
  const match = tag.match(pattern);
  return decodeEntities(match?.[1] || match?.[2] || match?.[3] || "");
}

function extractSearchResults(html: string, baseUrl: string): Array<{ title: string; url: string }> {
  const results: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/<a\\b[^>]*>[\\s\\S]*?<\\/a>/gi)) {
    const anchor = match[0];
    const openTag = anchor.match(/^<a\\b[^>]*>/i)?.[0] || "";
    const href = htmlAttribute(openTag, "href");
    if (!href) continue;
    try {
      const link = new URL(href, baseUrl);
      let destination = link.href;
      const hostname = link.hostname.toLowerCase();
      if (hostname.endsWith("duckduckgo.com")) destination = link.searchParams.get("uddg") || destination;
      else if (hostname === "www.google.com" || hostname === "google.com") destination = link.searchParams.get("q") || link.searchParams.get("url") || destination;
      else if (hostname.endsWith("bing.com")) {
        const encoded = link.searchParams.get("u") || "";
        if (encoded.startsWith("a1")) {
          try {
            const decoded = atob(encoded.slice(2));
            if (/^https?:\\/\\//i.test(decoded)) destination = decoded;
          } catch { /* Keep the original URL when Bing's redirect cannot be decoded. */ }
        }
      }
      const safe = publicHttpsUrl(destination);
      if (!safe) continue;
      const host = safe.hostname.toLowerCase();
      if (host === "google.com" || host.endsWith(".google.com") ||
          host === "bing.com" || host.endsWith(".bing.com") ||
          host === "duckduckgo.com" || host.endsWith(".duckduckgo.com") ||
          host === "search.brave.com" || host === "search.yahoo.com") continue;
      const title = htmlText(anchor).replace(/\\s+/g, " ").trim();
      if (title.length < 4) continue;
      const key = safe.href.replace(/#.*$/, "");
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({ title: title.slice(0, 240), url: key });
      if (results.length >= 8) break;
    } catch { /* Ignore malformed search-result links. */ }
  }
  return results;
}

async function readLimitedText(response: Response, limit: number): Promise<string> {
  const length = Number(response.headers.get("Content-Length") || 0);
  if (length > limit) throw new Error("Page is larger than the 1 MB reading limit");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new Error("Page is larger than the 1 MB reading limit");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(bytes);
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
    const encoded = encodeURIComponent(query);
    const providers = [
      { name: "DuckDuckGo", url: "https://html.duckduckgo.com/html/?q=" + encoded },
      { name: "Bing", url: "https://www.bing.com/search?setlang=en-US&q=" + encoded },
      { name: "Google", url: "https://www.google.com/search?gbv=1&q=" + encoded },
      { name: "Brave Search", url: "https://search.brave.com/search?q=" + encoded }
    ];
    const failures: string[] = [];
    for (const provider of providers) {
      try {
        const upstream = await fetch(provider.url, {
          headers: {
            Accept: "text/html,application/xhtml+xml",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122 Safari/537.36"
          },
          signal: request.signal
        });
        if (!upstream.ok) {
          failures.push(provider.name + " returned HTTP " + upstream.status);
          continue;
        }
        const html = await readLimitedText(upstream, 1500000);
        if (/captcha|unusual traffic|anomaly-modal|challenge-form|access denied/i.test(html.slice(0, 12000))) {
          failures.push(provider.name + " returned a bot-check page");
          continue;
        }
        const results = extractSearchResults(html, provider.url);
        if (results.length) {
          const output = "Search provider: " + provider.name + "\n\n" +
            results.map((item, index) => (index + 1) + ". " + item.title + "\n" + item.url).join("\n\n");
          return new Response(output, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
        failures.push(provider.name + " returned no usable results");
      } catch (error) {
        failures.push(provider.name + " could not be reached");
      }
    }

    // A clearly labelled, keyless reference fallback is better than pretending the whole web was searched.
    try {
      const wikipediaUrl = "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&utf8=1&srlimit=6&srsearch=" + encoded;
      const fallback = await fetch(wikipediaUrl, { headers: { Accept: "application/json" }, signal: request.signal });
      if (fallback.ok) {
        const payload = await fallback.json() as { query?: { search?: Array<{ title: string; pageid: number; snippet?: string }> } };
        const items = payload.query?.search || [];
        if (items.length) {
          const output = "General search providers were unavailable. Reference-only fallback: Wikipedia.\n\n" +
            items.map((item, index) => (index + 1) + ". " + item.title + "\nhttps://en.wikipedia.org/?curid=" + item.pageid +
              (item.snippet ? "\n" + htmlText(item.snippet) : "")).join("\n\n");
          return new Response(output, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
      }
    } catch { /* The search failure below explains that no provider returned results. */ }

    return json({ error: "No keyless search provider returned results. Providers tried: " + failures.join("; ") }, 502);
  }

  if (action === "read") {
    let target = publicHttpsUrl(String(body.url || ""));
    if (!target) return json({ error: "Only public HTTPS web pages can be read" }, 400);
    try {
      for (let redirects = 0; redirects <= 5; redirects++) {
        const upstream = await fetch(target.href, {
          headers: {
            Accept: "text/html,application/xhtml+xml,text/plain,application/json",
            "User-Agent": "Mozilla/5.0 (compatible; OpenCraft/1.0)"
          },
          redirect: "manual",
          signal: request.signal
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get("Location");
          if (!location) return json({ error: "The page returned a redirect without a destination" }, 502);
          const next = publicHttpsUrl(new URL(location, target).href);
          if (!next) return json({ error: "Redirect to a non-public or non-HTTPS URL was blocked" }, 400);
          target = next;
          continue;
        }
        if (!upstream.ok) return json({ error: "Page returned HTTP " + upstream.status }, 502);
        const type = upstream.headers.get("Content-Type") || "";
        const readableType = /^(text\\/(html|plain|markdown|xml)|application\\/(xhtml\\+xml|xml|json))(?:\\s*;|$)/i.test(type);
        if (type && !readableType) return json({ error: "This page is not a readable text or HTML document (" + type.split(";")[0] + ")" }, 415);
        const raw = await readLimitedText(upstream, 1000000);
        const isHtml = /text\\/html|application\\/xhtml\\+xml/i.test(type) || /^\\s*<!doctype html|^\\s*<html\\b/i.test(raw);
        const content = (isHtml ? htmlText(raw) : raw.trim()).slice(0, 18000);
        if (!content) return json({ error: "Page contains no readable text" }, 502);
        return new Response("Source URL: " + target.href + "\\n\\n" + content, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
        });
      }
      return json({ error: "Too many redirects" }, 502);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Page could not be reached";
      return json({ error: "Page reader failed: " + message }, 502);
    }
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
