# LabKeeper

**Free, open-source calculators for the lab bench, running entirely in your browser.**

**Open LabKeeper: https://hiuwahwong.github.io/LabKeeper/**

No sign-up, no installation, nothing to upload: every calculation happens on your own computer, and nothing you type is sent anywhere. It works on phones and in dark mode, and it keeps working offline once downloaded.

## Tools

| | Tool | What it does |
|---|---|---|
| **Solutions** | Molarity | Mass to weigh out for a solution, or its volume or concentration |
| | Dilution | C1·V1 = C2·V2 with unit conversion (molar, mass/volume, X, %, U/µL) |
| | Serial dilution | Concentration, transfer and diluent volume for every tube in a series |
| **Molecular biology** | Primer & oligo | Tm (nearest-neighbor), GC %, molecular weight, reverse complement |
| | DNA & RNA quantity | Concentration from A260 with 260/280 and 260/230 checks; mass ↔ moles ↔ copies |
| | PCR master mix | Scale a PCR / qPCR recipe to n reactions plus extra, with water filled in |
| **Cell culture** | Cell count & seeding | Hemocytometer count and viability, then how much suspension and medium to seed |
| **Equipment** | Centrifuge speed | rpm ↔ × g (RCF) for your rotor |

Every tool shows the formula it uses ("How it's calculated").

Missing a tool you need every week? [Suggest one](https://github.com/HIUWAHWONG/LabKeeper/issues/new?template=tool_request.md).

## Accuracy

- The calculations live in plain JavaScript files (`js/lib/`), separate from the pages, and are covered by automated tests (`tests/`) that run on every change.
- Primer Tm uses the SantaLucia (1998) nearest-neighbor parameters with the SantaLucia salt correction. It is checked against [Biopython](https://biopython.org)'s `Tm_NN` on 94 sequence and salt combinations (agreement within 0.01 °C).
- Always double-check values that matter for an experiment. Tm in a real PCR buffer also depends on Mg²⁺ and dNTPs.

## Use it offline

Download the repository (**Code → Download ZIP**), unzip it and open `index.html` in any modern browser. No server or internet connection is needed.

## Add a tool

Each tool is one file in `js/tools/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for a step-by-step guide and a template.

## Development

No build step and no dependencies. To run the tests (Node.js 18 or newer):

```bash
npm test
```

## Citation

If LabKeeper helps your work, please cite it: see [CITATION.cff](CITATION.cff) or use **Cite this repository** on GitHub.

## License

[MIT](LICENSE) © 2026 Xiaohua Huang
