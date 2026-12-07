/* Multiple Sequence Alignment (MSA) Color Highlighter & Consensus Plotter. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  const BASE_COLORS = {
    A: "#bbf7d0", T: "#fecaca", U: "#fecaca", C: "#bfdbfe", G: "#fef08a",
    "-": "#f3f4f6", N: "#e5e7eb"
  };

  function parseFasta(raw) {
    const entries = [];
    let cur = null;
    for (const line of raw.split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      if (t.startsWith(">")) {
        cur = { name: t.slice(1).trim() || `Seq_${entries.length + 1}`, seq: "" };
        entries.push(cur);
      } else {
        if (!cur) { cur = { name: `Seq_${entries.length + 1}`, seq: "" }; entries.push(cur); }
        cur.seq += t.replace(/\s+/g, "").toUpperCase();
      }
    }
    return entries;
  }

  LK.registerTool({
    id: "msa-viewer",
    title: "Sequence alignment plot",
    symbol: "Al",
    category: "Nucleic acids",
    summary: "Visualize aligned FASTA sequences with color-coded bases, mismatch highlighting, and consensus PNG export.",
    keywords: "sequence alignment msa fasta consensus mutation highlight sanger sequencing plot",
    render(root) {
      const css = h("style", {}, `
        .al-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .al-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .al-ta{width:100%;min-height:110px;padding:.5rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:monospace;font-size:.8rem;box-sizing:border-box}
        .al-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;margin:.65rem 0}
        .al-in{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .al-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .al-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .al-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
      `);

      const fastaBox = h("textarea", {
        class: "al-ta",
        placeholder: "Paste aligned FASTA sequences...",
        value: ">WildType_Ref\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAAC\n>Clone_1_Sanger\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAAC\n>Clone_2_Mutant\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGAGTGGTGCCCATCCTGGTCGAGCTGGACGGCGACGTAAAC\n>Clone_3_Del\nATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGG---AGCTGGACGGCGACGTAAAC",
        oninput: () => draw()
      });

      const modeSel = h("select", { class: "al-in", onchange: () => draw() }, [
        h("option", { value: "diff" }, "Highlight mismatches vs 1st sequence"),
        h("option", { value: "all" }, "Color all bases (A / T / C / G)")
      ]);

      const cv = h("canvas", { class: "al-cv", width: 680, height: 220 });

      function draw() {
        const seqs = parseFasta(fastaBox.value);
        if (!seqs.length) return;
        const maxLen = Math.max(...seqs.map(s => s.seq.length));
        const wrapCols = 60;
        const blocks = Math.ceil(maxLen / wrapCols);
        const rowH = 20, cellW = 9.5, leftW = 135;
        const blockH = (seqs.length + 2) * rowH + 18;

        cv.width = leftW + wrapCols * cellW + 24;
        cv.height = Math.max(140, blocks * blockH + 20);

        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, cv.width, cv.height);

        const mode = modeSel.value;
        const refSeq = seqs[0].seq;

        for (let b = 0; b < blocks; b++) {
          const start = b * wrapCols;
          const end = Math.min(maxLen, start + wrapCols);
          const y0 = 16 + b * blockH;

          ctx.fillStyle = "#6b7280";
          ctx.font = "10px monospace";
          ctx.textAlign = "left";
          ctx.fillText(String(start + 1), leftW, y0 + 10);
          ctx.textAlign = "right";
          ctx.fillText(String(end), leftW + (end - start) * cellW, y0 + 10);

          seqs.forEach((item, sIdx) => {
            const ry = y0 + 16 + sIdx * rowH;
            ctx.fillStyle = "#111827";
            ctx.font = "bold 11px monospace";
            ctx.textAlign = "right";
            ctx.fillText(item.name.slice(0, 16), leftW - 10, ry + 14);

            for (let pos = start; pos < end; pos++) {
              const ch = item.seq[pos] || " ";
              const cx = leftW + (pos - start) * cellW;
              let bg = null;
              if (mode === "all") {
                bg = BASE_COLORS[ch] || "#f3f4f6";
              } else if (sIdx > 0 && ch !== " " && ch !== refSeq[pos]) {
                bg = "#fca5a5";
              }
              if (bg) {
                ctx.fillStyle = bg;
                ctx.fillRect(cx, ry + 2, cellW, rowH - 2);
              }
              ctx.fillStyle = "#111827";
              ctx.font = "12px monospace";
              ctx.textAlign = "center";
              ctx.fillText(ch, cx + cellW / 2, ry + 14);
            }
          });

          const consY = y0 + 16 + seqs.length * rowH;
          ctx.fillStyle = "#4b5563";
          ctx.font = "11px monospace";
          ctx.textAlign = "right";
          ctx.fillText("Consensus", leftW - 10, consY + 14);

          for (let pos = start; pos < end; pos++) {
            const chars = seqs.map(s => s.seq[pos]).filter(Boolean);
            const allSame = chars.length === seqs.length && chars.every(c => c === chars[0] && c !== "-");
            ctx.textAlign = "center";
            ctx.fillText(allSame ? "*" : " ", leftW + (pos - start) * cellW + cellW / 2, consY + 14);
          }
        }
      }

      root.append(css, h("div", { class: "al-w" }, [
        h("div", { class: "al-c" }, [
          fastaBox,
          h("div", { class: "al-r" }, [
            modeSel,
            h("button", { class: "al-b al-bp", type: "button", onclick: () => draw() }, "Plot Alignment"),
            h("button", { class: "al-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = "LabKeeper_Alignment.png"; a.click(); } }, "Download PNG")
          ]),
          h("div", { style: "overflow-x:auto" }, [cv])
        ])
      ]));
      draw();
    }
  });
})(window.LK);
