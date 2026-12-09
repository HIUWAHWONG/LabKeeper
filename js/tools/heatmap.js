/* Client-side Gene Expression Heatmap Generator (Z-score normalized). */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function demoHeatmapCSV() {
    const samples = ["Ctrl_1", "Ctrl_2", "Ctrl_3", "Treat_1", "Treat_2", "Treat_3"];
    const genes = [
      ["VEGFA", 12, 14, 11, 88, 95, 91], ["MMP9", 8, 9, 10, 72, 68, 75],
      ["IL6", 15, 13, 16, 110, 102, 118], ["MYC", 22, 25, 20, 96, 89, 94],
      ["HIF1A", 18, 17, 19, 84, 79, 88], ["STAT3", 30, 28, 32, 120, 115, 125],
      ["TP53", 95, 92, 98, 18, 21, 16], ["PTEN", 88, 84, 90, 22, 19, 25],
      ["CDKN1A", 76, 80, 74, 14, 16, 12], ["BAX", 82, 79, 85, 20, 24, 18],
      ["BRCA1", 68, 72, 65, 15, 18, 14], ["FOXO3", 91, 87, 94, 25, 22, 28]
    ];
    return ["Gene," + samples.join(","), ...genes.map(g => g.join(","))].join("\n");
  }

  LK.registerTool({
    id: "heatmap",
    needs: ["grid"],
    title: "Expression heatmap",
    symbol: "Hm",
    category: "Data & plots",
    summary: "Generate row-scaled Z-score expression heatmaps from CSV/TSV matrices locally in your browser.",
    keywords: "heatmap z-score gene expression rna-seq clustering visualization png",
    render(root) {
      let headers = [], rows = [];
      const css = h("style", {}, `
        .hm-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .hm-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .hm-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .hm-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:150px}
        .hm-f label{font-size:.8rem;font-weight:600;opacity:.85}
        .hm-in,.hm-ta{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.88rem}
        .hm-ta{width:100%;min-height:90px;font-family:monospace;font-size:.78rem;box-sizing:border-box}
        .hm-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .hm-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .hm-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
      `);

      const fileIn = h("input", { type: "file", accept: ".csv,.tsv,.txt", style: "display:none", onchange: e => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = ev => { box.value = ev.target.result; draw(); }; rd.readAsText(f);
      }});
      // A spreadsheet rather than a wall of text; the same CSV goes in and out through box.value.
      const box = LK.grid.create({ columns: ["Gene", "Sample_1", "Sample_2"], minRows: 6, onChange: draw });
      const scaleSel = h("select", { class: "hm-in", onchange: () => draw() }, [
        h("option", { value: "zscore" }, "Row Z-score (Standardized per gene)"),
        h("option", { value: "log2" }, "Log2(x + 1) raw intensity")
      ]);
      const palSel = h("select", { class: "hm-in", onchange: () => draw() }, [
        h("option", { value: "bwr" }, "Blue - White - Red (Classic)"),
        h("option", { value: "byg" }, "Blue - Yellow - Red (Viridis-like)")
      ]);
      const err = h("div", { style: "font-size:.84rem;color:#d93025;margin-top:.4rem" }, "");
      const cv = h("canvas", { class: "hm-cv", width: 680, height: 460 });
      const outCard = h("div", { class: "hm-c", style: "display:none" }, [
        h("div", { class: "hm-r", style: "justify-content:space-between" }, [
          h("strong", {}, "Gene Expression Heatmap"),
          h("button", { class: "hm-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "LabKeeper_Heatmap.png"; a.click(); } }, "Download PNG")
        ]),
        h("div", { style: "overflow-x:auto;text-align:center" }, [cv])
      ]);
      function getColor(t, pal) {
        t = Math.max(0, Math.min(1, t));
        if (pal === "byg") {
          if (t < 0.5) {
            const k = t * 2;
            return `rgb(${Math.round(33 + k * 222)},${Math.round(102 + k * 145)},${Math.round(172 - k * 110)})`;
          }
          const k = (t - 0.5) * 2;
          return `rgb(${Math.round(255 - k * 40)},${Math.round(247 - k * 199)},${Math.round(62 - k * 23)})`;
        }
        if (t < 0.5) {
          const k = t * 2;
          return `rgb(${Math.round(33 + k * 222)},${Math.round(102 + k * 153)},${Math.round(172 + k * 83)})`;
        }
        const k = (t - 0.5) * 2;
        return `rgb(${Math.round(255 - k * 40)},${Math.round(255 - k * 207)},${Math.round(255 - k * 216)})`;
      }

      function draw() {
        err.textContent = "";
        const raw = box.value.trim();
        if (!raw) { err.textContent = "Upload a matrix or click Load Demo Data first."; return; }
        const ls = raw.split(/\r?\n/).filter(Boolean);
        if (ls.length < 2) { err.textContent = "Matrix needs header + at least 1 gene row."; return; }
        const sep = ls[0].includes("\t") ? "\t" : ",";
        headers = ls[0].split(sep).map(s => s.trim());
        rows = ls.slice(1, 51).map(l => l.split(sep).map(s => s.trim())).filter(r => r.length >= 3);
        if (!rows.length) { err.textContent = "Invalid matrix format."; return; }

        const samples = headers.slice(1);
        const mode = scaleSel.value, pal = palSel.value;
        const mat = [], genes = [];
        let gMin = Infinity, gMax = -Infinity;

        for (const r of rows) {
          const vals = samples.map((_, i) => parseFloat(r[i + 1]));
          if (vals.some(isNaN)) continue;
          genes.push(r[0]);
          let rowArr = vals;
          if (mode === "zscore") {
            const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
            const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, vals.length - 1)) || 1;
            rowArr = vals.map(v => Math.max(-2.5, Math.min(2.5, (v - mean) / sd)));
          } else {
            rowArr = vals.map(v => Math.log2(Math.max(0, v) + 1));
          }
          rowArr.forEach(v => { if (v < gMin) gMin = v; if (v > gMax) gMax = v; });
          mat.push(rowArr);
        }

        if (!mat.length) { err.textContent = "No valid numeric rows found."; return; }
        if (mode === "zscore") { gMin = -2; gMax = 2; }
        const span = (gMax - gMin) || 1;

        outCard.style.display = "";
        const cellH = Math.max(18, Math.min(32, Math.floor(380 / mat.length)));
        const pad = { t: 75, r: 90, b: 25, l: 110 };
        const gridW = Math.max(240, Math.min(460, samples.length * 55));
        const gridH = mat.length * cellH;
        cv.width = pad.l + gridW + pad.r;
        cv.height = pad.t + gridH + pad.b;

        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        const cw = gridW / samples.length;

        mat.forEach((rowArr, ri) => {
          rowArr.forEach((v, ci) => {
            ctx.fillStyle = getColor((v - gMin) / span, pal);
            ctx.fillRect(pad.l + ci * cw, pad.t + ri * cellH, cw, cellH);
            ctx.strokeStyle = "rgba(255,255,255,0.4)";
            ctx.strokeRect(pad.l + ci * cw, pad.t + ri * cellH, cw, cellH);
          });
          ctx.fillStyle = "#111"; ctx.font = "11px sans-serif"; ctx.textAlign = "right";
          ctx.fillText(genes[ri].slice(0, 14), pad.l - 8, pad.t + ri * cellH + cellH / 2 + 4);
        });

        samples.forEach((s, ci) => {
          ctx.save();
          ctx.translate(pad.l + ci * cw + cw / 2, pad.t - 8);
          ctx.rotate(-Math.PI / 4);
          ctx.fillStyle = "#111"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "left";
          ctx.fillText(s.slice(0, 14), 0, 0);
          ctx.restore();
        });

        const legX = pad.l + gridW + 20, legY = pad.t + 10, legH = 120;
        for (let y = 0; y < legH; y++) {
          ctx.fillStyle = getColor(1 - y / legH, pal);
          ctx.fillRect(legX, legY + y, 14, 1);
        }
        ctx.fillStyle = "#111"; ctx.font = "10px sans-serif"; ctx.textAlign = "left";
        ctx.fillText(gMax.toFixed(1), legX + 18, legY + 8);
        ctx.fillText(((gMax + gMin) / 2).toFixed(1), legX + 18, legY + legH / 2 + 3);
        ctx.fillText(gMin.toFixed(1), legX + 18, legY + legH);
      }

      root.append(css, h("div", { class: "hm-w" }, [
        h("div", { class: "hm-c" }, [
          h("div", { class: "hm-r" }, [
            fileIn,
            h("button", { class: "hm-b", type: "button", onclick: () => fileIn.click() }, "Upload CSV/TSV"),
            h("button", { class: "hm-b", type: "button", onclick: () => { box.value = demoHeatmapCSV(); draw(); } }, "Load Demo Matrix")
          ]),
          box.el,
          h("div", { class: "hm-r", style: "margin-top:.75rem" }, [
            h("div", { class: "hm-f" }, [h("label", {}, "Scaling"), scaleSel]),
            h("div", { class: "hm-f" }, [h("label", {}, "Color Palette"), palSel]),
            h("button", { class: "hm-b hm-bp", type: "button", onclick: () => draw() }, "Plot Heatmap")
          ]),
          err
        ]),
        outCard
      ]));
    }
  });
})(window.LK);
