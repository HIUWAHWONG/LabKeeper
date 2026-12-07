/* Freezer and liquid nitrogen box maps: what is in every position, and where a sample is. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;
  const L = LK.labdata, D = LK.data;

  LK.registerTool({
    id: "boxes", title: "Freezer box map", symbol: "Bx", category: "Lab management",
    remember: false,
    summary: "Map what is in every position of your freezer and nitrogen boxes, and find a vial fast.",
    keywords: "freezer box map cryobox liquid nitrogen vial position storage -80 rack tank inventory find sample",
    render(root) {
      const store = LK.store("boxes", { boxes: [newBox("Box 1")] });
      const st = store.data;
      if (!st.boxes || !st.boxes.length) st.boxes = [newBox("Box 1")];
      let active = 0, selected = null;

      function newBox(name) { return { name, location: "", format: "9x9", numbering: "letter", vials: {} }; }
      const box = () => st.boxes[Math.min(active, st.boxes.length - 1)];

      // ---- search across every box ----
      const search = h("input", { type: "search", placeholder: "Find a vial in any box (name, owner, date)", "aria-label": "Find a vial" });
      const searchClear = h("button", { type: "button", class: "search-clear", "aria-label": "Clear", title: "Clear" }, "×");
      const results = h("div", { class: "box-results" });
      search.addEventListener("input", runSearch);
      searchClear.addEventListener("click", () => { search.value = ""; runSearch(); });
      function runSearch() {
        const q = search.value.trim();
        searchClear.classList.toggle("is-visible", q.length > 0);
        results.innerHTML = "";
        if (!q) return;
        const hits = L.findVials(st.boxes, q);
        if (!hits.length) { results.appendChild(h("p", { class: "muted" }, "Nothing matches “" + q + "”.")); return; }
        results.appendChild(h("p", { class: "muted" }, hits.length + " found"));
        for (const hit of hits.slice(0, 40)) {
          const b = h("button", { type: "button", class: "box-hit" },
            h("strong", null, hit.vial.name || "(no name)"),
            h("span", null, hit.box.name + (hit.box.location ? " · " + hit.box.location : "") + " · " + hit.pos),
            hit.vial.owner ? h("span", { class: "mini" }, hit.vial.owner) : null);
          b.addEventListener("click", () => {
            active = st.boxes.indexOf(hit.box); selected = hit.pos;
            search.value = ""; runSearch(); render();
            grid.scrollIntoView({ block: "nearest", behavior: "smooth" });
          });
          results.appendChild(b);
        }
      }

      // ---- box tabs and grid ----
      const tabs = h("div", { class: "box-tabs", role: "tablist" });
      const grid = h("div", { class: "box-grid-wrap" });
      const detail = h("div", { class: "box-detail" });
      const meta = h("div", { class: "box-meta" });

      function render() {
        // tabs
        tabs.innerHTML = "";
        st.boxes.forEach((b, i) => {
          const t = h("button", { type: "button", class: "box-tab" + (i === active ? " is-active" : ""), role: "tab", "aria-selected": i === active ? "true" : "false" },
            b.name || "Box " + (i + 1), h("span", { class: "mini" }, L.boxGrid(b).used + ""));
          t.addEventListener("click", () => { active = i; selected = null; render(); });
          tabs.appendChild(t);
        });
        const add = h("button", { type: "button", class: "box-tab add", title: "Add a box" }, "+");
        add.addEventListener("click", () => { st.boxes.push(newBox("Box " + (st.boxes.length + 1))); active = st.boxes.length - 1; selected = null; store.touch(); render(); });
        tabs.appendChild(add);

        // meta
        const b = box();
        meta.innerHTML = "";
        const nameIn = h("input", { type: "text", value: b.name, placeholder: "Box name", "aria-label": "Box name" });
        const locIn = h("input", { type: "text", value: b.location, placeholder: "Where it lives (e.g. −80 #2, rack 3)", "aria-label": "Location" });
        const fmtSel = h("select", { "aria-label": "Box format" }, Object.keys(L.BOX_FORMATS).map((k) => h("option", { value: k, selected: k === b.format ? "" : null }, k)));
        const numSel = h("select", { "aria-label": "Numbering" },
          h("option", { value: "letter", selected: b.numbering === "letter" ? "" : null }, "A1 … I9"),
          h("option", { value: "number", selected: b.numbering === "number" ? "" : null }, "1 … 81"));
        nameIn.addEventListener("input", () => { b.name = nameIn.value; store.touch(); tabs.children[active].firstChild.textContent = b.name; });
        locIn.addEventListener("input", () => { b.location = locIn.value; store.touch(); });
        fmtSel.addEventListener("change", () => { b.format = fmtSel.value; selected = null; store.touch(); render(); });
        numSel.addEventListener("change", () => {
          const old = L.boxGrid(b);
          const moved = {};
          old.grid.flat().forEach((cell) => { if (cell.vial) moved[L.posName(cell.r, cell.c, old.cols, numSel.value)] = cell.vial; });
          b.numbering = numSel.value; b.vials = moved; selected = null; store.touch(); render();
        });
        const del = h("button", { type: "button", class: "btn btn-danger", onclick: () => {
          if (st.boxes.length === 1) { LK.toast("Keep at least one box"); return; }
          if (!confirm(`Delete ${b.name} and its ${L.boxGrid(b).used} vials?`)) return;
          st.boxes.splice(active, 1); active = 0; selected = null; store.touch(); render();
        } }, "Delete box");
        meta.append(nameIn, locIn, fmtSel, numSel, del);

        // grid
        const g = L.boxGrid(b);
        grid.innerHTML = "";
        const table = h("div", { class: "box-plate", style: `--cols:${g.cols}` });
        for (const row of g.grid) for (const cell of row) {
          const btn = h("button", { type: "button", class: "bx" + (cell.vial ? " is-full" : "") + (selected === cell.name ? " is-sel" : ""),
            title: cell.name + (cell.vial ? " · " + cell.vial.name : " · empty"), "aria-label": cell.name + (cell.vial ? ", " + cell.vial.name : ", empty") },
            h("span", { class: "bx-pos" }, cell.name), h("span", { class: "bx-name" }, cell.vial ? cell.vial.name : ""));
          btn.addEventListener("click", () => { selected = cell.name; render(); });
          table.appendChild(btn);
        }
        grid.appendChild(table);
        grid.appendChild(h("p", { class: "muted mini" }, `${g.used} of ${g.total} positions used · next free: ${L.nextFree(b) || "box is full"}`));

        // detail panel for the selected position
        detail.innerHTML = "";
        if (!selected) { detail.appendChild(h("p", { class: "muted" }, "Select a position to record what is in it.")); return; }
        const v = b.vials[selected] || { name: "", detail: "", owner: "", date: new Date().toISOString().slice(0, 10) };
        const f = (label, key, type, placeholder) => {
          const inp = h("input", { type: type || "text", value: v[key] || "", placeholder: placeholder || "", "aria-label": label });
          inp.addEventListener("input", () => { v[key] = inp.value; });
          return h("div", { class: "field" }, h("label", null, label), inp);
        };
        const fields = [f("Sample", "name", "text", "e.g. HEK293T-GFP p12"), f("Details", "detail", "text", "passage, clone, concentration"),
          f("Owner", "owner", "text", "initials"), f("Frozen on", "date", "date")];
        detail.append(
          h("div", { class: "detail-head" }, h("strong", null, "Position " + selected), h("span", { class: "mini" }, b.name)),
          ...fields,
          h("div", { class: "row-inline" },
            h("button", { type: "button", class: "btn btn-primary", onclick: () => { b.vials[selected] = v; store.touch(); LK.toast("Saved to " + selected); render(); } }, "Save vial"),
            b.vials[selected] ? h("button", { type: "button", class: "btn btn-danger", onclick: () => { delete b.vials[selected]; store.touch(); render(); } }, "Empty it") : null));
      }

      function exportCSV() {
        const rows = [];
        for (const b of st.boxes) {
          const g = L.boxGrid(b);
          for (const cell of g.grid.flat()) if (cell.vial)
            rows.push([b.name, b.location, cell.name, cell.vial.name, cell.vial.detail, cell.vial.owner, cell.vial.date]);
        }
        if (!rows.length) { LK.toast("No vials recorded yet"); return; }
        D.download("freezer_boxes.csv", D.toCSV(["Box", "Location", "Position", "Sample", "Details", "Owner", "Frozen on"], rows));
      }
      function printSheet() {
        const w = window.open("", "_blank");
        if (!w) { LK.toast("Allow pop-ups to print the box sheet"); return; }
        const esc = (s) => String(s || "").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]));
        const body = st.boxes.map((b) => {
          const g = L.boxGrid(b);
          const rows = g.grid.map((row) => "<tr>" + row.map((c) => `<td><b>${esc(c.name)}</b><br>${esc(c.vial ? c.vial.name : "")}<br><i>${esc(c.vial ? c.vial.owner : "")}</i></td>`).join("") + "</tr>").join("");
          return `<h2>${esc(b.name)}<small>${esc(b.location)} · ${g.used}/${g.total}</small></h2><table>${rows}</table>`;
        }).join("");
        w.document.write(`<!doctype html><title>Box sheets</title><style>
          body{font:12px -apple-system,Segoe UI,Roboto,sans-serif;margin:14mm}
          h2{font-size:15px;margin:0 0 6px;display:flex;justify-content:space-between;align-items:baseline}
          h2 small{font-weight:400;color:#666}
          table{border-collapse:collapse;width:100%;page-break-after:always;table-layout:fixed}
          td{border:1px solid #bbb;padding:3px;height:52px;vertical-align:top;font-size:9px;overflow:hidden;word-break:break-word}
          td b{font-size:8px;color:#888} td i{color:#888}
        </style>${body}<script>onload=()=>print()<\/script>`);
        w.document.close();
      }

      root.appendChild(D.dataBar(store, {}));
      root.appendChild(h("div", { class: "card" },
        h("div", { class: "search-box wide" }, search, searchClear), results));
      root.appendChild(h("div", { class: "card box-card" }, tabs, meta,
        h("div", { class: "box-layout" }, grid, h("aside", { class: "box-side" }, detail)),
        h("div", { class: "row-inline end" },
          h("button", { type: "button", class: "btn", onclick: exportCSV }, "Export CSV"),
          h("button", { type: "button", class: "btn", onclick: printSheet }, "Print box sheets"))));
      root.appendChild(h("details", { class: "card method" }, h("summary", null, "How to use it"),
        h("div", { class: "method-body", html:
          "<p>Add a box for every physical box in your freezer or nitrogen tank, give it the place it lives, and click a position to record what is in it. " +
          "The search box looks through every box at once, so you can find a sample without opening the freezer.</p>" +
          "<p><b>Print box sheets</b> gives one page per box to tape to the lid or keep in a folder. <b>Export CSV</b> gives the whole collection as a spreadsheet.</p>" +
          "<p>Everything stays on your computer. Use <b>Save</b> to keep the records in a file: put that file on a shared drive and the whole lab can open the same map.</p>" })));
      render();
    },
  });
})(window.LK);
