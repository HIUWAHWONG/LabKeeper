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
    category: "Sequences",
    summary: "Scan DNA sequences for SpCas9 (5'-NGG) sgRNA targets on both strands with GC% and efficiency heuristics.",
    keywords: "crispr cas9 sgrna grna pam ngg guide design knockout cloning",
    render(root) {
      const T = LK.ui.theme();
      const seqBox = h("textarea", {
        class: "tk-ta",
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
          `<div style="overflow-x:auto"><table class="tk-tb"><thead><tr><th>Pos</th><th>Strand</th><th>20-nt Spacer (5'→3')</th><th>PAM</th><th>GC%</th><th>Score</th><th>Note</th></tr></thead><tbody>` +
          hits.slice(0, 25).map(x => `<tr><td>${x.pos}</td><td><b>${x.strand}</b></td><td><code>${x.g20}</code></td><td><b>${x.pam}</b></td><td>${x.gc.toFixed(0)}%</td><td><b>${x.score}</b></td><td style="color:${x.warn === "OK" ? T.good : T.bad}">${x.warn}</td></tr>`).join("") +
          `</tbody></table></div>`;
      }

      root.append(h("div", { class: "tk-w" }, [
        h("div", { class: "card" }, [
          seqBox,
          h("div", { class: "tk-r" }, [h("button", { class: "btn", type: "button", onclick: () => run() }, "Design sgRNAs")]),
          outDiv
        ])
      ]));
      run();
    }
  });
})(window.LK);
