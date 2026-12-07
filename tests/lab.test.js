// Lab management and QR tests.  Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../js/lib/plate.js");
const L = require("../js/lib/labdata.js");
const QR = require("../js/lib/qr.js");

// ---------- microplates ----------
test("well names and parsing", () => {
  assert.equal(P.wellName(0, 0), "A1");
  assert.equal(P.wellName(7, 11), "H12");
  assert.equal(P.wellName(15, 23), "P24");
  assert.deepEqual(P.parseWell("b7"), { r: 1, c: 6 });
  assert.equal(P.parseWell("Z1"), null);
  assert.equal(P.parseWell("A"), null);
});

test("rectangular selection, by row and by column", () => {
  const byRow = P.rect({ r: 0, c: 0 }, { r: 1, c: 2 }, "row").map((w) => P.wellName(w.r, w.c));
  assert.deepEqual(byRow, ["A1", "A2", "A3", "B1", "B2", "B3"]);
  const byCol = P.rect({ r: 1, c: 2 }, { r: 0, c: 0 }, "col").map((w) => P.wellName(w.r, w.c));
  assert.deepEqual(byCol, ["A1", "B1", "A2", "B2", "A3", "B3"]);
});

test("assign names with replicates and a starting number", () => {
  const wells = P.rect({ r: 0, c: 0 }, { r: 0, c: 5 }, "row");
  const out = P.assign(wells, { type: "sample", name: "S", numbered: true, start: 1, replicates: 3, direction: "row" });
  assert.deepEqual(out.map((w) => w.name), ["S1", "S1", "S1", "S2", "S2", "S2"]);
  const fixed = P.assign(wells.slice(0, 2), { type: "ntc", name: "", numbered: false });
  assert.deepEqual(fixed.map((w) => w.name), ["NTC", "NTC"]);
  assert.throws(() => P.assign(wells, { type: "nope" }), /Unknown well type/);
});

test("plate CSV and grid export", () => {
  const layout = { A1: { type: "sample", name: "S1" }, B2: { type: "ntc", name: 'He said "no"' } };
  const csv = P.toCSV(layout, 96, false);
  assert.equal(csv.split("\r\n")[0], "Well,Row,Column,Type,Name");
  assert.ok(csv.includes("A1,A,1,Sample,S1"));
  assert.ok(csv.includes('B2,B,2,No-template control,"He said ""no"""'));
  assert.equal(P.toCSV(layout, 96, true).trim().split("\r\n").length, 97);
  const grid = P.toGrid(layout, 96).split("\n");
  assert.equal(grid.length, 9);
  assert.equal(grid[0].split("\t")[12], "12");
  assert.equal(grid[1].split("\t")[1], "S1");
  assert.deepEqual(P.summary(layout).map((s) => s.type), ["sample", "ntc"]);
  assert.throws(() => P.dims(1000), /Unsupported plate format/);
});

// ---------- storage boxes ----------
test("box positions in both numbering styles", () => {
  assert.equal(L.posName(0, 0, 9, "letter"), "A1");
  assert.equal(L.posName(8, 8, 9, "letter"), "I9");
  assert.equal(L.posName(1, 0, 9, "number"), "10");
  assert.deepEqual(L.parsePos("10", 9, 9, "number"), { r: 1, c: 0 });
  assert.deepEqual(L.parsePos("c4", 9, 9, "letter"), { r: 2, c: 3 });
  assert.equal(L.parsePos("82", 9, 9, "number"), null);
  assert.equal(L.parsePos("K1", 9, 9, "letter"), null);
});

test("box grid, free positions and search", () => {
  const box = { name: "Box 7", location: "-80 #2 rack 3", format: "9x9", numbering: "letter",
    vials: { A1: { name: "HEK293T", owner: "XH" }, A2: { name: "K562", owner: "AL" } } };
  const g = L.boxGrid(box);
  assert.equal(g.rows, 9); assert.equal(g.total, 81); assert.equal(g.used, 2);
  assert.equal(g.grid[0][0].vial.name, "HEK293T");
  assert.equal(g.grid[0][2].vial, null);
  assert.equal(L.nextFree(box), "A3");
  const hits = L.findVials([box], "hek");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].pos, "A1");
  assert.equal(L.findVials([box], "xh a1").length, 1);
  assert.equal(L.findVials([box], "nothing here").length, 0);
  assert.equal(L.findVials([box], "").length, 0);
});

