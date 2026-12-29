export interface Env {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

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
    return env.ASSETS.fetch(request);
  }
};
