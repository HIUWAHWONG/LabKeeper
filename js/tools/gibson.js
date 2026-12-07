/* Gibson Assembly / Seamless Cloning Overlap Primer Designer. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const COMP = { A: "T", T: "A", C: "G", G: "C" };
  function rc(s) {
    let r = "";
    for (let i = s.length - 1; i >= 0; i--) r += COMP[s[i]] || "N";
    return r;
  }
  function clean(s) { return s.replace(/^>.*$/gm, "").replace(/[^A-Za-z]/g, "").toUpperCase(); }
  function simpleTm(s) {
    const gc = (s.match(/[GC]/g) || []).length;
    return 64.9 + (41 * (gc - 16.4)) / Math.max(1, s.length);
  }

  LK.registerTool({
    id: "gibson",
    title: "Gibson cloning primers",
    symbol: "Gb",
    category: "Nucleic acids",
    summary: "Automatically design forward and reverse overlap primers for Gibson Assembly or In-Fusion seamless cloning.",
    keywords: "gibson assembly in-fusion seamless cloning overlap primer design homology arm",
    render(root) {
      const css = h("style", {}, `
        .gb-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .gb-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .gb-ta{width:100%;min-height:70px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.8rem;box-sizing:border-box;margin-bottom:.6rem}
        .gb-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .gb-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:140px}
        .gb-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .gb-b{padding:.48rem .85rem;border-radius:6px;border:1px solid #0f62fe;background:#0f62fe;color:#fff;font-size:.84rem;font-weight:600;cursor:pointer}
        .gb-res{font-family:monospace;font-size:.82rem;background:rgba(128,128,128,.08);padding:.75rem;border-radius:8px;word-break:break-all;line-height:1.6}
      `);

      const vecUp = h("textarea", { class: "gb-ta", placeholder: "Vector sequence immediately UPSTREAM of insertion site (5'->3', >=20 bp)...", value: "GCTAGCGTTTAAACTTAAGCTTGGTACCGAGCTCGGATCC" });
      const insBox = h("textarea", { class: "gb-ta", placeholder: "Insert DNA sequence to amplify (5'->3')...", value: "ATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAACGGCCACAAGTTCAGCGTGTCCGGCGAGGGCGAGGGCGATGCCACCTACGGCAAGCTGACCCTGAAGTTCATCTGCACCACCGGCAAGCTGCCCGTGCCCTGGCCCACCCTCGTGACCACCCTGACCTACGGCGTGCAGTGCTTCAGCCGCTACCCCGACCACATGAAGCAGCACGACTTCTTCAAGTAA" });
      const vecDn = h("textarea", { class: "gb-ta", placeholder: "Vector sequence immediately DOWNSTREAM of insertion site (5'->3', >=20 bp)...", value: "CTCGAGTCTAGAGGGCCCGTTTAAACCCGCTGATCAGCCT" });

      const ovLen = h("input", { class: "gb-in", type: "number", value: "20", min: "15", max: "40" });
      const annealLen = h("input", { class: "gb-in", type: "number", value: "20", min: "15", max: "35" });
      const outBox = h("div", { class: "gb-res" });

      function run() {
        const up = clean(vecUp.value), ins = clean(insBox.value), dn = clean(vecDn.value);
        const ol = Math.max(15, parseInt(ovLen.value, 10) || 20);
        const al = Math.max(15, parseInt(annealLen.value, 10) || 20);
        if (up.length < ol || dn.length < ol || ins.length < al) {
          outBox.textContent = `Please provide at least ${ol} bp of upstream/downstream vector sequence and ${al} bp of insert sequence.`;
          return;
        }
        const fwdArm = up.slice(-ol);
        const fwdBind = ins.slice(0, al);
        const fwdPrimer = fwdArm + fwdBind;

        const revArm = rc(dn.slice(0, ol));
        const revBind = rc(ins.slice(-al));
        const revPrimer = revArm + revBind;

        outBox.innerHTML =
          `<div><strong>Forward Primer (5' → 3', ${fwdPrimer.length} nt):</strong><br>` +
          `<span style="color:#0f62fe">${fwdArm.toLowerCase()}</span><strong>${fwdBind}</strong> (Annealing Tm ≈ ${simpleTm(fwdBind).toFixed(1)} °C)</div><br>` +
          `<div><strong>Reverse Primer (5' → 3', ${revPrimer.length} nt):</strong><br>` +
          `<span style="color:#d93025">${revArm.toLowerCase()}</span><strong>${revBind}</strong> (Annealing Tm ≈ ${simpleTm(revBind).toFixed(1)} °C)</div>` +
          `<div style="font-size:.76rem;opacity:.75;margin-top:.5rem">Lowercase = vector homology overlap; Uppercase bold = insert-specific annealing region.</div>`;
      }

      root.append(css, h("div", { class: "gb-w" }, [
        h("div", { class: "gb-c" }, [
          h("label", { style: "font-size:.8rem;font-weight:600" }, "1. Upstream Vector Sequence (5' → 3')"), vecUp,
          h("label", { style: "font-size:.8rem;font-weight:600" }, "2. Insert Sequence (5' → 3')"), insBox,
          h("label", { style: "font-size:.8rem;font-weight:600" }, "3. Downstream Vector Sequence (5' → 3')"), vecDn,
          h("div", { class: "gb-r" }, [
            h("div", { class: "gb-f" }, [h("label", { style: "font-size:.8rem;font-weight:600" }, "Overlap Length (bp)"), ovLen]),
            h("div", { class: "gb-f" }, [h("label", { style: "font-size:.8rem;font-weight:600" }, "Annealing Length (bp)"), annealLen]),
            h("button", { class: "gb-b", type: "button", onclick: () => run() }, "Design Gibson Primers")
          ]),
          outBox
        ])
      ]));
      run();
    }
  });
})(window.LK);
