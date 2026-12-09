/* DNA ligation molar ratio calculator. */
(function (LK) {
  "use strict";
  const { h, numberField, layout, compute } = LK.ui;
  const U = LK.units;

  LK.registerTool({
    id: "ligation",
    title: "DNA ligation",
    symbol: "Li",
    category: "Cloning & PCR",
    summary: "Calculate insert DNA mass (ng) and volume (µL) required for vector-to-insert molar ratios.",
    keywords: "ligation cloning vector insert molar ratio bp ng t4 dna ligase gibson assembly",
    render(root) {
      const upd = () => run();

      const vecLen = numberField({ label: "Vector length (bp)", value: "5400", onChange: upd });
      const vecMass = numberField({ label: "Vector mass (ng)", value: "50", onChange: upd });
      const insLen = numberField({ label: "Insert length (bp)", value: "1200", onChange: upd });
      const ratio = numberField({ label: "Insert : Vector molar ratio (e.g., 3 for 3:1)", value: "3", onChange: upd });
      const insConc = numberField({ label: "Insert concentration (ng/µL, optional)", value: "", placeholder: "optional: calculates µL", onChange: upd });

      // A concentration measured in the DNA & RNA quantity tool, consumed once.
      const given = LK.handoff.take("ligation");
      if (given) LK.handoff.apply(insConc, given.insConc);

      const result = layout(root, {
        inputs: [
          h("p", { class: "lead" }, "Determine the exact nanograms of insert DNA needed for standard T4 DNA ligation or Gibson assembly."),
          vecLen.el,
          vecMass.el,
          insLen.el,
          ratio.el,
          insConc.el,
        ],
        method:
          "<p><b>Insert mass (ng) = Vector mass (ng) &times; (Insert bp &divide; Vector bp) &times; Molar Ratio</b></p>" +
          "<p>Standard cohesive-end (sticky) ligations typically use a <b>3:1</b> insert-to-vector molar ratio, while blunt-end ligations often require <b>5:1 to 7:1</b>.</p>",
      });

      function run() {
        compute(result, () => {
          const vl = vecLen.value();
          const vm = vecMass.value();
          const il = insLen.value();
          const r = ratio.value();
          const ic = insConc.value();

          if ([vl, vm, il, r].some((x) => isNaN(x) || x <= 0)) {
            return { empty: "Enter positive values for vector length, vector mass, insert length, and molar ratio." };
          }

          const insertMass = vm * (il / vl) * r;
          const rows = [
            ["Insert DNA mass", U.fmt(insertMass) + " ng"],
            ["Vector DNA mass", U.fmt(vm) + " ng"],
            ["Molar ratio (Insert : Vector)", U.fmt(r) + " : 1"],
            ["Total DNA in reaction", U.fmt(vm + insertMass) + " ng"],
          ];

          let primaryLabel = "Required insert mass";
          let primaryValue = U.fmt(insertMass) + " ng";

          if (!isNaN(ic) && ic > 0) {
            const volUl = insertMass / ic;
            rows.splice(1, 0, ["Insert volume to add", U.fmt(volUl) + " µL"]);
            primaryLabel = "Insert mass & volume";
            primaryValue = U.fmt(insertMass) + " ng (" + U.fmt(volUl) + " µL)";
          }

          return {
            primary: { label: primaryLabel, value: primaryValue },
            rows,
            note: insertMass < 5 ? "Very small insert mass (< 5 ng): consider increasing vector mass to 100 ng for easier pipetting." : undefined,
          };
        });
      }

      run();
    },
  });
})(window.LK);
