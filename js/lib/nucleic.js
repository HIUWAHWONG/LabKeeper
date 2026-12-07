/* LabKeeper - nucleic acid calculations: sequence handling, oligo Tm / GC / MW, A260 quantification,
 * mass <-> moles <-> copies. */
(function (root) {
  "use strict";

  const AVOGADRO = 6.02214076e23;
  const R = 1.987; // cal / (K·mol)

  const COMP = { A: "T", T: "A", G: "C", C: "G", U: "A", R: "Y", Y: "R", S: "S", W: "W", K: "M", M: "K",
    B: "V", V: "B", D: "H", H: "D", N: "N" };

  /** Upper-case, drop spaces, digits and line breaks (pasted FASTA bodies, numbered sequences). */
  function clean(seq) {
    return String(seq || "").replace(/^>.*$/gm, "").toUpperCase().replace(/[^A-Z]/g, "");
  }
  function invalidChars(seq, alphabet) {
    const bad = new Set();
    for (const c of seq) if (alphabet.indexOf(c) < 0) bad.add(c);
    return Array.from(bad);
  }
  function complement(seq, rna) {
    return clean(seq).split("").map((c) => (c === "A" && rna ? "U" : COMP[c] || "N")).join("");
  }
  function reverseComplement(seq, rna) { return complement(seq, rna).split("").reverse().join(""); }

  function counts(seq) {
    const c = { A: 0, C: 0, G: 0, T: 0, U: 0, other: 0 };
    for (const ch of seq) { if (ch in c) c[ch]++; else c.other++; }
    return c;
  }
  function gcPercent(seq) {
    const s = clean(seq); if (!s.length) return NaN;
    const c = counts(s);
    return ((c.G + c.C + (s.match(/S/g) || []).length) / s.length) * 100;
  }

  /** Wallace rule, for short oligos (< 14 nt) in ~0.9 M Na+: 2(A+T) + 4(G+C). */
  function tmWallace(seq) {
    const c = counts(clean(seq));
    return 2 * (c.A + c.T) + 4 * (c.G + c.C);
  }

  // SantaLucia (1998) unified nearest-neighbor parameters: dH (kcal/mol), dS (cal/K·mol).
  const NN = {
    AA: [-7.9, -22.2], TT: [-7.9, -22.2], AT: [-7.2, -20.4], TA: [-7.2, -21.3],
    CA: [-8.5, -22.7], TG: [-8.5, -22.7], GT: [-8.4, -22.4], AC: [-8.4, -22.4],
    CT: [-7.8, -21.0], AG: [-7.8, -21.0], GA: [-8.2, -22.2], TC: [-8.2, -22.2],
    CG: [-10.6, -27.2], GC: [-9.8, -24.4], GG: [-8.0, -19.9], CC: [-8.0, -19.9],
  };
  const INIT_GC = [0.1, -2.8], INIT_AT = [2.3, 4.1], SYM = [0, -1.4];

  /** Nearest-neighbor Tm (°C) of a DNA duplex formed by `seq` and its perfect complement.
   * oligoNM: oligo concentration in nM (each strand; Tm uses C/4 for two non-complementary strands, C for a
   * self-complementary one). naMM: monovalent cation concentration in mM, applied with the SantaLucia (1998)
   * entropy correction 0.368·(N-1)·ln[Na+]. */
  function tmNearestNeighbor(seq, opts) {
    const s = clean(seq);
    const o = Object.assign({ oligoNM: 250, naMM: 50 }, opts || {});
    if (s.length < 2) throw new Error("Enter at least 2 bases.");
    const bad = invalidChars(s, "ACGT");
    if (bad.length) throw new Error("Tm needs A, C, G and T only (found: " + bad.join(", ") + ").");
    if (!(o.oligoNM > 0) || !(o.naMM > 0)) throw new Error("Concentrations must be greater than 0.");
    let dH = 0, dS = 0;
    for (let i = 0; i < s.length - 1; i++) { const p = NN[s.substr(i, 2)]; dH += p[0]; dS += p[1]; }
    for (const end of [s[0], s[s.length - 1]]) {
      const p = end === "G" || end === "C" ? INIT_GC : INIT_AT; dH += p[0]; dS += p[1];
    }
    const selfComp = s === reverseComplement(s);
    if (selfComp) { dH += SYM[0]; dS += SYM[1]; }
    dS += 0.368 * (s.length - 1) * Math.log(o.naMM / 1000);
    const ct = o.oligoNM * 1e-9;
    const k = selfComp ? ct : ct / 4;
    return { tm: (dH * 1000) / (dS + R * Math.log(k)) - 273.15, dH, dS, selfComplementary: selfComp };
  }

  /** Molecular weight (g/mol) of an unmodified single-stranded DNA oligo with 5'-OH (IDT formula). */
  function oligoMW(seq) {
    const s = clean(seq);
    const bad = invalidChars(s, "ACGT");
    if (bad.length) throw new Error("Molecular weight needs A, C, G and T only (found: " + bad.join(", ") + ").");
    if (!s.length) return NaN;
    const c = counts(s);
    return c.A * 313.21 + c.T * 304.2 + c.C * 289.18 + c.G * 329.21 - 61.96;
  }

  // A260 = 1.0 (1 cm path) corresponds to these concentrations, in ng/µL.
  const A260_FACTOR = { dsDNA: 50, ssDNA: 33, RNA: 40 };

  /** Concentration (ng/µL) from absorbance. factor: ng/µL per A260 unit; dilution: fold dilution of the measured sample. */
  function a260Concentration({ a260, factor, dilution, pathCm }) {
    if (!(a260 >= 0)) throw new Error("A260 must be 0 or more.");
    if (!(factor > 0)) throw new Error("Choose the nucleic acid type or enter a factor.");
    return (a260 / (pathCm || 1)) * factor * (dilution || 1);
  }

  /** Purity ratio guidance (typical values for pure samples). */
  function purityNote(kind, ratio, which) {
    if (!isFinite(ratio)) return "";
    if (which === "260/280") {
      const target = kind === "RNA" ? 2.0 : 1.8;
      if (ratio < target - 0.2) return "Low: possible protein or phenol contamination (pure " + (kind === "RNA" ? "RNA ≈ 2.0" : "DNA ≈ 1.8") + ").";
      if (ratio > target + 0.25) return "High: often RNA in a DNA prep, or an unusual blank.";
      return "Typical for pure " + (kind === "RNA" ? "RNA" : "DNA") + ".";
    }
    if (ratio < 1.8) return "Low: possible carry-over of salts, guanidine, carbohydrate or phenol (pure ≈ 2.0–2.2).";
    if (ratio > 2.4) return "High: check the blank.";
    return "Typical for a clean sample.";
  }

  // Average molecular weights (g/mol) as used by common biochemistry calculators (NEB).
  function polymerMW(kind, length) {
    if (!(length > 0)) throw new Error("Length must be greater than 0.");
    switch (kind) {
      case "dsDNA": return length * 617.96 + 36.04;
      case "ssDNA": return length * 308.97 + 18.02;
      case "RNA": return length * 320.5 + 159.0;
      default: throw new Error("Unknown molecule type: " + kind);
    }
  }
  /** Mass (g) -> moles and copies for a molecule of `length` bp/nt. */
  function massToMoles(kind, length, massG) {
    const mw = polymerMW(kind, length);
    const mol = massG / mw;
    return { mw, mol, copies: mol * AVOGADRO };
  }
  function molesToMass(kind, length, mol) {
    const mw = polymerMW(kind, length);
    return { mw, mass: mol * mw, copies: mol * AVOGADRO };
  }

  const api = { AVOGADRO, A260_FACTOR, clean, invalidChars, complement, reverseComplement, counts, gcPercent,
    tmWallace, tmNearestNeighbor, oligoMW, a260Concentration, purityNote, polymerMW, massToMoles, molesToMass };
  root.LK = root.LK || {};
  root.LK.nucleic = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
