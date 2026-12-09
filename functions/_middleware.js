/**
 * The site has its own address now. A request that still arrives at the Pages subdomain is sent
 * on to it, so a bookmark or an old link lands in the right place.
 *
 * Only the production subdomain is redirected. A preview deployment has a hashed host of its own
 * (abc12345.labkeeper-730.pages.dev) and has to stay where it is, or previews could never be
 * opened. The redirect is temporary (302) rather than permanent: a browser caches a permanent one
 * for a long time, and this domain has to be renewed each year — if it ever lapsed, a cached 301
 * would strand people on a dead host with no way back.
 */
const OLD_HOST = "labkeeper-730.pages.dev";
const NEW_HOST = "labkeeper.dpdns.org";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === OLD_HOST) {
    url.hostname = NEW_HOST;
    return Response.redirect(url.toString(), 302);
  }
  return context.next();
}
