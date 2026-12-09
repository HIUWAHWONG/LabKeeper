/* Dilution calculator: C1·V1 = C2·V2. */
(function (LK) {
  "use strict";
  const { h, numberField, layout, compute } = LK.ui;
  const U = LK.units, S = LK.solutions;

  LK.registerTool({
    id: "dilution", title: "Dilution", symbol: "Di", category: "Solutions & buffers",
    summary: "C1·V1 = C2·V2: how much stock to add, and how much diluent.",
    keywords: "c1v1 c2v2 dilute stock working solution x primer buffer",
    render(root) {
      const upd = () => run();
      const c1 = numberField({ label: "Stock concentration (C1)", value: "100", units: U.CONC, unit: "µM", onChange: upd });
      const v1 = numberField({ label: "Stock volume (V1)", value: "", units: U.VOLUME, unit: "µL", placeholder: "leave empty to calculate", onChange: upd });
      const c2 = numberField({ label: "Final concentration (C2)", value: "10", units: U.CONC, unit: "µM", onChange: upd });
      const v2 = numberField({ label: "Final volume (V2)", value: "100", units: U.VOLUME, unit: "µL", onChange: upd });
      // A concentration handed over from the molarity calculator, consumed once.
      const given = LK.handoff.take("dilution");
      if (given) { LK.handoff.apply(c1, given.c1); v1.set(""); }

      const result = layout(root, {
        inputs: [h("p", { class: "lead" }, "Leave one box empty: it will be calculated."), c1.el, v1.el, c2.el, v2.el],
        method: "<p><b>C1 × V1 = C2 × V2</b></p><p>Concentration units are converted for you within the same kind " +
          "(molar, mass per volume, X, %, U per volume). The diluent volume is V2 − V1.</p>",
      });
      function run() {
        compute(result, () => {
          const vals = [c1, v1, c2, v2].map((f) => f.value());
          if (vals.filter((x) => isNaN(x)).length !== 1) return { empty: "Fill in three values and leave one empty." };
          const r = S.dilution({ c1: c1.value(), c1Unit: c1.unit(), v1: v1.base(), c2: c2.value(), c2Unit: c2.unit(), v2: v2.base() });
          const showConc = (base, unit) => U.fmt(U.concFromBase(base, unit)) + " " + unit;
          const label = { c1: "Stock concentration", v1: "Add stock", c2: "Final concentration", v2: "Final volume" }[r.solved];
          const value = { c1: showConc(r.c1, c1.unit()), v1: U.best(r.v1, U.VOLUME).text, c2: showConc(r.c2, c2.unit()), v2: U.best(r.v2, U.VOLUME).text }[r.solved];
          return {
            primary: { label, value },
            rows: [["Stock", U.best(r.v1, U.VOLUME).text], ["Diluent", U.best(r.diluent, U.VOLUME).text],
              ["Final volume", U.best(r.v2, U.VOLUME).text], ["Dilution", "1 : " + U.fmt(r.factor)]],
          };
        });
      }
      run();
    },
  });
})(window.LK);
