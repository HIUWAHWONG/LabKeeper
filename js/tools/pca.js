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

  function powerIter(M, n, iters = 60) {
    let v = Array.from({ length: n }, (_, i) => ((i % 3) + 1) * 0.37);
    const norm = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0)) || 1;
    let nv = norm(v); v = v.map(x => x / nv);
    let eig = 0;
    for (let it = 0; it < iters; it++) {
      const w = new Array(n).fill(0);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) w[i] += M[i][j] * v[j];
      eig = v.reduce((s, x, i) => s + x * w[i], 0);
      nv = norm(w);
      v = w.map(x => x / nv);
    }
    return { val: Math.max(0, eig), vec: v };
  }

  LK.registerTool({
    id: "pca",
    needs: ["grid"],
    title: "PCA analysis",
    symbol: "PC",
    category: "Data & plots",
    summary: "Run Principal Component Analysis (PC1 vs PC2) on expression matrices to visualize sample clustering.",
    keywords: "pca principal component analysis rna-seq sample clustering qc scatter plot",
    render(root) {
      const css = h("style", {}, `
        .pc-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .pc-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .pc-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .pc-ta{width:100%;min-height:90px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.78rem;box-sizing:border-box}
        .pc-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.88rem}
        .pc-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .pc-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .pc-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
      `);

      const fileIn = h("input", { type: "file", accept: ".csv,.tsv,.txt", style: "display:none", onchange: e => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = ev => { box.value = ev.target.result; runPCA(); }; rd.readAsText(f);
      }});
      // A spreadsheet rather than a wall of text; the same CSV goes in and out through box.value.
      const box = LK.grid.create({ columns: ["Feature", "Ctrl_1", "Treat_1"], minRows: 6, onChange: runPCA });
      const logSel = h("select", { class: "pc-in", onchange: () => runPCA() }, [
        h("option", { value: "log2" }, "Apply log2(x + 1) transform first"),
        h("option", { value: "raw" }, "Use raw / already log-transformed values")
      ]);
      const err = h("div", { style: "font-size:.84rem;color:#d93025;margin-top:.4rem" }, "");
      const cv = h("canvas", { class: "pc-cv", width: 640, height: 420 });
      const outCard = h("div", { class: "pc-c", style: "display:none" }, [
        h("div", { class: "pc-r", style: "justify-content:space-between" }, [
          h("strong", {}, "PCA Scatter Plot (PC1 vs PC2)"),
          h("button", { class: "pc-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "LabKeeper_PCA.png"; a.click(); } }, "Download PNG")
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

        const K = Array.from({ length: nS }, () => new Array(nS).fill(0));
        for (const f of features) {
          for (let i = 0; i < nS; i++) for (let j = i; j < nS; j++) K[i][j] += f[i] * f[j];
        }
        for (let i = 0; i < nS; i++) for (let j = 0; j < i; j++) K[i][j] = K[j][i];
        const trace = K.reduce((s, r, i) => s + r[i], 0) || 1;

        const p1 = powerIter(K, nS);
        const K2 = K.map((r, i) => r.map((v, j) => v - p1.val * p1.vec[i] * p1.vec[j]));
        const p2 = powerIter(K2, nS);

        const pc1 = p1.vec.map(v => v * Math.sqrt(p1.val));
        const pc2 = p2.vec.map(v => v * Math.sqrt(p2.val));
        const var1 = ((p1.val / trace) * 100).toFixed(1);
        const var2 = ((p2.val / trace) * 100).toFixed(1);

        outCard.style.display = "";
        const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
        const pad = { t: 36, r: 120, b: 48, l: 58 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

        const maxX = Math.max(1e-3, ...pc1.map(Math.abs)) * 1.25;
        const maxY = Math.max(1e-3, ...pc2.map(Math.abs)) * 1.25;
        const tx = x => pad.l + ((x + maxX) / (2 * maxX)) * pw;
        const ty = y => pad.t + ph - ((y + maxY) / (2 * maxY)) * ph;

        ctx.strokeStyle = "#e5e7eb"; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(tx(0), pad.t); ctx.lineTo(tx(0), pad.t + ph); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pad.l, ty(0)); ctx.lineTo(pad.l + pw, ty(0)); ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "#374151"; ctx.lineWidth = 1.2;
        ctx.strokeRect(pad.l, pad.t, pw, ph);

        ctx.fillStyle = "#111"; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(`PC1 (${var1}% variance)`, pad.l + pw / 2, H - 14);
        ctx.save(); ctx.translate(18, pad.t + ph / 2); ctx.rotate(-Math.PI / 2);
        ctx.fillText(`PC2 (${var2}% variance)`, 0, 0); ctx.restore();

        const palette = ["#0f62fe", "#d93025", "#198038", "#8a3ffc", "#fa4d56", "#0072c3"];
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

      root.append(css, h("div", { class: "pc-w" }, [
        h("div", { class: "pc-c" }, [
          h("div", { class: "pc-r" }, [
            fileIn,
            h("button", { class: "pc-b", type: "button", onclick: () => fileIn.click() }, "Upload CSV/TSV"),
            h("button", { class: "pc-b", type: "button", onclick: () => { box.value = demoPcaCSV(); logSel.value = "log2"; runPCA(); } }, "Load Demo Data")
          ]),
          box.el,
          h("div", { class: "pc-r", style: "margin-top:.75rem" }, [
            logSel,
            h("button", { class: "pc-b pc-bp", type: "button", onclick: () => runPCA() }, "Run PCA")
          ]),
          err
        ]),
        outCard
      ]));
    }
  });
})(window.LK);
