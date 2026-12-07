/* Protein-to-DNA Codon Optimizer (E. coli & Human High-Frequency Codons). */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const ECOLI_BEST = {
    A:"GCG", R:"CGT", N:"AAC", D:"GAT", C:"TGC", Q:"CAG", E:"GAA", G:"GGC",
    H:"CAT", I:"ATT", L:"CTG", K:"AAA", M:"ATG", F:"TTT", P:"CCG", S:"AGC",
    T:"ACC", W:"TGG", Y:"TAT", V:"GTG", "*":"TAA"
  };
  const HUMAN_BEST = {
    A:"GCC", R:"CGG", N:"AAC", D:"GAC", C:"TGC", Q:"CAG", E:"GAG", G:"GGC",
    H:"CAC", I:"ATC", L:"CTG", K:"AAG", M:"ATG", F:"TTC", P:"CCC", S:"AGC",
    T:"ACC", W:"TGG", Y:"TAC", V:"GTG", "*":"TGA"
  };

  LK.registerTool({
    id: "codon-opt",
    title: "Codon optimizer",
    symbol: "Co",
    category: "Nucleic acids",
    summary: "Reverse-translate amino acid sequences using optimal high-frequency codons for E. coli or Human expression.",
    keywords: "codon optimization reverse translate e coli human protein expression gene synthesis",
    render(root) {
      const css = h("style", {}, `
        .co-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .co-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .co-ta{width:100%;min-height:85px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.82rem;box-sizing:border-box}
        .co-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;margin:.65rem 0}
        .co-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .co-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .co-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .co-out{font-family:monospace;font-size:.82rem;background:rgba(128,128,128,.08);padding:.75rem;border-radius:8px;word-break:break-all;line-height:1.5}
      `);

      const aaBox = h("textarea", {
        class: "co-ta",
        placeholder: "Paste amino acid sequence (single-letter codes, e.g., MVSKGEELFT...)...",
        value: "MVSKGEELFTGVVPILVELDGDVNGHKFSVSGEGEGDATYGKLTLKFICTTGKLPVPWPTLVTTLTYGVQCFSRYPDHMKQHDFFKSAMPEGYVQERTIFFKDDGNYKTRAEVKFEGDTLVNRIELKGIDFKEDGNILGHKLEYNYNSHNVYIMADKQKNGIKVNFKIRHNIEDGSVQLADHYQQNTPIGDGPVLLPDNHYLSTQSALSKDPNEKRDHMVLLEFVTAAGITLGMDELYK*",
        oninput: () => run()
      });
      const hostSel = h("select", { class: "co-in", onchange: () => run() }, [
        h("option", { value: "human" }, "Homo sapiens (Human / Mammalian HEK293)"),
        h("option", { value: "ecoli" }, "Escherichia coli (E. coli BL21)")
      ]);
      const infoLine = h("div", { style: "font-size:.85rem;font-weight:600;margin-bottom:.4rem" }, "");
      const outDna = h("div", { class: "co-out" });

      function run() {
        const aa = aaBox.value.replace(/^>.*$/gm, "").replace(/[^A-Za-z*]/g, "").toUpperCase();
        if (!aa) { outDna.textContent = ""; return; }
        const table = hostSel.value === "ecoli" ? ECOLI_BEST : HUMAN_BEST;
        let dna = "";
        for (const ch of aa) dna += table[ch] || "NNN";
        const gc = ((dna.match(/[GC]/g) || []).length / Math.max(1, dna.length)) * 100;
        infoLine.textContent = `Optimized DNA Length: ${dna.length} bp (${aa.length} residues)  |  GC Content: ${gc.toFixed(1)}%`;
        outDna.textContent = dna;
      }

      root.append(css, h("div", { class: "co-w" }, [
        h("div", { class: "co-c" }, [
          aaBox,
          h("div", { class: "co-r" }, [
            hostSel,
            h("button", { class: "co-b co-bp", type: "button", onclick: () => run() }, "Optimize Sequence"),
            h("button", { class: "co-b", type: "button", onclick: () => navigator.clipboard.writeText(outDna.textContent) }, "Copy DNA")
          ]),
          infoLine,
          outDna
        ])
      ]));
      run();
    }
  });
})(window.LK);
