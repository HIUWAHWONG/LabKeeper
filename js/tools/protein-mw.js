/* Protein Molecular Weight, Isoelectric Point (pI) & Extinction Coefficient Calculator. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const AA_MW = {
    A: 71.0788, R: 156.1875, N: 114.1038, D: 115.0886, C: 103.1388,
    E: 129.1155, Q: 128.1307, G: 57.0519, H: 137.1411, I: 113.1594,
    L: 113.1594, K: 128.1741, M: 131.1926, F: 147.1766, P: 97.1167,
    S: 87.0782, T: 101.1051, W: 186.2132, Y: 163.1760, V: 99.1326
  };
  const PKA = { Nterm: 9.69, Cterm: 2.34, D: 3.86, E: 4.25, C: 8.33, Y: 10.07, H: 6.00, K: 10.53, R: 12.48 };

  function calcPI(seq) {
    const counts = {};
    for (const c of seq) counts[c] = (counts[c] || 0) + 1;
    let lo = 0, hi = 14;
    for (let i = 0; i < 40; i++) {
      const ph = (lo + hi) / 2;
      let chg = 1 / (1 + Math.pow(10, ph - PKA.Nterm)) - 1 / (1 + Math.pow(10, PKA.Cterm - ph));
      for (const k of ["H", "K", "R"]) chg += (counts[k] || 0) / (1 + Math.pow(10, ph - PKA[k]));
      for (const k of ["D", "E", "C", "Y"]) chg -= (counts[k] || 0) / (1 + Math.pow(10, PKA[k] - ph));
      if (chg > 0) lo = ph; else hi = ph;
    }
    return (lo + hi) / 2;
  }

  LK.registerTool({
    id: "protein-mw",
    title: "Protein MW & pI",
    symbol: "Pr",
    category: "DNA, RNA & protein",
    summary: "Calculate protein molecular weight (kDa), theoretical isoelectric point (pI), and A280 extinction coefficient.",
    keywords: "protein molecular weight kda isoelectric point pi extinction coefficient a280 amino acid",
    render(root) {
      const css = h("style", {}, `
        .pr-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .pr-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .pr-ta{width:100%;min-height:95px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.82rem;box-sizing:border-box}
        .pr-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.65rem;margin-top:.85rem}
        .pr-box{padding:.7rem;border-radius:8px;border:1px solid rgba(128,128,128,.2);text-align:center}
      `);

      const seqBox = h("textarea", {
        class: "pr-ta",
        placeholder: "Paste single-letter amino acid sequence (FASTA supported)...",
        value: ">EGFP_Demo\nMVSKGEELFTGVVPILVELDGDVNGHKFSVSGEGEGDATYGKLTLKFICTTGKLPVPWPTLVTTLTYGVQCFSRYPDHMKQHDFFKSAMPEGYVQERTIFFKDDGNYKTRAEVKFEGDTLVNRIELKGIDFKEDGNILGHKLEYNYNSHNVYIMADKQKNGIKVNFKIRHNIEDGSVQLADHYQQNTPIGDGPVLLPDNHYLSTQSALSKDPNEKRDHMVLLEFVTAAGITLGMDELYK",
        oninput: () => run()
      });
      const grid = h("div", { class: "pr-grid" });

      function run() {
        const seq = seqBox.value.replace(/^>.*$/gm, "").replace(/[^A-Za-z]/g, "").toUpperCase().replace(/\*+$/, "");
        grid.innerHTML = "";
        if (!seq) return;
        let mw = 18.01528;
        let nW = 0, nY = 0, nC = 0;
        for (const aa of seq) {
          mw += AA_MW[aa] || 110;
          if (aa === "W") nW++;
          if (aa === "Y") nY++;
          if (aa === "C") nC++;
        }
        const pi = calcPI(seq);
        const extRed = nW * 5500 + nY * 1490;
        const extOx = extRed + Math.floor(nC / 2) * 125;

        const cards = [
          ["Length", `${seq.length} aa`],
          ["Molecular Weight", `${(mw / 1000).toFixed(2)} kDa (${mw.toFixed(1)} Da)`],
          ["Theoretical pI", pi.toFixed(2)],
          ["Extinction Coeff. (Reduced)", `${extRed.toLocaleString()} M⁻¹cm⁻¹`],
          ["Extinction Coeff. (Cystines)", `${extOx.toLocaleString()} M⁻¹cm⁻¹`]
        ];
        grid.innerHTML = cards.map(([k, v]) => `<div class="pr-box"><div style="font-size:1.08rem;font-weight:700">${v}</div><div style="font-size:.76rem;opacity:.75;margin-top:2px">${k}</div></div>`).join("");
      }

      root.append(css, h("div", { class: "pr-w" }, [
        h("div", { class: "pr-c" }, [seqBox, grid])
      ]));
      run();
    }
  });
})(window.LK);
