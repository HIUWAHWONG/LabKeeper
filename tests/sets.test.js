// Set intersections for the UpSet plot.  Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../js/lib/sets.js");

const A = { name: "A", items: ["x", "y", "z", "q"] };
const B = { name: "B", items: ["y", "z", "w"] };
const C = { name: "C", items: ["z", "w", "v"] };

test("a pasted list is read the same however it was separated", () => {
  const want = ["TP53", "MYC", "VEGFA"];
  for (const text of ["TP53\nMYC\nVEGFA", "TP53, MYC, VEGFA", "TP53\tMYC\tVEGFA", "TP53;MYC;VEGFA",
    "  TP53 ,\n MYC ,, VEGFA ,", '"TP53"\n"MYC"\n"VEGFA"']) {
    assert.deepEqual(S.parseList(text).items, want, JSON.stringify(text));
  }
});

test("duplicates are dropped, and the first spelling is the one kept", () => {
  const r = S.parseList("TP53\ntp53\nMYC\nTP53", { caseInsensitive: true });
  assert.deepEqual(r.items, ["TP53", "MYC"]);
  assert.equal(r.duplicates, 2);
  // Matching case-sensitively, those are three different genes.
  assert.deepEqual(S.parseList("TP53\ntp53\nMYC").items, ["TP53", "tp53", "MYC"]);
  // The spelling kept is the first one seen, not the folded key.
  assert.deepEqual(S.parseList("tp53\nTP53", { caseInsensitive: true }).items, ["tp53"]);
});

test("the intersections partition the elements", () => {
  const r = S.intersections([A, B, C]);
  assert.equal(r.elements, 6);
  assert.deepEqual(r.setSizes, [4, 3, 3]);
  // This is the property that makes an UpSet plot readable and a Venn diagram not: the bars add up.
  assert.equal(r.intersections.reduce((t, i) => t + i.size, 0), r.elements);
  assert.equal(r.total, 6);
  const byMask = Object.fromEntries(r.intersections.map((i) => [i.mask, i.items.join(",")]));
  assert.equal(byMask[1], "q,x", "A alone");
  assert.equal(byMask[3], "y", "A and B only — not z, which is in C too");
  assert.equal(byMask[7], "z", "all three");
  assert.equal(byMask[4], "v", "C alone");
  assert.equal(byMask[2], undefined, "B alone is empty and is not listed");
});

test("sharedBy is the other reading, and the two differ where it matters", () => {
  // Everything in A and B, including what is also in C.
  assert.deepEqual(S.sharedBy([A, B, C], [0, 1]), ["y", "z"]);
  // The bar for "A and B only" holds just y.
  const ab = S.intersections([A, B, C]).intersections.find((i) => i.mask === 3);
  assert.deepEqual(ab.items, ["y"]);
  assert.deepEqual(S.sharedBy([A, B, C], [0, 1, 2]), ["z"]);
  assert.deepEqual(S.sharedBy([A, B, C], []), []);
});

test("empty combinations appear only when asked for", () => {
  const without = S.intersections([A, B, C]);
  assert.ok(!without.intersections.some((i) => i.size === 0));
  const with_ = S.intersections([A, B, C], { includeEmpty: true });
  assert.equal(with_.intersections.length, 7, "2^3 - 1 combinations");
  assert.ok(with_.intersections.some((i) => i.mask === 2 && i.size === 0), "B alone, empty");
  assert.equal(with_.intersections.reduce((t, i) => t + i.size, 0), 6, "the empties add nothing");
});

test("sorting is by what it says, and is stable for the same data", () => {
  const bySize = S.intersections([A, B, C], { sort: "size" }).intersections;
  for (let i = 1; i < bySize.length; i++) assert.ok(bySize[i].size <= bySize[i - 1].size, "sizes descend");
  const byDegree = S.intersections([A, B, C], { sort: "degree" }).intersections;
  for (let i = 1; i < byDegree.length; i++) assert.ok(byDegree[i].degree >= byDegree[i - 1].degree, "degrees ascend");
  // Same input, same order: a Map's enumeration order must not reach the drawing.
  const again = S.intersections([A, B, C], { sort: "size" }).intersections;
  assert.deepEqual(bySize.map((i) => i.mask), again.map((i) => i.mask));
});

test("a limit keeps the biggest and says what it left out", () => {
  const sets = [
    { name: "A", items: ["a1", "a2", "a3", "a4", "s"] },
    { name: "B", items: ["b1", "b2", "s"] },
    { name: "C", items: ["c1", "s"] },
  ];
  const r = S.intersections(sets, { sort: "size", limit: 2 });
  assert.equal(r.intersections.length, 2);
  assert.equal(r.intersections[0].size, 4, "A alone is the biggest");
  assert.equal(r.hidden, 2, "two combinations were left out");
  assert.equal(r.hidden + r.intersections.length, 4);
  assert.equal(r.shown + r.hiddenElements, r.total, "what is shown plus what is hidden is everything");
});

test("case folding changes what overlaps", () => {
  const up = { name: "up", items: ["TP53", "MYC"] };
  const low = { name: "low", items: ["tp53", "egfr"] };
  const strict = S.intersections([up, low]);
  assert.equal(strict.elements, 4, "four distinct strings");
  assert.ok(!strict.intersections.some((i) => i.degree === 2), "nothing overlaps");
  const loose = S.intersections([up, low], { caseInsensitive: true });
  assert.equal(loose.elements, 3);
  const both = loose.intersections.find((i) => i.degree === 2);
  assert.equal(both.size, 1);
  assert.deepEqual(both.items, ["TP53"], "and keeps the first spelling seen");
});

test("eight sets is fine and the arithmetic still closes", () => {
  const sets = Array.from({ length: 8 }, (_, i) => ({
    name: "S" + i,
    // every element lands in a different combination of sets
    items: Array.from({ length: 40 }, (_, j) => "g" + j).filter((_, j) => (j >> i) & 1),
  }));
  const r = S.intersections(sets, { sort: "size", limit: 0 });
  assert.equal(r.intersections.reduce((t, i) => t + i.size, 0), r.elements);
  assert.ok(r.intersections.length > 8, "more combinations than sets");
  for (const i of r.intersections) assert.equal(i.sets.length, i.degree);
});

test("set intersection says what it cannot do", () => {
  assert.throws(() => S.intersections([A]), /at least two sets/);
  assert.throws(() => S.intersections([]), /at least two sets/);
  const many = Array.from({ length: 17 }, (_, i) => ({ name: "S" + i, items: ["a"] }));
  assert.throws(() => S.intersections(many), /not the tool for that/);
});

test("an element in no set is in no intersection", () => {
  const r = S.intersections([{ name: "A", items: [] }, { name: "B", items: ["x"] }]);
  assert.equal(r.elements, 1);
  assert.equal(r.setSizes[0], 0);
  assert.equal(r.intersections.length, 1);
  assert.equal(r.intersections[0].items[0], "x");
});
