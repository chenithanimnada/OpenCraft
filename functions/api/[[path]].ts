export async function onRequest(context: { request: Request }): Promise<Response> {
  const incoming = context.request;
  const incomingUrl = new URL(incoming.url);
  const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, "https://opencraft.chenithaheremail.workers.dev");
  const forwarded = new Request(upstreamUrl, incoming);
  const headers = new Headers(forwarded.headers);

  // The existing Worker validates same-origin API calls against its own host.
  headers.set("Origin", upstreamUrl.origin);
  // Keep links created by the API anchored to the public Pages address.
  headers.set("X-OpenCraft-Public-Origin", incomingUrl.origin);

  return fetch(new Request(forwarded, { headers }));
}
