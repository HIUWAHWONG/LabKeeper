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
const coreScripts = ["js/version.js", ...fs.readdirSync(rel("js/lib")).filter((f) => f.endsWith(".js")).sort().map((f) => "js/lib/" + f), "js/ui.js", "js/icons.js", "js/ads.js", "js/store.js"]
  .filter((f) => fs.existsSync(rel(f)));
const toolFiles = fs.readdirSync(rel("js/tools")).filter((f) => f.endsWith(".js") && !f.startsWith("_")).sort().map((f) => "js/tools/" + f);

const sandbox = { console, Node: function () {}, navigator: { platform: "" }, setTimeout, clearTimeout };
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
sandbox.requestAnimationFrame = () => {};
sandbox.document = { createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {} }), addEventListener() {} };
vm.createContext(sandbox);
for (const f of [...coreScripts, ...toolFiles]) {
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
const scriptTags = (list) => list.map((f) => `  <script src="${f}"></script>`).join("\n");
const template = read("scripts/page-template.html");

function allToolsList(exceptId) {
  const cats = [];
  for (const t of tools) if (!cats.includes(t.category)) cats.push(t.category);
  return cats.map((c) => `<h3>${esc(c)}</h3>\n<p>` + tools.filter((t) => t.category === c && t.id !== exceptId)
    .map((t) => `<a href="${t.id}-calculator">${esc(t.title)}</a>`).join(" · ") + "</p>").join("\n");
}

function render({ tool, title, description, info, jsonld }) {
  return template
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
    .replace("{{TOOL_SCRIPTS}}", scriptTags(toolFiles));
}

// ---------- pages ----------
const out = {};
out["index.html"] = render({
  tool: null,
  title: "LabKeeper · Free lab calculators and tools for biology and chemistry",
  description: `${tools.length} free, private lab tools: molarity and dilutions, primer Tm, DNA/RNA quantity, qPCR ΔΔCt, cloning, cell seeding, plate layouts, freezer boxes and more. Runs entirely in your browser.`,
  info: read("seo/home.html").trim() + "\n<h2>All tools</h2>\n" + allToolsList(),
  jsonld: { "@context": "https://schema.org", "@type": "WebSite", name: "LabKeeper", url: SITE + "/",
    description: "Free, private calculators and tools for the lab bench." },
});
for (const t of tools) {
  const extra = seoText[t.id] || {};
  const info = [`<h2>About the ${esc(t.title)} tool</h2>`, `<p>${esc(t.summary)}</p>`];
  if (extra.method) info.push("<h3>How it's calculated</h3>", extra.method);
  for (const [q, a] of extra.faq || []) info.push(`<h3>${esc(q)}</h3>`, `<p>${a}</p>`);
  info.push("<p>Runs entirely in your browser: nothing you enter is uploaded. Always double-check values that matter for an experiment.</p>");
  info.push(`<h2>More ${esc(t.category.toLowerCase())} tools</h2>`, "<p>" + tools.filter((x) => x.category === t.category && x.id !== t.id)
    .map((x) => `<a href="${x.id}-calculator">${esc(x.title)}</a>`).join(" · ") + "</p>");
  out[`${t.id}-calculator.html`] = render({
    tool: t,
    title: `${t.title} – free online tool | LabKeeper`,
    description: `${t.summary} Free, no sign-up, runs in your browser.`.slice(0, 300),
    info: info.join("\n"),
    jsonld: { "@context": "https://schema.org", "@type": "WebApplication", name: t.title + " (LabKeeper)", url: pageUrl(t),
      description: t.summary, applicationCategory: "UtilitiesApplication", operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, isPartOf: { "@type": "WebSite", name: "LabKeeper", url: SITE + "/" } },
  });
}

const urls = [`${SITE}/`, ...tools.map(pageUrl), `${SITE}/about`, `${SITE}/privacy`];
out["sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n") + "\n</urlset>\n";
out["robots.txt"] = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;
out["manifest.webmanifest"] = JSON.stringify({
  name: "LabKeeper – lab tools", short_name: "LabKeeper", description: "Free, private calculators and tools for the lab bench.",
  start_url: "./", scope: "./", display: "standalone", background_color: "#f5f5f7", theme_color: "#0a66ff",
  icons: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
}, null, 2) + "\n";

// Offline cache: the app shell plus every script; the cache name changes whenever any of them changes.
const assets = ["./", "index.html", ...Object.keys(out).filter((f) => f.endsWith("-calculator.html")), "css/app.css", "favicon.svg", "manifest.webmanifest", "icons/icon-192.png",
  ...coreScripts, ...toolFiles, ...fs.readdirSync(rel("js")).filter((f) => f.startsWith("vendor")).flatMap((d) =>
    fs.statSync(rel("js", d)).isDirectory() ? fs.readdirSync(rel("js", d)).map((f) => `js/${d}/${f}`) : []), "js/app.js"];
const hash = crypto.createHash("sha256");
for (const a of assets) {
  if (a === "./") continue;
  hash.update(out[a] !== undefined ? out[a] : fs.readFileSync(rel(a)));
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
