/**
 * The site has one address: xook.uk. A request arriving at any of the addresses it used to answer
 * at is forwarded there, so an old bookmark, an old link or an indexed URL lands in the right
 * place with its path intact.
 *
 * Only these exact hosts are forwarded. A preview deployment has a hashed host of its own
 * (abc12345.labkeeper-730.pages.dev) and has to stay where it is, or a preview could never be
 * opened.
 *
 * The redirect is temporary (302) rather than permanent on purpose. A browser caches a permanent
 * one for a long time, and a domain has to be renewed each year: if this one ever lapsed, a cached
 * 301 would strand people on a dead host with no way back. The rel=canonical on every page is what
 * tells a search engine which address is the real one, and that does not have the same failure
 * mode. Worth revisiting once the domain has a couple of renewals behind it.
 */
const CANONICAL = "xook.uk";
const FORWARD = new Set([
  "labkeeper-730.pages.dev",     // the Pages subdomain
  "labkeeper.dpdns.org",         // the first custom domain
  "www.xook.uk",                 // one spelling of the address, not two
]);

/**
 * A browser that visited one of the old addresses still has a service worker registered there,
 * and it goes on answering that origin's navigations from its own cache for as long as it lives.
 * A retired host therefore serves a service worker whose only job is to remove itself: the browser
 * fetches this when it checks for an update, drops the caches, unregisters, and reloads the open
 * pages, which then follow the redirect below like any first-time visitor.
 */
const FAREWELL_SW = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch (err) {}
  await self.registration.unregister();
  const windows = await self.clients.matchAll({ type: "window" });
  for (const w of windows) { try { w.navigate(w.url); } catch (err) {} }
})()));
`;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (!FORWARD.has(url.hostname)) return context.next();
  if (url.pathname === "/sw.js") {
    return new Response(FAREWELL_SW, {
      headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" },
    });
  }
  url.hostname = CANONICAL;
  return Response.redirect(url.toString(), 302);
}
