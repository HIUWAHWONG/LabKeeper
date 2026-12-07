/* Client-side Gene List Overlap & 2- or 3-Set Venn Diagram Generator. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  function parseList(text) {
    return Array.from(
      new Set(
        text
          .split(/[\s,;]+/)
          .map(s => s.trim())
          .filter(Boolean)
      )
    );
  }

  LK.registerTool({
    id: "venn",
    title: "Gene Venn diagram",
    symbol: "Vn",
    category: "Nucleic acids",
    summary: "Compare 2 or 3 gene lists to find intersections, unique genes, and export publication-ready Venn diagrams.",
    keywords: "venn diagram gene list overlap intersection unique rna-seq deg compare",
    render(root) {
      const css = h("style", {}, `
        .vn-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .vn-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .vn-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.75rem;margin-bottom:.75rem}
        .vn-box{display:flex;flex-direction:column;gap:.3rem}
        .vn-in,.vn-ta{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .vn-ta{min-height:110px;font-family:monospace;font-size:.8rem;resize:vertical}
        .vn-r{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}
        .vn-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .vn-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .vn-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
        .vn-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.75rem;margin-top:.75rem}
        .vn-card{border:1px solid rgba(128,128,128,.2);border-radius:8px;padding:.65rem;font-size:.82rem}
        .vn-list{max-height:120px;overflow-y:auto;font-family:monospace;font-size:.78rem;margin-top:.35rem;word-break:break-all;opacity:.9}
      `);

      const nA = h("input", { class: "vn-in", value: "RNA-seq Up" });
      const nB = h("input", { class: "vn-in", value: "ChIP-seq Targets" });
      const nC = h("input", { class: "vn-in", value: "Pathway Genes (Optional)" });

      const tA = h("textarea", { class: "vn-ta", placeholder: "Paste gene list A..." });
      const tB = h("textarea", { class: "vn-ta", placeholder: "Paste gene list B..." });
      const tC = h("textarea", { class: "vn-ta", placeholder: "Paste gene list C (leave empty for 2-set Venn)..." });

      const caseChk = h("input", { type: "checkbox", checked: true });
      const cv = h("canvas", { class: "vn-cv", width: 560, height: 380 });
      const resGrid = h("div", { class: "vn-res" });

      const outCard = h("div", { class: "vn-c", style: "display:none" }, [
        h("div", { class: "vn-r", style: "justify-content:space-between;margin-bottom:.75rem" }, [
          h("strong", {}, "Overlap & Venn Diagram"),
          h("button", { class: "vn-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "LabKeeper_Venn.png"; a.click(); } }, "Download PNG")
        ]),
        h("div", { style: "text-align:center" }, [cv]),
        resGrid
      ]);

      function loadDemo() {
        nA.value = "Treatment_Up";
        nB.value = "Hypoxia_Signature";
        nC.value = "Drug_Screen_Hits";
        tA.value = "VEGFA\nMMP9\nIL6\nMYC\nHIF1A\nSTAT3\nBCL2\nCCND1\nSPP1\nSOX2";
        tB.value = "VEGFA\nHIF1A\nEPO\nLDHA\nPGK1\nSLC2A1\nMYC\nBNIP3\nCA9";
        tC.value = "VEGFA\nMYC\nSTAT3\nBCL2\nEGFR\nKRAS\nMTOR";
        run();
      }

      function run() {
        const norm = s => (caseChk.checked ? s.toUpperCase() : s);
        const mapSet = list => {
          const m = new Map();
          list.forEach(item => { if (!m.has(norm(item))) m.set(norm(item), item); });
          return m;
        };

        const mA = mapSet(parseList(tA.value));
        const mB = mapSet(parseList(tB.value));
        const mC = mapSet(parseList(tC.value));
        if (mA.size === 0 || mB.size === 0) return;

        const hasC = mC.size > 0;
        outCard.style.display = "";
        const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

        const sections = [];
        if (!hasC) {
          const ab = [...mA.keys()].filter(k => mB.has(k)).map(k => mA.get(k));
          const onlyA = [...mA.keys()].filter(k => !mB.has(k)).map(k => mA.get(k));
          const onlyB = [...mB.keys()].filter(k => !mA.has(k)).map(k => mB.get(k));

          ctx.globalAlpha = 0.42;
          ctx.fillStyle = "#0f62fe"; ctx.beginPath(); ctx.arc(220, 200, 115, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#d93025"; ctx.beginPath(); ctx.arc(340, 200, 115, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;

          ctx.fillStyle = "#111"; ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(`${nA.value} (${mA.size})`, 180, 68);
          ctx.fillText(`${nB.value} (${mB.size})`, 380, 68);
          ctx.font = "bold 18px sans-serif";
          ctx.fillText(String(onlyA.length), 165, 205);
          ctx.fillText(String(ab.length), 280, 205);
          ctx.fillText(String(onlyB.length), 395, 205);

          sections.push([`Shared (${nA.value} & ${nB.value})`, ab], [`Unique to ${nA.value}`, onlyA], [`Unique to ${nB.value}`, onlyB]);
        } else {
          const abc = [...mA.keys()].filter(k => mB.has(k) && mC.has(k)).map(k => mA.get(k));
          const ab = [...mA.keys()].filter(k => mB.has(k) && !mC.has(k)).map(k => mA.get(k));
          const ac = [...mA.keys()].filter(k => !mB.has(k) && mC.has(k)).map(k => mA.get(k));
          const bc = [...mB.keys()].filter(k => !mA.has(k) && mC.has(k)).map(k => mB.get(k));
          const onlyA = [...mA.keys()].filter(k => !mB.has(k) && !mC.has(k)).map(k => mA.get(k));
          const onlyB = [...mB.keys()].filter(k => !mA.has(k) && !mC.has(k)).map(k => mB.get(k));
          const onlyC = [...mC.keys()].filter(k => !mA.has(k) && !mB.has(k)).map(k => mC.get(k));

          ctx.globalAlpha = 0.38;
          ctx.fillStyle = "#0f62fe"; ctx.beginPath(); ctx.arc(230, 165, 95, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#d93025"; ctx.beginPath(); ctx.arc(330, 165, 95, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#198038"; ctx.beginPath(); ctx.arc(280, 245, 95, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;

          ctx.fillStyle = "#111"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
          ctx.fillText(`${nA.value} (${mA.size})`, 165, 55);
          ctx.fillText(`${nB.value} (${mB.size})`, 395, 55);
          ctx.fillText(`${nC.value} (${mC.size})`, 280, 365);

          ctx.font = "bold 15px sans-serif";
          ctx.fillText(String(onlyA.length), 195, 145);
          ctx.fillText(String(onlyB.length), 365, 145);
          ctx.fillText(String(onlyC.length), 280, 290);
          ctx.fillText(String(ab.length), 280, 140);
          ctx.fillText(String(ac.length), 225, 225);
          ctx.fillText(String(bc.length), 335, 225);
          ctx.fillText(String(abc.length), 280, 198);

          sections.push(
            ["Shared by All 3 Lists", abc],
            [`${nA.value} & ${nB.value} only`, ab],
            [`${nA.value} & ${nC.value} only`, ac],
            [`${nB.value} & ${nC.value} only`, bc],
            [`Unique to ${nA.value}`, onlyA],
            [`Unique to ${nB.value}`, onlyB],
            [`Unique to ${nC.value}`, onlyC]
          );
        }

        resGrid.innerHTML = "";
        sections.forEach(([title, list]) => {
          const copyBtn = h("button", {
            class: "vn-b",
            style: "padding:2px 6px;font-size:.72rem",
            type: "button",
            onclick: () => navigator.clipboard.writeText(list.join("\n"))
          }, "Copy");
          resGrid.appendChild(
            h("div", { class: "vn-card" }, [
              h("div", { style: "display:flex;justify-content:space-between;align-items:center" }, [
                h("strong", {}, `${title} (${list.length})`),
                copyBtn
              ]),
              h("div", { class: "vn-list" }, list.length ? list.join(", ") : "None")
            ])
          );
        });
      }

      root.append(css, h("div", { class: "vn-w" }, [
        h("div", { class: "vn-c" }, [
          h("div", { class: "vn-grid" }, [
            h("div", { class: "vn-box" }, [nA, tA]),
            h("div", { class: "vn-box" }, [nB, tB]),
            h("div", { class: "vn-box" }, [nC, tC])
          ]),
          h("div", { class: "vn-r" }, [
            h("label", { style: "font-size:.84rem;display:flex;align-items:center;gap:.35rem" }, [caseChk, "Case-insensitive matching"]),
            h("button", { class: "vn-b", type: "button", onclick: () => loadDemo() }, "Load Demo Gene Lists"),
            h("button", { class: "vn-b vn-bp", type: "button", onclick: () => run() }, "Generate Venn Diagram")
          ])
        ]),
        outCard
      ]));
    }
  });
})(window.LK);
