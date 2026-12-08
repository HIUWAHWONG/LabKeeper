/* Primer secondary structure: nearest-neighbour free energies, dimers and hairpins.
   The expected numbers are worked out by hand from the SantaLucia (1998) dH/dS table. */
const test = require("node:test");
const assert = require("node:assert");
require("../js/lib/nucleic.js");
const N = globalThis.LK.nucleic;
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);

test("a nearest-neighbour step's free energy is dH − T·dS at 37 °C", () => {
  // GC: dH −9.8 kcal/mol, dS −24.4 cal/K·mol → −9.8 + 310.15 × 0.0244
  near(N.nnFreeEnergy("GC"), -2.2323, 1e-3, "ΔG(GC)");
  near(N.nnFreeEnergy("CG"), -2.1639, 1e-3, "ΔG(CG)");
  near(N.nnFreeEnergy("AA"), -1.0147, 1e-3, "ΔG(AA)");
  assert.strictEqual(N.nnFreeEnergy("XY"), null, "an unknown step has no value");
});

test("a run's free energy adds its stacks and both initiations", () => {
  // GCGC: three stacks (GC, CG, GC) plus two G·C initiations (0.1 + 310.15 × 0.0028 each)
  near(N.runEnergy("GCGC"), -4.692, 2e-3, "ΔG(GCGC)");
  assert.strictEqual(N.runEnergy("A"), 0, "a single base cannot stack");
  assert.ok(N.runEnergy("GGGGCCCC") < N.runEnergy("AAAATTTT"), "GC-rich runs are the more stable");
});

test("a fully self-complementary oligo pairs along its whole length", () => {
  const d = N.dimer("GGGGCCCC", "GGGGCCCC");
  assert.strictEqual(d.marks.filter(Boolean).length, 8, "every base is paired");
  assert.strictEqual(d.offset, 0);
  assert.ok(d.dg < -8, "and it binds strongly");
  assert.ok(d.threePrimeA && d.threePrimeB, "the 3' ends are in the duplex");
});

test("a 3'-end dimer is distinguished from one in the middle", () => {
  const end = N.dimer("AAAAAAAAAAGGGGCCCC", "AAAAAAAAAAGGGGCCCC");
  assert.ok(end.threePrimeA, "pairing that reaches the 3' end is flagged");
  const middle = N.dimer("GGGGCCCCAAAAAAAAAA", "GGGGCCCCAAAAAAAAAA");
  assert.ok(!middle.threePrimeA, "pairing that stops short of it is not");
});

test("primers that do not pair report nothing", () => {
  assert.strictEqual(N.dimer("AAAAAAAA", "AAAAAAAA"), null);
});

test("a hairpin is found, with its stem and loop measured", () => {
  const hp = N.hairpin("GCGCAAAAGCGC");
  assert.strictEqual(hp.stem, 4, "4 bp stem");
  assert.strictEqual(hp.loop, 4, "4 nt loop");
  near(hp.dg, N.runEnergy("GCGC") + N.loopPenalty(4), 1e-9, "stem energy plus the loop penalty");
  assert.strictEqual(N.hairpin("AAAAAAAAAAAA"), null, "a sequence that cannot fold back has none");
});

test("loop penalties grow with the loop, and are defined past the table", () => {
  assert.ok(N.loopPenalty(3) > 0 && N.loopPenalty(30) > N.loopPenalty(10));
});
