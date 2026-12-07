# Contributing to LabKeeper

Thanks for helping make everyday lab work easier!

## Suggest a tool or report a problem

Open an [issue](https://github.com/HIUWAHWONG/LabKeeper/issues). For a wrong result, please give the inputs you used, the result LabKeeper showed and the result you expected (with its source, e.g. a kit manual or paper).

## Add a tool

A tool is one JavaScript file. No build step, no frameworks.

1. **Put the math in `js/lib/`** as plain functions with no page code, so it can be tested. Reuse what is there (`units.js` has unit tables and number formatting).
2. **Add tests** for those functions in `tests/` (`node:test`). Include at least one worked example from a trusted source.
3. **Create `js/tools/<your-tool>.js`** from this template:

```js
(function (LK) {
  "use strict";
  const { h, numberField, layout, compute } = LK.ui;
  const U = LK.units;

  LK.registerTool({
    id: "my-tool",                 // used in the address: #/my-tool
    title: "My tool",
    symbol: "Mt",                  // two letters for the tile
    category: "Solutions",         // Solutions, Molecular biology, Cell culture, Equipment, or a new one
    summary: "One sentence that says what it does.",
    keywords: "words people may search for",
    render(root) {
      const a = numberField({ label: "Input A", value: "1", units: U.VOLUME, unit: "mL", onChange: () => run() });
      const result = layout(root, { inputs: [a.el], method: "<p>The formula, written out.</p>" });
      function run() {
        compute(result, () => {
          if (isNaN(a.value())) return { empty: "Enter input A." };
          return { primary: { label: "Answer", value: U.best(a.base(), U.VOLUME).text }, rows: [["Detail", "…"]] };
        });
      }
      run();
    },
  });
})(window.LK);
```

4. **Add one `<script>` line** for it in `index.html` (in the Tools block).
5. Run `npm test`, open `index.html` in a browser and try the tool, then open a pull request.

## Style

- Results update as you type; no "Calculate" button.
- Show the formula in `method` ("How it's calculated").
- Plain English labels, units next to every number, and helpful error messages instead of `NaN`.

## Code of conduct

Be kind and constructive. Harassment or disrespectful behaviour is not tolerated.
