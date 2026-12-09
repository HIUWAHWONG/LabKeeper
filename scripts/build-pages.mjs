// Builds the static pages of the site from scripts/page-template.html:
//   index.html, one <tool-id>-calculator.html per tool (for search engines and direct links),
//   sitemap.xml, robots.txt, manifest.webmanifest and sw.js (offline cache).
// Run:  node scripts/build-pages.mjs          (writes files)
//       node scripts/build-pages.mjs --check  (fails if the generated files are out of date)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rel = (...p) => path.join(ROOT, ...p);
const read = (p) => fs.readFileSync(rel(p), "utf8");
const site = JSON.parse(read("site.json"));
const SITE = site.url.replace(/\/$/, "");
const check = process.argv.includes("--check");

// ---------- load tool definitions without a browser ----------
// Libraries only the figure tools need. They are fetched with the tool, not on every page.
const LAZY_LIBS = { plot: "js/lib/plot.js", stats: "js/lib/stats.js", figui: "js/lib/figui.js",
  grid: "js/lib/grid.js", badges: "js/lib/badges.js" };
const lazyLibFiles = new Set(Object.values(LAZY_LIBS));
// units.js holds the unit tables that solutions.js reads as it loads, so it has to be first:
// alphabetical order put it after solutions.js, which then captured undefined and made every
// dilution throw. Load order is a dependency, not a detail — tests/load-order.test.js guards it.
const LIBS_FIRST = ["js/lib/units.js"];
const libFiles = [...LIBS_FIRST, ...fs.readdirSync(rel("js/lib")).filter((f) => f.endsWith(".js")).sort()
  .map((f) => "js/lib/" + f).filter((f) => !LIBS_FIRST.includes(f))];
const coreScripts = ["js/version.js", ...libFiles.filter((f) => !lazyLibFiles.has(f)),
  "js/ui.js", "js/icons.js", "js/ads.js", "js/store.js", "js/tools-manifest.js"]
  .filter((f) => f === "js/tools-manifest.js" || fs.existsSync(rel(f)));
const toolFiles = fs.readdirSync(rel("js/tools")).filter((f) => f.endsWith(".js") && !f.startsWith("_")).sort().map((f) => "js/tools/" + f);

// Scripts and styles are requested at a URL carrying ?v=<buildId>. Without it a browser — or a
// service worker from the previous release — can pair a freshly fetched page with a cached copy of
// the last release's JavaScript. That half-updated state is what shipped a home page listing no tools.
const fingerprinted = ["css/app.css", "js/app.js", ...coreScripts, ...libFiles, ...toolFiles];
const buildHash = crypto.createHash("sha256");
for (const f of fingerprinted) if (f !== "js/tools-manifest.js") buildHash.update(fs.readFileSync(rel(f)));
const buildId = buildHash.digest("hex").slice(0, 10);
const fingerprintSet = new Set(fingerprinted);
const assetUrl = (f) => (fingerprintSet.has(f) ? f + "?v=" + buildId : f);

const sandbox = { console, Node: function () {}, navigator: { platform: "" }, setTimeout, clearTimeout };
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
sandbox.requestAnimationFrame = () => {};
sandbox.document = { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {} }), addEventListener() {} };
vm.createContext(sandbox);
for (const f of [...coreScripts.filter((f) => f !== "js/tools-manifest.js"), ...libFiles.filter((f) => lazyLibFiles.has(f)), ...toolFiles]) {
  try { vm.runInContext(read(f), sandbox, { filename: f }); }
  catch (e) { console.error("Could not load " + f + ": " + e.message); process.exitCode = 1; }
}
const LK = sandbox.LK;
const tools = LK.tools.slice().sort((a, b) => a.title.localeCompare(b.title));
const ids = new Set();
for (const t of tools) {
  for (const k of ["id", "title", "category", "summary"]) if (!t[k]) throw new Error(`Tool in ${t.id || "?"} has no ${k}`);
  if (ids.has(t.id)) throw new Error("Duplicate tool id: " + t.id);
  ids.add(t.id);
}

// Extra text per tool (how it works, FAQ) extracted from the tools: seo/tools.json
const seoText = fs.existsSync(rel("seo/tools.json")) ? JSON.parse(read("seo/tools.json")) : {};

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pageUrl = (t) => (t ? `${SITE}/${t.id}-calculator` : `${SITE}/`);
const scriptTags = (list) => list.map((f) => `  <script src="${assetUrl(f)}"></script>`).join("\n");
// Search Console's ownership tag. It lives in site.json so it survives a rebuild: pasted straight
// into a generated page it would be wiped by the next build, and CI would fail the --check.
// A site answering on more than one hostname is more than one property in Search Console, and
// each issues its own token, so this takes a list as readily as a single string.
const verifyTokens = [].concat(site.googleVerification || []).filter(Boolean);
const verifyTag = verifyTokens
  .map((t) => `  <meta name="google-site-verification" content="${esc(t)}">`)
  .join("\n");

