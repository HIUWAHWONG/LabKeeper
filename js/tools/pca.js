/* Client-side Principal Component Analysis (PCA) for sample clustering. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function demoPcaCSV() {
    const header = "Gene,Control_1,Control_2,Control_3,DrugA_1,DrugA_2,DrugA_3,DrugB_1,DrugB_2,DrugB_3";
    const rows = [header];
    let s = 77;
    const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const nrm = (m, sd) => Math.max(0.1, m + sd * Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * Math.cos(2 * Math.PI * rnd())).toFixed(2);
    for (let i = 1; i <= 60; i++) {
      const c = 40 + (i % 8) * 12;
      const dA = i <= 25 ? c * 2.8 : c * 0.9;
      const dB = i > 35 ? c * 3.1 : (i <= 15 ? c * 0.4 : c * 1.1);
      rows.push(`Gene_${i},${nrm(c,4)},${nrm(c,4)},${nrm(c,4)},${nrm(dA,6)},${nrm(dA,6)},${nrm(dA,6)},${nrm(dB,6)},${nrm(dB,6)},${nrm(dB,6)}`);
    }
    return rows.join("\n");
  }

  LK.registerTool({
    id: "pca",
    needs: ["grid", "stats"],
    title: "PCA analysis",
    symbol: "PC",
    category: "Data & plots",
    summary: "Run Principal Component Analysis (PC1 vs PC2) on expression matrices to visualize sample clustering.",
    keywords: "pca principal component analysis rna-seq sample clustering qc scatter plot",
    render(root) {
      const T = LK.ui.theme();
      const fileIn = h("input", { type: "file", accept: ".csv,.tsv,.txt", style: "display:none", onchange: e => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = ev => { box.value = ev.target.result; runPCA(); }; rd.readAsText(f);
      }});
      // A spreadsheet rather than a wall of text; the same CSV goes in and out through box.value.
      const box = LK.grid.create({ columns: ["Feature", "Ctrl_1", "Treat_1"], minRows: 6, onChange: runPCA });
      const logSel = h("select", { onchange: () => runPCA() }, [
        h("option", { value: "log2" }, "Apply log2(x + 1) transform first"),
        h("option", { value: "raw" }, "Use raw / already log-transformed values")
      ]);
      const err = h("div", { class: "fig-error" }, "");
      const cv = h("canvas", { class: "tk-cv", width: 640, height: 420 });
      const outCard = h("div", { class: "card", style: "display:none" }, [
        h("div", { class: "tk-r", style: "justify-content:space-between" }, [
          h("strong", {}, "PCA Scatter Plot (PC1 vs PC2)"),
          h("button", { class: "btn", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "Xook_PCA.png"; a.click(); } }, "Download PNG")
        ]),
        h("div", { style: "overflow-x:auto;text-align:center" }, [cv])
      ]);
      function runPCA() {
        err.textContent = "";
        const raw = box.value.trim();
        if (!raw) { err.textContent = "Upload a CSV/TSV file or click Load Demo Data first."; return; }
        const ls = raw.split(/\r?\n/).filter(Boolean);
        if (ls.length < 4) { err.textContent = "Need header + at least 3 feature rows."; return; }
        const sep = ls[0].includes("\t") ? "\t" : ",";
        const samples = ls[0].split(sep).slice(1).map(s => s.trim());
        const nS = samples.length;
        if (nS < 3) { err.textContent = "PCA requires at least 3 sample columns."; return; }

        const useLog = logSel.value === "log2";
        const features = [];
        for (let i = 1; i < ls.length; i++) {
          const parts = ls[i].split(sep).slice(1).map(s => parseFloat(s.trim()));
          if (parts.length < nS || parts.some(isNaN)) continue;
          const row = useLog ? parts.map(v => Math.log2(Math.max(0, v) + 1)) : parts;
          const mean = row.reduce((a, b) => a + b, 0) / nS;
          const centered = row.map(v => v - mean);
          if (centered.some(v => Math.abs(v) > 1e-9)) features.push(centered);
        }
        if (features.length < 2) { err.textContent = "Not enough variable features for PCA."; return; }

        // The decomposition is LK.stats.pca, checked against numpy.linalg.eigh: it centres each
        // feature, builds the sample-by-sample Gram matrix and takes every component at once by
        // Jacobi rotation. The power iteration with deflation that used to live here agreed to
        // about one part in ten million, which rounds to the same figure on screen but is not a
        // thing to keep two copies of.
        const res = LK.stats.pca(features, { components: 2, center: false });
        const pc1 = res.points.map((pt) => pt[0]);
        const pc2 = res.points.map((pt) => pt[1]);
        const var1 = res.components[0].explained.toFixed(1);
        const var2 = res.components[1].explained.toFixed(1);

        outCard.style.display = "";
        const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
        const pad = { t: 36, r: 120, b: 48, l: 58 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

        const maxX = Math.max(1e-3, ...pc1.map(Math.abs)) * 1.25;
        const maxY = Math.max(1e-3, ...pc2.map(Math.abs)) * 1.25;
        const tx = x => pad.l + ((x + maxX) / (2 * maxX)) * pw;
        const ty = y => pad.t + ph - ((y + maxY) / (2 * maxY)) * ph;

        ctx.strokeStyle = T.line; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(tx(0), pad.t); ctx.lineTo(tx(0), pad.t + ph); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad.l, ty(0)); ctx.lineTo(pad.l + pw, ty(0)); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = T.ink; ctx.lineWidth = 1.2;
        ctx.strokeRect(pad.l, pad.t, pw, ph);

        ctx.fillStyle = "#111"; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(`PC1 (${var1}% variance)`, pad.l + pw / 2, H - 14);
        ctx.save(); ctx.translate(18, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
        ctx.fillText(`PC2 (${var2}% variance)`, 0, 0); ctx.restore();

        const palette = [T.accent, T.bad, T.good, T.series[3], T.bad, T.series[4]];
        const groups = [];
        samples.forEach((s, idx) => {
          const grp = s.replace(/[_-]?\d+$/, "") || s;
          if (!groups.includes(grp)) groups.push(grp);
          const col = palette[groups.indexOf(grp) % palette.length];
          const px = tx(pc1[idx]), py = ty(pc2[idx]);
          ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fillStyle = col; ctx.fill();
          ctx.fillStyle = "#111"; ctx.font = "11px sans-serif"; ctx.textAlign = "left";
          ctx.fillText(s, px + 8, py + 4);
        });

        groups.forEach((g, i) => {
          const ly = pad.t + 16 + i * 22;
          ctx.beginPath(); ctx.arc(pad.l + pw + 18, ly, 5, 0, Math.PI * 2);
          ctx.fillStyle = palette[i % palette.length]; ctx.fill();
          ctx.fillStyle = "#111"; ctx.font = "11px sans-serif"; ctx.textAlign = "left";
          ctx.fillText(g.slice(0, 12), pad.l + pw + 28, ly + 4);
        });
      }

      root.append(h("div", { class: "tk-w" }, [
        h("div", { class: "card" }, [
          h("div", { class: "tk-r" }, [
            fileIn,
            h("button", { class: "btn", type: "button", onclick: () => fileIn.click() }, "Upload CSV/TSV"),
            h("button", { class: "btn", type: "button", onclick: () => { box.value = demoPcaCSV(); logSel.value = "log2"; runPCA(); } }, "Load Demo Data")
          ]),
          box.el,
          h("div", { class: "tk-r", style: "margin-top:.75rem" }, [
            logSel,
            h("button", { class: "btn btn btn-primary", type: "button", onclick: () => runPCA() }, "Run PCA")
          ]),
          err
        ]),
        outCard
      ]));
    }
  });
})(window.LK);
