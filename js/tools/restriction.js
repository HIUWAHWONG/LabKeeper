/* Restriction Enzyme Site Finder & Fragment Size Predictor. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const ENZYMES = [
    ["EcoRI", "GAATTC"], ["BamHI", "GGATCC"], ["HindIII", "AAGCTT"], ["XhoI", "CTCGAG"],
    ["NheI", "GCTAGC"], ["NotI", "GCGGCCGC"], ["XbaI", "TCTAGA"], ["SpeI", "ACTAGT"],
    ["SalI", "GTCGAC"], ["PstI", "CTGCAG"], ["KpnI", "GGTACC"], ["SacI", "GAGCTC"],
    ["NcoI", "CCATGG"], ["NdeI", "CATATG"], ["AgeI", "ACCGGT"], ["BsaI", "GGTCTC"]
  ];

  LK.registerTool({
    id: "restriction",
    title: "Restriction digest",
    symbol: "Re",
    category: "Nucleic acids",
    summary: "Find common restriction enzyme cut sites and predict linear or circular plasmid fragment sizes (bp).",
    keywords: "restriction enzyme digest cloning ecori bamhi hindiii xhoi bsai plasmid map fragments",
    render(root) {
      const css = h("style", {}, `
        .re-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .re-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .re-ta{width:100%;min-height:90px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.82rem;box-sizing:border-box}
        .re-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;margin:.65rem 0}
        .re-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .re-b{padding:.48rem .85rem;border-radius:6px;border:1px solid #0f62fe;background:#0f62fe;color:#fff;font-size:.84rem;font-weight:600;cursor:pointer}
        .re-tb{width:100%;border-collapse:collapse;font-size:.83rem;text-align:left;margin-top:.5rem}
        .re-tb th,.re-tb td{padding:.45rem .6rem;border-bottom:1px solid rgba(128,128,128,.15)}
      `);

      const seqBox = h("textarea", {
        class: "re-ta",
        placeholder: "Paste plasmid or insert DNA sequence (FASTA supported)...",
        value: "GCTAGCGAATTCATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGATCCGCGGCCGCTAACTCGAG",
        oninput: () => run()
      });
      const topoSel = h("select", { class: "re-in", onchange: () => run() }, [
        h("option", { value: "circular" }, "Circular DNA (Plasmid)"),
        h("option", { value: "linear" }, "Linear DNA (PCR Product / Insert)")
      ]);
      const filterSel = h("select", { class: "re-in", onchange: () => run() }, [
        h("option", { value: "all" }, "Show all 16 common enzymes"),
        h("option", { value: "single" }, "Single cutters only (1 site)"),
        h("option", { value: "non" }, "Non-cutters only (0 sites)")
      ]);

      const tblArea = h("div");

      function run() {
        const seq = seqBox.value.replace(/^>.*$/gm, "").replace(/[^A-Za-z]/g, "").toUpperCase();
        tblArea.innerHTML = "";
        if (!seq) return;
        const isCirc = topoSel.value === "circular";
        const filt = filterSel.value;

        const rows = [];
        for (const [name, motif] of ENZYMES) {
          const sites = [];
          const searchStr = isCirc ? seq + seq.slice(0, motif.length - 1) : seq;
          let pos = searchStr.indexOf(motif, 0);
          while (pos !== -1 && pos < seq.length) {
            sites.push(pos + 1);
            pos = searchStr.indexOf(motif, pos + 1);
          }
          if (filt === "single" && sites.length !== 1) continue;
          if (filt === "non" && sites.length !== 0) continue;

          let frags = [];
          if (sites.length === 0) {
            frags = [seq.length];
          } else if (isCirc) {
            if (sites.length === 1) frags = [seq.length];
            else {
              for (let i = 0; i < sites.length - 1; i++) frags.push(sites[i + 1] - sites[i]);
              frags.push(seq.length - sites[sites.length - 1] + sites[0]);
            }
          } else {
            const pts = [0, ...sites, seq.length];
            for (let i = 0; i < pts.length - 1; i++) if (pts[i + 1] - pts[i] > 0) frags.push(pts[i + 1] - pts[i]);
          }
          frags.sort((a, b) => b - a);
          rows.push({ name, motif, count: sites.length, sites: sites.join(", ") || "-", frags: frags.join(", ") + " bp" });
        }

        tblArea.innerHTML = `<div style="font-size:.85rem;font-weight:600;margin-bottom:.4rem">Sequence Length: ${seq.length} bp (${isCirc ? "Circular" : "Linear"})</div>` +
          `<table class="re-tb"><thead><tr><th>Enzyme</th><th>Site</th><th>Cuts</th><th>Positions (1-based)</th><th>Fragment Sizes</th></tr></thead><tbody>` +
          rows.map(r => `<tr><td><b>${r.name}</b></td><td><code>${r.motif}</code></td><td>${r.count}</td><td>${r.sites}</td><td>${r.frags}</td></tr>`).join("") +
          `</tbody></table>`;
      }

      root.append(css, h("div", { class: "re-w" }, [
        h("div", { class: "re-c" }, [
          seqBox,
          h("div", { class: "re-r" }, [topoSel, filterSel, h("button", { class: "re-b", type: "button", onclick: () => run() }, "Scan Sites")]),
          tblArea
        ])
      ]));
      run();
    }
  });
})(window.LK);
