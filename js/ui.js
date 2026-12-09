/* Xook - small UI toolkit shared by all tools (no dependencies). */
  function benchAlerts(checks) {
    const list = (checks || []).filter(Boolean);
    if (!list.length) return null;
    return h("div", { class: "bench-alerts", role: "status" }, list.map((item) => {
      const isErr = typeof item === "object" && item.level === "err";
      const text = typeof item === "object" ? item.text : String(item);
      return h("div", { class: "bench-alert" + (isErr ? " is-err" : "") },
        h("span", { class: "bench-alert-dot", "aria-hidden": "true" }, "!"),
        h("span", null, text));
    }));
  }

  function formulaBar(formula) {
    if (!formula) return null;
    const btn = h("button", { type: "button", class: "formula-copy", title: "Copy formula for lab notebook" }, "Copy");
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(formula); } catch (_) {}
      btn.textContent = "Copied"; btn.classList.add("ok");
      setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("ok"); }, 1400);
    });
    return h("div", { class: "formula-bar" },
      h("code", { class: "formula-text" }, formula), btn);
  }

(function (root) {
  "use strict";
  const LK = (root.LK = root.LK || {});
  const U = LK.units;

  /** h("div", {class: "x", onclick: fn}, child, "text", [children]) */
  function h(tag, attrs) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      // value / checked must be set as properties: an attribute does nothing on a textarea
      else if (k === "value" && (tag === "textarea" || tag === "input" || tag === "select")) el.value = v;
      else if (k === "checked" || k === "selected" || k === "disabled") { el[k] = v !== false && v !== null; if (v) el.setAttribute(k, ""); }
      else el.setAttribute(k, v === true ? "" : v);
    }
    const add = (c) => {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    for (let i = 2; i < arguments.length; i++) add(arguments[i]);
    return el;
  }

  let uid = 0;
  /** Number input with an optional unit menu. Returns {el, input, unit, value(), base()}. */
  function numberField({ label, value, placeholder, units, unit, hint, onChange }) {
    const id = "f" + ++uid;
    const input = h("input", { id, type: "text", inputmode: "decimal", autocomplete: "off", spellcheck: "false",
      placeholder: placeholder || "", value: value === undefined || value === null ? "" : String(value) });
    let select = null, tag = null;
    const single = units && Object.keys(units).length === 1 ? Object.keys(units)[0] : null;
    if (single) tag = h("span", { class: "unit-tag" }, single);
    else if (units) {
      select = h("select", { "aria-label": label + " unit" }, Object.keys(units).map((u) => h("option", { value: u }, u)));
      if (unit) select.value = unit;
    }
    const el = h("div", { class: "field" },
      h("label", { for: id }, label),
      h("div", { class: "input-group" + (select || tag ? " has-unit" : "") }, input, select || tag),
      hint ? h("div", { class: "hint" }, hint) : null);
    const fire = () => onChange && onChange();
    input.addEventListener("input", fire);
    if (select) select.addEventListener("change", fire);
    return {
      el, input, select,
      raw: () => input.value,
      value: () => U.num(input.value),
      unit: () => (select ? select.value : single),
      /** Value in base units of `units` (NaN when empty). */
      base: () => { const v = U.num(input.value); return isNaN(v) ? NaN : v * units[select ? select.value : single]; },
      set: (v) => { input.value = v; },
    };
  }

  function selectField({ label, options, value, hint, onChange }) {
    const id = "f" + ++uid;
    const select = h("select", { id }, options.map((o) => h("option", { value: o.value }, o.label)));
    if (value !== undefined) select.value = value;
    if (onChange) select.addEventListener("change", onChange);
    return { el: h("div", { class: "field" }, h("label", { for: id }, label), select, hint ? h("div", { class: "hint" }, hint) : null),
      select, value: () => select.value };
  }

  /** Segmented control (radio buttons styled as a pill). */
  function segmented({ label, options, value, onChange }) {
    const name = "s" + ++uid;
    const wrap = h("div", { class: "segmented", role: "radiogroup", "aria-label": label });
    options.forEach((o) => {
      const id = name + o.value;
      const input = h("input", { type: "radio", name, id, value: o.value, checked: o.value === value });
      input.addEventListener("change", () => onChange && onChange(o.value));
      wrap.appendChild(input);
      wrap.appendChild(h("label", { for: id }, o.label));
    });
    return { el: h("div", { class: "field" }, label ? h("span", { class: "field-label" }, label) : null, wrap),
      value: () => (wrap.querySelector("input:checked") || {}).value };
  }

  function textArea({ label, value, placeholder, rows, onChange }) {
    const id = "f" + ++uid;
    const ta = h("textarea", { id, rows: rows || 4, spellcheck: "false", placeholder: placeholder || "" });
    ta.value = value || "";
    if (onChange) ta.addEventListener("input", onChange);
    return { el: h("div", { class: "field" }, h("label", { for: id }, label), ta), input: ta, value: () => ta.value };
  }

  /** Standard tool layout: inputs card + result card + "How it's calculated" notes. */
  function layout(rootEl, { inputs, method }) {
    const result = h("div", { class: "result", "aria-live": "polite" });
    rootEl.appendChild(h("div", { class: "tool-grid" },
      h("section", { class: "card inputs" }, h("h2", { class: "card-title" }, "Inputs"), inputs),
      h("section", { class: "card result-card" }, h("h2", { class: "card-title" }, "Result"), result)));
    if (method) {
      rootEl.appendChild(h("details", { class: "card method" }, h("summary", null, "How it's calculated"),
        h("div", { class: "method-body", html: method })));
    }
    return result;
  }

  /** Render a result: {primary: {label, value}, rows: [[label, value]], table, note, error}. */
  function showResult(el, r) {
    el.innerHTML = "";
    if (!r || r.empty) {
      el.appendChild(h("p", { class: "muted" }, (r && r.empty) || "Fill in the inputs to see the result."));
      return;
    }
    if (r.error) { el.appendChild(h("p", { class: "error", role: "alert" }, r.error)); return; }
    const lines = [];
    if (r.primary) {
      el.appendChild(h("div", { class: "primary" }, h("div", { class: "primary-label" }, r.primary.label),
        h("div", { class: "primary-value" }, r.primary.value)));
      lines.push(r.primary.label + ": " + r.primary.value);
    }
    if (r.rows && r.rows.length) {
      el.appendChild(h("dl", { class: "rows" }, r.rows.map(([k, v]) => [h("dt", null, k), h("dd", null, v)])));
      r.rows.forEach(([k, v]) => lines.push(k + ": " + (v instanceof Node ? v.textContent : v)));
    }
    if (r.table) {
      el.appendChild(h("div", { class: "table-wrap" }, h("table", null,
        h("thead", null, h("tr", null, r.table.head.map((c) => h("th", null, c)))),
        h("tbody", null, r.table.rows.map((row) => h("tr", null, row.map((c) => h("td", null, c))))))));
      // A head or body cell may be an element (a unit that must keep its own case, say), and
      // joining those straight into the copied text would paste "[object HTMLSpanElement]".
      const cell = (c) => (c instanceof Node ? c.textContent : c);
      lines.push(r.table.head.map(cell).join("\t"));
      r.table.rows.forEach((row) => lines.push(row.map(cell).join("\t")));
    }
    if (r.steps) el.appendChild(h("ol", { class: "steps" }, r.steps.map((s) => h("li", null, s))));
    const aEl = benchAlerts(r.alerts); if (aEl) el.appendChild(aEl);
    const fEl = formulaBar(r.formula); if (fEl) { el.appendChild(fEl); lines.push("Formula: " + r.formula); }
    if (r.note) el.appendChild(h("p", { class: "note" }, r.note));    
    el.appendChild(copyButton(() => lines.concat(r.steps || []).join("\n")));
  }

  function copyButton(getText) {
    const b = h("button", { type: "button", class: "btn-copy" }, "Copy result");
    b.addEventListener("click", async () => {
      const text = getText();
      try { await navigator.clipboard.writeText(text); }
      catch (e) { const t = h("textarea", null); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (_) {} t.remove(); }
      b.textContent = "Copied"; b.classList.add("ok");
      setTimeout(() => { b.textContent = "Copy result"; b.classList.remove("ok"); }, 1400);
    });
    return b;
  }

  /** Run fn(); show its result, or its error message. */
  function compute(resultEl, fn) {
    try { showResult(resultEl, fn()); } catch (e) { showResult(resultEl, { error: e.message }); }
  }

  /**
   * The colours a tool needs when it draws into a canvas or builds an SVG by hand, read from the
   * stylesheet at the moment of drawing so the figure follows the theme instead of freezing one.
   *
   * `page` is deliberately white in both themes: a figure that will be exported, pasted into a
   * protocol or printed is a figure on paper, and a dark one would arrive as a black rectangle.
   * Everything drawn on it is therefore the light-theme ink whatever the screen is set to.
   */
  function theme() {
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fallback) => (cs.getPropertyValue(name) || "").trim() || fallback;
    return {
      page: "#fff",
      ink: "#1d1d1f", muted: "#6e6e73", line: "#d2d2d7", faint: "#e8e8ed",
      accent: v("--sol", "#0a66ff"),
      good: v("--cell", "#1f9d63"),
      warn: v("--eq", "#e07a10"),
      bad: "#d12f2f",
      series: [v("--sol", "#0a66ff"), v("--lab", "#e05a2b"), v("--cell", "#1f9d63"),
        v("--clone", "#7a3ff2"), v("--data", "#0e8fa8"), v("--seq", "#c2378f"), v("--mol", "#5b4bdb")],
    };
  }

  LK.ui = { theme, h, numberField, selectField, segmented, textArea, layout, showResult, compute, copyButton };
  LK.tools = LK.tools || [];
  // app.js replaces this once the shell is running (it also resolves anything waiting on the file).
  LK.registerTool = (def) => LK.tools.push(def);
})(typeof globalThis !== "undefined" ? globalThis : this);
