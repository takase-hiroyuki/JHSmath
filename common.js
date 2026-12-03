(function () {
  'use strict';

  const SCENE_FILE = './svg-scene-banners.json';
  const ICON_FILES = [
    './svg-icons-grade1.json',
    './svg-icons-grade2.json',
    './svg-icons-grade3.json'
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
    container.innerHTML = scenes.map(sc => {
      const isEnabled = !enabledIds || enabledIds.includes(sc.id);
      const isActive = isEnabled && sc.id === activeId;
      const style = isActive
        ? `background-color:${sc.accent_color};border-color:${sc.accent_color};`
        : `border-color:${sc.accent_color};color:${sc.accent_color};`;
      const disabledAttr = isEnabled ? '' : 'disabled aria-disabled="true"';
      return `<button type="button" class="${btnClass} ${isActive ? 'active' : ''}" data-scene="${escapeXml(sc.id)}" style="${style}" ${disabledAttr}>${escapeXml(sc.badge_label)}</button>`;
    }).join('');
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
    const t = scene.text_slot;

    const badgeWidth = scene.badge_label.length * 14 + 20;
    const badgeCenterX = t.badge_x + badgeWidth / 2;
    const badgeTextY = t.badge_y + 17;
    const titleSize = titleText.length > 13 ? Math.max(15, Math.floor(296 / titleText.length)) : 21;
    const subSize = subText.length > 22 ? Math.max(11, Math.floor(296 / subText.length)) : 13;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180" width="600" height="180">
  ${baseInner}
  <g transform="translate(${x}, ${y}) scale(${scale})">${iconInner}</g>
  <text x="${badgeCenterX}" y="${badgeTextY}" text-anchor="middle" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="13" font-weight="700" fill="#ffffff">${escapeXml(scene.badge_label)}</text>
  <text x="${t.unit_x}" y="${t.unit_y}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="13" font-weight="700" fill="#475569">${escapeXml(unitText)}</text>
  <text x="${t.title_x}" y="${t.title_y}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="${titleSize}" font-weight="700" fill="#0f172a">${escapeXml(titleText)}</text>
  <line x1="152" y1="108" x2="448" y2="108" stroke="#e2e8f0" stroke-width="1.5"/>
  <text x="${t.sub_x}" y="${t.sub_y}" font-family="'Hiragino Sans', 'Noto Sans JP', sans-serif" font-size="${subSize}" font-weight="500" fill="#334155">${escapeXml(subText)}</text>
</svg>`;
  }

  async function loadMasterData(bustSceneCache = false) {
    const sceneUrl = bustSceneCache ? `${SCENE_FILE}?t=${Date.now()}` : SCENE_FILE;
    const [scenes, ...iconArrays] = await Promise.all([
      fetch(sceneUrl).then(r => { if (!r.ok) throw new Error(`${SCENE_FILE} (${r.status})`); return r.json(); }),
      ...ICON_FILES.map(f => fetch(f).then(r => { if (!r.ok) throw new Error(`${f} (${r.status})`); return r.json(); }))
    ]);
    return { scenes, allIcons: iconArrays.flat() };
  }

  // =========================================
  // 1. index.html
  // =========================================
  async function initIndexPage() {
    let scenes = [], allIcons = [], fuse = null;
    let activeSceneId = 'scene-manipulate', activeGrade = 'all';

    const sceneTabsEl = $('sceneTabs'), bannerEl =$('activeBannerBox');
    const searchEl = $('searchInput'), gradeTabsEl =$('gradeTabs');
    const countEl = $('countLabel'), gridEl =$('cardsGrid');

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
  // 2. drill.html（時限切り替え・有効場面ボタン判定対応）
  // =========================================
  async function initDrillPage() {
    const params = new URLSearchParams(window.location.search);
    const unitId = params.get('id') || 'svg-3-19';
    let currentSceneId = params.get('scene') || 'scene-manipulate';
    let currentHour = Math.max(1, parseInt(params.get('hour') || '1', 10));
    let scenes = [], currentIcon = null, drillData = null;

    const sceneSwitcherEl = $('sceneSwitcher'), hourBarEl =$('hourBar');
    const bannerEl = $('bannerWrap'), statusEl =$('dataStatus');
    const titleEl = $('sectionTitle'), problemEl =$('problemText');
    const jxgEl = $('jxgBoard'), threeEl = $('threeBoard'), captionEl =$('stageCaption');
    const hintEl = $('hintBox'), answerEl =$('answerBox');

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

      const w = threeEl.clientWidth || 520, h = threeEl.clientHeight || 360;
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

      // 個別JSONの該当時限に scenes が定義されている場合、そのキー一覧だけを有効化
      const definedSceneIds = (lesson && lesson.scenes && Object.keys(lesson.scenes).length > 0)
        ? Object.keys(lesson.scenes)
        : null;

      if (definedSceneIds && !definedSceneIds.includes(currentSceneId)) {
        currentSceneId = definedSceneIds[0];
        syncUrl();
      }

      const scene = scenes.find(s => s.id === currentSceneId) || scenes[0];
      const content = lesson?.scenes?.[currentSceneId] || (lesson?.scenes ? Object.values(lesson.scenes)[0] : null) || drillData;

      renderSceneButtons(sceneSwitcherEl, scenes, currentSceneId, 'scene-chip', definedSceneIds);

      if (total >