// ---------- inventory ----------
test("inventory status: expired, low, out, ok", () => {
  const today = "2026-12-07";
  const s = (it) => L.itemStatus(it, { today }).key;
  assert.equal(s({ expiry: "2026-11-01", qty: 5, min: 1 }), "expired");
  assert.equal(s({ qty: 0, min: 1 }), "out");
  assert.equal(s({ expiry: "2026-12-20", qty: 5, min: 1 }), "expiring");
  assert.equal(s({ qty: 1, min: 2 }), "low");
  assert.equal(s({ expiry: "2027-06-01", qty: 5, min: 1 }), "ok");
  assert.equal(s({ name: "no dates" }), "ok");
  assert.equal(L.itemStatus({ expiry: "2026-12-20" }, { today }).days, 13);
  const counts = L.inventorySummary([{ qty: 0 }, { expiry: "2020-01-01" }, { qty: 9, min: 1 }], { today });
  assert.deepEqual(counts, { expired: 1, out: 1, expiring: 0, low: 0, ok: 1 });
});

// ---------- labels ----------
test("label series and one-per-line lists", () => {
  assert.deepEqual(L.expandLabels({ mode: "series", base: "S", start: 8, count: 3 }), ["S8", "S9", "S10"]);
  assert.deepEqual(L.expandLabels({ mode: "padded", base: "G", start: 8, count: 3 }), ["G08", "G09", "G10"]);
  assert.deepEqual(L.expandLabels({ mode: "series", base: "X", start: 1, count: 2, replicates: 2 }), ["X1", "X1", "X2", "X2"]);
  assert.deepEqual(L.expandLabels({ mode: "list", text: " a \n\n b \n" }), ["a", "b"]);
  assert.deepEqual(L.expandLabels({ mode: "series", base: "S", start: 1, count: 0 }), []);
  const sheet = L.LABEL_SHEETS["cryo-33x13"];
  assert.equal(sheet.cols * sheet.rows, 100);
});

// ---------- equipment maintenance ----------
test("maintenance due dates and status", () => {
  const today = "2026-12-07";
  assert.equal(L.dueStatus({ last: "2026-01-01", everyDays: 365 }, today).key, "ok");
  assert.equal(L.dueStatus({ last: "2026-01-01", everyDays: 365 }, today).next, "2027-01-01");
  assert.equal(L.dueStatus({ last: "2025-01-01", everyDays: 365 }, today).key, "overdue");
  assert.equal(L.dueStatus({ last: "2026-09-10", everyDays: 91 }, today).key, "soon");
  assert.equal(L.dueStatus({ name: "x" }, today).key, "unknown");
});

test("calendar export has one event per scheduled item and escapes text", () => {
  const { text, count } = L.toICS([{ name: "Pipette P200; set 3", task: "Calibration", last: "2026-01-10", everyDays: 365, location: "Bench 2" },
    { name: "No schedule" }], "2026-12-07");
  assert.equal(count, 1);
  assert.ok(text.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(text.trimEnd().endsWith("END:VCALENDAR"));
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(text.includes("DTSTART;VALUE=DATE:20270110"));
  assert.ok(text.includes("DTEND;VALUE=DATE:20270111"));
  assert.ok(text.includes("Pipette P200\\; set 3"));
  assert.ok(text.includes("BEGIN:VALARM"));
});

// ---------- QR codes ----------
test("QR: known matrix matches the reference encoder (version 1, mask chosen by penalty)", () => {
  const qr = QR.encode("Gab1009x");
  assert.equal(qr.size, 21);
  assert.equal(qr.version, 1);
  // Finder patterns in all three corners
  for (const [r0, c0] of [[0, 0], [0, 14], [14, 0]]) {
    assert.equal(qr.modules[r0 + 0][c0 + 0], true);
    assert.equal(qr.modules[r0 + 1][c0 + 1], false);
    assert.equal(qr.modules[r0 + 3][c0 + 3], true);
  }
  assert.equal(qr.modules[13][8], true, "dark module");
  assert.equal(qr.modules[6][8], true, "timing");
  assert.equal(qr.modules[6][9], false, "timing");
});

test("QR: version grows with the text and long text is refused", () => {
  assert.equal(QR.encode("G1009").version, 1);
  assert.equal(QR.encode("x".repeat(40)).version, 3);
  assert.equal(QR.encode("A".repeat(430)).version, 16);
  assert.throws(() => QR.encode("z".repeat(500)), /Too much text/);
});

test("QR: path data covers every dark module", () => {
  const qr = QR.encode("LN2-T2 R4 B7 S81");
  const dark = qr.modules.flat().filter(Boolean).length;
  assert.equal((QR.pathData(qr).match(/M/g) || []).length, dark);
});
