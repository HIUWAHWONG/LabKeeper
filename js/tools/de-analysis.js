/* Client-side Differential Expression (DE) Analysis & Volcano Plot tool. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function logGamma(z) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -5.395239384953e-6];
    let x = z, y = z, tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) ser += c[j] / (++y);
    return -tmp + Math.log((2.5066282746310005 * ser) / x);
  }

  function betacf(a, b, x) {
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - (qab * x) / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d;
    let hVal = d;
    for (let m = 1; m <= 100; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d; hVal *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const del = d * c; hVal *= del;
      if (Math.abs(del - 1) < 3e-7) break;
    }
    return hVal;
  }

  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
  }

  function welchTTest(g1, g2) {
    const n1 = g1.length, n2 = g2.length;
    if (n1 < 2 || n2 < 2) return { log2FC: 0, pValue: 1, mean1: 0, mean2: 0 };
    const m1 = g1.reduce((s, v) => s + v, 0) / n1;
    const m2 = g2.reduce((s, v) => s + v, 0) / n2;
    const v1 = g1.reduce((s, v) => s + (v - m1) ** 2, 0) / (n1 - 1);
    const v2 = g2.reduce((s, v) => s + (v - m2) ** 2, 0) / (n2 - 1);
    const se2 = v1 / n1 + v2 / n2;
    const log2FC = m2 - m1;
    if (se2 <= 1e-15) return { log2FC, pValue: Math.abs(log2FC) > 1e-9 ? 1e-12 : 1, mean1: m1, mean2: m2 };
    const t = Math.abs(log2FC) / Math.sqrt(se2);
    const df = (se2 ** 2) / (((v1 / n1) ** 2) / (n1 - 1) + ((v2 / n2) ** 2) / (n2 - 1));
    return { log2FC, pValue: Math.min(1, Math.max(1e-300, betai(df / 2, 0.5, df / (df + t * t)))), mean1: m1, mean2: m2 };
  }

  function adjustBH(pValues) {
    const n = pValues.length;
    const idx = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    const fdr = new Array(n);
    let prev = 1;
    for (let r = n; r >= 1; r--) {
      prev = Math.min(prev, (idx[r - 1].p * n) / r);
      fdr[idx[r - 1].i] = Math.min(1, prev);
    }
    return fdr;
  }

  function demoCSV() {
    const rows = ["Gene,Ctrl_1,Ctrl_2,Ctrl_3,Treat_1,Treat_2,Treat_3"];
    const up = ["VEGFA", "MMP9", "IL6", "CXCL8", "MYC", "CCND1", "HIF1A", "BCL2", "STAT3", "TGFB1"];
    const dn = ["TP53", "PTEN", "CDKN1A", "BAX", "CASP3", "RB1", "BRCA1", "ATM", "FOXO3", "APC"];
    let s = 42;
    const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const val = (m, sd) => Math.max(0.1, m + sd * Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * Math.cos(2 * Math.PI * rnd())).toFixed(2);
    up.forEach((g, i) => { const b = 45 + i * 15, f = 3.5 + (i % 3); rows.push(`${g},${val(b,b*.12)},${val(b,b*.12)},${val(b,b*.12)},${val(b*f,b*f*.12)},${val(b*f,b*f*.12)},${val(b*f,b*f*.12)}`); });
    dn.forEach((g, i) => { const b = 140 + i * 15, f = 3.5 + (i % 3); rows.push(`${g},${val(b,b*.12)},${val(b,b*.12)},${val(b,b*.12)},${val(b/f,b/f*.14)},${val(b/f,b/f*.14)},${val(b/f,b/f*.14)}`); });
    for (let i = 1; i <= 80; i++) { const b = 40 + (i % 10) * 15; rows.push(`GENE_${i},${Array.from({length:6},()=>val(b,b*.18)).join(",")}`); }
    return rows.join("\n");
  }
  LK.registerTool({
    id: "de-analysis",
    needs: ["grid"],
    title: "DE analysis & volcano",
    symbol: "DE",
    category: "Data & plots",
    summary: "Run differential expression (log2FC, Welch's t-test, BH FDR) and generate interactive Volcano plots locally.",
    keywords: "differential expression rna-seq volcano plot log2fc fdr p-value t-test deseq2 bioinformatics",
    render(root) {
      let headers = [], rows = [], results = [], pts = [];
      const css = h("style", {}, `
        .de-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .de-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .de-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .de-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:150px}
        .de-f label{font-size:.8rem;font-weight:600;opacity:.85}
        .de-in,.de-ta{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.88rem}
        .de-ta{width:100%;min-height:90px;font-family:monospace;font-size:.78rem;box-sizing:border-box}
        .de-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .de-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .de-st{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:.5rem;margin-bottom:.75rem}
        .de-sb{padding:.5rem;border-radius:8px;border:1px solid rgba(128,128,128,.2);text-align:center}
        .de-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
        .de-tt{position:absolute;pointer-events:none;background:rgba(17,18,20,.92);color:#fff;padding:5px 9px;border-radius:6px;font-size:.76rem;display:none;z-index:10}
        .de-tw{overflow-x:auto;max-height:300px;border:1px solid rgba(128,128,128,.2);border-radius:8px}
        .de-tb{width:100%;border-collapse:collapse;font-size:.82rem;text-align:left}
        .de-tb th,.de-tb td{padding:.45rem .6rem;border-bottom:1px solid rgba(128,128,128,.15)}
      `);

      const fileIn = h("input", { type: "file", accept: ".csv,.tsv,.txt", style: "display:none", onchange: (e) => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = (ev) => { box.value = ev.target.result; parse(true); run(); }; rd.readAsText(f);
      }});
      // A spreadsheet rather than a wall of text: the same CSV goes in and out through box.value.
      const box = LK.grid.create({ columns: ["Gene", "Sample_1", "Sample_2"], minRows: 6,
        onChange: () => parse(true) });
      const g1In = h("input", { class: "de-in", value: "2,3,4" });
      const g2In = h("input", { class: "de-in", value: "5,6,7" });
      const scSel = h("select", { class: "de-in" }, [h("option", { value: "linear" }, "Linear (TPM/FPKM/Counts -> log2(x+1))"), h("option", { value: "log2" }, "Already Log2")]);
      const fcIn = h("input", { class: "de-in", type: "number", step: "0.1", value: "1.0", oninput: () => renderOut() });
      const fdrIn = h("input", { class: "de-in", type: "number", step: "0.01", value: "0.05", oninput: () => renderOut() });
      const hint = h("div", { style: "font-size:.76rem;opacity:.75;margin-bottom:.5rem" }, "Columns: none");
      const err = h("div", { style: "font-size:.84rem;color:#d93025;margin-top:.4rem" }, "");
      const stats = h("div", { class: "de-st" }), tip = h("div", { class: "de-tt" }), tbl = h("div", { class: "de-tw" });
      const cv = h("canvas", { class: "de-cv", width: 660, height: 400 });
      const resCard = h("div", { class: "de-c", style: "display:none" }, [
        h("div", { class: "de-r", style: "justify-content:space-between" }, [
          h("strong", {}, "DE Results"),
          h("div", { style: "display:flex;gap:.5rem" }, [
            h("button", { class: "de-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "Volcano.png"; a.click(); } }, "Export PNG"),
            h("button", { class: "de-b", type: "button", onclick: () => exportCsv() }, "Export CSV")
          ])
        ]),
        stats, h("div", { style: "position:relative;text-align:center" }, [cv, tip]), tbl
      ]);
      function parse(guess) {
        const raw = box.value.trim(); if (!raw) { headers = []; rows = []; return; }
        const ls = raw.split(/\r?\n/).filter(Boolean); if (ls.length < 2) return;
        const sep = ls[0].includes("\t") ? "\t" : ",";
        headers = ls[0].split(sep).map(s => s.trim());
        rows = ls.slice(1).map(l => l.split(sep).map(s => s.trim()));
        hint.textContent = "Columns: " + headers.map((n, i) => `[${i + 1}] ${n}`).join(" | ");
        if (guess && headers.length >= 5) {
          const half = Math.floor((headers.length - 1) / 2);
          g1In.value = Array.from({ length: half }, (_, i) => i + 2).join(",");
          g2In.value = Array.from({ length: headers.length - 1 - half }, (_, i) => i + 2 + half).join(",");
        }
      }
      function getIdx(s) { return s.split(",").map(x => parseInt(x.trim(), 10) - 1).filter(i => !isNaN(i) && i >= 1 && i < headers.length); }
      function run() {
        err.textContent = "";
        if (!rows.length) { err.textContent = "Upload a file or click Load Demo Data first."; return; }
        const i1 = getIdx(g1In.value), i2 = getIdx(g2In.value);
        if (i1.length < 2 || i2.length < 2) { err.textContent = "Need at least 2 sample columns per group."; return; }
        const lin = scSel.value === "linear", tmp = [];
        for (const r of rows) {
          if (r.length < headers.length) continue;
          const a = i1.map(i => parseFloat(r[i])).filter(v => !isNaN(v)), b = i2.map(i => parseFloat(r[i])).filter(v => !isNaN(v));
          if (a.length < 2 || b.length < 2) continue;
          const st = welchTTest(lin ? a.map(v => Math.log2(Math.max(0, v) + 1)) : a, lin ? b.map(v => Math.log2(Math.max(0, v) + 1)) : b);
          tmp.push({ gene: r[0] || "NA", log2FC: st.log2FC, pValue: st.pValue, fdr: 1 });
        }
        if (!tmp.length) { err.textContent = "No valid numeric rows found."; return; }
        const fdrs = adjustBH(tmp.map(d => d.pValue));
        tmp.forEach((d, i) => d.fdr = fdrs[i]);
        results = tmp.sort((a, b) => a.fdr - b.fdr);
        resCard.style.display = ""; renderOut();
      }
      function renderOut() {
        if (!results.length) return;
        const fc = Math.max(0, parseFloat(fcIn.value) || 0), fdr = Math.min(1, Math.max(1e-10, parseFloat(fdrIn.value) || 0.05));
        let up = 0, dn = 0;
        results.forEach(d => { d.st = d.fdr <= fdr && d.log2FC >= fc ? (up++, "Up") : d.fdr <= fdr && d.log2FC <= -fc ? (dn++, "Down") : "NS"; });
        stats.innerHTML = [["Tested", results.length, "inherit"], ["Up", up, "#d93025"], ["Down", dn, "#1a73e8"], ["NS", results.length - up - dn, "inherit"]]
          .map(([l, n, c]) => `<div class="de-sb"><div style="font-size:1.2rem;font-weight:700;color:${c}">${n}</div><div style="font-size:.75rem;opacity:.75">${l}</div></div>`).join("");
        const ctx = cv.getContext("2d"), W = cv.width, H = cv.height, p = { t: 28, r: 24, b: 42, l: 52 }, pw = W - p.l - p.r, ph = H - p.t - p.b;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
        let mx = Math.max(2, fc + 0.5), my = Math.max(2, -Math.log10(fdr) + 0.5);
        results.forEach(d => { const y = -Math.log10(Math.max(1e-50, d.fdr)); if (Math.abs(d.log2FC) > mx) mx = Math.abs(d.log2FC); if (y > my) my = y; });
        mx = Math.ceil(mx * 11) / 10; my = Math.ceil(my * 11) / 10;
        const tx = x => p.l + ((x + mx) / (2 * mx)) * pw, ty = y => p.t + ph - (y / my) * ph;
        ctx.strokeStyle = "#9ca3af"; ctx.setLineDash([4, 4]);
        [tx(fc), tx(-fc)].forEach(x => { ctx.beginPath(); ctx.moveTo(x, p.t); ctx.lineTo(x, p.t + ph); ctx.stroke(); });
        const yt = ty(-Math.log10(fdr)); if (yt >= p.t && yt <= p.t + ph) { ctx.beginPath(); ctx.moveTo(p.l, yt); ctx.lineTo(W - p.r, yt); ctx.stroke(); }
        ctx.setLineDash([]); ctx.strokeStyle = "#374151"; ctx.beginPath(); ctx.moveTo(p.l, p.t); ctx.lineTo(p.l, p.t + ph); ctx.lineTo(W - p.r, p.t + ph); ctx.stroke();
        ctx.fillStyle = "#374151"; ctx.font = "11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("Log2 Fold Change", p.l + pw / 2, H - 10);
        pts = results.map(d => {
          const px = tx(d.log2FC), py = ty(-Math.log10(Math.max(1e-50, d.fdr)));
          ctx.beginPath(); ctx.arc(px, py, d.st === "NS" ? 3 : 4.5, 0, Math.PI * 2);
          ctx.fillStyle = d.st === "Up" ? "#d93025" : d.st === "Down" ? "#1a73e8" : "#9ca3af"; ctx.fill();
          return { ...d, px, py };
        });
        ctx.fillStyle = "#111"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "left";
        pts.filter(d => d.st !== "NS").slice(0, 10).forEach(d => ctx.fillText(d.gene, d.px + 5, d.py - 3));
        tbl.innerHTML = `<table class="de-tb"><thead><tr><th>Gene</th><th>Status</th><th>Log2FC</th><th>P-val</th><th>FDR</th></tr></thead><tbody>` +
          results.slice(0, 20).map(d => `<tr><td><b>${d.gene}</b></td><td>${d.st}</td><td>${d.log2FC.toFixed(3)}</td><td>${d.pValue.toExponential(2)}</td><td>${d.fdr.toExponential(2)}</td></tr>`).join("") + `</tbody></table>`;
      }
      cv.onmousemove = e => {
        const r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * (cv.width / r.width), my = (e.clientY - r.top) * (cv.height / r.height);
        const hit = pts.find(p => Math.hypot(p.px - mx, p.py - my) < 12);
        if (hit) { tip.style.display = "block"; tip.style.left = (e.clientX - r.left + 10) + "px"; tip.style.top = (e.clientY - r.top - 35) + "px"; tip.innerHTML = `<b>${hit.gene}</b> (${hit.st})<br>log2FC: ${hit.log2FC.toFixed(2)} | FDR: ${hit.fdr.toExponential(2)}`; }
        else tip.style.display = "none";
      };
      function exportCsv() {
        const csv = "Gene,Status,Log2FC,PValue,FDR\n" + results.map(d => `${d.gene},${d.st},${d.log2FC.toFixed(4)},${d.pValue.toExponential(4)},${d.fdr.toExponential(4)}`).join("\n");
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "DE_Results.csv"; a.click();
      }
      root.append(css, h("div", { class: "de-w" }, [
        h("div", { class: "de-c" }, [
          h("div", { class: "de-r" }, [fileIn, h("button", { class: "de-b", type: "button", onclick: () => fileIn.click() }, "Upload CSV/TSV"), h("button", { class: "de-b", type: "button", onclick: () => { box.value = demoCSV(); scSel.value = "linear"; parse(true); run(); } }, "Load Demo Data")]),
          box.el, hint,
          h("div", { class: "de-r" }, [h("div", { class: "de-f" }, [h("label", {}, "Control Cols"), g1In]), h("div", { class: "de-f" }, [h("label", {}, "Treat Cols"), g2In]), h("div", { class: "de-f" }, [h("label", {}, "Scale"), scSel])]),
          h("div", { class: "de-r" }, [h("div", { class: "de-f" }, [h("label", {}, "|Log2FC| Cutoff"), fcIn]), h("div", { class: "de-f" }, [h("label", {}, "FDR Cutoff"), fdrIn]), h("button", { class: "de-b de-bp", type: "button", onclick: () => { parse(false); run(); } }, "Run DE Analysis")]),
          err
        ]),
        resCard,
        h("details", { class: "card method" }, [
          h("summary", {}, "How it's calculated, and when to use something else"),
          h("div", { class: "method-body", html:
            "<p><b>This is a quick look at your data, not a replacement for DESeq2 or edgeR.</b> " +
            "Use it to explore a matrix in seconds and to sanity-check a result. For the analysis that goes into a paper, " +
            "use <a href='https://bioconductor.org/packages/DESeq2/' target='_blank' rel='noopener'>DESeq2</a> or " +
            "<a href='https://bioconductor.org/packages/edgeR/' target='_blank' rel='noopener'>edgeR</a>: they model counts with a " +
            "negative binomial distribution, share information across genes to estimate dispersion, and are far more reliable with the " +
            "three replicates a typical RNA-seq experiment has.</p>" +
            "<p><b>What this tool does:</b> values are log2(x + 1) transformed (unless you say they are already log2). " +
            "For every gene it computes log2 fold change as mean(treated) \u2212 mean(control) on that log scale, a " +
            "Welch's t-test (unequal variances, Welch\u2013Satterthwaite degrees of freedom) for the p-value, and " +
            "Benjamini\u2013Hochberg FDR across all genes. The volcano plot shows log2FC against \u2212log10(FDR).</p>" +
            "<p><b>What it does not do:</b> no library-size or composition normalisation (normalise your matrix first, " +
            "e.g. TPM, FPKM or DESeq2 counts), no dispersion shrinkage, no batch or covariate modelling, and no fold-change shrinkage.</p>" })
        ])
      ]));
    }
  });
})(window.LK);
