(function () {
  function escapeHtml(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function escapeXml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function formatInlineTex(s) {
    return String(s ?? "")
      .replace(/\\rotatebox(?:\[[^\]]*\])?\{[^}]*\}\{([\s\S]*?)\}/g, "$1")
      .replace(/\\textbf\{([^}]*)\}/g, "<strong>$1</strong>")
      .replace(/\\cancel\{([^}]*)\}/g, '<span style="text-decoration:line-through;color:#dc2626;font-weight:bold;">$1</span>');
  }

  function formatAnchors(html, anchors) {
    const map = anchors || (typeof window !== "undefined" && window.ANCHORS) || {};
    return String(html ?? "").replace(/\[anchor:\s*(idx_[A-Za-z0-9_]+)\s*\]/g, (_, aid) => {
      const term = map[aid];
      if (term) {
        return `<span class="anchor-chip">[anchor: ${aid}]</span> ${escapeHtml(term)}`;
      }
      return `<span class="anchor-chip">[anchor: ${aid}]</span>`;
    });
  }

  function formatSvgs(html, basePath = "svg/") {
    return String(html ?? "").replace(/\[([A-Za-z0-9_.-]+\.svg)\]/g, (_, fname) => {
      const safe = escapeHtml(fname);
      return `<div class="svg-wrap"><img src="${basePath}${safe}" alt="${safe}" loading="lazy" onclick="if(window.openZoom)window.openZoom(this.src)" title="クリックで拡大"><div class="svg-cap">[${safe}]</div></div>`;
    });
  }

  function texTabularToHtml(tex, opts = {}) {
    const escaped = escapeHtml(tex);
    const withTables = escaped.replace(
      /\\begin\{(tabular|tabularx)\}(?:\[[^\]]*\])?(?:\{[^}]*\})?([\s\S]*?)\\end\{\1\}/g,
      (_, env, inner) => {
        const saved = [];
        const masked = inner.replace(
          /(\$\$[\s\S]*?\$\$|\$(?!\s)[\s\S]*?(?<!\s)\$|\\begin\{array\}[\s\S]*?\\end\{array\})/g,
          (m) => {
            saved.push(m);
            return `__TEX_SAVED_${saved.length - 1}__`;
          }
        );
        const cleaned = masked
          .replace(/\\hline/g, "")
          .replace(/\\toprule|\\midrule|\\bottomrule/g, "")
          .replace(/\\cline\{[^}]*\}/g, "")
          .trim();
        const rows = cleaned.split(/\\\\/).map(r => r.trim()).filter(Boolean);
        const occupied = [];
        const htmlRows = rows.map(r => {
          let colIdx = 0;
          const cells = [];
          r.split("&amp;").forEach(rawCol => {
            let col = rawCol.trim();
            let colspan = 1;
            let rowspan = 1;
            const mc = col.match(/^\\multicolumn\{(\d+)\}\{[^}]*\}\{([\s\S]*)\}$/);
            if (mc) {
              colspan = Number(mc[1]);
              col = mc[2].trim();
            }
            const mr = col.match(/^\\multirow\{(\d+)\}\{[^}]*\}\{([\s\S]*)\}$/);
            if (mr) {
              rowspan = Number(mr[1]);
              col = mr[2].trim();
            }
            if (col === "" && occupied[colIdx] > 0) {
              colIdx += colspan;
              return;
            }
            while (occupied[colIdx] > 0) colIdx++;
            for (let c = 0; c < colspan; c++) {
              if (rowspan > 1) occupied[colIdx + c] = rowspan;
            }
            colIdx += colspan;
            let attrs = "";
            if (colspan > 1) attrs += ` colspan="${colspan}"`;
            if (rowspan > 1) attrs += ` rowspan="${rowspan}"`;
            col = col.replace(/__TEX_SAVED_(\d+)__/g, (_, i) => saved[Number(i)]);
            col = formatInlineTex(col);
            cells.push(`<td${attrs}>${col}</td>`);
          });
          for (let i = 0; i < occupied.length; i++) {
            if (occupied[i] > 0) occupied[i]--;
          }
          return `<tr>${cells.join("")}</tr>`;
        }).join("");
        return `<table class="tex-table">${htmlRows}</table>`;
      }
    );
    const withLists = withTables.replace(
      /\\begin\{(enumerate|itemize)\}(?:\[[^\]]*\])?([\s\S]*?)\\end\{\1\}/g,
      (_, env, inner) => {
        const parts = inner.split(/\\item(?=\s|\[|$)/).slice(1);
        const items = parts.map(part => {
          let s = part.trim();
          let label = "";
          const m = s.match(/^\[([^\]]*)\]\s*/);
          if (m) {
            label = `<strong>${m[1]}</strong> `;
            s = s.slice(m[0].length);
          }
          return `<li style="margin:2px 0;">${label}${s}</li>`;
        }).join("");
        return `<ul style="list-style:none;padding-left:1.2em;margin:4px 0;">${items}</ul>`;
      }
    );
    const anchors = opts.anchors || undefined;
    const svgBasePath = opts.svgBasePath || "svg/";
    const out = formatSvgs(formatAnchors(formatInlineTex(withLists), anchors), svgBasePath);
    const mathSaved = [];
    const mathMasked = out.replace(
      /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\begin\{array\}[\s\S]*?\\end\{array\}|\$(?!\s)[\s\S]*?(?<!\s)\$)/g,
      (m) => {
        mathSaved.push(m);
        return `__MATH_SAVED_${mathSaved.length - 1}__`;
      }
    );
    return mathMasked
      .replace(/\\\\(?=[\s\n]|$)/g, "<br>")
      .replace(/__MATH_SAVED_(\d+)__/g, (_, i) => mathSaved[Number(i)]);
  }

  function compileMathExpr(expr) {
    let s = String(expr).trim()
      .replace(/（/g, "(").replace(/）/g, ")")
      .replace(/－/g, "-").replace(/＋/g, "+")
      .replace(/×/g, "*").replace(/÷/g, "/")
      .replace(/\s+/g, "");
    s = s.replace(/(\d)(x)/gi, "$1*$2")
         .replace(/(\d)(\()/g, "$1*$2")
         .replace(/(\))(x)/gi, "$1*$2")
         .replace(/(\))(\()/g, "$1*$2")
         .replace(/(x)(\()/gi, "$1*$2");
    s = s.replace(/([a-zA-Z0-9_.]+|\([^()]+\))\^([+-]?[0-9.]+)/g, "Math.pow($1,$2)");
    s = s.replace(/\^/g, "**");
    return new Function("x", "return (" + s + ");");
  }

  function renderGraphBlock(lines) {
    const fns = [];
    let xMin = -5, xMax = 5, yMin = -5, yMax = 5;
    let width = 320, height = 220;
    const dots = [];
    const guides = [];
    const labels = [];
    let grid = true;
    let labelSize = 12;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const m = line.match(/^([a-zA-Z]+)\s*:\s*(.+)$/);
      if (!m) continue;
      const key = m[1].toLowerCase();
      const val = m[2].trim();
      if (key === "fn" || key === "f" || key === "y1" || key === "y2") {
        fns.push(val);
      } else if (key === "x") {
        const parts = val.split(",").map(Number);
        if (parts.length === 2 && parts.every(Number.isFinite)) [xMin, xMax] = parts;
      } else if (key === "y") {
        const parts = val.split(",").map(Number);
        if (parts.length === 2 && parts.every(Number.isFinite)) [yMin, yMax] = parts;
      } else if (key === "size") {
        const parts = val.split(",").map(Number);
        if (parts.length === 2 && parts.every(Number.isFinite)) [width, height] = parts;
      } else if (key === "labelsize") {
        const ls = Number(val);
        if (Number.isFinite(ls) && ls > 0) labelSize = ls;
      } else if (key === "grid") {
        grid = val.toLowerCase() !== "false" && val !== "0";
      } else if (key === "dots" || key === "dot") {
        const dm = val.matchAll(/\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g);
        for (const d of dm) {
          const dx = Number(d[1]), dy = Number(d[2]);
          if (Number.isFinite(dx) && Number.isFinite(dy)) dots.push([dx, dy]);
        }
      } else if (key === "guides" || key === "guide") {
        const gm = val.matchAll(/\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g);
        for (const g of gm) {
          const gx = Number(g[1]), gy = Number(g[2]);
          if (Number.isFinite(gx) && Number.isFinite(gy)) guides.push([gx, gy]);
        }
      } else if (key === "labels" || key === "label") {
        const items = val.split(";");
        for (const item of items) {
          const lm = item.trim().match(/^\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*(.+)\s*\)$/);
          if (lm) {
            const lx = Number(lm[1]), ly = Number(lm[2]);
            let rest = lm[3].trim();
            let dx = 6, dy = -18, align = "left";
            const parts = rest.split(",");
            if (parts.length >= 3) {
              const last = parts[parts.length - 1].trim().toLowerCase();
              const hasAlign = (last === "left" || last === "right" || last === "center");
              if (hasAlign && parts.length >= 4) {
                const pDy = Number(parts[parts.length - 2].trim());
                const pDx = Number(parts[parts.length - 3].trim());
                if (Number.isFinite(pDx) && Number.isFinite(pDy)) {
                  dx = pDx; dy = pDy; align = last;
                  rest = parts.slice(0, -3).join(",").trim();
                }
              } else {
                const pDy = Number(parts[parts.length - 1].trim());
                const pDx = Number(parts[parts.length - 2].trim());
                if (Number.isFinite(pDx) && Number.isFinite(pDy)) {
                  dx = pDx; dy = pDy;
                  rest = parts.slice(0, -2).join(",").trim();
                }
              }
            }
            if (Number.isFinite(lx) && Number.isFinite(ly) && rest) {
              labels.push([lx, ly, rest, dx, dy, align]);
            }
          }
        }
      }
    }

    const pad = 28;
    const mapX = (x) => pad + ((x - xMin) / (xMax - xMin)) * (width - 2 * pad);
    const mapY = (y) => height - pad - ((y - yMin) / (yMax - yMin)) * (height - 2 * pad);

    const svg = [];
    svg.push(`<div style="text-align: center; margin: 6px 0;">`);
    svg.push(`<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="overflow:visible; max-width: 100%; height: auto;" xmlns="http://www.w3.org/2000/svg">`);

    if (grid) {
      for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x++) {
        const px = mapX(x).toFixed(1);
        svg.push(`<line x1="${px}" y1="${pad}" x2="${px}" y2="${height - pad}" stroke="#eee" stroke-width="1"/>`);
      }
      for (let y = Math.ceil(yMin); y <= Math.floor(yMax); y++) {
        const py = mapY(y).toFixed(1);
        svg.push(`<line x1="${pad}" y1="${py}" x2="${width - pad}" y2="${py}" stroke="#eee" stroke-width="1"/>`);
      }
    }

    const xAxisY = (yMin <= 0 && 0 <= yMax) ? mapY(0) : (yMin > 0 ? height - pad : pad);
    const yAxisX = (xMin <= 0 && 0 <= xMax) ? mapX(0) : (xMin > 0 ? pad : width - pad);

    svg.push(`<line x1="${pad}" y1="${xAxisY.toFixed(1)}" x2="${width - pad}" y2="${xAxisY.toFixed(1)}" stroke="#333" stroke-width="1.2"/>`);
    svg.push(`<line x1="${yAxisX.toFixed(1)}" y1="${height - pad}" x2="${yAxisX.toFixed(1)}" y2="${pad}" stroke="#333" stroke-width="1.2"/>`);
    svg.push(`<polygon points="${width - pad},${xAxisY.toFixed(1)} ${width - pad - 6},${(xAxisY - 3.5).toFixed(1)} ${width - pad - 6},${(xAxisY + 3.5).toFixed(1)}" fill="#333"/>`);
    svg.push(`<polygon points="${yAxisX.toFixed(1)},${pad} ${(yAxisX - 3.5).toFixed(1)},${pad + 6} ${(yAxisX + 3.5).toFixed(1)},${pad + 6}" fill="#333"/>`);
    const axisLabelSize = Math.max(11, Math.min(64, Math.round(Math.min(width, height) * 0.09)));
    const originLabelSize = Math.max(10, axisLabelSize - 1);
    const axisObjW = Math.round(axisLabelSize * 2);
    const axisObjH = Math.round(axisLabelSize * 1.6);
    svg.push(`<foreignObject x="${(width - pad - 2).toFixed(1)}" y="${(xAxisY - axisLabelSize * 0.75).toFixed(1)}" width="${axisObjW}" height="${axisObjH}" style="overflow:visible;"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:${axisLabelSize}px;line-height:1.2;color:#333;white-space:nowrap;">$x$</div></foreignObject>`);
    svg.push(`<foreignObject x="${(yAxisX - axisObjW / 2).toFixed(1)}" y="${(pad - axisLabelSize * 1.5).toFixed(1)}" width="${axisObjW}" height="${axisObjH}" style="overflow:visible;"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:${axisLabelSize}px;line-height:1.2;color:#333;text-align:center;white-space:nowrap;">$y$</div></foreignObject>`);
    if (xMin <= 0 && 0 <= xMax && yMin <= 0 && 0 <= yMax) {
      svg.push(`<foreignObject x="${(yAxisX - originLabelSize * 1.7).toFixed(1)}" y="${(xAxisY + 4).toFixed(1)}" width="${axisObjW}" height="${axisObjH}" style="overflow:visible;"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:${originLabelSize}px;line-height:1.2;color:#333;white-space:nowrap;">$\\mathrm{O}$</div></foreignObject>`);
    }

    const clipId = "clip-" + Math.random().toString(36).slice(2, 9);
    svg.push(`<defs><clipPath id="${clipId}"><rect x="${pad}" y="${pad}" width="${width - 2 * pad}" height="${height - 2 * pad}"/></clipPath></defs>`);
    const colors = ["#1f4e79", "#c00000", "#2e7d32"];
    const steps = 400;
    const dx = (xMax - xMin) / steps;
    const ySpan = yMax - yMin;

    svg.push(`<g clip-path="url(#${clipId})">`);
    fns.forEach((expr, idx) => {
      let fn;
      try {
        fn = compileMathExpr(expr);
      } catch (e) {
        return;
      }
      const dParts = [];
      let penDown = false;
      let prevY = null;
      for (let i = 0; i <= steps; i++) {
        const x = xMin + i * dx;
        let y;
        try {
          y = fn(x);
        } catch (e) {
          penDown = false;
          prevY = null;
          continue;
        }
        if (!Number.isFinite(y) || Math.abs(y) > Math.max(Math.abs(yMin), Math.abs(yMax)) + ySpan * 2) {
          penDown = false;
          prevY = null;
          continue;
        }
        if (prevY !== null && Math.abs(y - prevY) > ySpan * 0.8) {
          penDown = false;
        }
        const px = mapX(x).toFixed(2);
        const py = mapY(y).toFixed(2);
        dParts.push((penDown ? "L" : "M") + px + "," + py);
        penDown = true;
        prevY = y;
      }
      if (dParts.length > 0) {
        svg.push(`<path d="${dParts.join(" ")}" fill="none" stroke="${colors[idx % colors.length]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
      }
    });
    svg.push(`</g>`);

    for (const [gx, gy] of guides) {
      if (gx >= xMin && gx <= xMax && gy >= yMin && gy <= yMax) {
        const px = mapX(gx).toFixed(1);
        const py = mapY(gy).toFixed(1);
        svg.push(`<line x1="${px}" y1="${xAxisY.toFixed(1)}" x2="${px}" y2="${py}" stroke="#d32f2f" stroke-width="1.4" stroke-dasharray="3,2"/>`);
        svg.push(`<line x1="${yAxisX.toFixed(1)}" y1="${py}" x2="${px}" y2="${py}" stroke="#1976d2" stroke-width="1.4" stroke-dasharray="3,2"/>`);
      }
    }

    for (const [dx, dy] of dots) {
      if (dx >= xMin && dx <= xMax && dy >= yMin && dy <= yMax) {
        svg.push(`<circle cx="${mapX(dx).toFixed(1)}" cy="${mapY(dy).toFixed(1)}" r="3.2" fill="#c00000"/>`);
      }
    }

    for (const [lx, ly, text, dx = 6, dy = -18, align = "left"] of labels) {
      if (lx >= xMin && lx <= xMax && ly >= yMin && ly <= yMax) {
        const baseX = mapX(lx) + dx;
        const baseY = mapY(ly) + dy;
        const foW = 120;
        const foX = align === "right" ? baseX - foW : (align === "center" ? baseX - foW / 2 : baseX);
        svg.push(`<foreignObject x="${foX.toFixed(1)}" y="${baseY.toFixed(1)}" width="${foW}" height="24" style="overflow:visible;"><div xmlns="http://www.w3.org/1999/xhtml" style="font-size:${labelSize}px;line-height:1.2;color:#222;font-weight:bold;text-align:${align};white-space:nowrap;">${escapeXml(text)}</div></foreignObject>`);
      }
    }

    svg.push(`</svg>`);
    svg.push(`</div>`);
    return svg.join("\n");
  }

  function expandGraph(html) {
    return String(html || "").replace(/```graph\s*([\s\S]*?)```/g, (_, body) => renderGraphBlock(body.split(/\r?\n/)));
  }

  function renderMath(target) {
    if (typeof renderMathInElement !== "function" || !target) return;
    renderMathInElement(target, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false }
      ],
      throwOnError: false,
      strict: false
    });
  }

  function renderSimpleMarkdown(md) {
    const lines = String(md || "").split(/\r?\n/);
    const out = [];
    let inGraph = false;
    let graphLines = [];
    let inSvg = false;
    const isTableRow = (s) => /^\|.*\|$/.test(s);
    const isTableSep = (s) => /^\|[\s:\-\|]+\|$/.test(s);
    const parseRow = (s) => s.slice(1, -1).split("|").map(c => c.trim());
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const line = raw.trim();
      if (line === "```graph") { inGraph = true; graphLines = []; continue; }
      if (inGraph) {
        if (line === "```") { inGraph = false; out.push(renderGraphBlock(graphLines)); }
        else { graphLines.push(raw); }
        continue;
      }
      if (line.startsWith("<svg")) { inSvg = true; out.push(raw); if (line.includes("</svg>")) inSvg = false; continue; }
      if (inSvg) { out.push(raw); if (line.includes("</svg>")) inSvg = false; continue; }
      if (line.startsWith("<div") || line === "</div>") { out.push(raw); continue; }
      if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1].trim())) {
        const headers = parseRow(line);
        let tableHtml = '<table class="ws-table"><thead><tr>' + headers.map(c => `<th>${c}</th>`).join("") + "</tr></thead><tbody>";
        i += 2;
        while (i < lines.length && isTableRow(lines[i].trim())) {
          const cells = parseRow(lines[i].trim());
          tableHtml += "<tr>" + cells.map(c => `<td>${c}</td>`).join("") + "</tr>";
          i++;
        }
        i--;
        tableHtml += "</tbody></table>";
        out.push(tableHtml);
        continue;
      }
      if (line.startsWith("## ")) { out.push(`<h3 class="section-title">${line.slice(3)}</h3>`); continue; }
      if (line.startsWith("# ")) { out.push(`<h2 class="section-title">${line.slice(2)}</h2>`); continue; }
      if (line === "") { continue; }
      out.push(`<p>${raw}</p>`);
    }
    return out.join("\n");
  }

  window.NoteRenderer = {
    escapeHtml,
    escapeXml,
    formatInlineTex,
    formatAnchors,
    formatSvgs,
    texTabularToHtml,
    compileMathExpr,
    renderGraphBlock,
    expandGraph,
    renderSimpleMarkdown,
    renderMath
  };
})();
