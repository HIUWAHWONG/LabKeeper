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
    category: "Sequences",
    summary: "Reverse-translate amino acid sequences using optimal high-frequency codons for E. coli or Human expression.",
    keywords: "codon optimization reverse translate e coli human protein expression gene synthesis",
    render(root) {
      const aaBox = h("textarea", {
        class: "tk-ta",
        placeholder: "Paste amino acid sequence (single-letter codes, e.g., MVSKGEELFT...)...",
        value: "MVSKGEELFTGVVPILVELDGDVNGHKFSVSGEGEGDATYGKLTLKFICTTGKLPVPWPTLVTTLTYGVQCFSRYPDHMKQHDFFKSAMPEGYVQERTIFFKDDGNYKTRAEVKFEGDTLVNRIELKGIDFKEDGNILGHKLEYNYNSHNVYIMADKQKNGIKVNFKIRHNIEDGSVQLADHYQQNTPIGDGPVLLPDNHYLSTQSALSKDPNEKRDHMVLLEFVTAAGITLGMDELYK*",
        oninput: () => run()
      });
      const hostSel = h("select", { onchange: () => run() }, [
        h("option", { value: "human" }, "Homo sapiens (Human / Mammalian HEK293)"),
        h("option", { value: "ecoli" }, "Escherichia coli (E. coli BL21)")
      ]);
      const infoLine = h("div", { style: "font-size:.85rem;font-weight:600;margin-bottom:.4rem" }, "");
      const outDna = h("div", { class: "tk-out" });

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

      root.append(h("div", { class: "tk-w" }, [
        h("div", { class: "card" }, [
          aaBox,
          h("div", { class: "tk-r" }, [
            hostSel,
            h("button", { class: "btn btn btn-primary", type: "button", onclick: () => run() }, "Optimize Sequence"),
            h("button", { class: "btn", type: "button", onclick: () => navigator.clipboard.writeText(outDna.textContent) }, "Copy DNA")
          ]),
          infoLine,
          outDna
        ])
      ]));
      run();
    }
  });
})(window.LK);
