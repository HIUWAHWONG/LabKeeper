/* Molarity calculator: mass = concentration × volume × molecular weight. */
(function (LK) {
  "use strict";
  const { h, numberField, segmented, layout, compute } = LK.ui;
  const U = LK.units, S = LK.solutions;

  LK.registerTool({
    id: "molarity", title: "Molarity", symbol: "Mo", category: "Solutions & buffers",
    summary: "Mass needed for a solution, or its volume or concentration.",
    keywords: "molar mass weigh grams solution make stock mw formula weight",
    render(root) {
      let solveFor = "mass";
      const upd = () => run();
      const mw = numberField({ label: "Molecular weight", value: "58.44", units: { "g/mol": 1 }, hint: "Formula weight from the bottle; e.g. NaCl 58.44", onChange: upd });
      const conc = numberField({ label: "Concentration", value: "1", units: U.MOLAR, unit: "M", onChange: upd });
      const vol = numberField({ label: "Volume", value: "500", units: U.VOLUME, unit: "mL", onChange: upd });
      const mass = numberField({ label: "Mass", value: "", units: U.MASS, unit: "g", onChange: upd });
      const fields = { mass, conc, vol };
      const mode = segmented({ label: "Calculate", value: solveFor, options: [
        { value: "mass", label: "Mass" }, { value: "vol", label: "Volume" }, { value: "conc", label: "Concentration" }],
        onChange: (v) => { solveFor = v; refresh(); } });
      const refresh = () => {
        for (const [k, f] of Object.entries(fields)) f.el.classList.toggle("is-hidden", k === solveFor);
        run();
      };
      const result = layout(root, {
        inputs: [mode.el, mw.el, conc.el, vol.el, mass.el],
        method: "<p><b>mass (g) = concentration (mol/L) × volume (L) × molecular weight (g/mol)</b></p>" +
          "<p>Use the formula weight on the label, including any water of hydration (e.g. CaCl₂·2H₂O = 147.01 g/mol, not 110.98).</p>",
      });
      /** The answer here is usually the stock a dilution starts from, so offer to carry it over. */
      function chainNote(molar, unit, text) {
        if (!(molar > 0)) return text;
        const link = h("a", { class: "chain-link", href: "#/dilution" }, "\u2192 Dilute (C1\u00b7V1)");
        link.addEventListener("click", (e) => {
          e.preventDefault();
          // base() multiplies by the unit factor, so divide by the same one rather than going
          // through concFromBase, which reads a different unit table.
          LK.handoff.send("dilution", { c1: { value: U.fmt(molar / U.MOLAR[unit]), unit } });
        });
        return h("span", null, text ? text + " " : "", link);
      }

      function run() {
        compute(result, () => {
          const v = { mw: mw.value(), conc: conc.base(), volume: vol.base(), mass: mass.base() };
          if (solveFor === "mass") v.mass = null; else if (solveFor === "vol") v.volume = null; else v.conc = null;
          if ([v.mw, v.conc, v.volume, v.mass].filter((x) => x !== null && isNaN(x)).length) return { empty: "Fill in the inputs to see the result." };
          const r = S.molarity(v);
          const primary = solveFor === "mass" ? { label: "Weigh out", value: U.best(r.mass, U.MASS).text }
            : solveFor === "vol" ? { label: "Final volume", value: U.best(r.volume, U.VOLUME).text }
            : { label: "Concentration", value: U.best(r.conc, U.MOLAR).text };
          return { primary, rows: [["Amount of substance", U.best(r.moles, U.AMOUNT).text],
            ["Mass", U.best(r.mass, U.MASS).text], ["Volume", U.best(r.volume, U.VOLUME).text], ["Concentration", U.best(r.conc, U.MOLAR).text]],
            note: chainNote(r.conc, conc.unit(), solveFor === "mass"
              ? "Dissolve in less than the final volume, then bring up to volume." : null) };
        });
      }
      refresh();
    },
  });
})(window.LK);
