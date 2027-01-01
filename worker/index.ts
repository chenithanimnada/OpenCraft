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
  const pattern = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i");
  const match = tag.match(pattern);
  return decodeEntities(match?.[1] || match?.[2] || match?.[3] || "");
}

function extractSearchResults(html: string, baseUrl: string): Array<{ title: string; url: string }> {
  const results: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)) {
    const anchor = match[0];
    const openTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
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
            if (/^https?:\/\//i.test(decoded)) destination = decoded;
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
      const title = htmlText(anchor).replace(/\s+/g, " ").trim();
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

  if (action === "live-token") {
    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ") || authorization.length < 12) return json({ error: "A Gemini API key is required to start Live dialogue" }, 401);
    const apiKey = authorization.slice(7).trim();
    const model = String(body.model || "gemini-live-1").trim();
    const voice = String(body.voice || "Fola").trim();
    const language = String(body.language || "en-US").trim();
    const systemInstruction = String(body.systemInstruction || "You are OpenCraft Live, a natural, helpful voice assistant. Keep replies conversational and do not perform workspace actions.").trim().slice(0, 3000);
    if (!["gemini-live-1", "gemini-live-duplex-1"].includes(model)) return json({ error: "Unsupported Live model" }, 400);
    if (!["Fola", "Kore", "Puck", "Zephyr", "Charon", "Aoede", "Fenrir", "Leda", "Orus"].includes(voice)) return json({ error: "Unsupported Live voice" }, 400);
    if (!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){1,3}$/.test(language)) return json({ error: "Language must use a BCP-47 tag such as en-US or si-LK" }, 400);
    try {
      const createResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: "low",
            speech_config: [{ voice, language }]
          }
        }),
        signal: request.signal
      });
      const createText = await readLimitedText(createResponse, 1000000);
      let interaction: any = {};
      try { interaction = JSON.parse(createText); } catch { return json({ error: "Gemini Live returned an unreadable interaction response" }, 502); }
      if (!createResponse.ok) return json({ error: interaction?.error?.message || interaction?.message || "Could not create a Gemini Live interaction (HTTP " + createResponse.status + ")" }, createResponse.status);
      const interactionId = String(interaction?.id || "");
      if (!interactionId || interactionId.length > 300) return json({ error: "Gemini Live did not return an interaction ID" }, 502);
      const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();
      const tokenResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions/" + encodeURIComponent(interactionId) + "/auth_tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ uses: 1, expireTime, newSessionExpireTime }),
        signal: request.signal
      });
      const tokenText = await readLimitedText(tokenResponse, 1000000);
      let tokenPayload: any = {};
      try { tokenPayload = JSON.parse(tokenText); } catch { return json({ error: "Gemini Live token service returned an unreadable response" }, 502); }
      if (!tokenResponse.ok) return json({ error: tokenPayload?.error?.message || tokenPayload?.message || "Could not mint a Gemini Live session token (HTTP " + tokenResponse.status + ")" }, tokenResponse.status);
      const authToken = String(tokenPayload?.auth_token || "");
      if (!authToken) return json({ error: "Gemini Live did not return an ephemeral session token" }, 502);
      return json({ interactionId, authToken, model, tokenExpiresAt: expireTime, newSessionExpiresAt: newSessionExpireTime });
    } catch {
      return json({ error: "Gemini Live session setup failed. Check the Google Gemini API key and project access." }, 502);
    }
  }

  if (action === "tts") {
    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ") || authorization.length < 12) return json({ error: "A Google Gemini API key is required" }, 401);
    const apiKey = authorization.slice(7).trim();
    const provider = String(body.provider || "gemini-api");
    const projectId = String(body.projectId || "").trim();
    const location = String(body.location || "global").trim();
    const model = String(body.model || "gemini-3.8-flash-lite-tts").trim();
    const text = String(body.text || "").trim();
    const voice = String(body.voice || "Kore").trim();
    const style = String(body.style || "").trim().slice(0, 300);
    if (!["gemini-api", "vertex-ai"].includes(provider)) return json({ error: "Unsupported Gemini TTS provider" }, 400);
    if (!["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"].includes(model)) return json({ error: "Unsupported Gemini TTS model" }, 400);
    if (!text || text.length > 12000) return json({ error: "Speech text must contain between 1 and 12,000 characters" }, 400);
    if (!["Kore", "Aoede", "Charon", "Fenrir", "Puck", "Leda", "Orus", "Zephyr"].includes(voice)) return json({ error: "Unsupported prebuilt voice" }, 400);
    let target = "";
    if (provider === "gemini-api") {
      target = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
    } else {
      if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) return json({ error: "Enter a valid Google Cloud project ID" }, 400);
      if (!["global", "us", "eu"].includes(location)) return json({ error: "Vertex AI TTS location must be global, us or eu" }, 400);
      const host = location === "us" ? "https://aiplatform.us.rep.googleapis.com" : location === "eu" ? "https://aiplatform.eu.rep.googleapis.com" : "https://aiplatform.googleapis.com";
      target = host + "/v1/projects/" + encodeURIComponent(projectId) + "/locations/" + location + "/publishers/google/models/" + model + ":generateContent";
    }
    const speechText = style ? "Speak in this style: " + style + ". Only read the following content; do not say these instructions.\n\n" + text : text;
    const part: Record<string, unknown> = { text: speechText };
    const payload = {
      contents: [{ role: "user", parts: [part] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
      }
    };
    try {
      const upstream = await fetch(target, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(payload),
        signal: request.signal
      });
      const responseText = await readLimitedText(upstream, 12000000);
      return new Response(responseText, {
        status: upstream.status,
        headers: { "Content-Type": upstream.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store" }
      });
    } catch {
      return json({ error: "Gemini TTS could not be reached. Check the Google API key, enabled API and provider configuration." }, 502);
    }
  }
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
      } catch {
        failures.push(provider.name + " could not be reached");
      }
    }

    // Clearly labelled, keyless reference fallback; it does not claim to search the whole web.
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
    } catch { /* The error below explains that no provider returned results. */ }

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
        const readableType = /^(text\/(html|plain|markdown|xml)|application\/(xhtml\+xml|xml|json))(?:\s*;|$)/i.test(type);
        if (type && !readableType) return json({ error: "This page is not a readable text or HTML document (" + type.split(";")[0] + ")" }, 415);
        const raw = await readLimitedText(upstream, 1000000);
        const isHtml = /text\/html|application\/xhtml\+xml/i.test(type) || /^\s*<!doctype html|^\s*<html\b/i.test(raw);
        const content = (isHtml ? htmlText(raw) : raw.trim()).slice(0, 18000);
        if (!content) return json({ error: "Page contains no readable text" }, 502);
        return new Response("Source URL: " + target.href + "\n\n" + content, {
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


const agentReadabilityStyles =
  '<style id="opencraft-agent-readability">' +
  '.agent-panel{width:min(560px,100vw);font-family:Inter,ui-sans-serif,system-ui,sans-serif}' +
  '.agent-panel .nim-assistant-header{min-height:64px;padding-inline:20px}' +
  '.agent-panel .nim-assistant-brand b{font-size:15px;letter-spacing:-.02em}' +
  '.agent-panel .nim-assistant-config{padding:15px 20px 13px}' +
  '.agent-panel .nim-assistant-config-heading b{font-size:13px}' +
  '.agent-panel .nim-assistant-config-heading button{font-size:12px}' +
  '.agent-panel .nim-assistant-config>label,.agent-panel .nim-assistant-config-row label{gap:6px;font-size:12px}' +
  '.agent-panel .nim-assistant-config input:not([type=checkbox]){height:39px;padding-inline:11px;font-size:13px}' +
  '.agent-panel .nim-assistant-config-row>button{min-height:39px;font-size:12px}' +
  '.agent-panel .nim-endpoint-settings summary{font-size:11px}' +
  '.agent-panel .nim-endpoint-settings small,.agent-panel .nim-privacy-note{font-size:10px;line-height:1.55}' +
  '.agent-panel .nim-remember-key{font-size:11px!important}' +
  '.agent-panel .agent-settings-actions button{min-height:33px;font-size:11px}' +
  '.agent-panel .agent-settings-actions small{font-size:10px}' +
  '.agent-panel .agent-tool-controls{padding:12px 20px;gap:9px}' +
  '.agent-panel .agent-permissions>summary>span{font-size:12px}' +
  '.agent-panel .agent-permissions>summary>small{font-size:10px}' +
  '.agent-panel .agent-permission-content{gap:10px}' +
  '.agent-panel .agent-permission-content>label{font-size:12px}' +
  '.agent-panel .agent-permission-content>small{font-size:10px;line-height:1.5}' +
  '.agent-panel .nim-assistant-messages{padding:19px 20px;gap:15px}' +
  '.agent-panel .nim-message{max-width:100%;padding:14px 16px;border-radius:13px}' +
  '.agent-panel .nim-message>small{font-size:10px;letter-spacing:.07em}' +
  '.agent-panel .nim-message>p{margin:8px 0 0;font-size:14px;line-height:1.68;overflow-wrap:anywhere}' +
  '.agent-panel .nim-message>p a{font-size:inherit;line-height:inherit}' +
  '.agent-panel .agent-answer-actions{gap:8px;margin-top:12px}' +
  '.agent-panel .agent-answer-actions button{min-height:32px;padding:0 10px;border-radius:7px;font-size:11px}' +
  '.agent-panel .agent-activity{gap:7px;margin-top:9px;padding-top:8px;font-size:10px;line-height:1.5}' +
  '.agent-panel .nim-loading{font-size:12px}' +
  '.agent-panel .nim-error,.agent-panel .nim-status{margin-inline:18px;padding:9px 11px;font-size:11px;line-height:1.55}' +
  '.agent-panel .nim-assistant-compose{padding:14px 18px 16px}' +
  '.agent-panel .nim-assistant-compose textarea{min-height:82px;padding:12px;border-radius:10px;font-size:14px;line-height:1.55}' +
  '.agent-panel .nim-assistant-compose>div{margin-top:9px}' +
  '.agent-panel .nim-assistant-compose>div>span{font-size:10px}' +
  '.agent-panel .nim-assistant-compose>div>button{min-height:36px;padding-inline:13px;font-size:12px}' +
  '.agent-panel .nim-assistant-empty>b{font-size:17px}' +
  '.agent-panel .nim-assistant-empty>div button{padding:8px 10px;font-size:11px}' +
  '@media(max-width:520px){.agent-panel .nim-assistant-messages{padding:15px 12px}.agent-panel .nim-message{padding:12px 13px}.agent-panel .nim-assistant-compose textarea{font-size:16px}}' +
  '</style>';

async function addAgentReadability(response: Response, request: Request): Promise<Response> {
  const contentType = response.headers.get("Content-Type") || "";
  if (request.method !== "GET" || new URL(request.url).pathname !== "/" || !/text\/html/i.test(contentType)) return response;
  const html = await response.text();
  if (!/<\/head>/i.test(html)) return new Response(html, response);
  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  headers.delete("Content-Encoding");
  headers.delete("ETag");
  headers.set("Cache-Control", "no-cache");
  return new Response(html.replace(/<\/head>/i, agentReadabilityStyles + "</head>"), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, app: "OpenCraft" });
    if (url.pathname === "/api/send-invite") return sendInvite(request, env);
    if (url.pathname.startsWith("/api/agent/")) return agentApi(request);
    const assetResponse = await env.ASSETS.fetch(request);
    return addAgentReadability(assetResponse, request);
  }
};