const fingerprintHtml = (html) => html
  .replace('href="css/app.css"', `href="${assetUrl("css/app.css")}"`)
  .replace('src="js/app.js"', `src="${assetUrl("js/app.js")}"`);
const template = read("scripts/page-template.html");

function allToolsList(exceptId) {
  const cats = [];
  for (const t of tools) if (!cats.includes(t.category)) cats.push(t.category);
  return cats.map((c) => `<h3>${esc(c)}</h3>\n<p>` + tools.filter((t) => t.category === c && t.id !== exceptId)
    .map((t) => `<a href="${t.id}-calculator">${esc(t.title)}</a>`).join(" · ") + "</p>").join("\n");
}

function render({ tool, title, description, info, jsonld }) {
  return fingerprintHtml(template
    .replace("{{VERIFY}}\n", verifyTag ? verifyTag + "\n" : "")
    .replace(/{{TITLE}}/g, esc(title))
    .replace(/{{DESCRIPTION}}/g, esc(description))
    .replace(/{{CANONICAL}}/g, pageUrl(tool))
    .replace(/{{SITE}}/g, SITE)
    .replace(/{{ADSENSE}}/g, site.adsenseClient)
    .replace("{{AD_SLOTS}}", JSON.stringify(site.adSlots || {}))
    .replace("{{JSONLD}}", JSON.stringify(jsonld).replace(/</g, "\\u003c"))
    .replace("{{HEAD_EXTRA}}", tool ? `  <script>if(!location.hash)history.replaceState(null,"","#/${tool.id}");</script>` : "")
    .replace("{{TOOL_ID}}", tool ? tool.id : "")
    .replace("{{PAGE_INFO}}", info.split("\n").map((l) => "    " + l).join("\n"))
    .replace("{{CORE_SCRIPTS}}", scriptTags(coreScripts))
    // Tools load on demand (js/app.js). A tool's own page loads it up front so it is ready immediately.
    .replace("{{TOOL_SCRIPTS}}", tool
      ? scriptTags([...(tool.needs || []).map((n) => LAZY_LIBS[n]).filter(Boolean), "js/tools/" + tool.id + ".js"])
      : ""));
}

// ---------- pages ----------
const out = {};
out["js/tools-manifest.js"] = "/* GENERATED by scripts/build-pages.mjs. What the shell needs to list a tool before its code is loaded. */\n" +
  "(function (root) {\n  root.LK = root.LK || {};\n  root.LK.buildId = " + JSON.stringify(buildId) + ";\n  root.LK.toolManifest = " +
  JSON.stringify(tools.map((t) => ({ id: t.id, title: t.title, symbol: t.symbol, category: t.category,
    summary: t.summary, keywords: t.keywords || "", remember: t.remember !== false,
    needs: t.needs && t.needs.length ? t.needs : undefined, src: "js/tools/" + t.id + ".js" })), null, 2).replace(/\n/g, "\n  ") +
  ";\n})(typeof globalThis !== \"undefined\" ? globalThis : this);\n";
out["index.html"] = render({
  tool: null,
  title: "Xook · Free lab calculators and tools for biology and chemistry",
  description: `${tools.length} free, private lab tools: molarity and dilutions, primer Tm, DNA/RNA quantity, qPCR ΔΔCt, cloning, cell seeding, plate layouts, freezer boxes and more. Runs entirely in your browser.`,
  info: '<h1 class="seo-h1">Xook &middot; Free lab calculators and tools for biology and chemistry</h1>\n'
    + read("seo/home.html").trim() + "\n<h2>All tools</h2>\n" + allToolsList(),
  jsonld: { "@context": "https://schema.org", "@type": "WebSite", name: "Xook", url: SITE + "/",
    description: "Free, private calculators and tools for the lab bench." },
});
for (const t of tools) {
  const extra = seoText[t.id] || {};
  // The page's one <h1>, in the HTML rather than drawn by a script, so a crawler that does not run
  // JavaScript still sees what the page is about. The app removes it when it mounts: its own header
  // already carries the title, and two <h1>s on one screen would be one too many.
  const info = [`<h1 class="seo-h1">${extra.h1 || esc(t.title)}</h1>`,
    `<h2>About the ${esc(t.title)} tool</h2>`, `<p>${esc(t.summary)}</p>`];
  // Tools that compute something explain the formula; the organisation tools (boxes, plate layouts,
  // labels) have no formula to show, so they name their own heading instead.
  if (extra.method) info.push(`<h3>${esc(extra.methodTitle || "How it's calculated")}</h3>`, extra.method);
  for (const [q, a] of extra.faq || []) info.push(`<h3>${esc(q)}</h3>`, `<p>${a}</p>`);
  info.push("<p>Runs entirely in your browser: nothing you enter is uploaded. Always double-check values that matter for an experiment.</p>");
  info.push(`<h2>More ${esc(t.category.toLowerCase())} tools</h2>`, "<p>" + tools.filter((x) => x.category === t.category && x.id !== t.id)
    .map((x) => `<a href="${x.id}-calculator">${esc(x.title)}</a>`).join(" · ") + "</p>");
  out[`${t.id}-calculator.html`] = render({
    tool: t,
    title: `${t.title} – free online tool | Xook`,
    description: `${t.summary} Free, no sign-up, runs in your browser.`.slice(0, 300),
    info: info.join("\n"),
    jsonld: [
      { "@context": "https://schema.org", "@type": "WebApplication", name: t.title + " (Xook)", url: pageUrl(t),
        description: t.summary, applicationCategory: "UtilitiesApplication", operatingSystem: "Web Browser",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, isPartOf: { "@type": "WebSite", name: "Xook", url: SITE + "/" } },
      // The questions on the page, marked up as questions. Google has limited FAQ rich results to a
      // few kinds of site, so this is unlikely to change how the result looks; it costs nothing and
      // it states plainly what the page holds.
      ...(extra.faq && extra.faq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: extra.faq.map(([q, a]) => ({ "@type": "Question", name: q,
          acceptedAnswer: { "@type": "Answer", text: a } })) }] : []),
    ],
  });
}

