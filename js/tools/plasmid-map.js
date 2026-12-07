/* Client-side Circular Plasmid Map Generator & PNG Exporter. */
(function (LK) {
  "use strict";
  const { h } = LK.ui;

  LK.registerTool({
    id: "plasmid-map",
    title: "Plasmid map maker",
    symbol: "Pm",
    category: "Nucleic acids",
    summary: "Draw publication-ready circular plasmid maps with directional gene features, promoters, and scale ticks.",
    keywords: "plasmid map vector diagram circular cloning promoter resistance png maker",
    render(root) {
      const css = h("style", {}, `
        .pm-w{display:flex;flex-direction:column;gap:1rem;font-family:system-ui,-apple-system,sans-serif}
        .pm-c{border:1px solid rgba(128,128,128,.25);border-radius:10px;padding:1rem;background:rgba(128,128,128,.03)}
        .pm-r{display:flex;flex-wrap:wrap;gap:.75rem;align-items:flex-end;margin-bottom:.75rem}
        .pm-f{display:flex;flex-direction:column;gap:.25rem;flex:1;min-width:140px}
        .pm-f label{font-size:.8rem;font-weight:600;opacity:.85}
        .pm-in,.pm-ta{padding:.45rem .6rem;border-radius:6px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-size:.86rem}
        .pm-ta{width:100%;min-height:115px;font-family:monospace;font-size:.8rem;box-sizing:border-box}
        .pm-b{padding:.48rem .85rem;border-radius:6px;border:1px solid rgba(128,128,128,.4);background:rgba(128,128,128,.12);color:inherit;font-size:.84rem;font-weight:600;cursor:pointer}
        .pm-bp{background:#0f62fe;color:#fff;border-color:#0f62fe}
        .pm-cv{max-width:100%;border-radius:8px;border:1px solid rgba(128,128,128,.2);background:#fff}
      `);

      const nameIn = h("input", { class: "pm-in", value: "pLV-CMV-EGFP-Puro", oninput: () => draw() });
      const sizeIn = h("input", { class: "pm-in", type: "number", value: "7450", min: "500", oninput: () => draw() });
      const featBox = h("textarea", {
        class: "pm-ta",
        placeholder: "Format: Name, Start_bp, End_bp, Strand(+ or -), Color_Hex",
        value: "CMV Promoter, 220, 810, +, #0f62fe\nEGFP, 860, 1580, +, #198038\nWPRE, 1650, 2240, +, #8a3ffc\nPGK Promoter, 2320, 2820, +, #0072c3\nPuroR, 2850, 3450, +, #fa4d56\n3' LTR, 3600, 4230, +, #525252\npUC Ori, 4650, 5320, -, #d97706\nAmpR, 5480, 6340, -, #d93025\n5' LTR, 6650, 7280, +, #525252",
        oninput: () => draw()
      });

      const cv = h("canvas", { class: "pm-cv", width: 640, height: 520 });

      function draw() {
        const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);

        const total = Math.max(500, parseInt(sizeIn.value, 10) || 5000);
        const cx = W / 2, cy = H / 2 + 10, R = 155;

        ctx.strokeStyle = "#374151";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

        const step = total <= 3000 ? 500 : total <= 10000 ? 1000 : 2000;
        ctx.fillStyle = "#6b7280";
        ctx.font = "11px sans-serif";
        for (let bp = 0; bp < total; bp += step) {
          const ang = (bp / total) * Math.PI * 2 - Math.PI / 2;
          const x1 = cx + Math.cos(ang) * (R - 5), y1 = cy + Math.sin(ang) * (R - 5);
          const x2 = cx + Math.cos(ang) * (R + 5), y2 = cy + Math.sin(ang) * (R + 5);
          ctx.strokeStyle = "#6b7280"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();

          const lx = cx + Math.cos(ang) * (R - 22), ly = cy + Math.sin(ang) * (R - 22);
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(bp === 0 ? "1" : `${(bp / 1000).toFixed(bp % 1000 === 0 ? 0 : 1)}k`, lx, ly);
        }

        const lines = featBox.value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const palette = ["#0f62fe", "#198038", "#d93025", "#8a3ffc", "#d97706", "#0072c3"];

        lines.forEach((line, idx) => {
          const parts = line.split(",").map(s => s.trim());
          if (parts.length < 3) return;
          const label = parts[0];
          const start = Math.max(0, Math.min(total, parseFloat(parts[1]) || 0));
          const end = Math.max(0, Math.min(total, parseFloat(parts[2]) || 0));
          const strand = parts[3] === "-" ? "-" : "+";
          const color = parts[4] && parts[4].startsWith("#") ? parts[4] : palette[idx % palette.length];

          const a1 = (start / total) * Math.PI * 2 - Math.PI / 2;
          const a2 = (end / total) * Math.PI * 2 - Math.PI / 2;
          if (Math.abs(a2 - a1) < 0.01) return;

          ctx.strokeStyle = color;
          ctx.lineWidth = 14;
          ctx.lineCap = "butt";
          ctx.beginPath();
          ctx.arc(cx, cy, R, a1, a2, false);
          ctx.stroke();

          const tipAng = strand === "+" ? a2 : a1;
          const dir = strand === "+" ? 1 : -1;
          const tx = cx + Math.cos(tipAng) * R, ty = cy + Math.sin(tipAng) * R;
          const tang = tipAng + (Math.PI / 2) * dir;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(tx + Math.cos(tang) * 8, ty + Math.sin(tang) * 8);
          ctx.lineTo(tx + Math.cos(tipAng) * 11 - Math.cos(tang) * 4, ty + Math.sin(tipAng) * 11 - Math.sin(tang) * 4);
          ctx.lineTo(tx - Math.cos(tipAng) * 11 - Math.cos(tang) * 4, ty - Math.sin(tipAng) * 11 - Math.sin(tang) * 4);
          ctx.closePath();
          ctx.fill();

          const mid = (a1 + a2) / 2;
          const p1x = cx + Math.cos(mid) * (R + 10), p1y = cy + Math.sin(mid) * (R + 10);
          const p2x = cx + Math.cos(mid) * (R + 36), p2y = cy + Math.sin(mid) * (R + 36);
          const rightSide = Math.cos(mid) >= 0;
          const p3x = p2x + (rightSide ? 16 : -16);

          ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p2y); ctx.stroke();

          ctx.fillStyle = "#111827";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = rightSide ? "left" : "right";
          ctx.textBaseline = "middle";
          ctx.fillText(`${label} (${Math.round(start)}..${Math.round(end)})`, p3x + (rightSide ? 4 : -4), p2y);
        });

        ctx.fillStyle = "#111827";
        ctx.font = "bold 15px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(nameIn.value || "Plasmid", cx, cy - 8);
        ctx.fillStyle = "#4b5563";
        ctx.font = "12px sans-serif";
        ctx.fillText(`${total.toLocaleString()} bp`, cx, cy + 12);
      }

      root.append(css, h("div", { class: "pm-w" }, [
        h("div", { class: "pm-c" }, [
          h("div", { class: "pm-r" }, [
            h("div", { class: "pm-f" }, [h("label", {}, "Plasmid Name"), nameIn]),
            h("div", { class: "pm-f" }, [h("label", {}, "Total Length (bp)"), sizeIn]),
            h("button", { class: "pm-b pm-bp", type: "button", onclick: () => draw() }, "Redraw Map"),
            h("button", { class: "pm-b", type: "button", onclick: () => { const a = document.createElement("a"); a.href = cv.toDataURL(); a.download = `${nameIn.value || "Plasmid"}_Map.png`; a.click(); } }, "Download PNG")
          ]),
          h("label", { style: "font-size:.8rem;font-weight:600;display:block;margin-bottom:.3rem" }, "Features (Name, Start, End, Strand +/-, Color)"),
          featBox,
          h("div", { style: "text-align:center;margin-top:.75rem" }, [cv])
        ])
      ]));
      draw();
    }
  });
})(window.LK);
