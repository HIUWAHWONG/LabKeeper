/**
 * A visit counter for LabKeeper, running on Cloudflare Pages Functions.
 *
 * It stores one thing: an integer. No cookies, no IP addresses, no user agents, nothing about
 * who asked. GET reads the number; POST adds one and returns it. The page asks the browser to
 * count a visit at most once a day, so the number is "visits", not page views.
 *
 * It needs a KV namespace bound as HITS (Cloudflare dashboard → the Pages project → Settings →
 * Functions → KV namespace bindings). Without that binding the endpoint answers 204 and the
 * counter simply does not appear on the page.
 *
 * KV is eventually consistent, so two visits in the same second can count as one. For a figure
 * shown to three significant figures that does not matter; if it ever does, move the counter to a
 * Durable Object.
 */
const KEY = "visits";
const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

async function read(env) {
  const raw = await env.HITS.get(KEY);
  const n = parseInt(raw || "0", 10);
  return Number.isFinite(n) ? n : 0;
}

export async function onRequestGet({ env }) {
  if (!env.HITS) return new Response(null, { status: 204 });
  return new Response(JSON.stringify({ visits: await read(env) }), { headers: HEADERS });
}

export async function onRequestPost({ env }) {
  if (!env.HITS) return new Response(null, { status: 204 });
  const next = (await read(env)) + 1;
  await env.HITS.put(KEY, String(next));
  return new Response(JSON.stringify({ visits: next }), { headers: HEADERS });
}
