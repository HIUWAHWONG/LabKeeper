# Xook

**Free, open-source calculators for the bench, running entirely in your browser.**

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25019876.svg)](https://doi.org/10.5281/zenodo.25019876)

*Xook* (“shohk”) is Yucatec Maya for *to read* and *to count*.

**Open Xook: https://xook.uk/** — pronounced “shohk”

No sign-up, no installation, nothing to upload: every calculation happens on your own computer, and nothing you type is sent anywhere. It works on phones and in dark mode, and it keeps working offline once downloaded.

## Tools

| | |
|---|---|
| **Solutions & buffers** | Molarity · Dilution (C1V1) · Serial dilution · Buffer recipes · Antibody dilution |
| **Cloning & PCR** | Primer & oligo · Primer dimer & hairpin · PCR master mix · DNA ligation · Gibson cloning primers · Restriction digest · Plasmid map maker |
| **Sequences** | Reverse complement & ORF · Codon optimizer · CRISPR sgRNA finder · Sequence alignment plot |
| **DNA, RNA & protein** | DNA & RNA quantity · DNA copy number · qPCR ΔΔCt & efficiency · Protein MW & pI · BCA/Bradford & Western loading |
| **Cell culture** | Cell count & seeding · Doubling time & passage |
| **Data & plots** | Bar & dot plot · Standard curve · Dose-response & IC50 · Sample size & power · DE analysis & volcano · Expression heatmap · PCA · Gene Venn diagram |
| **Lab management** | Plate layout · Freezer box map · Tube labels & QR · Reagent inventory · Equipment schedule · Bench timers |
| **Equipment & bench** | Centrifuge speed (rpm ↔ × g) |

Every tool shows the formula it uses ("How it's calculated"). The figure tools draw plain SVG: a downloaded figure opens in Illustrator or Inkscape exactly as it looks on screen, and exports as a 300 dpi PNG.

The statistics behind them — Welch's and Student's t tests, the Mann-Whitney U test, one-way ANOVA, the Holm correction, linear regression, four-parameter logistic fitting and power from the noncentral t distribution — are checked against SciPy in the test suite.

Missing a tool you need every week? [Suggest one](https://github.com/HIUWAHWONG/Xook/issues/new?template=tool_request.md).

## Search Console

Paste the token from Google Search Console's HTML-tag verification (just the `content` value) into
`googleVerification` in `site.json` and rebuild; the tag then appears in the head of every page.
Putting it straight into a generated page would not survive the next build, and CI would fail
`npm run check`.

## The visit counter

The number on the home page comes from `functions/api/hits.js`, a Cloudflare Pages Function that
keeps a single integer in a KV namespace bound as `HITS`. It stores nothing else: no cookie, no
address, no record of which tools were opened. Without the binding the endpoint answers 204 and
the counter does not appear, so a fork or a local copy needs no setup.

## Your data stays yours

Calculators keep nothing. The **lab management** tools do keep records, and they keep them in two places you control:

1. **This browser** — every change is saved locally, so a closed tab loses nothing.
2. **Your own file** — open and save a `.xook.json` file. Put that file on a lab shared drive and everyone works from the same records.

Nothing is ever uploaded. Favorites and your last-used inputs are also stored only on your device.

## Accuracy

- The calculations live in plain JavaScript files (`js/lib/`), separate from the pages, and are covered by automated tests (`tests/`) that run on every change.
- QR codes are generated here with no external library, and the output is checked against a real barcode scanner.
- The DE analysis tool is for quick exploration only — use DESeq2 or edgeR for results you publish.
- Primer Tm uses the SantaLucia (1998) nearest-neighbor parameters with the SantaLucia salt correction. It is checked against [Biopython](https://biopython.org)'s `Tm_NN` on 94 sequence and salt combinations (agreement within 0.01 °C).
- Always double-check values that matter for an experiment. Tm in a real PCR buffer also depends on Mg²⁺ and dNTPs.

## Install it / use it offline

Chrome and Edge show an **Install** button in the sidebar; on iPhone and iPad use **Share → Add to Home Screen**. Installed, Xook opens in its own window and works without a connection.

You can also download the repository (**Code → Download ZIP**), unzip it and open `index.html` in any browser.

## Add a tool

Each tool is one file in `js/tools/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for a step-by-step guide and a template.

## Development

No framework and no dependencies. With Node.js 18 or newer:

```bash
npm test          # run the test suite
npm run build     # regenerate the per-tool pages, sitemap, manifest and offline cache
```

`npm run build` reads `js/tools/*.js` and `seo/tools.json` and writes `index.html`, one `<tool>-calculator.html` per tool, `sitemap.xml`, `robots.txt`, `manifest.webmanifest` and `sw.js`. Run it after adding or renaming a tool; CI checks that the generated files are up to date.

## Citation

Xook is archived on Zenodo with a DOI, so a paper can cite a fixed version of it:

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25019876.svg)](https://doi.org/10.5281/zenodo.25019876)

Huang, X. (2026). *Xook: free, open-source calculators for the lab bench* (version 3.3.0) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25019876

```bibtex
@software{huang_xook_2026,
  author    = {Huang, Xiaohua},
  title     = {{Xook: free, open-source calculators for the lab bench}},
  year      = {2026},
  version   = {3.3.0},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.25019876},
  url       = {https://doi.org/10.5281/zenodo.25019876}
}
```

[CITATION.cff](CITATION.cff) carries the same metadata, so GitHub's **Cite this repository** button offers APA and BibTeX with the DOI already in them.

## License

[MIT](LICENSE) © 2026 Xiaohua Huang
