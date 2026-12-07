/* Client-side Differential Expression (DE) Analysis & Volcano Plot tool. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function logGamma(z) {
    const c = [
      76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5
    ];
    let x = z;
    let y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) {
      y += 1;
      ser += c[j] / y;
    }
    return -tmp + Math.log((2.5066282746310005 * ser) / x);
  }

  function betacf(a, b, x) {
    const maxIt = 100;
    const eps = 3.0e-7;
    const fpMin = 1.0e-30;
    const qab = a + b;
    const qap = a + 1.0;
    const qam = a - 1.0;
    let c = 1.0;
    let d = 1.0 - (qab * x) / qap;
    if (Math.abs(d) < fpMin) d = fpMin;
    d = 1.0 / d;
    let hVal = d;
    for (let m = 1; m <= maxIt; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1.0 + aa * d;
      if (Math.abs(d) < fpMin) d = fpMin;
      c = 1.0 + aa / c;
      if (Math.abs(c) < fpMin) c = fpMin;
      d = 1.0 / d;
      hVal *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1.0 + aa * d;
      if (Math.abs(d) < fpMin) d = fpMin;
      c = 1.0 + aa / c;
      if (Math.abs(c) < fpMin) c = fpMin;
      d = 1.0 / d;
      const del = d * c;
      hVal *= del;
      if (Math.abs(del - 1.0) < eps) break;
    }
    return hVal;
  }

  function betai(a, b, x) {
    if (x <= 0.0) return 0.0;
    if (x >= 1.0) return 1.0;
    const bt = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1.0 - x)
    );
    if (x < (a + 1.0) / (a + b + 2.0)) {
      return (bt * betacf(a, b, x)) / a;
    }
    return 1.0 - (bt * betacf(b, a, 1.0 - x)) / b;
  }

  function welchTTest(g1, g2) {
    const n1 = g1.length;
    const n2 = g2.length;
    if (n1 < 2 || n2 < 2) return { log2FC: 0, pValue: 1, mean1: 0, mean2: 0 };
    const m1 = g1.reduce((s, v) => s + v, 0) / n1;
    const m2 = g2.reduce((s, v) => s + v, 0) / n2;
    const v1 = g1.reduce((s, v) => s + (v - m1) ** 2, 0) / (n1 - 1);
    const v2 = g2.reduce((s, v) => s + (v - m2) ** 2, 0) / (n2 - 1);
    const se2 = v1 / n1 + v2 / n2;
    const log2FC = m2 - m1;
    if (se2 <= 1e-15) {
      return { log2FC, pValue: Math.abs(log2FC) > 1e-9 ? 1e-12 : 1.0, mean1: m1, mean2: m2 };
    }
    const t = Math.abs(log2FC) / Math.sqrt(se2);
    const df = (se2 ** 2) / (((v1 / n1) ** 2) / (n1 - 1) + ((v2 / n2) ** 2) / (n2 - 1));
    const pValue = Math.min(1, Math.max(1e-300, betai(df / 2, 0.5, df / (df + t * t))));
    return { log2FC, pValue, mean1: m1, mean2: m2 };
  }

  function adjustBH(pValues) {
    const n = pValues.length;
    const indexed = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
    const fdr = new Array(n);
    let prev = 1.0;
    for (let rank = n; rank >= 1; rank--) {
      const idx = indexed[rank - 1].i;
      const val = Math.min(prev, (indexed[rank - 1].p * n) / rank);
      prev = val;
      fdr[idx] = Math.min(1.0, val);
    }
    return fdr;
  }

  function generateDemoCSV() {
    const lines = ["Gene,Ctrl_1,Ctrl_2,Ctrl_3,Treat_1,Treat_2,Treat_3"];
    const upGenes = ["VEGFA", "MMP9", "IL6", "CXCL8", "MYC", "CCND1", "HIF1A", "BCL2", "STAT3", "TGFB1", "EGF", "FGF2", "SOX2", "NANOG", "SPP1"];
    const downGenes = ["TP53", "PTEN", "CDKN1A", "BAX", "CASP3", "RB1", "BRCA1", "ATM", "FOXO3", "APC", "SMAD4", "DUSP1", "GADD45A", "TIMP3", "CDH1"];
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const norm = (mean, sd) => {
      const u = Math.max(1e-6, rand());
      const v = rand();
      return Math.max(0.1, mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v));
    };

    upGenes.forEach((g, idx) => {
      const base = 40 + (idx % 5) * 25;
      const fold = 3.2 + (idx % 4) * 1.1;
      const vals = [
        norm(base, base * 0.12), norm(base, base * 0.12), norm(base, base * 0.12),
        norm(base * fold, base * fold * 0.12), norm(base * fold, base * fold * 0.12), norm(base * fold, base * fold * 0.12)
      ].map((x) => x.toFixed(2));
      lines.push(`${g},${vals.join(",")}`);
    });

    downGenes.forEach((g, idx) => {
      const base = 120 + (idx % 5) * 30;
      const fold = 3.0 + (idx % 4) * 1.2;
      const vals = [
        norm(base, base * 0.12), norm(base, base * 0.12), norm(base, base * 0.12),
        norm(base / fold, (base / fold) * 0.14), norm(base / fold, (base / fold) * 0.14), norm(base / fold, (base / fold) * 0.14)
      ].map((x) => x.toFixed(2));
      lines.push(`${g},${vals.join(",")}`);
    });

    for (let i = 1; i <= 90; i++) {
      const base = 30 + (i % 12) * 18;
      const vals = Array.from({ length: 6 }, () => norm(base, base * 0.18).toFixed(2));
      lines.push(`GENE_${String(i).padStart(3, "0")},${vals.join(",")}`);
    }
    return lines.join("\n");
  }

  LK.registerTool({
    id: "de-analysis",
    title: "DE analysis & volcano",
    symbol: "DE",
    category: "Nucleic acids",
    summary: "Run differential expression (log2FC, Welch's t-test, BH FDR) and generate interactive Volcano plots locally.",
    keywords: "differential expression rna-seq volcano plot log2fc fdr p-value t-test deseq2 bioinformatics",
    render(root) {
      let parsedHeaders = [];
      let parsedRows = [];
      let deResults = [];
      let hoverPoint = null;

      const styleTag = h("style", {}, `
        .de-wrap { display: flex; flex-direction: column; gap: 1rem; font-family: system-ui, -apple-system, sans-serif; }
        .de-card { border: 1px solid rgba(128,128,128,0.25); border-radius: 10px; padding: 1rem 1.2rem; background: rgba(128,128,128,0.03); }
        .de-row { display: flex; flex-wrap: wrap; gap: 0.75rem 1rem; align-items: flex-end; margin-bottom: 0.75rem; }
        .de-field { display: flex; flex-direction: column; gap: 0.3rem; flex: 1; min-width: 160px; }
        .de-field label { font-size: 0.82rem; font-weight: 600; opacity: 0.85; }
        .de-input, .de-select, .de-textarea {
          padding: 0.45rem 0.6rem; border-radius: 6px; border: 1px solid rgba(128,128,128,0.35);
          background: transparent; color: inherit; font-size: 0.9rem; font-family: inherit;
        }
        .de-textarea { width: 100%; min-height: 95px; font-family: ui-monospace, monospace; font-size: 0.8rem; resize: vertical; box-sizing: border-box; }
        .de-btn {
          padding: 0.5rem 0.9rem; border-radius: 6px; border: 1px solid rgba(128,128,128,0.4);
          background: rgba(128,128,128,0.12); color: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
        }
        .de-btn:hover { background: rgba(128,128,128,0.22); }
        .de-btn-primary { background: #0f62fe; color: #fff; border-color: #0f62fe; }
        .de-btn-primary:hover { background: #0353e9; }
        .de-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 0.6rem; margin-bottom: 0.75rem; }
        .de-stat-box { padding: 0.6rem 0.8rem; border-radius: 8px; border: 1px solid rgba(128,128,128,0.2); text-align: center; }
        .de-stat-num { font-size: 1.25rem; font-weight: 700; }
        .de-stat-lbl { font-size: 0.78rem; opacity: 0.75; }
        .de-canvas-box { position: relative; width: 100%; overflow-x: auto; text-align: center; }
        .de-canvas { max-width: 100%; border-radius: 8px; border: 1px solid rgba(128,128,128,0.2); background: #ffffff; }
        .de-tooltip {
          position: absolute; pointer-events: none; background: rgba(17,18,20,0.92); color: #fff;
          padding: 6px 10px; border-radius: 6px; font-size: 0.78rem; line-height: 1.4; display: none; z-index: 10;
        }
        .de-table-wrap { overflow-x: auto; max-height: 320px; border: 1px solid rgba(128,128,128,0.2); border-radius: 8px; }
        .de-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; text-align: left; }
        .de-table th, .de-table td { padding: 0.5rem 0.65rem; border-bottom: 1px solid rgba(128,128,128,0.15); }
        .de-table th { position: sticky; top: 0; background: rgba(128,128,128,0.12); backdrop-filter: blur(4px); }
        .badge-up { color: #d93025; font-weight: 700; }
        .badge-down { color: #1a73e8; font-weight: 700; }
      `);

      const fileInput = h("input", {
        type: "file",
        accept: ".csv,.tsv,.txt",
        style: "display:none",
        onchange: (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            matrixBox.value = ev.target.result;
            parseMatrixAndAutoGroup();
            runDE();
          };
          reader.readAsText(file);
        }
      });

      const uploadBtn = h("button", { class: "de-btn", type: "button", onclick: () => fileInput.click() }, "Upload CSV / TSV");
      const demoBtn = h("button", {
        class: "de-btn",
        type: "button",
        onclick: () => {
          matrixBox.value = generateDemoCSV();
          scaleSel.value = "linear";
          parseMatrixAndAutoGroup();
          runDE();
        }
      }, "Load Demo RNA-seq Data");

      const matrixBox = h("textarea", {
        class: "de-textarea",
        placeholder: "Paste CSV or tab-separated expression matrix (first column = Gene ID, remaining columns = samples)...",
        oninput: () => parseMatrixAndAutoGroup()
      });

      const ctrlColsInput = h("input", { class: "de-input", type: "text", value: "2,3,4", placeholder: "e.g., 2,3,4" });
      const treatColsInput = h("input", { class: "de-input", type: "text", value: "5,6,7", placeholder: "e.g., 5,6,7" });
      const scaleSel = h("select", { class: "de-select" }, [
h("option", { value: "linear" }, "Linear (TPM / FPKM / Norm. Counts -> auto log2(x+1))"),
h("option", { value: "log2" }, "Already Log2-transformed")
]);
const fcInput = h("input", { class: "de-input", type: "number", step: "0.1", min: "0", value: "1.0", oninput: () => updateVisuals() });
const fdrInput = h("input", { class: "de-input", type: "number", step: "0.01", min: "0.0001", max: "1", value: "0.05", oninput: () => updateVisuals() });
const runBtn = h("button", {
class: "de-btn de-btn-primary",
type: "button",
onclick: () => {
parseMatrixAndAutoGroup(false);
runDE();
}
}, "Run DE Analysis");
const colHint = h("div", { style: "font-size:0.78rem; opacity:0.75; margin-bottom:0.6rem;" }, "Columns detected: none yet.");
const statusMsg = h("div", { style: "font-size:0.85rem; color:#d93025; margin-top:0.4rem;" }, "");
const statsArea = h("div", { class: "de-stats" });
const tooltip = h("div", { class: "de-tooltip" });
const canvas = h("canvas", { class: "de-canvas", width: 680, height: 420 });
const tableWrap = h("div", { class: "de-table-wrap" });
const downloadCsvBtn = h("button", { class: "de-btn", type: "button", onclick: () => exportCSV() }, "Download Results (CSV)");
const downloadPngBtn = h("button", { class: "de-btn", type: "button", onclick: () => exportPNG() }, "Download Volcano Plot (PNG)");
const resultsCard = h("div", { class: "de-card", style: "display:none;" }, [
h("div", { class: "de-row", style: "justify-content:space-between; align-items:center;" }, [
h("strong", { style: "font-size:1.05rem;" }, "Differential Expression Results"),
h("div", { style: "display:flex; gap:0.5rem;" }, [downloadPngBtn, downloadCsvBtn])
]),
statsArea,
h("div", { class: "de-canvas-box" }, [canvas, tooltip]),
h("h4", { style: "margin:1rem 0 0.5rem; font-size:0.95rem;" }, "Top Differentially Expressed Genes (Sorted by FDR)"),
tableWrap
]);
const methodCard = h("div", { class: "de-card" }, [
h("strong", {}, "Statistical Method & Privacy"),
h("p", { style: "font-size:0.85rem; opacity:0.85; margin:0.4rem 0 0;" },
"All computations run 100% locally in your browser—no expression matrices are uploaded. " +
"For linear inputs (TPM, FPKM, or normalized counts), values are transformed via log2(x + 1). " +
"Two-sided p-values are computed using Welch's unequal-variance t-test and adjusted for multiple testing via the Benjamini-Hochberg (FDR) procedure."
)
]);
function parseMatrixAndAutoGroup(autoGuess = true) {
const raw = matrixBox.value.trim();
if (!raw) {
parsedHeaders = [];
parsedRows = [];
colHint.textContent = "Columns detected: none yet.";
return;
}
const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
if (lines.length < 2) return;
const sep = lines[0].includes("\t") ? "\t" : ",";
parsedHeaders = lines[0].split(sep).map((s) => s.trim());
parsedRows = lines.slice(1).map((line) => line.split(sep).map((s) => s.trim()));
colHint.textContent = "Columns (1-based index): " + parsedHeaders.map((name, i) => [${i + 1}] ${name}).join(" | ");
if (autoGuess && parsedHeaders.length >= 5) {
const sampleCount = parsedHeaders.length - 1;
const half = Math.floor(sampleCount / 2);
const g1 = [];
const g2 = [];
for (let i = 2; i <= 1 + half; i++) g1.push(i);
for (let i = 2 + half; i <= parsedHeaders.length; i++) g2.push(i);
ctrlColsInput.value = g1.join(",");
treatColsInput.value = g2.join(",");
}
}
function parseColIndices(str) {
return str
.split(",")
.map((s) => parseInt(s.trim(), 10) - 1)
.filter((idx) => !isNaN(idx) && idx >= 1 && idx < parsedHeaders.length);
}
function runDE() {
statusMsg.textContent = "";
if (parsedRows.length === 0) {
statusMsg.textContent = "Please upload a CSV/TSV file or click 'Load Demo RNA-seq Data' first.";
return;
}
const g1Idx = parseColIndices(ctrlColsInput.value);
const g2Idx = parseColIndices(treatColsInput.value);
if (g1Idx.length < 2 || g2Idx.length < 2) {
statusMsg.textContent = "Each group requires at least 2 valid sample column numbers (e.g., 2,3,4 and 5,6,7).";
return;
}
const isLinear = scaleSel.value === "linear";
const temp = [];
for (const row of parsedRows) {
if (row.length < parsedHeaders.length) continue;
const gene = row[0] || "Unknown";
const g1 = g1Idx.map((i) => parseFloat(row[i])).filter((v) => !isNaN(v));
const g2 = g2Idx.map((i) => parseFloat(row[i])).filter((v) => !isNaN(v));
if (g1.length < 2 || g2.length < 2) continue;
const t1 = isLinear ? g1.map((v) => Math.log2(Math.max(0, v) + 1)) : g1;
const t2 = isLinear ? g2.map((v) => Math.log2(Math.max(0, v) + 1)) : g2;
const stat = welchTTest(t1, t2);
temp.push({
gene,
meanCtrl: stat.mean1,
meanTreat: stat.mean2,
log2FC: stat.log2FC,
pValue: stat.pValue,
fdr: 1
});
}
if (temp.length === 0) {
statusMsg.textContent = "No valid numeric rows found. Verify your column indices and numeric values.";
return;
}
const fdrs = adjustBH(temp.map((d) => d.pValue));
temp.forEach((d, i) => {
d.fdr = fdrs[i];
});
deResults = temp.sort((a, b) => a.fdr - b.fdr || a.pValue - b.pValue);
resultsCard.style.display = "";
updateVisuals();
}
function updateVisuals() {
if (deResults.length === 0) return;
const fcCut = Math.max(0, parseFloat(fcInput.value) || 0);
const fdrCut = Math.min(1, Math.max(1e-10, parseFloat(fdrInput.value) || 0.05));
let upCount = 0;
let downCount = 0;
deResults.forEach((d) => {
if (d.fdr <= fdrCut && d.log2FC >= fcCut) {
d.status = "Up";
upCount++;
} else if (d.fdr <= fdrCut && d.log2FC <= -fcCut) {
d.status = "Down";
downCount++;
} else {
d.status = "NS";
}
});
statsArea.innerHTML = "";
const boxes = [
["Genes Tested", deResults.length, "inherit"],
["Up-regulated", upCount, "#d93025"],
["Down-regulated", downCount, "#1a73e8"],
["Non-significant", deResults.length - upCount - downCount, "inherit"]
];
boxes.forEach(([lbl, num, col]) => {
statsArea.appendChild(
h("div", { class: "de-stat-box" }, [
h("div", { class: "de-stat-num", style: color:${col} }, String(num)),
h("div", { class: "de-stat-lbl" }, lbl)
])
);
});
drawVolcano(fcCut, fdrCut);
renderTable();
}
let plottedPoints = [];
function drawVolcano(fcCut, fdrCut) {
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const pad = { top: 32, right: 28, bottom: 48, left: 58 };
const plotW = W - pad.left - pad.right;
const plotH = H - pad.top - pad.bottom;
ctx.clearRect(0, 0, W, H);
ctx.fillStyle = "#ffffff";
ctx.fillRect(0, 0, W, H);
let maxAbsX = Math.max(2, fcCut + 0.5);
let maxY = Math.max(2, -Math.log10(fdrCut) + 0.5);
const pts = deResults.map((d) => {
const x = d.log2FC;
const y = -Math.log10(Math.max(1e-50, d.fdr));
if (Math.abs(x) > maxAbsX) maxAbsX = Math.abs(x);
if (y > maxY) maxY = y;
return { ...d, x, y };
});
maxAbsX = Math.ceil(maxAbsX * 1.1 * 10) / 10;
maxY = Math.ceil(maxY * 1.1 * 10) / 10;
const toPxX = (x) => pad.left + ((x + maxAbsX) / (2 * maxAbsX)) * plotW;
const toPxY = (y) => pad.top + plotH - (y / maxY) * plotH;
ctx.strokeStyle = "#e5e7eb";
ctx.lineWidth = 1;
for (let i = 0; i <= 4; i++) {
const gy = pad.top + (plotH * i) / 4;
ctx.beginPath();
ctx.moveTo(pad.left, gy);
ctx.lineTo(W - pad.right, gy);
ctx.stroke();
}
ctx.strokeStyle = "#9ca3af";
ctx.setLineDash([5, 5]);
const yThresh = toPxY(-Math.log10(fdrCut));
if (yThresh >= pad.top && yThresh <= pad.top + plotH) {
ctx.beginPath();
ctx.moveTo(pad.left, yThresh);
ctx.lineTo(W - pad.right, yThresh);
ctx.stroke();
}
[fcCut, -fcCut].forEach((xc) => {
const xThresh = toPxX(xc);
if (xThresh >= pad.left && xThresh <= pad.left + plotW) {
ctx.beginPath();
ctx.moveTo(xThresh, pad.top);
ctx.lineTo(xThresh, pad.top + plotH);
ctx.stroke();
}
});
ctx.setLineDash([]);
ctx.strokeStyle = "#374151";
ctx.lineWidth = 1.2;
ctx.beginPath();
ctx.moveTo(pad.left, pad.top);
ctx.lineTo(pad.left, pad.top + plotH);
ctx.lineTo(W - pad.right, pad.top + plotH);
ctx.stroke();
ctx.fillStyle = "#374151";
ctx.font = "12px system-ui, sans-serif";
ctx.textAlign = "center";
ctx.fillText("Log2 Fold Change (Treatment vs Control)", pad.left + plotW / 2, H - 12);
[-maxAbsX, -maxAbsX / 2, 0, maxAbsX / 2, maxAbsX].forEach((tick) => {
const tx = toPxX(tick);
ctx.fillText(tick.toFixed(1), tx, pad.top + plotH + 18);
});
ctx.save();
ctx.translate(16, pad.top + plotH / 2);
ctx.rotate(-Math.PI / 2);
ctx.fillText("-Log10 Adjusted P-value (FDR)", 0, 0);
ctx.restore();
ctx.textAlign = "right";
for (let i = 0; i <= 4; i++) {
const val = (maxY * (4 - i)) / 4;
const ty = pad.top + (plotH * i) / 4;
ctx.fillText(val.toFixed(1), pad.left - 8, ty + 4);
}
plottedPoints = [];
pts.forEach((p) => {
const px = toPxX(p.x);
const py = toPxY(p.y);
plottedPoints.push({ ...p, px, py });
ctx.beginPath();
ctx.arc(px, py, p.status === "NS" ? 3.5 : 4.8, 0, Math.PI * 2);
ctx.fillStyle = p.status === "Up" ? "rgba(217, 48, 37, 0.85)" : p.status === "Down" ? "rgba(26, 115, 232, 0.85)" : "rgba(156, 163, 175, 0.65)";
ctx.fill();
});
const topLabeled = plottedPoints.filter((p) => p.status !== "NS").slice(0, 12);
ctx.fillStyle = "#111827";
ctx.font = "bold 11px system-ui, sans-serif";
ctx.textAlign = "left";
topLabeled.forEach((p) => {
ctx.fillText(p.gene, p.px + 6, p.py - 4);
});
ctx.font = "bold 13px system-ui, sans-serif";
ctx.textAlign = "left";
ctx.fillStyle = "#111827";
ctx.fillText("Volcano Plot", pad.left, 20);
}
canvas.addEventListener("mousemove", (e) => {
if (plottedPoints.length === 0) return;
const rect = canvas.getBoundingClientRect();
const scaleX = canvas.width / rect.width;
const scaleY = canvas.height / rect.height;
const mx = (e.clientX - rect.left) * scaleX;
const my = (e.clientY - rect.top) * scaleY;
let nearest = null;
let minDist = 14;
for (const p of plottedPoints) {
const dist = Math.hypot(p.px - mx, p.py - my);
if (dist < minDist) {
minDist = dist;
nearest = p;
}
}
if (nearest) {
tooltip.style.display = "block";
tooltip.style.left = Math.min(rect.width - 170, Math.max(8, e.clientX - rect.left + 12)) + "px";
tooltip.style.top = Math.max(8, e.clientY - rect.top - 48) + "px";
tooltip.innerHTML = <strong>${nearest.gene}</strong> (${nearest.status})<br>log2FC: ${nearest.log2FC.toFixed(3)}<br>FDR: ${nearest.fdr.toExponential(2)};
} else {
tooltip.style.display = "none";
}
});
canvas.addEventListener("mouseleave", () => {
tooltip.style.display = "none";
});
function renderTable() {
tableWrap.innerHTML = "";
const topRows = deResults.slice(0, 25);
const table = h("table", { class: "de-table" }, [
h("thead", {}, [
h("tr", {}, [
h("th", {}, "Gene"),
h("th", {}, "Status"),
h("th", {}, "Log2 FC"),
h("th", {}, "P-value"),
h("th", {}, "Adj. P (FDR)")
])
]),
h(
"tbody",
{},
topRows.map((d) =>
h("tr", {}, [
h("td", {}, h("strong", {}, d.gene)),
h("td", { class: d.status === "Up" ? "badge-up" : d.status === "Down" ? "badge-down" : "" }, d.status),
h("td", {}, d.log2FC.toFixed(3)),
h("td", {}, d.pValue.toExponential(2)),
h("td", {}, d.fdr.toExponential(2))
])
)
)
]);
tableWrap.appendChild(table);
}
function exportCSV() {
if (deResults.length === 0) return;
const header = "Gene,Status,Mean_Control_Log2,Mean_Treatment_Log2,Log2FoldChange,P_Value,FDR_BH\n";
const body = deResults
.map((d) => ${d.gene},${d.status},${d.meanCtrl.toFixed(4)},${d.meanTreat.toFixed(4)},${d.log2FC.toFixed(4)},${d.pValue.toExponential(4)},${d.fdr.toExponential(4)})
.join("\n");
const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
const link = document.createElement("a");
link.href = URL.createObjectURL(blob);
link.download = "LabKeeper_DE_Results.csv";
link.click();
}
function exportPNG() {
const link = document.createElement("a");
link.href = canvas.toDataURL("image/png");
link.download = "LabKeeper_Volcano_Plot.png";
link.click();
}
const inputCard = h("div", { class: "de-card" }, [
h("p", { style: "margin:0 0 0.75rem; font-size:0.9rem; opacity:0.85;" },
"Upload or paste a gene expression matrix (rows = genes, columns = samples) to run two-group differential expression analysis."
),
h("div", { class: "de-row" }, [fileInput, uploadBtn, demoBtn]),
matrixBox,
colHint,
h("div", { class: "de-row", style: "margin-top:0.75rem;" }, [
h("div", { class: "de-field" }, [h("label", {}, "Control Columns (1-based)"), ctrlColsInput]),
h("div", { class: "de-field" }, [h("label", {}, "Treatment Columns (1-based)"), treatColsInput]),
h("div", { class: "de-field" }, [h("label", {}, "Expression Scale"), scaleSel])
]),
h("div", { class: "de-row" }, [
h("div", { class: "de-field" }, [h("label", {}, "|Log2 Fold Change| Cutoff"), fcInput]),
h("div", { class: "de-field" }, [h("label", {}, "Adjusted P-value (FDR) Cutoff"), fdrInput]),
runBtn
]),
statusMsg
]);
root.appendChild(styleTag);
root.appendChild(h("div", { class: "de-wrap" }, [inputCard, resultsCard, methodCard]));
}
});
})(window.LK);
