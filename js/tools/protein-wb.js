/* BCA / Bradford Protein Standard Curve & Western Blot Loading Calculator. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  LK.registerTool({
    id: "protein-wb",
    title: "BCA / Bradford & WB loading",
    symbol: "Wb",
    category: "DNA, RNA & protein",
    summary: "Fit BSA standard curves (R²) and calculate sample, lysis buffer, and loading dye volumes for Western blot.",
    keywords: "bca bradford protein assay standard curve western blot loading volume ug ul",
    render(root) {
      let computedRows = [];
      const css = h("style", {}, `
        .wb-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .wb-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .wb-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .wb-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:140px}
        .wb-f label{font-size:.8rem;font-weight:600;opacity:.85}
        .wb-in,.wb-ta{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .wb-ta{width:100%;min-height:95px;font-family:monospace;font-size:.8rem;box-sizing:border-box}
        .wb-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .wb-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .wb-tw{overflow-x:auto;border:1px solid rgba(128,128,128,.2);border-radius:8px;margin-top:.75rem}
        .wb-tb{width:100%;border-collapse:collapse;font-size:.83rem;text-align:left}
        .wb-tb th,.wb-tb td{padding:.48rem .6rem;border-bottom:1px solid rgba(128,128,128,.15)}
        .wb-tb th{background:rgba(128,128,128,.1)}
      `);

      const stdBox = h("textarea", {
        class: "wb-ta",
        placeholder: "BSA Standards (Conc_ug_per_uL, OD) one per line...",
        value: "0, 0.082\n0.125, 0.195\n0.25, 0.312\n0.5, 0.548\n1.0, 1.015\n2.0, 1.940"
      });

      const smpBox = h("textarea", {
        class: "wb-ta",
        placeholder: "Samples (Sample_Name, OD, Dilution_Factor) one per line...",
        value: "Ctrl_1, 0.620, 5\nCtrl_2, 0.585, 5\nTreat_1, 0.710, 5\nTreat_2, 0.490, 5"
      });

      const targetUg = h("input", { class: "wb-in", type: "number", value: "30", step: "1" });
      const totalVol = h("input", { class: "wb-in", type: "number", value: "20", step: "1" });
      const bufferX = h("select", { class: "wb-in" }, [
        h("option", { value: "5" }, "5X Loading Buffer"),
        h("option", { value: "4" }, "4X Loading Buffer"),
        h("option", { value: "6" }, "6X Loading Buffer"),
        h("option", { value: "2" }, "2X Laemmli Buffer")
      ]);

      const err = h("div", { style: "font-size:.84rem;color:#d93025;margin-top:.4rem" }, "");
      const eqInfo = h("div", { style: "font-size:.9rem;font-weight:600;margin-bottom:.5rem" }, "");
      const tblWrap = h("div", { class: "wb-tw" });

      const outCard = h("div", { class: "wb-c", style: "display:none" }, [
        h("div", { class: "wb-r", style: "justify-content:space-between" }, [
          h("strong", {}, "Standard Curve & Western Blot Loading Sheet"),
          h("button", { class: "wb-b", type: "button", onclick: () => exportCSV() }, "Download CSV")
        ]),
        eqInfo,
        tblWrap
      ]);

      function parsePairs(txt) {
        return txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[\s,;]+/).map(s => s.trim()));
      }

      function run() {
        err.textContent = "";
        const stdRows = parsePairs(stdBox.value).map(p => [parseFloat(p[0]), parseFloat(p[1])]).filter(p => !isNaN(p[0]) && !isNaN(p[1]));
        if (stdRows.length < 3) { err.textContent = "Enter at least 3 valid BSA standard points (Concentration, OD)."; return; }

        const n = stdRows.length;
        const meanX = stdRows.reduce((s, p) => s + p[0], 0) / n;
        const meanY = stdRows.reduce((s, p) => s + p[1], 0) / n;
        let num = 0, denX = 0, denY = 0;
        for (const [x, y] of stdRows) {
          num += (x - meanX) * (y - meanY);
          denX += (x - meanX) ** 2;
          denY += (y - meanY) ** 2;
        }
        if (denX <= 1e-12) { err.textContent = "Standard concentrations must vary."; return; }
        const slope = num / denX;
        const intercept = meanY - slope * meanX;
        const r2 = denY > 0 ? (num ** 2) / (denX * denY) : 0;

        const ug = Math.max(0.1, parseFloat(targetUg.value) || 30);
        const vTot = Math.max(1, parseFloat(totalVol.value) || 20);
        const bx = parseFloat(bufferX.value) || 5;
        const vDye = vTot / bx;
        const maxSampleVol = vTot - vDye;

        const smpRows = parsePairs(smpBox.value);
        if (!smpRows.length) { err.textContent = "Enter at least one sample row."; return; }

        computedRows = [];
        for (const r of smpRows) {
          const name = r[0] || "Sample";
          const od = parseFloat(r[1]);
          const dil = parseFloat(r[2]) || 1;
          if (isNaN(od)) continue;
          const rawConc = Math.max(0, (od - intercept) / slope);
          const stockConc = rawConc * dil;
          const vSmp = stockConc > 0 ? ug / stockConc : Infinity;
          const vLysis = vSmp <= maxSampleVol ? maxSampleVol - vSmp : 0;
          const note = vSmp > maxSampleVol ? "Exceeds max volume" : "OK";
          computedRows.push({ name, od, dil, stockConc, vSmp, vLysis, vDye, note });
        }

        if (!computedRows.length) { err.textContent = "No valid sample OD values found."; return; }

        outCard.style.display = "";
        eqInfo.textContent = `Linear Fit: OD = ${slope.toFixed(4)} × Conc + ${intercept.toFixed(4)}  |  R² = ${r2.toFixed(4)}`;

        tblWrap.innerHTML = `<table class="wb-tb"><thead><tr>
          <th>Sample</th><th>Conc (µg/µL)</th><th>Sample (µL)</th><th>Lysis Buffer (µL)</th><th>${bx}X Dye (µL)</th><th>Status</th>
        </tr></thead><tbody>` +
          computedRows.map(d => `<tr>
            <td><b>${d.name}</b></td>
            <td>${d.stockConc.toFixed(2)}</td>
            <td><b>${isFinite(d.vSmp) ? d.vSmp.toFixed(2) : "N/A"}</b></td>
            <td>${d.vLysis.toFixed(2)}</td>
            <td>${d.vDye.toFixed(2)}</td>
            <td style="color:${d.note === "OK" ? "#198038" : "#d93025"}">${d.note}</td>
          </tr>`).join("") + `</tbody></table>`;
      }

      function exportCSV() {
        const csv = "Sample,OD,Dilution,Conc_ug_uL,Sample_uL,LysisBuffer_uL,LoadingDye_uL,Status\n" +
          computedRows.map(d => `${d.name},${d.od},${d.dil},${d.stockConc.toFixed(3)},${d.vSmp.toFixed(2)},${d.vLysis.toFixed(2)},${d.vDye.toFixed(2)},${d.note}`).join("\n");
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "LabKeeper_WB_Loading.csv"; a.click();
      }

      root.append(css, h("div", { class: "wb-w" }, [
        h("div", { class: "wb-c" }, [
          h("div", { class: "wb-r" }, [
            h("div", { class: "wb-f" }, [h("label", {}, "BSA Standards (Conc µg/µL, OD)"), stdBox]),
            h("div", { class: "wb-f" }, [h("label", {}, "Samples (Name, OD, Dilution Factor)"), smpBox])
          ]),
          h("div", { class: "wb-r" }, [
            h("div", { class: "wb-f" }, [h("label", {}, "Target Protein per Lane (µg)"), targetUg]),
            h("div", { class: "wb-f" }, [h("label", {}, "Total Well Volume (µL)"), totalVol]),
            h("div", { class: "wb-f" }, [h("label", {}, "Loading Buffer"), bufferX]),
            h("button", { class: "wb-b wb-bp", type: "button", onclick: () => run() }, "Calculate Loading")
          ]),
          err
        ]),
        outCard
      ]));
      run();
    }
  });
})(window.LK);
