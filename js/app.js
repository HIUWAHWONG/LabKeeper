/* LabKeeper - app shell: navigation, search and routing. Tools register themselves in js/tools/. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const CATEGORY_ORDER = ["Solutions", "Molecular biology", "Cell culture", "Equipment"];
  const CATEGORY_CLASS = { "Solutions": "cat-sol", "Molecular biology": "cat-mol", "Cell culture": "cat-cell", "Equipment": "cat-eq" };
  const REPO = "https://github.com/HIUWAHWONG/LabKeeper";

  const tools = LK.tools.slice();
  const categories = () => {
    const extra = Array.from(new Set(tools.map((t) => t.category))).filter((c) => !CATEGORY_ORDER.includes(c));
    return CATEGORY_ORDER.concat(extra).filter((c) => tools.some((t) => t.category === c));
  };
  const catClass = (c) => CATEGORY_CLASS[c] || "cat-other";

  function matches(tool, q) {
    if (!q) return true;
    const hay = (tool.title + " " + tool.summary + " " + tool.category + " " + (tool.keywords || "")).toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) >= 0);
  }

  const tile = (t) => h("span", { class: "tile " + catClass(t.category), "aria-hidden": "true" }, t.symbol || t.title.slice(0, 2));

  // ---------- sidebar ----------
  const search = h("input", { type: "search", id: "search", placeholder: "Search tools  ( / )", autocomplete: "off", "aria-label": "Search tools" });
  const clear = h("button", { type: "button", class: "search-clear", "aria-label": "Clear search", title: "Clear" }, "×");
  const nav = h("nav", { class: "nav", "aria-label": "Tools" });
  const sidebar = h("aside", { class: "sidebar", id: "sidebar" },
    h("a", { class: "brand", href: "#/" },
      h("span", { class: "brand-mark", "aria-hidden": "true", html: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 3h6M10 3v6.2L4.6 18.4A1.8 1.8 0 0 0 6.2 21h11.6a1.8 1.8 0 0 0 1.6-2.6L14 9.2V3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 15h9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' }),
      h("span", null, h("span", { class: "brand-name" }, "LabKeeper"), h("span", { class: "brand-sub" }, "Lab tools"))),
    h("div", { class: "search-box" }, search, clear),
    nav,
    h("div", { class: "sidebar-foot" },
      h("a", { href: REPO + "/issues/new?template=tool_request.md", target: "_blank", rel: "noopener" }, "Suggest a tool"),
      h("a", { href: REPO, target: "_blank", rel: "noopener" }, "GitHub"),
      h("span", { class: "version" }, "v" + LK.version)));

  function renderNav() {
    const q = search.value.trim();
    clear.classList.toggle("is-visible", q.length > 0);
    nav.innerHTML = "";
    let any = false;
    for (const c of categories()) {
      const items = tools.filter((t) => t.category === c && matches(t, q));
      if (!items.length) continue;
      any = true;
      nav.appendChild(h("div", { class: "nav-group" }, h("div", { class: "nav-title" }, c),
        items.map((t) => h("a", { href: "#/" + t.id, class: "nav-item" + (current === t.id ? " is-active" : ""), "aria-current": current === t.id ? "page" : null },
          tile(t), h("span", null, t.title)))));
    }
    if (!any) nav.appendChild(h("p", { class: "muted nav-empty" }, "No tool matches “" + q + "”."));
  }

  // ---------- pages ----------
  const main = h("main", { class: "main", id: "main", tabindex: "-1" });
  let current = null;

  function homePage() {
    const q = search.value.trim();
    const groups = categories().map((c) => {
      const items = tools.filter((t) => t.category === c && matches(t, q));
      if (!items.length) return null;
      return h("section", { class: "home-group" }, h("h2", { class: "group-title" }, c),
        h("div", { class: "cards" }, items.map((t) => h("a", { class: "tool-card", href: "#/" + t.id },
          tile(t), h("span", { class: "tool-card-text" }, h("span", { class: "tool-card-title" }, t.title), h("span", { class: "tool-card-sum" }, t.summary))))));
    }).filter(Boolean);
    return h("div", { class: "page home" },
      h("header", { class: "hero" },
        h("h1", null, "Everyday calculations for the lab bench."),
        h("p", { class: "lead" }, "Free, open-source tools that run entirely in your browser. Nothing you type leaves your computer.")),
      groups.length ? groups : h("p", { class: "muted" }, "No tool matches “" + q + "”."));
  }

  function toolPage(t) {
    const body = h("div", { class: "tool-body" });
    const page = h("div", { class: "page tool" },
      h("a", { class: "back", href: "#/" }, "← All tools"),
      h("header", { class: "tool-head" }, tile(t), h("div", null, h("h1", null, t.title), h("p", { class: "lead" }, t.summary))),
      body);
    try { t.render(body); } catch (e) { body.appendChild(h("p", { class: "error" }, "This tool failed to load: " + e.message)); }
    return page;
  }

  function route() {
    const id = decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
    const t = tools.find((x) => x.id === id);
    current = t ? t.id : null;
    main.innerHTML = "";
    main.appendChild(t ? toolPage(t) : homePage());
    document.title = t ? t.title + " · LabKeeper" : "LabKeeper · Lab tools";
    document.body.classList.remove("nav-open");
    renderNav();
    if (t) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  }

  // ---------- events ----------
  search.addEventListener("input", () => { renderNav(); if (!current) route(); });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { const first = tools.find((t) => matches(t, search.value.trim())); if (first) location.hash = "#/" + first.id; }
    if (e.key === "Escape") { search.value = ""; renderNav(); if (!current) route(); }
  });
  clear.addEventListener("click", () => { search.value = ""; search.focus(); renderNav(); if (!current) route(); });
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
    if (e.key === "/" && !typing) { e.preventDefault(); search.focus(); }
  });
  window.addEventListener("hashchange", route);

  const menuBtn = h("button", { type: "button", class: "menu-btn", "aria-label": "Show tools", "aria-controls": "sidebar" }, h("span"), h("span"), h("span"));
  menuBtn.addEventListener("click", () => document.body.classList.toggle("nav-open"));
  const topbar = h("header", { class: "topbar" }, menuBtn, h("a", { class: "brand-name", href: "#/" }, "LabKeeper"));

  document.getElementById("app").append(topbar, sidebar, main);
  route();
})(window.LK);
