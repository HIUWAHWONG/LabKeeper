// Run with:  node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const U = require("../js/lib/units.js");
const S = require("../js/lib/solutions.js");
const N = require("../js/lib/nucleic.js");
const B = require("../js/lib/bench.js");

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ""} expected ${b}, got ${a}`);

// ---------- units ----------
test("number parsing accepts common formats and rejects junk", () => {
  assert.equal(U.num("1,000"), 1000);
  assert.equal(U.num(" 2.5 "), 2.5);
  assert.equal(U.num("1e-3"), 0.001);
  assert.equal(U.num(".5"), 0.5);
  assert.ok(Number.isNaN(U.num("")));
  assert.ok(Number.isNaN(U.num("12abc")));
});

test("formatting keeps significant figures and picks readable units", () => {
  assert.equal(U.fmt(0.0012346, 4), "0.001235");
  assert.equal(U.fmt(1500, 3), "1500");
  assert.equal(U.fmt(16060.4, 5), "16,060");
  assert.equal(U.fmt(1234567.891, 9), "1,234,567.89");
  assert.equal(U.fmt(2.5e-6, 3), "2.5 × 10⁻⁶");
  assert.equal(U.best(0.0025, U.MASS).text, "2.5 mg");
  assert.equal(U.best(2.5e-5, U.VOLUME).text, "25 µL");
});

test("concentration units convert within a family only", () => {
  close(U.concToBase(1, "ng/µL"), U.concToBase(1, "µg/mL"), 1e-15);
  assert.equal(U.concFamily("mM"), "molar");
  assert.throws(() => U.concFamily("furlongs"));
});

// ---------- solutions ----------
test("molarity: 500 mL of 1 M NaCl needs 29.22 g", () => {
  const r = S.molarity({ volume: 0.5, conc: 1, mw: 58.44 });
  close(r.mass, 29.22, 1e-9);
});

test("molarity: solve volume and concentration", () => {
  close(S.molarity({ mass: 29.22, conc: 1, mw: 58.44 }).volume, 0.5, 1e-12);
  close(S.molarity({ mass: 29.22, volume: 0.5, mw: 58.44 }).conc, 1, 1e-12);
  assert.throws(() => S.molarity({ mass: 1, volume: 1, conc: 1, mw: 1 }), /exactly two/);
  assert.throws(() => S.molarity({ volume: 1, conc: 1, mw: 0 }), /greater than 0/);
});

test("dilution: 10 µM primer from 100 µM stock, 100 µL final -> 10 µL stock + 90 µL diluent", () => {
  const r = S.dilution({ c1: 100, c1Unit: "µM", v1: null, c2: 10, c2Unit: "µM", v2: 100e-6 });
  close(r.v1, 10e-6, 1e-15);
  close(r.diluent, 90e-6, 1e-15);
  close(r.factor, 10, 1e-12);
});

test("dilution: mixed units in one family, and errors", () => {
  const r = S.dilution({ c1: 1, c1Unit: "mg/mL", v1: 5e-6, c2: 50, c2Unit: "ng/µL", v2: null });
  close(r.v2, 100e-6, 1e-15);
  const x = S.dilution({ c1: 10, c1Unit: "X", v1: null, c2: 1, c2Unit: "X", v2: 1 });
  close(x.v1, 0.1, 1e-12);
  assert.throws(() => S.dilution({ c1: 1, c1Unit: "M", v1: null, c2: 1, c2Unit: "mg/mL", v2: 1 }), /same kind/);
  assert.throws(() => S.dilution({ c1: 1, c1Unit: "M", v1: null, c2: 2, c2Unit: "M", v2: 1 }), /cannot be higher/);
  assert.throws(() => S.dilution({ c1: 1, c1Unit: "M", v1: null, c2: null, c2Unit: "M", v2: 1 }), /exactly one/);
});

test("serial dilution: 1:10 series", () => {
  const rows = S.serialDilution({ stock: 1, factor: 10, steps: 4, volume: 1e-3 });
  assert.equal(rows.length, 4);
  close(rows[3].conc, 1e-4, 1e-18);
  close(rows[0].transfer, 1e-4, 1e-15);
  close(rows[0].diluent, 9e-4, 1e-15);
  assert.throws(() => S.serialDilution({ stock: 1, factor: 1, steps: 3, volume: 1 }), /greater than 1/);
});

// ---------- nucleic acids ----------
test("sequence cleaning and reverse complement", () => {
  assert.equal(N.clean(">primer\n1 acgt nn\n"), "ACGTNN");
  assert.equal(N.reverseComplement("AACGTTG"), "CAACGTT");
  assert.equal(N.reverseComplement("ACGR"), "YCGT");
  assert.equal(N.complement("ACGU", true), "UGCA");
  close(N.gcPercent("GGCCAATT"), 50, 1e-12);
});

test("Wallace Tm", () => { assert.equal(N.tmWallace("ACGTACGTAC"), 30); });

test("nearest-neighbor Tm matches Biopython (SantaLucia 1998, Na+ entropy correction)", () => {
  const ref = require(path.join(__dirname, "tm_reference.json"));
  for (const r of ref) close(N.tmNearestNeighbor(r.seq, { oligoNM: 250, naMM: r.na }).tm, r.tm, 0.01, r.seq + " @" + r.na + " mM");
});

test("nearest-neighbor Tm rejects ambiguous bases", () => {
  assert.throws(() => N.tmNearestNeighbor("ACGTNACGT"), /A, C, G and T only/);
});

test("oligo molecular weight (IDT formula)", () => {
  // M13 forward (-20): GTAAAACGACGGCCAGT  (A6 C5 G4 T2... computed by hand below)
  const s = "GTAAAACGACGGCCAGT";
  const c = N.counts(s);
  const expected = c.A * 313.21 + c.T * 304.2 + c.C * 289.18 + c.G * 329.21 - 61.96;
  close(N.oligoMW(s), expected, 1e-9);
  close(N.oligoMW("A"), 251.25, 1e-9);
});

test("A260 quantification and purity notes", () => {
  close(N.a260Concentration({ a260: 0.5, factor: 50, dilution: 10 }), 250, 1e-12);
  assert.match(N.purityNote("dsDNA", 1.82, "260/280"), /Typical/);
  assert.match(N.purityNote("dsDNA", 1.4, "260/280"), /Low/);
  assert.match(N.purityNote("RNA", 1.5, "260/230"), /Low/);
});

test("mass, moles and copies (NEB average weights)", () => {
  // 1 µg of a 1,000 bp dsDNA = 1e-6 / 617,996.04 mol ≈ 1.618 pmol ≈ 9.745e11 copies
  const r = N.massToMoles("dsDNA", 1000, 1e-6);
  close(r.mw, 617996.04, 1e-6);
  close(r.mol * 1e12, 1.6181, 1e-3);
  close(r.copies / 1e11, 9.745, 1e-3);
  close(N.molesToMass("RNA", 100, 1e-12).mass, 1e-12 * (100 * 320.5 + 159), 1e-24);
});

// ---------- bench ----------
test("centrifuge: 13,000 rpm at 8.5 cm ≈ 16,060 × g and back", () => {
  const g = B.rpmToRcf(13000, 8.5);
  close(g, 1.118e-5 * 8.5 * 13000 * 13000, 1e-6);
  close(B.rcfToRpm(g, 8.5), 13000, 1e-6);
});

test("hemocytometer: 200 live + 20 dead in 4 squares, 1:1 trypan blue", () => {
  const r = B.hemocytometer({ live: 200, dead: 20, squares: 4, dilution: 2 });
  close(r.liveMl, 1e6, 1e-6);
  close(r.viability, 90.909, 1e-3);
});

test("seeding: 24 wells × 50,000 cells in 0.5 mL from 1e6 cells/mL, 10% extra", () => {
  const r = B.seeding({ cellsPerMl: 1e6, cellsPerWell: 5e4, wells: 24, volumePerWell: 0.5, extraPct: 10 });
  close(r.suspension, 1.32, 1e-12);
  close(r.medium, 13.2 - 1.32, 1e-12);
  assert.throws(() => B.seeding({ cellsPerMl: 1e4, cellsPerWell: 5e4, wells: 2, volumePerWell: 0.5 }), /too dilute/);
});

test("PCR master mix with 10% extra and water fill", () => {
  const r = B.masterMix({ components: [{ name: "2X mix", perRxn: 12.5 }, { name: "Fwd", perRxn: 1 }, { name: "Rev", perRxn: 1 }],
    reactions: 10, extraPct: 10, rxnVolume: 25, templateVolume: 2 });
  const water = r.rows.find((x) => x.name === "Nuclease-free water");
  close(water.perRxn, 8.5, 1e-12);
  close(water.total, 93.5, 1e-9);
  close(r.mixPerRxn, 23, 1e-12);
  assert.throws(() => B.masterMix({ components: [{ name: "x", perRxn: 30 }], reactions: 1, rxnVolume: 25 }), /more than the reaction/);
});
