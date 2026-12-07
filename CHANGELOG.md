# Changelog

## 1.2.0 (2026-12-07)

* **A drawn icon for every tool.** The two-letter tiles are replaced by a set of 32 line icons drawn on one 24 × 24 grid with the same stroke weight and rounded ends, so the whole app reads as one family: a balance for molarity, a thermometer for primer Tm, scissors for a restriction digest, a rotor for the centrifuge, a freezer box with a lid, a stopwatch for the timers.
* **Fixed advertising slots** below the tool cards on the home page and below the results on a tool page — never inside a tool, so nothing moves while you work. Slot IDs live in `site.json`; with none set, nothing is rendered.
* The site is published from Cloudflare Pages only.

## 1.1.0 (2026-12-07)

**Six lab management tools** — these keep records, so they store data on your own computer: every change is saved in your browser, and you can open and save a `.labkeeper.json` file (put it on a shared drive to work from one copy as a lab).

* **Plate layout** — design a 96- or 384-well plate by dragging, auto-number replicates, export CSV, a plate-shaped table for Excel, or a PNG.
* **Freezer box map** — map every position of your freezer and nitrogen boxes, search across all boxes, print box sheets.
* **Tube labels & QR** — numbered cryovial and tube labels with QR codes, laid out for standard label sheets.
* **Reagent inventory** — reagents and supplies with locations, with low-stock and expiry warnings, CSV import/export and an order list.
* **Equipment schedule** — calibration and service dates, what is overdue, and an `.ics` export for your calendar.
* **Bench timers** — several named countdowns at once; they survive a reload.

**Site**

* Tools are grouped into seven clearer categories, with a collapsible sidebar and counts.
* **Favorites** (★) pin tools to the top of the sidebar and the home page; recently used tools appear on the home page.
* Each tool **remembers your last inputs**, and **Copy link** shares a tool with those inputs filled in.
* Every tool page has Favorite, Copy link, Reset and Print; print styles show just the tool and its results.
* `Ctrl`/`⌘` + `K` or `/` jumps to search; `Enter` opens the first match.
* **Installable and offline**: install LabKeeper as an app from Chrome or Edge, or Add to Home Screen on iPhone and iPad.

**Fixes and accuracy**

* Demo sequences now appear in the tools that use a text area (protein MW & pI, CRISPR, codon optimizer and others) — they previously opened blank.
* **DE analysis** states plainly that it is for quick exploration and that DESeq2 or edgeR should be used for published results, and documents exactly what it does and does not do.
* Every tool page now has its own title, description, article and structured data, instead of 26 identical copies.
* QR encoding, plate layouts, box maps, inventory status, label series and maintenance schedules are covered by automated tests (32 in total); the QR output is checked against a real scanner.

## 1.0.0 (2026-12-07)
First release: eight calculators (molarity, dilution, serial dilution, primer & oligo, DNA & RNA quantity, PCR master mix, cell count & seeding, centrifuge speed), search, light and dark themes, mobile layout, automated tests.
