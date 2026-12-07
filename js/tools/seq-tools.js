/* DNA Reverse Complement, GC Content & 6-Frame Translation Tool. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const COMP = { A: "T", T: "A", C: "G", G: "C", U: "A", R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K", B: "V", D: "H", H: "D", V: "B", N: "N" };
  const CODONS = {
    TTT:"F",TTC:"F",TTA:"L",TTG:"L",CTT:"L",CTC:"L",CTA:"L",CTG:"L",
    ATT:"I",ATC:"I",ATA:"I",ATG:"M",GTT:"V",GTC:"V",GTA:"V",GTG:"V",
    TCT:"S",TCC:"S",TCA:"S",TCG:"S",CCT:"P",CCC:"P",CCA:"P",CCG:"P",
    ACT:"T",ACC:"T",ACA:"T",ACG:"T",GCT:"A",GCC:"A",GCA:"A",GCG:"A",
    TAT:"Y",TAC:"Y",TAA:"*",TAG:"*",CAT:"H",CAC:"H",CAA:"Q",CAG:"Q",
    AAT:"N",AAC:"N",AAA:"K",AAG:"K",GAT:"D",GAC:"D",GAA:"E",GAG:"E",
    TGT:"C",TGC:"C",TGA:"*",TGG:"W",CGT:"R",CGC:"R",CGA:"R",CGG:"R",
    AGT:"S",AGC:"S",AGA:"R",AGG:"R",GGT:"G",GGC:"G",GGA:"G",GGG:"G"
  };

  function cleanSeq(raw) {
    return raw.replace(/^>.*$/gm, "").replace(/[^A-Za-z]/g, "").toUpperCase().replace(/U/g, "T");
  }

  function revComp(seq) {
    let out = "";
    for (let i = seq.length - 1; i >= 0; i--) out += COMP[seq[i]] || "N";
    return out;
  }

  function translate(seq, offset) {
    let aa = "";
    for (let i = offset; i + 3 <= seq.length; i += 3) {
      aa += CODONS[seq.slice(i, i + 3)] || "X";
    }
    return aa;
  }

  LK.registerTool({
    id: "seq-tools",
    title: "DNA reverse complement & ORF",
    symbol: "Rc",
    category: "Nucleic acids",
    summary: "Compute reverse complement, GC%, and 6-frame amino acid translations locally in your browser.",
    keywords: "reverse complement dna sequence translate protein orf codon gc content fasta",
    render(root) {
      const css = h("style", {}, `
        .sq-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .sq-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .sq-ta{width:100%;min-height:95px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.82rem;box-sizing:border-box}
        .sq-r{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin:.6rem 0}
        .sq-b{padding:.45rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.83rem;font-weight:600;cursor:pointer}
        .sq-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .sq-out{font-family:monospace;font-size:.8rem;background:rgba(128,128,128,.08);padding:.6rem;border-radius:6px;word-break:break-all;max-height:110px;overflow-y:auto;margin-top:.3rem}
        .sq-lbl{display:flex;justify-content:space-between;align-items:center;font-size:.82rem;font-weight:600;margin-top:.65rem}
      `);

      const inBox = h("textarea", {
        class: "sq-ta",
        placeholder: "Paste DNA/RNA sequence or FASTA format...",
        value: ">Demo_Insert\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACCTACGGCAAGCTGACCCTGAAGTTCATCTGCACCACCGGCAAGCTGCCCGTGCCCTGGCCCACCCTCGTGACCACCCTGACCTACGGCGTGCAGTGCTTCAGCCGCTACCCCGACCACATGAAGCAGCACGACTTCTTCAAGTCCGCCATGCCCGAAGGCTACGTCCAGGAGCGCACCATCTTCTTCAAGGACGACGGCAACTACAAGACCCGCGCCGAGGTGAAGTTCGAGGGCGACACCCTGGTGAACCGCATCGAGCTGAAGGGCATCGACTTCAAGGAGGACGGCAACATCCTGGGGCACAAGCTGGAGTACAACTACAACAGCCACAACGTCTATATCATGGCCGACAAGCAGAAGAACGGCATCAAGGTGAACTTCAAGATCCGCCACAACATCGAGGACGGCAGCGTGCAGCTCGCCGACCACTACCAGCAGAACACCCCCATCGGCGACGGCCCCGTGCTGCTGCCCGACAACCACTACCTGAGCACCCAGTCCGCCCTGAGCAAAGACCCCAACGAGAAGCGCGATCACATGGTCCTGCTGGAGTTCGTGACCGCCGCCGGGATCACTCTCGGCATGGACGAGCTGTACAAGTAA",
        oninput: () => run()
      });

      const statsLine = h("div", { style: "font-size:.88rem;font-weight:600" }, "");
      const outArea = h("div");

      function block(title, text) {
        const btn = h("button", { class: "sq-b", style: "padding:2px 7px;font-size:.74rem", type: "button", onclick: () => navigator.clipboard.writeText(text) }, "Copy");
        return h("div", {}, [
          h("div", { class: "sq-lbl" }, [h("span", {}, title), btn]),
          h("div", { class: "sq-out" }, text || "-")
        ]);
      }

      function run() {
        const seq = cleanSeq(inBox.value);
        outArea.innerHTML = "";
        if (!seq) { statsLine.textContent = "Paste a valid nucleotide sequence above."; return; }
        const gc = ((seq.match(/[GC]/g) || []).length / seq.length) * 100;
        const rc = revComp(seq);
        statsLine.textContent = `Length: ${seq.length} bp  |  GC Content: ${gc.toFixed(1)}%`;

        outArea.append(
          block("Reverse Complement (5' -> 3')", rc),
          block("Forward Frame +1 Translation", translate(seq, 0)),
          block("Forward Frame +2 Translation", translate(seq, 1)),
          block("Forward Frame +3 Translation", translate(seq, 2)),
          block("Reverse Frame -1 Translation", translate(rc, 0))
        );
      }

      root.append(css, h("div", { class: "sq-w" }, [
        h("div", { class: "sq-c" }, [
          inBox,
          h("div", { class: "sq-r" }, [
            h("button", { class: "sq-b sq-bp", type: "button", onclick: () => run() }, "Analyze Sequence"),
            h("button", { class: "sq-b", type: "button", onclick: () => { inBox.value = ""; run(); } }, "Clear")
          ]),
          statsLine,
          outArea
        ])
      ]));
      run();
    }
  });
})(window.LK);