// ---------- static pages (about, privacy) ----------
const staticTemplate = read("scripts/static-template.html");
const STATIC = {
  "about.html": { title: "About Xook – free, private lab tools", source: "about.html",
    description: "Why Xook exists, how it is built and tested, how to use it offline, and how to suggest a tool." },
  "privacy.html": { title: "Privacy – Xook", source: "privacy.html",
    description: "What Xook stores on your device, what never leaves your computer, and how the advertising on the site works." },
};
for (const [file, meta] of Object.entries(STATIC)) {
  out[file] = fingerprintHtml(staticTemplate
    .replace("{{VERIFY}}\n", verifyTag ? verifyTag + "\n" : "")
    .replace(/{{TITLE}}/g, esc(meta.title))
    .replace(/{{DESCRIPTION}}/g, esc(meta.description))
    .replace(/{{CANONICAL}}/g, `${SITE}/${file.replace(/\.html$/, "")}`)
    .replace(/{{SOURCE}}/g, meta.source)
    .replace("{{CONTENT}}", read("seo/" + meta.source).trim().split("\n").map((l) => "      " + l).join("\n")));
}

const urls = [`${SITE}/`, ...tools.map(pageUrl), `${SITE}/about`, `${SITE}/privacy`];
out["sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n") + "\n</urlset>\n";
out["robots.txt"] = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;
out["manifest.webmanifest"] = JSON.stringify({
  name: "Xook – lab tools", short_name: "Xook", description: "Free, private calculators and tools for the lab bench.",
  start_url: "./", scope: "./", display: "standalone", background_color: "#f5f5f7", theme_color: "#0a66ff",
  icons: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
}, null, 2) + "\n";

// Offline cache: the app shell plus every script; the cache name changes whenever any of them changes.
const assets = ["./", "index.html", ...Object.keys(out).filter((f) => f.endsWith("-calculator.html")), "css/app.css", "favicon.svg", "manifest.webmanifest", "icons/icon-192.png",
  ...coreScripts, ...libFiles.filter((f) => lazyLibFiles.has(f)), ...toolFiles, ...fs.readdirSync(rel("js")).filter((f) => f.startsWith("vendor")).flatMap((d) =>
    fs.statSync(rel("js", d)).isDirectory() ? fs.readdirSync(rel("js", d)).map((f) => `js/${d}/${f}`) : []), "js/app.js"]
  .map(assetUrl);
const hash = crypto.createHash("sha256");
for (const a of assets) {
  if (a === "./") continue;
  const f = a.split("?")[0];
  hash.update(out[f] !== undefined ? out[f] : fs.readFileSync(rel(f)));
}
const version = hash.digest("hex").slice(0, 12);
out["sw.js"] = read("scripts/sw-template.js").replace("__VERSION__", version).replace("__ASSETS__", JSON.stringify(assets, null, 2));

// ---------- write or check ----------
let stale = [];
for (const [f, content] of Object.entries(out)) {
  const p = rel(f);
  const old = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  if (old === content) continue;
  if (check) stale.push(f); else fs.writeFileSync(p, content);
}
// Remove pages of tools that no longer exist
for (const f of fs.readdirSync(ROOT).filter((f) => f.endsWith("-calculator.html"))) {
  if (!out[f]) { if (check) stale.push(f + " (obsolete)"); else fs.unlinkSync(rel(f)); }
}
if (check && stale.length) { console.error("Generated files are out of date: " + stale.join(", ") + "\nRun: node scripts/build-pages.mjs"); process.exit(1); }
console.log(`${check ? "Checked" : "Built"} ${tools.length} tool pages, index, sitemap (${urls.length} URLs), manifest and sw.js (cache ${version}).`);
