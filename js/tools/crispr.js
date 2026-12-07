/* CRISPR-Cas9 (SpCas9 NGG) sgRNA Guide Finder & Quality Scorer. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const COMP = { A: "T", T: "A", C: "G", G: "C" };
  function rc(s) {
    let r = "";
    for (let i = s.length - 1; i >= 0; i--) r += COMP[s[i]] || "N";
    return r;
  }

  function scoreGuide(g20) {
    let score = 50;
    const gc = ((g20.match(/[GC]/g) || []).length / 20) * 100;
    if (gc >= 40 && gc <= 70) score += 25;
    else if (gc >= 30 && gc <= 80) score += 10;
    else score -= 20;

    if (g20[19] === "G") score += 15;
    if (g20[19] === "C") score += 5;
    if (g20[19] === "T") score -= 10;
    if (g20.includes("TTTT")) score -= 35;
    return { score: Math.max(0, Math.min(100, score)), gc };
  }

  LK.registerTool({
    id: "crispr",
    title: "CRISPR sgRNA finder",
    symbol: "Cr",
    category: "Nucleic acids",
    summary: "Scan DNA sequences for SpCas9 (5'-NGG) sgRNA targets on both strands with GC% and efficiency heuristics.",
    keywords: "crispr cas9 sgrna grna pam ngg guide design knockout cloning",
    render(root) {
      const css = h("style", {}, `
        .cr-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .cr-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .cr-ta{width:100%;min-height:90px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.82rem;box-sizing:border-box}
        .cr-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;margin:.6rem 0}
        .cr-b{padding:.45rem .85rem;border-radius:6px;border:1px solid #0f62fe;background:#0f62fe;color:#fff;font-size:.84rem;font-weight:600;cursor:pointer}
        .cr-tb{width:100%;border-collapse:collapse;font-size:.82rem;text-align:left;margin-top:.5rem}
        .cr-tb th,.cr-tb td{padding:.45rem .6rem;border-bottom:1px solid rgba(128,128,128,.15)}
      `);

      const seqBox = h("textarea", {
        class: "cr-ta",
        placeholder: "Paste target exon DNA sequence (FASTA supported)...",
        value: ">Target_Exon\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACCTACGGCAAGCTGACCCTGAAGTTCATCTGCACCACCGGCAAGCTGCCCGTGCCCTGGCCCACCCTCGTGACCACCCTGACCTACGGCGTGCAGTGCTTCAGCCGCTACCCCGACCACATGAAGCAGCACGACTTCTTCAAGTCCGCCATGCCCGAAGGCTACGTCCAGGAGCGCACCATCTTCTTCAAGGACGACGGCAACTACAAGACCCGCGCCGAGGTGAAGTTCGAGGGCGACACCCTGGTGAACCGCATCGAGCTGAAGGGCATCGACTTCAAGGAGGACGGCAACATCCTGGGGCACAAGCTGGAGTACAACTACAACAGCCACAACGTCTATATCATGGCCGACAAGCAGAAGAACGGCATCAAGGTGAACTTCAAGATCCGCCACAACATCGAGGACGGCAGCGTGCAGCTCGCCGACCACTACCAGCAGAACACCCCCATCGGCGACGGCCCCGTGCTGCTGCCCGACAACCACTACCTGAGCACCCAGTCCGCCCTGAGCAAAGACCCCAACGAGAAGCGCGATCACATGGTCCTGCTGGAGTTCGTGACCGCCGCCGGGATCACTCTCGGCATGGACGAGCTGTACAAGTAA",
        oninput: () => run()
      });
      const outDiv = h("div");

      function run() {
        const seq = seqBox.value.replace(/^>.*$/gm, "").replace(/[^A-Za-z]/g, "").toUpperCase();
        outDiv.innerHTML = "";
        if (seq.length < 23) return;

        const hits = [];
        for (let i = 0; i <= seq.length - 23; i++) {
          const win = seq.slice(i, i + 23);
          if (win[21] === "G" && win[22] === "G") {
            const g20 = win.slice(0, 20);
            const st = scoreGuide(g20);
            hits.push({ pos: i + 1, strand: "+", g20, pam: win.slice(20), gc: st.gc, score: st.score, warn: g20.includes("TTTT") ? "Poly-T" : "OK" });
          }
          const rcWin = rc(win);
          if (rcWin[21] === "G" && rcWin[22] === "G") {
            const g20 = rcWin.slice(0, 20);
            const st = scoreGuide(g20);
            hits.push({ pos: i + 1, strand: "-", g20, pam: rcWin.slice(20), gc: st.gc, score: st.score, warn: g20.includes("TTTT") ? "Poly-T" : "OK" });
          }
        }
        hits.sort((a, b) => b.score - a.score);

        outDiv.innerHTML = `<div style="font-size:.86rem;font-weight:600;margin-bottom:.4rem">Found ${hits.length} SpCas9 (NGG) targets (Top 25 shown):</div>` +
          `<div style="overflow-x:auto"><table class="cr-tb"><thead><tr><th>Pos</th><th>Strand</th><th>20-nt Spacer (5'→3')</th><th>PAM</th><th>GC%</th><th>Score</th><th>Note</th></tr></thead><tbody>` +
          hits.slice(0, 25).map(x => `<tr><td>${x.pos}</td><td><b>${x.strand}</b></td><td><code>${x.g20}</code></td><td><b>${x.pam}</b></td><td>${x.gc.toFixed(0)}%</td><td><b>${x.score}</b></td><td style="color:${x.warn === "OK" ? "#198038" : "#d93025"}">${x.warn}</td></tr>`).join("") +
          `</tbody></table></div>`;
      }

      root.append(css, h("div", { class: "cr-w" }, [
        h("div", { class: "cr-c" }, [
          seqBox,
          h("div", { class: "cr-r" }, [h("button", { class: "cr-b", type: "button", onclick: () => run() }, "Design sgRNAs")]),
          outDiv
        ])
      ]));
      run();
    }
  });
})(window.LK);
