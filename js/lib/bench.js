/* LabKeeper - everyday bench calculations: centrifuge speed, cell counting and seeding, PCR master mix. */
(function (root) {
  "use strict";

  // ---- Centrifuge: RCF (× g) = 1.118 × 10⁻⁵ × r (cm) × rpm² ----
  const RCF_K = 1.118e-5;
  function rpmToRcf(rpm, radiusCm) {
    if (!(rpm > 0) || !(radiusCm > 0)) throw new Error("Speed and rotor radius must be greater than 0.");
    return RCF_K * radiusCm * rpm * rpm;
  }
  function rcfToRpm(rcf, radiusCm) {
    if (!(rcf > 0) || !(radiusCm > 0)) throw new Error("Force and rotor radius must be greater than 0.");
    return Math.sqrt(rcf / (RCF_K * radiusCm));
  }

  // ---- Hemocytometer ----
  /** Cells/mL from a hemocytometer: mean count per large (1 mm²) square × dilution factor × 10⁴.
   * live, dead: total counted in `squares` large squares (dead optional, e.g. trypan blue). */
  function hemocytometer({ live, dead, squares, dilution }) {
    if (!(live >= 0)) throw new Error("Enter the number of live cells counted.");
    if (!(Number.isInteger(squares) && squares >= 1)) throw new Error("Number of squares counted must be a whole number of 1 or more.");
    if (!(dilution >= 1)) throw new Error("Dilution factor must be 1 or more (1:1 trypan blue = 2).");
    const d = dead >= 0 ? dead : 0;
    const liveMl = (live / squares) * dilution * 1e4;
    const totalMl = ((live + d) / squares) * dilution * 1e4;
    return { liveMl, totalMl, viability: live + d > 0 ? (live / (live + d)) * 100 : NaN, perSquare: live / squares };
  }

  /** Volume of cell suspension (mL) needed to seed `wells` wells with `cellsPerWell` cells each,
   * in `volumePerWell` mL, plus `extraPct` % to cover pipetting loss. */
  function seeding({ cellsPerMl, cellsPerWell, wells, volumePerWell, extraPct }) {
    if (!(cellsPerMl > 0)) throw new Error("Cell concentration must be greater than 0.");
    if (!(cellsPerWell > 0) || !(Number.isInteger(wells) && wells >= 1) || !(volumePerWell > 0)) {
      throw new Error("Cells per well, number of wells and volume per well must be greater than 0.");
    }
    const factor = 1 + (extraPct > 0 ? extraPct : 0) / 100;
    const totalCells = cellsPerWell * wells * factor;
    const totalVolume = volumePerWell * wells * factor;
    const suspension = totalCells / cellsPerMl;
    if (suspension > totalVolume * (1 + 1e-9)) {
      throw new Error("The cells are too dilute: you would need more suspension than the total volume. Spin down and resuspend in less medium.");
    }
    return { totalCells, totalVolume, suspension, medium: totalVolume - suspension, targetPerMl: cellsPerWell / volumePerWell };
  }

  // ---- PCR master mix ----
  /** components: [{name, perRxn (µL)}]; water fills each reaction up to rxnVolume minus template. */
  function masterMix({ components, reactions, extraPct, rxnVolume, templateVolume }) {
    if (!(Number.isInteger(reactions) && reactions >= 1)) throw new Error("Number of reactions must be a whole number of 1 or more.");
    if (!(rxnVolume > 0)) throw new Error("Reaction volume must be greater than 0.");
    const tpl = templateVolume > 0 ? templateVolume : 0;
    const used = components.reduce((s, c) => s + (c.perRxn > 0 ? c.perRxn : 0), 0);
    const water = rxnVolume - tpl - used;
    if (water < -1e-9) throw new Error("The components add up to more than the reaction volume.");
    const n = reactions * (1 + (extraPct > 0 ? extraPct : 0) / 100);
    const rows = components.filter((c) => c.perRxn > 0).map((c) => ({ name: c.name, perRxn: c.perRxn, total: c.perRxn * n }));
    rows.push({ name: "Nuclease-free water", perRxn: Math.max(0, water), total: Math.max(0, water) * n });
    const mixPerRxn = rxnVolume - tpl;
    return { rows, reactionsWithExtra: n, mixPerRxn, mixTotal: mixPerRxn * n, templateVolume: tpl };
  }

  const api = { rpmToRcf, rcfToRpm, hemocytometer, seeding, masterMix };
  root.LK = root.LK || {};
  root.LK.bench = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
