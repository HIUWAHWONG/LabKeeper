/* LabKeeper - solution calculations: molarity, dilution (C1V1 = C2V2), serial dilution.
 * All functions take and return base units (g, L, mol/L) unless noted. */
(function (root) {
  "use strict";
  const U = typeof module !== "undefined" && module.exports ? require("./units.js") : root.LK.units;

  function positive(name, v) {
    if (!(typeof v === "number" && isFinite(v) && v > 0)) throw new Error(name + " must be a number greater than 0.");
  }

  /** Molarity: mass (g) = concentration (mol/L) × volume (L) × MW (g/mol). Give any three; returns all four. */
  function molarity({ mass, volume, conc, mw }) {
    positive("Molecular weight", mw);
    const missing = [mass, volume, conc].filter((v) => v === undefined || v === null || isNaN(v)).length;
    if (missing !== 1) throw new Error("Enter exactly two of mass, volume and concentration.");
    if (mass === undefined || mass === null || isNaN(mass)) {
      positive("Volume", volume); positive("Concentration", conc);
      mass = conc * volume * mw;
    } else if (volume === undefined || volume === null || isNaN(volume)) {
      positive("Mass", mass); positive("Concentration", conc);
      volume = mass / (mw * conc);
    } else {
      positive("Mass", mass); positive("Volume", volume);
      conc = mass / (mw * volume);
    }
    return { mass, volume, conc, mw, moles: conc * volume };
  }

  /** C1·V1 = C2·V2. Concentrations are [value, unit] pairs of the same family; volumes in L.
   * Leave exactly one of c1, v1, c2, v2 empty (null). Returns all four in base units plus the diluent volume. */
  function dilution({ c1, c1Unit, v1, c2, c2Unit, v2 }) {
    if (U.concFamily(c1Unit) !== U.concFamily(c2Unit)) {
      throw new Error("Stock and final concentration must use the same kind of unit (e.g. both molar or both mass/volume).");
    }
    const vals = { c1: c1, v1: v1, c2: c2, v2: v2 };
    const empty = Object.keys(vals).filter((k) => vals[k] === null || vals[k] === undefined || isNaN(vals[k]));
    if (empty.length !== 1) throw new Error("Leave exactly one value empty: it will be calculated.");
    let C1 = empty[0] === "c1" ? null : U.concToBase(c1, c1Unit);
    let C2 = empty[0] === "c2" ? null : U.concToBase(c2, c2Unit);
    let V1 = v1, V2 = v2;
    for (const [k, v] of [["Stock concentration", C1], ["Stock volume", V1], ["Final concentration", C2], ["Final volume", V2]]) {
      if (v !== null && v !== undefined && !isNaN(v)) positive(k, v);
    }
    switch (empty[0]) {
      case "c1": C1 = (C2 * V2) / V1; break;
      case "v1": V1 = (C2 * V2) / C1; break;
      case "c2": C2 = (C1 * V1) / V2; break;
      case "v2": V2 = (C1 * V1) / C2; break;
    }
    if (C2 > C1 * (1 + 1e-9)) throw new Error("The final concentration cannot be higher than the stock concentration.");
    return { c1: C1, v1: V1, c2: C2, v2: V2, diluent: V2 - V1, factor: C1 / C2, solved: empty[0] };
  }

  /** Serial dilution: `steps` tubes, each diluted `factor`-fold from the previous one, each holding `volume` (L)
   * before its transfer to the next tube. Returns one row per tube. */
  function serialDilution({ stock, factor, steps, volume }) {
    positive("Starting concentration", stock);
    if (!(factor > 1)) throw new Error("Dilution factor must be greater than 1.");
    if (!(Number.isInteger(steps) && steps >= 1 && steps <= 50)) throw new Error("Number of dilutions must be a whole number from 1 to 50.");
    positive("Volume per tube", volume);
    const transfer = volume / factor;
    const rows = [];
    for (let i = 1; i <= steps; i++) {
      rows.push({ tube: i, conc: stock / Math.pow(factor, i), totalFactor: Math.pow(factor, i), transfer, diluent: volume - transfer });
    }
    return rows;
  }

  const api = { molarity, dilution, serialDilution };
  root.LK = root.LK || {};
  root.LK.solutions = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
