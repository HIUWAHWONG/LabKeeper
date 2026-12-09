/* qPCR Relative Quantification (2^-ddCt) & Primer Amplification Efficiency Calculator. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function parseNums(str) {
    return str.split(/[\s,;]+/).map(s => parseFloat(s.trim())).filter(v => !isNaN(v));
  }

  function stats(arr) {
    const n = arr.length;
    const mean = arr.reduce((a, b) => a + b, 0) / n;
    const sd = n > 1 ? Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
    return { mean, sd };
  }

  LK.registerTool({
    id: "qpcr",
    title: "qPCR ΔΔCt & efficiency",
    symbol: "qP",
    category: "DNA, RNA & protein",
    summary: "Calculate relative gene expression fold change (2^-ΔΔCt) with SD and check qPCR primer efficiency from slope.",
    keywords: "qpcr rt-pcr ddct fold change ct threshold cycle primer efficiency slope",
    render(root) {
      const css = h("style", {}, `
        .qp-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .qp-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .qp-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .qp-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:170px}
        .qp-f label{font-size:.8rem;font-weight:600;opacity:.85}
        .qp-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.88rem}
        .qp-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .qp-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .qp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.6rem;margin-top:.75rem}
        .qp-box{padding:.65rem;border-radius:8px;border:1px solid rgba(128,128,128,.2);text-align:center}
      `);

      const cTarg = h("input", { class: "qp-in", value: "24.12, 24.25, 24.08" });
      const cRef = h("input", { class: "qp-in", value: "18.05, 18.12, 18.01" });
      const tTarg = h("input", { class: "qp-in", value: "21.30, 21.42, 21.25" });
      const tRef = h("input", { class: "qp-in", value: "18.10, 18.08, 18.15" });

      const ddOut = h("div", { class: "qp-grid" });
      const ddErr = h("div", { style: "font-size:.84rem;color:#d93025" }, "");

      function runDDCT() {
        ddErr.textContent = "";
        const a = parseNums(cTarg.value), b = parseNums(cRef.value);
        const c = parseNums(tTarg.value), d = parseNums(tRef.value);
        if ([a, b, c, d].some(x => x.length === 0)) {
          ddErr.textContent = "Enter at least one valid Ct number in all four fields.";
          return;
        }
        const sCT = stats(a), sCR = stats(b), sTT = stats(c), sTR = stats(d);
        const dCtCtrl = sCT.mean - sCR.mean;
        const dCtTreat = sTT.mean - sTR.mean;
        const ddCt = dCtTreat - dCtCtrl;
        const fold = Math.pow(2, -ddCt);

        // Livak & Schmittgen (2001): the spread is the treated sample's own dCt. The control is the
        // calibrator, the fixed point the rest are measured against, so its replicate spread is not
        // added in - which is why the control's fold change comes out as exactly 1 with no bar.
        const sdTreat = Math.sqrt(sTT.sd ** 2 + sTR.sd ** 2);
        const foldLow = Math.pow(2, -(ddCt + sdTreat));
        const foldHigh = Math.pow(2, -(ddCt - sdTreat));

        ddOut.innerHTML = [
          ["Control ΔCt", dCtCtrl.toFixed(2)],
          ["Treatment ΔCt", dCtTreat.toFixed(2)],
          ["ΔΔCt", ddCt.toFixed(2)],
          ["Relative Fold Change", `${fold.toFixed(2)}× (${foldLow.toFixed(2)}–${foldHigh.toFixed(2)})`]
        ].map(([k, v]) => `<div class="qp-box"><div style="font-size:1.1rem;font-weight:700">${v}</div><div style="font-size:.76rem;opacity:.75">${k}</div></div>`).join("");
      }

      const slopeIn = h("input", { class: "qp-in", type: "number", step: "0.01", value: "-3.32", oninput: () => runEff() });
      const effOut = h("div", { style: "font-size:.92rem;font-weight:600;margin-top:.5rem" }, "");

      function runEff() {
        const sl = parseFloat(slopeIn.value);
        if (isNaN(sl) || sl >= 0) {
          effOut.textContent = "Enter a negative standard curve slope (ideal value is -3.32).";
          return;
        }
        const eff = (Math.pow(10, -1 / sl) - 1) * 100;
        const status = eff >= 90 && eff <= 110 ? "Optimal (90%–110%)" : "Outside ideal 90%–110% range";
        effOut.innerHTML = `Amplification Efficiency: <span style="color:${eff >= 90 && eff <= 110 ? "#198038" : "#d93025"}">${eff.toFixed(1)}%</span> (${status})`;
      }

      root.append(css, h("div", { class: "qp-w" }, [
        h("div", { class: "qp-c" }, [
          h("strong", { style: "display:block;margin-bottom:.6rem" }, "1. Relative Gene Expression (Livak 2⁻ᐩᐩᶜᵗ Method)"),
          h("div", { class: "qp-r" }, [
            h("div", { class: "qp-f" }, [h("label", {}, "Control — Target Gene Ct (replicates)"), cTarg]),
            h("div", { class: "qp-f" }, [h("label", {}, "Control — Reference Gene Ct"), cRef])
          ]),
          h("div", { class: "qp-r" }, [
            h("div", { class: "qp-f" }, [h("label", {}, "Treatment — Target Gene Ct (replicates)"), tTarg]),
            h("div", { class: "qp-f" }, [h("label", {}, "Treatment — Reference Gene Ct"), tRef]),
            h("button", { class: "qp-b qp-bp", type: "button", onclick: () => runDDCT() }, "Calculate Fold Change")
          ]),
          ddErr,
          ddOut
        ]),
        h("div", { class: "qp-c" }, [
          h("strong", { style: "display:block;margin-bottom:.6rem" }, "2. Primer Amplification Efficiency (from Standard Curve Slope)"),
          h("div", { class: "qp-r" }, [
            h("div", { class: "qp-f" }, [h("label", {}, "Standard Curve Slope (Ct vs Log10 Copy/Dilution)"), slopeIn])
          ]),
          effOut
        ])
      ]));
      runDDCT();
      runEff();
    }
  });
})(window.LK);
