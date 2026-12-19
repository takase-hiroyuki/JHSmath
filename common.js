(function () {
  'use strict';

  const SCENE_FILE = './svg-scene-banners.json';
  const ICON_FILES = [
    './svg-icons-grade1.json',
    './svg-icons-grade2.json',
    './svg-icons-grade3.json'
  ];

  // シーン表示順：ポイント・問題・答え・アプリ・ドリル
  const SCENE_ORDER = [
    'scene-point',
    'scene-problem',
    'scene-answer',
    'scene-app',
    'scene-drill'
  ];

  // =========================================
  // 共通ヘルパー
  // =========================================
  const $ = id => document.getElementById(id);

  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function extractInnerSvg(svgString) {
    const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    return svgEl ? svgEl.innerHTML : '';
  }

  function orderScenes(scenes) {
    if (!Array.isArray(scenes)) return [];
    const rank = id => {
      const idx = SCENE_ORDER.indexOf(id);
      return idx === -1 ? SCENE_ORDER.length : idx;
    };
    return [...scenes].sort((a, b) => rank(a.id) - rank(b.id));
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
    svg.push(`<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="overflow:visible;" xmlns="http://www.w3.org/2000/svg" style="max-width: 100%; height: auto;">`);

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

  function showToast(text) {
    let toastEl = $('toast');
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.id = 'toast';
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => toastEl.classList.remove('show'), 1600);
  }

  function bindIdCopy(container) {
    container.addEventListener('click', e => {
      const btn = e.target.closest('.id-tag');
      if (!btn) return;
      e.stopPropagation();
      const id = btn.dataset.id;
      navigator.clipboard.writeText(id).then(() => showToast(`「${id}」をコピーしました`));
    });
  }

  function renderSceneButtons(container, scenes, activeId, btnClass, enabledIds = null) {
    const ordered = orderScenes(scenes);
    container.innerHTML = ordered.map(sc => {
      const isEnabled = !enabledIds || enabledIds.includes(sc.id);
      const isActive = isEnabled && sc.id === activeId;
      const style = isActive
        ? `background-color:${sc.accent_color};border-color:${sc.accent_color};`
        : `border-color:${sc.accent_color};color:${sc.accent_color};`;
      const disabledAttr = isEnabled ? '' : 'disabled aria-disabled="true"';
      return `<button type="button" class="${btnClass} ${isActive ? 'active' : ''}" data-scene="${escapeXml(sc.id)}" style="${style}" ${disabledAttr}>${escapeXml(sc.badge_label)}</button>`;
    }).join('');
    if (btnClass === 'scene-chip') {
      const printableIds = ['scene-point', 'scene-problem', 'scene-answer'];
      const canPrint = printableIds.includes(activeId);
      const printStyle = canPrint
        ? 'border-color:#475569;color:#475569;'
        : 'border-color:#cbd5e1;color:#94a3b8;';
      const disabledAttr = canPrint ? '' : 'disabled aria-disabled="true"';
      container.innerHTML += `<button type="button" class="${btnClass} print-btn no-print" style="${printStyle}" ${disabledAttr} onclick="window.print()">印刷</button>`;
    }
  }

  function filterIcons(icons, { grade = 'all', query = '', fuse = null } = {}) {
    const q = query.trim();
    let list = (q && fuse) ? fuse.search(q).map(r => r.item) : icons;
    if (grade !== 'all') {
      list = list.filter(i => String(i.grade) === String(grade));
    }
    if (q && !fuse) {
      const lq = q.toLowerCase();
      list = list.filter(i =>
        i.id.toLowerCase().includes(lq) ||
        i.keyword.toLowerCase().includes(lq) ||
        i.unit.toLowerCase().includes(lq) ||
        i.motif.toLowerCase().includes(lq)
      );
    }
    return list;
  }

  function composeBannerSvg(scene, icon, unitText, titleText, subText) {
    const baseInner = extractInnerSvg(scene.svg);
    const iconInner = extractInnerSvg(icon.svg);
    const { x, y, scale } = scene.icon_slot;
    const t = scene.text_slot || {};

    // 左側アイコン寄りへコンパクトにまとめた座標
    const leftX = 158;
    const badgeX = Math.min(Number(t.badge_x) || leftX, leftX);
    const badgeY = Number(t.badge_y) || 24;
    const unitX = leftX + 104;
    const unitY = Number(t.unit_y) || 38;
    const titleX = leftX;
    const titleY = Number(t.title_y) || 74;
    const subX = leftX;
    const subY = Number(t.sub_y) || 132;

    const badgeWidth = scene.badge_label.length * 14 + 20;
    const badgeCenterX = badgeX + badgeWidth / 2;
    const badgeTextY = badgeY + 17;
    const titleSize = titleText.length > 20 ? Math.max(16, Math.floor(410 / titleText.length)) : 22;
    const subSize = subText.length > 26 ? Math.max(15, Math.floor(440 / subText.length)) : 18;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 180" width="760" height="180">
  ${baseInner}
  <g transform="translate(${x}, ${y}) scale(${scale})">${iconInner}</g>
  <text x="${badgeCenterX}" y="${badgeTextY}" text-anchor="middle" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="13" font-weight="700" fill="#ffffff">${escapeXml(scene.badge_label)}</text>
  <text x="${unitX}" y="${unitY}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="12.5" font-weight="700" fill="#475569">${escapeXml(unitText)}</text>
  <text x="${titleX}" y="${titleY}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="${titleSize}" font-weight="700" fill="#0f172a">${escapeXml(titleText)}</text>
  <line x1="${leftX}" y1="104" x2="558" y2="104" stroke="#e2e8f0" stroke-width="1.5"/>
  <text x="${subX}" y="${subY}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="${subSize}" font-weight="700" fill="#0f172a">${escapeXml(subText)}</text>
</svg>`;
  }

  async function loadMasterData(bustSceneCache = false) {
    const sceneUrl = bustSceneCache ? `${SCENE_FILE}?t=${Date.now()}` : SCENE_FILE;
    const [scenes, ...iconArrays] = await Promise.all([
      fetch(sceneUrl).then(r => { if (!r.ok) throw new Error(`${SCENE_FILE} (${r.status})`); return r.json(); }),
      ...ICON_FILES.map(f => fetch(f).then(r => { if (!r.ok) throw new Error(`${f} (${r.status})`); return r.json(); }))
    ]);
    return { scenes: orderScenes(scenes), allIcons: iconArrays.flat() };
  }

  // =========================================
  // 1. index.html
  // =========================================
  async function initIndexPage() {
    let scenes = [], allIcons = [], fuse = null;
    let activeSceneId = 'scene-point', activeGrade = 'all';

    const sceneTabsEl = $('sceneTabs'), bannerEl = $('activeBannerBox');
    const searchEl = $('searchInput'), gradeTabsEl = $('gradeTabs');
    const countEl = $('countLabel'), gridEl = $('cardsGrid');

    function render() {
      const scene = scenes.find(s => s.id === activeSceneId) || scenes[0];
      const filtered = filterIcons(allIcons, { grade: activeGrade, query: searchEl.value, fuse });
      const totalHours = filtered.reduce((sum, i) => sum + (Number(i.hours) || 0), 0);

      renderSceneButtons(sceneTabsEl, scenes, activeSceneId, 'scene-btn');
      countEl.textContent = `表示中: ${filtered.length}件 / 全${allIcons.length}単元` + (totalHours > 0 ? `（計${totalHours}時間）` : '');

      const sample = filtered[0] || allIcons[0];
      if (scene && sample) {
        bannerEl.innerHTML = composeBannerSvg(
          scene, sample, '現在の学習モード', scene.scene_name,
          `下の単元カードを選ぶと「${scene.badge_label}」モードで開きます`
        );
      }

      if (filtered.length === 0) {
        gridEl.innerHTML = `<div class="empty-msg">該当する単元が見つかりませんでした。別のキーワードや学年をお試しください。</div>`;
        return;
      }

      gridEl.innerHTML = filtered.map(item => {
        const href = `./drill.html?id=${encodeURIComponent(item.id)}&scene=${encodeURIComponent(scene.id)}&hour=1`;
        const hoursBadge = item.hours != null ? `<span class="hours-pill">${escapeXml(item.hours)}時間</span>` : '';
        return `
          <a class="unit-card" href="${href}" style="border-color:${scene.accent_color}55;">
            <div class="card-icon">${item.svg}</div>
            <div class="card-body">
              <div class="card-meta">
                <span class="scene-pill" style="background-color:${scene.accent_color};">${escapeXml(scene.badge_label)}</span>
                <span class="unit-tag">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
                ${hoursBadge}
              </div>
              <h2 class="card-title">${escapeXml(item.keyword)}</h2>
              <p class="card-motif">${escapeXml(item.motif)}</p>
            </div>
          </a>`;
      }).join('');
    }

    try {
      ({ scenes, allIcons } = await loadMasterData(false));
      if (scenes.length > 0 && !scenes.some(s => s.id === activeSceneId)) {
        activeSceneId = scenes[0].id;
      }
      if (typeof Fuse !== 'undefined') {
        fuse = new Fuse(allIcons, {
          keys: [{ name: 'keyword', weight: 0.5 }, { name: 'unit', weight: 0.3 }, { name: 'motif', weight: 0.2 }],
          threshold: 0.35
        });
      }

      ['all', 1, 2, 3].forEach(g => {
        const btn = gradeTabsEl.querySelector(`[data-grade="${g}"]`);
        const items = g === 'all' ? allIcons : allIcons.filter(i => Number(i.grade) === g);
        const hrs = items.reduce((s, i) => s + (Number(i.hours) || 0), 0);
        const label = g === 'all' ? 'すべて' : `中${g}`;
        if (btn) btn.textContent = hrs > 0 ? `${label} (${items.length}件・${hrs}h)` : `${label} (${items.length})`;
      });

      render();
    } catch (err) {
      bannerEl.textContent = `データの読み込みに失敗しました: ${err.message}`;
    }

    sceneTabsEl.addEventListener('click', e => {
      const btn = e.target.closest('.scene-btn');
      if (btn) { activeSceneId = btn.dataset.scene; render(); }
    });
    gradeTabsEl.addEventListener('click', e => {
      const btn = e.target.closest('.grade-btn');
      if (!btn) return;
      activeGrade = btn.dataset.grade;
      gradeTabsEl.querySelectorAll('.grade-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    });
    searchEl.addEventListener('input', render);
    $('clearBtn').addEventListener('click', () => {
      searchEl.value = '';
      activeGrade = 'all';
      gradeTabsEl.querySelectorAll('.grade-btn').forEach(b => b.classList.toggle('active', b.dataset.grade === 'all'));
      render();
    });
  }

  // =========================================
  // 2. drill.html（時限切り替え・前後単元移動・有効場面ボタン判定対応）
  // =========================================
  async function initDrillPage() {
    const params = new URLSearchParams(window.location.search);
    let unitId = params.get('id') || 'svg-3-19';
    let currentSceneId = params.get('scene') || 'scene-point';
    let currentHour = Math.max(1, parseInt(params.get('hour') || '1', 10));
    let scenes = [], allIcons = [], currentIcon = null, drillData = null;

    const sceneSwitcherEl = $('sceneSwitcher'), hourBarEl = $('hourBar');
    const prevUnitBtn = $('prevUnitBtn'), nextUnitBtn = $('nextUnitBtn');
    const bannerEl = $('bannerWrap'), statusEl = $('dataStatus');
    const titleEl = $('sectionTitle'), problemEl = $('problemText');
    const jxgEl = $('jxgBoard'), threeEl = $('threeBoard'), captionEl = $('stageCaption');
    const hintAreaEl = $('hintArea'), hintEl = $('hintBox');
    const rubricAreaEl = $('rubricArea'), rubricStepsEl = $('drillRubricSteps');

    const getTotalHours = () =>
      Number(drillData?.total_hours) ||
      (Array.isArray(drillData?.lessons) && drillData.lessons.length) ||
      Number(currentIcon?.hours) || 1;

    const getActiveLesson = () =>
      Array.isArray(drillData?.lessons)
        ? (drillData.lessons.find(l => Number(l.hour) === currentHour) || drillData.lessons[0])
        : null;

    function syncUrl() {
      const url = new URL(window.location);
      url.searchParams.set('id', unitId);
      url.searchParams.set('scene', currentSceneId);
      url.searchParams.set('hour', String(currentHour));
      window.history.replaceState({}, '', url);
    }

    function updateUnitNavButtons() {
      const idx = allIcons.findIndex(i => i.id === unitId);
      if (prevUnitBtn) prevUnitBtn.disabled = idx <= 0;
      const nextDisabled = idx < 0 || idx >= allIcons.length - 1;
      document.querySelectorAll("#nextUnitBtn, .js-next-unit-btn").forEach(btn => { btn.disabled = nextDisabled; });
    }

    async function loadUnit(nextUnitId, resetHour = true) {
      unitId = nextUnitId;
      currentIcon = allIcons.find(i => i.id === unitId) || allIcons[0];
      if (resetHour) currentHour = 1;
      drillData = null;
      try {
        const res = await fetch(`./drills/${encodeURIComponent(unitId)}.json`, { cache: 'no-store' });
        if (res.ok) drillData = await res.json();
      } catch (_) { /* フォールバック表示 */ }
      syncUrl();
      updateUnitNavButtons();
      render();
    }

    function initSampleJxg() {
      jxgEl.classList.remove('hidden');
      threeEl.classList.add('hidden');
      jxgEl.innerHTML = '';
      if (typeof JXG === 'undefined') return;

      const board = JXG.JSXGraph.initBoard('jxgBoard', { boundingbox: [-5, 5, 5, -5], axis: false, showCopyright: false, showNavigation: false });
      const O = board.create('point', [0, 0], { name: 'O', fixed: true, size: 3, color: '#0f172a' });
      const circle = board.create('circle', [O, 3.6], { strokeColor: '#16a34a', strokeWidth: 2.5, fixed: true });
      const A = board.create('glider', [-2.5, -2.6, circle], { name: 'A', size: 4, color: '#ea580c' });
      const B = board.create('glider', [2.5, -2.6, circle], { name: 'B', size: 4, color: '#ea580c' });
      const P = board.create('glider', [0.5, 3.5, circle], { name: 'P', size: 5, color: '#7c3aed' });
      [[O, A, '#ea580c'], [O, B, '#ea580c'], [P, A, '#16a34a'], [P, B, '#16a34a']].forEach(([p1, p2, c]) =>
        board.create('segment', [p1, p2], { strokeColor: c, strokeWidth: 2 })
      );
      board.create('angle', [B, O, A], { radius: 0.8, name: '2a', color: '#ea580c' });
      board.create('angle', [B, P, A], { radius: 0.9, name: 'a', color: '#16a34a' });
      captionEl.textContent = '点 P・A・B をドラッグして動かせます（JSXGraph サンプル）';
    }

    function initSampleThree() {
      jxgEl.classList.add('hidden');
      threeEl.classList.remove('hidden');
      if (typeof THREE === 'undefined') return;

      const w = threeEl.clientWidth || 520, h = threeEl.clientHeight || 320;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      camera.position.set(3.2, 2.6, 4.2);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      threeEl.innerHTML = '';
      threeEl.appendChild(renderer.domElement);

      const geo = new THREE.OctahedronGeometry(1.6);
      const mesh = new THREE.Mesh(geo, new THREE.MeshNormalMaterial({ flatShading: true }));
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff })));
      scene.add(mesh);

      let dragging = false, prev = { x: 0, y: 0 };
      threeEl.onpointerdown = e => { dragging = true; prev = { x: e.clientX, y: e.clientY }; };
      window.addEventListener('pointerup', () => { dragging = false; });
      window.addEventListener('pointermove', e => {
        if (!dragging) return;
        mesh.rotation.y += (e.clientX - prev.x) * 0.01;
        mesh.rotation.x += (e.clientY - prev.y) * 0.01;
        prev = { x: e.clientX, y: e.clientY };
        renderer.render(scene, camera);
      });
      renderer.render(scene, camera);
      captionEl.textContent = 'ドラッグして立体を回転できます（Three.js サンプル）';
    }

    function render() {
      const total = getTotalHours();
      if (currentHour > total) currentHour = 1;
      const lesson = getActiveLesson();

      const hourStrForCheck = String(currentHour).padStart(2, '0');
      const wsPathForCheck = `./worksheets/${encodeURIComponent(unitId)}/${encodeURIComponent(unitId)}-Q${hourStrForCheck}.md`;
      const ansPathForCheck = `./answers/${encodeURIComponent(unitId)}/${encodeURIComponent(unitId)}-A${hourStrForCheck}.md`;
      const hasWorksheetMd = (typeof window.__wsExistsCache === 'object' && window.__wsExistsCache[wsPathForCheck] === true);
      const hasAnswerMd = (typeof window.__ansExistsCache === 'object' && window.__ansExistsCache[ansPathForCheck] === true);
      if (typeof window.__wsExistsCache !== 'object') window.__wsExistsCache = {};
      if (!(wsPathForCheck in window.__wsExistsCache)) {
        window.__wsExistsCache[wsPathForCheck] = null;
        fetch(wsPathForCheck, { cache: 'no-store' })
          .then(res => {
            const exists = res.ok;
            window.__wsExistsCache[wsPathForCheck] = exists;
            if (exists) render();
          })
          .catch(() => {
            window.__wsExistsCache[wsPathForCheck] = false;
          });
      }
      if (typeof window.__ansExistsCache !== 'object') window.__ansExistsCache = {};
      if (!(ansPathForCheck in window.__ansExistsCache)) {
        window.__ansExistsCache[ansPathForCheck] = null;
        fetch(ansPathForCheck, { cache: 'no-store' })
          .then(res => {
            const exists = res.ok;
            window.__ansExistsCache[ansPathForCheck] = exists;
            if (exists) render();
          })
          .catch(() => {
            window.__ansExistsCache[ansPathForCheck] = false;
          });
      }

      const baseSceneIds = (lesson && lesson.scenes && Object.keys(lesson.scenes).length > 0)
        ? Object.keys(lesson.scenes).filter(id => id !== 'scene-problem' && id !== 'scene-answer')
        : null;
      const definedSceneIds = baseSceneIds
        ? [
            ...baseSceneIds,
            ...(hasWorksheetMd ? ['scene-problem'] : []),
            ...(hasAnswerMd ? ['scene-answer'] : [])
          ]
        : null;

      if (definedSceneIds && !definedSceneIds.includes(currentSceneId)) {
        const orderedEnabled = orderScenes(scenes).map(s => s.id).filter(id => definedSceneIds.includes(id));
        currentSceneId = orderedEnabled[0] || definedSceneIds[0];
        syncUrl();
      }

      const scene = scenes.find(s => s.id === currentSceneId) || scenes[0];
      const content = lesson?.scenes?.[currentSceneId] || (lesson?.scenes ? Object.values(lesson.scenes)[0] : null) || drillData;

      renderSceneButtons(sceneSwitcherEl, scenes, currentSceneId, 'scene-chip', definedSceneIds);

      hourBarEl.classList.remove('hidden');
      const hourButtonsHtml = total > 1
        ? Array.from({ length: total }, (_, idx) => {
            const h = idx + 1;
            return `<button type="button" class="hour-btn ${h === currentHour ? 'active' : ''}" data-hour="${h}">第${h}時</button>`;
          }).join('')
        : '';
      hourBarEl.innerHTML = `${hourButtonsHtml}<button type="button" class="unit-step-btn js-next-unit-btn">次の単元</button>`;
      updateUnitNavButtons();

      const pageSuffix = lesson?.pages ? `・教科書 ${lesson.pages}` : '';
      const pagePipe = lesson?.pages ? `｜教科書 ${lesson.pages}` : '';
      const unitLabel = total > 1
        ? `中${currentIcon.grade}・${currentIcon.unit}（第${currentHour}時 / 全${total}時間${pageSuffix}）`
        : `中${currentIcon.grade}・${currentIcon.unit}${lesson?.pages ? `（教科書 ${lesson.pages}）` : ''}`;
      const bannerTitle = drillData?.title || currentIcon.keyword;
      const bannerSub = lesson?.topic
        ? (total > 1 ? `第${currentHour}時：${lesson.topic}` : lesson.topic)
        : (drillData?.subtitle || currentIcon.motif);
      bannerEl.innerHTML = composeBannerSvg(scene, currentIcon, unitLabel, bannerTitle, bannerSub);

      document.title = `${currentIcon.keyword}（第${currentHour}時） | JHSmath`;
      titleEl.textContent = total > 1
        ? `${currentIcon.keyword} ― 第${currentHour}時 / 全${total}時間（中${currentIcon.grade}・${currentIcon.unit}${pagePipe}）`
        : `${currentIcon.keyword}（中${currentIcon.grade}・${currentIcon.unit}${pagePipe}）`;

      hintEl.classList.remove('open');
      if (hintAreaEl) hintAreaEl.classList.toggle('hidden', currentSceneId !== 'scene-problem');
      if (rubricAreaEl && rubricStepsEl) {
        const showRubric = currentSceneId === 'scene-point';
        const steps = Array.isArray(drillData?.rubric) ? drillData.rubric : (Array.isArray(currentIcon?.rubric) ? currentIcon.rubric : []);
        rubricAreaEl.classList.toggle('hidden', !showRubric || steps.length === 0);
        if (showRubric && steps.length > 0) {
          rubricStepsEl.innerHTML = steps.map(s => `
            <div class="rubric-step-row">
              <div class="rubric-step-main">
                <span class="step-badge step-${escapeXml(s.step)}">Step ${escapeXml(s.step)}</span>
                <span class="rubric-step-goal">${escapeXml(s.goal)}</span>
              </div>
            </div>`).join('');
        }
      }

      if (drillData) {
        statusEl.textContent = `個別教材データ読み込み済み: ./drills/${unitId}.json（第${currentHour}時・${currentSceneId}）`;
        const expandGraph = (html) => String(html || '').replace(/```graph\s*([\s\S]*?)```/g, (_, body) => renderGraphBlock(body.split(/\r?\n/)));
        const renderSimpleMarkdown = (md) => {
          const lines = String(md || '').split(/\r?\n/);
          const out = [];
          let inGraph = false;
          let graphLines = [];
          let inSvg = false;
          for (const raw of lines) {
            const line = raw.trim();
            if (line === '```graph') { inGraph = true; graphLines = []; continue; }
            if (inGraph) {
              if (line === '```') { inGraph = false; out.push(renderGraphBlock(graphLines)); }
              else { graphLines.push(raw); }
              continue;
            }
            if (line.startsWith('<svg')) { inSvg = true; out.push(raw); if (line.includes('</svg>')) inSvg = false; continue; }
            if (inSvg) { out.push(raw); if (line.includes('</svg>')) inSvg = false; continue; }
            if (line.startsWith('<div') || line === '</div>') { out.push(raw); continue; }
            if (line.startsWith('## ')) { out.push(`<h3 class="section-title">${line.slice(3)}</h3>`); continue; }
            if (line.startsWith('# ')) { out.push(`<h2 class="section-title">${line.slice(2)}</h2>`); continue; }
            if (line === '') { continue; }
            out.push(`<p>${raw}</p>`);
          }
          return out.join('\n');
        };
        problemEl.innerHTML = expandGraph(content.problem_html || '<p>この場面の課題データは準備中です。</p>');
        hintEl.innerHTML = expandGraph(content.hint_html || '<p>ヒントは準備中です。</p>');
        if (currentSceneId === 'scene-problem') {
          const hourStr = String(currentHour).padStart(2, '0');
          const wsPath = `./worksheets/${encodeURIComponent(unitId)}/${encodeURIComponent(unitId)}-Q${hourStr}.md`;
          fetch(wsPath, { cache: 'no-store' })
            .then(res => res.ok ? res.text() : null)
            .then(md => {
              if (!md) return;
              const parts = md.split(/<!--\s*hint\s*-->/i);
              const problemMd = parts[0].trim();
              const hintMd = parts.length > 1 ? parts.slice(1).join('\n').trim() : '';
              const html = renderSimpleMarkdown(problemMd);
              problemEl.innerHTML = html.includes('ws-left') ? `<div class="ws-grid">${html}</div>` : html;
              if (typeof renderMathInElement === 'function') {
                renderMathInElement(problemEl, {
                  delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
                  throwOnError: false
                });
              }
              if (hintMd) {
                hintEl.innerHTML = renderSimpleMarkdown(hintMd);
                if (typeof renderMathInElement === 'function') {
                  renderMathInElement(hintEl, {
                    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
                    throwOnError: false
                  });
                }
              }
            })
            .catch(() => {});
        } else if (currentSceneId === 'scene-answer') {
          const hourStr = String(currentHour).padStart(2, '0');
          const ansPath = `./answers/${encodeURIComponent(unitId)}/${encodeURIComponent(unitId)}-A${hourStr}.md`;
          fetch(ansPath, { cache: 'no-store' })
            .then(res => res.ok ? res.text() : null)
            .then(md => {
              if (!md) return;
              problemEl.innerHTML = renderSimpleMarkdown(md);
              if (typeof renderMathInElement === 'function') {
                renderMathInElement(problemEl, {
                  delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
                  throwOnError: false
                });
              }
            })
            .catch(() => {});
        }
      } else {
        statusEl.textContent = `ひな形プレビュー表示中（個別JSON ./drills/${unitId}.json を配置すると自動で切り替わります）`;
        problemEl.innerHTML = `<p>単元「<strong>${escapeXml(currentIcon.keyword)}</strong>」（全${total}時間配当のうち <strong>第${currentHour}時</strong>）の学習画面ひな形です。</p><p>数式表示テスト: $\\angle APB = \\dfrac{1}{2} \\angle AOB$ 、 $y = ax^2$</p>`;
        hintEl.innerHTML = `<p><strong>第${currentHour}時のヒント:</strong> 画面上の点や図形をドラッグして、変化しない性質を見つけましょう。</p>`;
      }

      if (currentSceneId === 'scene-app') {
        if (captionEl) captionEl.classList.remove('hidden');
        (content?.stage_type || drillData?.stage_type) === 'three' ? initSampleThree() : initSampleJxg();
      } else {
        jxgEl.classList.add('hidden');
        threeEl.classList.add('hidden');
        if (captionEl) {
          captionEl.textContent = '';
          captionEl.classList.add('hidden');
        }
      }
      if (typeof renderMathInElement === 'function') {
        renderMathInElement(document.body, {
          delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
          throwOnError: false
        });
      }
    }

    try {
      const data = await loadMasterData(false);
      scenes = data.scenes;
      allIcons = data.allIcons;
      currentIcon = allIcons.find(i => i.id === unitId) || allIcons[0];
      if (currentIcon) unitId = currentIcon.id;
      try {
        const res = await fetch(`./drills/${encodeURIComponent(unitId)}.json`, { cache: 'no-store' });
        if (res.ok) drillData = await res.json();
      } catch (_) { /* フォールバック表示 */ }
      updateUnitNavButtons();
      render();
    } catch (err) {
      bannerEl.textContent = `読み込みエラー: ${err.message}`;
    }

    if (prevUnitBtn) {
      prevUnitBtn.addEventListener('click', () => {
        const idx = allIcons.findIndex(i => i.id === unitId);
        if (idx > 0) loadUnit(allIcons[idx - 1].id, true);
      });
    }
    document.addEventListener('click', e => {
      if (e.target.closest("#nextUnitBtn, .js-next-unit-btn")) {
        const idx = allIcons.findIndex(i => i.id === unitId);
        if (idx >= 0 && idx < allIcons.length - 1) loadUnit(allIcons[idx + 1].id, true);
      }
    });

    sceneSwitcherEl.addEventListener('click', e => {
      const btn = e.target.closest('.scene-chip');
      if (!btn || btn.disabled) return;
      currentSceneId = btn.dataset.scene;
      syncUrl();
      render();
    });
    hourBarEl.addEventListener('click', e => {
      const btn = e.target.closest('.hour-btn');
      if (btn) { currentHour = Number(btn.dataset.hour); syncUrl(); render(); }
    });
    $('toggleHintBtn').addEventListener('click', () => hintEl.classList.toggle('open'));
  }

  // =========================================
  // 3. svg-gallery.html
  // =========================================
  async function initGalleryPage() {
    let allIcons = [], filtered = [], currentGrade = 'all', selectedIndex = 0;
    const viewerPanelEl = $('viewerPanel'), viewerCenterEl = $('viewerCenter');
    const prevBtn = $('prevBtn'), nextBtn = $('nextBtn'), gridEl = $('grid');
    const statusEl = $('statusMsg'), countBadgeEl = $('countBadge'), searchEl = $('searchInput');

    function render(resetIndex = false) {
      filtered = filterIcons(allIcons, { grade: currentGrade, query: searchEl.value });
      if (resetIndex) selectedIndex = 0;
      else selectedIndex = Math.max(0, Math.min(selectedIndex, filtered.length - 1));

      const totalHours = filtered.reduce((s, i) => s + (Number(i.hours) || 0), 0);
      countBadgeEl.textContent = `${filtered.length} / ${allIcons.length} 件` + (totalHours > 0 ? `（計 ${totalHours} 時間）` : '');

      if (filtered.length === 0) {
        viewerPanelEl.style.display = 'none';
        gridEl.innerHTML = '';
        statusEl.style.display = 'block';
        statusEl.textContent = '該当するSVGアイコンが見つかりませんでした。';
        return;
      }

      statusEl.style.display = 'none';
      viewerPanelEl.style.display = 'flex';
      prevBtn.disabled = filtered.length <= 1;
      nextBtn.disabled = filtered.length <= 1;

      const cur = filtered[selectedIndex];
      viewerCenterEl.innerHTML = `
        <div class="viewer-svg-box" aria-label="${escapeXml(cur.keyword)}">${cur.svg}</div>
        <div class="viewer-detail">
          <div class="viewer-meta">
            <span class="viewer-index">${selectedIndex + 1} / ${filtered.length}</span>
            <button type="button" class="id-tag" data-id="${escapeXml(cur.id)}">${escapeXml(cur.id)}</button>
            <span class="grade-unit">中${escapeXml(cur.grade)}・${escapeXml(cur.unit)}</span>
            ${cur.hours != null ? `<span class="hours-badge">配当: ${escapeXml(cur.hours)}時間</span>` : ''}
          </div>
          <h2 class="viewer-title">${escapeXml(cur.keyword)}</h2>
          <p class="viewer-motif">${escapeXml(cur.motif)}</p>
        </div>`;

      gridEl.innerHTML = filtered.map((item, idx) => `
        <article class="card ${idx === selectedIndex ? 'selected' : ''}" data-index="${idx}">
          <div class="svg-box" aria-label="${escapeXml(item.keyword)}">${item.svg}</div>
          <div class="info">
            <div class="meta-top">
              <button type="button" class="id-tag" data-id="${escapeXml(item.id)}">${escapeXml(item.id)}</button>
              <span class="grade-unit">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
              ${item.hours != null ? `<span class="hours-badge">${escapeXml(item.hours)}時間</span>` : ''}
            </div>
            <h2 class="keyword">${escapeXml(item.keyword)}</h2>
            <p class="motif">${escapeXml(item.motif)}</p>
          </div>
        </article>`).join('');
    }

    const step = delta => {
      if (filtered.length <= 1) return;
      selectedIndex = (selectedIndex + delta + filtered.length) % filtered.length;
      render(false);
    };

    try {
      ({ allIcons } = await loadMasterData(false));
      render(true);
    } catch (err) {
      viewerPanelEl.style.display = 'none';
      countBadgeEl.textContent = 'エラー';
      statusEl.style.display = 'block';
      statusEl.textContent = `データの読み込みに失敗しました: ${err.message}`;
    }

    bindIdCopy(document.querySelector('main'));
    prevBtn.addEventListener('click', () => step(-1));
    nextBtn.addEventListener('click', () => step(1));
    document.addEventListener('keydown', e => {
      if (document.activeElement === searchEl) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    $('gradeTabs').addEventListener('click', e => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentGrade = btn.dataset.grade;
      render(true);
    });
    searchEl.addEventListener('input', () => render(true));
    gridEl.addEventListener('click', e => {
      const card = e.target.closest('.card');
      if (card) { selectedIndex = Number(card.dataset.index); render(false); }
    });
  }

  // =========================================
  // 4. svg-banner-composer.html
  // =========================================
  async function initComposerPage() {
    let scenes = [], icons = [];
    const sceneSel = $('sceneSelect'), iconSel = $('iconSelect');
    const unitIn = $('unitInput'), titleIn = $('titleInput'), subIn = $('subInput');
    const previewEl = $('previewArea'), listEl = $('allScenesList');

    function render() {
      const scene = scenes.find(s => s.id === sceneSel.value) || scenes[0];
      const icon = icons.find(i => i.id === iconSel.value) || icons[0];
      if (!scene || !icon) return;

      previewEl.innerHTML = composeBannerSvg(scene, icon, unitIn.value, titleIn.value, subIn.value);
      listEl.innerHTML = scenes.map(sc => `
        <div class="scene-item">
          ${composeBannerSvg(sc, icon, `中${icon.grade}・${icon.unit}`, icon.keyword, icon.motif)}
          <div class="scene-caption">ID: <code>${escapeXml(sc.id)}</code> ＋ <code>${escapeXml(icon.id)}</code>（${escapeXml(sc.scene_name)}）</div>
        </div>`).join('');
    }

    try {
      const data = await loadMasterData(true);
      scenes = data.scenes;
      icons = data.allIcons;
      sceneSel.innerHTML = scenes.map(s => `<option value="${escapeXml(s.id)}">${escapeXml(s.scene_name)}（${escapeXml(s.badge_label)}）</option>`).join('');
      sceneSel.value = 'scene-point';
      iconSel.innerHTML = icons.map(i => `<option value="${escapeXml(i.id)}">[${escapeXml(i.id)}] 中${escapeXml(i.grade)} ${escapeXml(i.keyword)}</option>`).join('');
      if (icons.some(i => i.id === 'svg-3-19')) iconSel.value = 'svg-3-19';
      render();
    } catch (err) {
      previewEl.textContent = `読み込みエラー: ${err.message}`;
    }

    iconSel.addEventListener('change', () => {
      const icon = icons.find(i => i.id === iconSel.value);
      if (icon) {
        unitIn.value = `中${icon.grade}・${icon.unit}`;
        titleIn.value = icon.keyword;
        subIn.value = icon.motif;
      }
      render();
    });
    sceneSel.addEventListener('change', render);
    [unitIn, titleIn, subIn].forEach(el => el.addEventListener('input', render));

    $('copySvgBtn').addEventListener('click', () =>
      navigator.clipboard.writeText(previewEl.innerHTML.trim()).then(() => showToast('合成後のSVGコードをコピーしました'))
    );
    $('copyJsonBtn').addEventListener('click', () =>
      navigator.clipboard.writeText(JSON.stringify({
        scene_id: sceneSel.value, icon_id: iconSel.value,
        unit_label: unitIn.value, title: titleIn.value, sub_text: subIn.value
      }, null, 2)).then(() => showToast('JSONスニペットをコピーしました'))
    );
  }

  // =========================================
  // 5. rubrics.html（全85単元ルーブリック一覧・拡大表示）
  // =========================================
  async function initRubricsPage() {
    let allIcons = [], activeGrade = "all", activeStep = "all", activeUnit = "all", focusId = null;

    const badgeEl = $("rubricCountBadge");
    const gradeTabsEl = $("rubricGradeTabs");
    const stepTabsEl = $("rubricStepTabs");
    const unitSelEl = $("rubricUnitSelect");
    const searchEl = $("rubricSearchInput");
    const focusPanelEl = $("rubricFocusPanel");
    const listEl = $("rubricsList");

    const stepSceneMap = {
      1: { scene: "scene-point", label: "ノートを開く" },
      2: { scene: "scene-answer", label: "練習問題へ" },
      3: { scene: "scene-answer", label: "練習問題へ" },
      4: { scene: "scene-drill", label: "説明場面へ" }
    };

    function rebuildUnitOptions() {
      const target = activeGrade === "all"
        ? allIcons
        : allIcons.filter(i => String(i.grade) === String(activeGrade));
      const units = [];
      target.forEach(i => {
        const key = `中${i.grade}・${i.unit}`;
        if (!units.includes(key)) units.push(key);
      });
      const prev = unitSelEl.value;
      unitSelEl.innerHTML = `<option value="all">すべての章を表示（${units.length}章）</option>` +
        units.map(u => `<option value="${escapeXml(u)}">${escapeXml(u)}</option>`).join("");
      unitSelEl.value = units.includes(prev) ? prev : "all";
      activeUnit = unitSelEl.value;
    }

    function renderStepsHtml(item, showAllSteps) {
      const steps = Array.isArray(item.rubric) ? item.rubric : [];
      const visible = showAllSteps ? steps : steps.filter(s => String(s.step) === String(activeStep));
      return visible.map(s => {
        const jump = stepSceneMap[s.step] || { scene: "scene-point", label: "学習画面へ" };
        const href = `./drill.html?id=${encodeURIComponent(item.id)}&scene=${encodeURIComponent(jump.scene)}&hour=1`;
        return `
          <div class="rubric-step-row">
            <div class="rubric-step-main">
              <span class="step-badge s${escapeXml(s.step)}">ステップ ${escapeXml(s.step)}</span>
              <span class="rubric-step-goal">${escapeXml(s.goal)}</span>
            </div>
            <a class="step-jump-link" href="${href}">${escapeXml(jump.label)} →</a>
          </div>`;
      }).join("");
    }

    function render() {
      let filtered = filterIcons(allIcons, { grade: activeGrade, query: searchEl.value });
      if (activeUnit !== "all") {
        filtered = filtered.filter(i => `中${i.grade}・${i.unit}` === activeUnit);
      }

      badgeEl.textContent = `${filtered.length} / ${allIcons.length} 単元`;

      if (focusId) {
        const target = allIcons.find(i => i.id === focusId);
        if (target) {
          focusPanelEl.classList.remove("hidden");
          focusPanelEl.classList.add("rubric-focus-box");
          focusPanelEl.innerHTML = `
            <div class="rubric-card-header">
              <div class="rubric-card-title-group">
                <div class="rubric-mini-icon">${target.svg}</div>
                <div>
                  <span class="unit-tag">中${escapeXml(target.grade)}・${escapeXml(target.unit)}（${escapeXml(target.id)}）</span>
                  <h2 class="rubric-card-title">${escapeXml(target.keyword)} の学習目標</h2>
                </div>
              </div>
              <div class="btn-row no-print">
                <a class="btn" href="./drill.html?id=${encodeURIComponent(target.id)}&scene=scene-point&hour=1">この単元の学習を始める</a>
                <button type="button" class="clear-btn" id="closeFocusBtn">拡大を閉じる</button>
              </div>
            </div>
            <div class="rubric-steps">${renderStepsHtml(target, true)}</div>`;
        }
      } else {
        focusPanelEl.classList.add("hidden");
        focusPanelEl.innerHTML = "";
      }

      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="empty-msg">該当する単元が見つかりませんでした。</div>`;
      } else {
        listEl.innerHTML = filtered.map(item => `
          <article class="rubric-card">
            <div class="rubric-card-header">
              <div class="rubric-card-title-group">
                <div class="rubric-mini-icon">${item.svg}</div>
                <span class="id-tag" data-id="${escapeXml(item.id)}">${escapeXml(item.id)}</span>
                <span class="unit-tag">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
                <h2 class="rubric-card-title">${escapeXml(item.keyword)}</h2>
              </div>
              <div class="btn-row no-print">
                <button type="button" class="clear-btn focus-btn" data-focus="${escapeXml(item.id)}">大きく表示</button>
                <a class="back-link" href="./drill.html?id=${encodeURIComponent(item.id)}&scene=scene-point&hour=1">学習画面を開く</a>
              </div>
            </div>
            <div class="rubric-steps">${renderStepsHtml(item, activeStep === "all")}</div>
          </article>`).join("");
      }

      if (typeof renderMathInElement === "function") {
        renderMathInElement(document.body, {
          delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
          throwOnError: false
        });
      }
    }

    try {
      ({ allIcons } = await loadMasterData(false));
      rebuildUnitOptions();
      render();
    } catch (err) {
      badgeEl.textContent = "エラー";
      listEl.innerHTML = `<div class="empty-msg">読み込みエラー: ${escapeXml(err.message)}</div>`;
    }

    bindIdCopy(document.querySelector("main"));

    gradeTabsEl.addEventListener("click", e => {
      const btn = e.target.closest(".grade-btn");
      if (!btn) return;
      activeGrade = btn.dataset.grade;
      gradeTabsEl.querySelectorAll(".grade-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      rebuildUnitOptions();
      render();
    });

    stepTabsEl.addEventListener("click", e => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      activeStep = btn.dataset.step;
      stepTabsEl.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      render();
    });

    unitSelEl.addEventListener("change", () => {
      activeUnit = unitSelEl.value;
      render();
    });

    searchEl.addEventListener("input", render);

    $("rubricClearBtn").addEventListener("click", () => {
      searchEl.value = "";
      activeGrade = "all";
      activeStep = "all";
      focusId = null;
      gradeTabsEl.querySelectorAll(".grade-btn").forEach(b => b.classList.toggle("active", b.dataset.grade === "all"));
      stepTabsEl.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.step === "all"));
      rebuildUnitOptions();
      unitSelEl.value = "all";
      activeUnit = "all";
      render();
    });

    $("printRubricBtn").addEventListener("click", () => window.print());

    document.querySelector("main").addEventListener("click", e => {
      const fBtn = e.target.closest(".focus-btn");
      if (fBtn) {
        focusId = fBtn.dataset.focus;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (e.target.id === "closeFocusBtn") {
        focusId = null;
        render();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const handlers = { index: initIndexPage, drill: initDrillPage, gallery: initGalleryPage, composer: initComposerPage, rubrics: initRubricsPage };
    handlers[document.body.dataset.page]?.();
  });
})();