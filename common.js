(function () {
  'use strict';

  const SCENE_FILE = './svg-scene-banners.json';
  const ICON_FILES = [
    './svg-icons-grade1.json',
    './svg-icons-grade2.json',
    './svg-icons-grade3.json'
  ];

  // =========================================
  // 共通ユーティリティ
  // =========================================
  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function extractInnerSvg(svgString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    return svgEl ? svgEl.innerHTML : '';
  }

  function showToast(text) {
    let toastEl = document.getElementById('toast');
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

  function composeBannerSvg(scene, icon, unitText, titleText, subText) {
    const baseInner = extractInnerSvg(scene.svg);
    const iconInner = extractInnerSvg(icon.svg);
    const { x, y, scale } = scene.icon_slot;
    const t = scene.text_slot;

    const badgeWidth = scene.badge_label.length * 14 + 20;
    const badgeCenterX = t.badge_x + badgeWidth / 2;
    const badgeTextY = t.badge_y + 17;

    const maxTitleWidth = 296;
    let titleSize = 21;
    if (titleText.length > 13) {
      titleSize = Math.max(15, Math.floor(maxTitleWidth / titleText.length));
    }

    const maxSubWidth = 296;
    let subSize = 13;
    if (subText.length > 22) {
      subSize = Math.max(11, Math.floor(maxSubWidth / subText.length));
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 180" width="600" height="180">
  ${baseInner}
  <g transform="translate(${x}, ${y}) scale(${scale})">
    ${iconInner}
  </g>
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
      fetch(sceneUrl).then(r => {
        if (!r.ok) throw new Error(`${SCENE_FILE} の読み込みに失敗 (${r.status})`);
        return r.json();
      }),
      ...ICON_FILES.map(f =>
        fetch(f).then(r => {
          if (!r.ok) throw new Error(`${f} の読み込みに失敗 (${r.status})`);
          return r.json();
        })
      )
    ]);
    return { scenes, allIcons: iconArrays.flat() };
  }

  // =========================================
  // 1. index.html 初期化
  // =========================================
  async function initIndexPage() {
    let scenes = [];
    let allIcons = [];
    let fuse = null;
    let activeSceneId = 'scene-manipulate';
    let activeGrade = 'all';

    const sceneTabsEl = document.getElementById('sceneTabs');
    const activeBannerBoxEl = document.getElementById('activeBannerBox');
    const searchInputEl = document.getElementById('searchInput');
    const clearBtnEl = document.getElementById('clearBtn');
    const gradeTabsEl = document.getElementById('gradeTabs');
    const countLabelEl = document.getElementById('countLabel');
    const cardsGridEl = document.getElementById('cardsGrid');

    function renderSceneTabs() {
      sceneTabsEl.innerHTML = scenes.map(sc => {
        const isActive = sc.id === activeSceneId;
        const style = isActive
          ? `background-color: ${sc.accent_color}; border-color: ${sc.accent_color};`
          : `border-color: ${sc.accent_color}; color: ${sc.accent_color};`;
        return `<button type="button" class="scene-btn ${isActive ? 'active' : ''}" data-scene="${sc.id}" style="${style}">${escapeXml(sc.badge_label)}</button>`;
      }).join('');
    }

    function getFilteredIcons() {
      const query = searchInputEl.value.trim();
      let list = allIcons;
      if (query && fuse) {
        list = fuse.search(query).map(res => res.item);
      }
      if (activeGrade !== 'all') {
        list = list.filter(item => String(item.grade) === activeGrade);
      }
      return list;
    }

    function renderCards() {
      const currentScene = scenes.find(s => s.id === activeSceneId) || scenes[0];
      const filtered = getFilteredIcons();
      const totalHours = filtered.reduce((sum, item) => sum + (Number(item.hours) || 0), 0);

      countLabelEl.textContent = totalHours > 0
        ? `表示中: ${filtered.length}件 / 全${allIcons.length}単元（計${totalHours}時間）`
        : `表示中: ${filtered.length}件 / 全${allIcons.length}単元`;

      const sampleIcon = filtered[0] || allIcons[0];
      if (currentScene && sampleIcon) {
        activeBannerBoxEl.innerHTML = composeBannerSvg(
          currentScene,
          sampleIcon,
          '現在の学習モード',
          currentScene.scene_name,
          `下の単元カードを選ぶと「${currentScene.badge_label}」モードで開きます`
        );
      }

      if (filtered.length === 0) {
        cardsGridEl.innerHTML = `<div class="empty-msg">該当する単元が見つかりませんでした。別のキーワードや学年をお試しください。</div>`;
        return;
      }

      cardsGridEl.innerHTML = filtered.map(item => {
        const href = `./drill.html?id=${encodeURIComponent(item.id)}&scene=${encodeURIComponent(currentScene.id)}&hour=1`;
        const hoursBadge = item.hours != null
          ? `<span class="hours-pill">${escapeXml(item.hours)}時間</span>`
          : '';
        return `
          <a class="unit-card" href="${href}" style="border-color: ${currentScene.accent_color}55;">
            <div class="card-icon">${item.svg}</div>
            <div class="card-body">
              <div class="card-meta">
                <span class="scene-pill" style="background-color: ${currentScene.accent_color};">${escapeXml(currentScene.badge_label)}</span>
                <span class="unit-tag">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
                ${hoursBadge}
              </div>
              <h2 class="card-title">${escapeXml(item.keyword)}</h2>
              <p class="card-motif">${escapeXml(item.motif)}</p>
            </div>
          </a>
        `;
      }).join('');
    }

    try {
      const data = await loadMasterData(false);
      scenes = data.scenes;
      allIcons = data.allIcons;

      if (typeof Fuse !== 'undefined') {
        fuse = new Fuse(allIcons, {
          keys: [
            { name: 'keyword', weight: 0.5 },
            { name: 'unit', weight: 0.3 },
            { name: 'motif', weight: 0.2 }
          ],
          threshold: 0.35
        });
      }

      [1, 2, 3].forEach(g => {
        const btn = gradeTabsEl.querySelector(`[data-grade="${g}"]`);
        const items = allIcons.filter(i => Number(i.grade) === g);
        const hrs = items.reduce((s, i) => s + (Number(i.hours) || 0), 0);
        if (btn) {
          btn.textContent = hrs > 0 ? `中${g} (${items.length}件・${hrs}h)` : `中${g} (${items.length})`;
        }
      });
      const allBtn = gradeTabsEl.querySelector('[data-grade="all"]');
      const allHrs = allIcons.reduce((s, i) => s + (Number(i.hours) || 0), 0);
      if (allBtn) {
        allBtn.textContent = allHrs > 0 ? `すべて (${allIcons.length}件・${allHrs}h)` : `すべて (${allIcons.length})`;
      }

      renderSceneTabs();
      renderCards();
    } catch (err) {
      activeBannerBoxEl.textContent = `データの読み込みに失敗しました: ${err.message}`;
    }

    sceneTabsEl.addEventListener('click', e => {
      const btn = e.target.closest('.scene-btn');
      if (!btn) return;
      activeSceneId = btn.dataset.scene;
      renderSceneTabs();
      renderCards();
    });

    gradeTabsEl.addEventListener('click', e => {
      const btn = e.target.closest('.grade-btn');
      if (!btn) return;
      activeGrade = btn.dataset.grade;
      gradeTabsEl.querySelectorAll('.grade-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCards();
    });

    searchInputEl.addEventListener('input', renderCards);

    clearBtnEl.addEventListener('click', () => {
      searchInputEl.value = '';
      activeGrade = 'all';
      gradeTabsEl.querySelectorAll('.grade-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.grade === 'all');
      });
      renderCards();
    });
  }

  // =========================================
  // 2. drill.html 初期化（時限切り替え対応）
  // =========================================
  async function initDrillPage() {
    const params = new URLSearchParams(window.location.search);
    const unitId = params.get('id') || 'svg-3-19';
    let currentSceneId = params.get('scene') || 'scene-manipulate';
    let currentHour = Math.max(1, parseInt(params.get('hour') || '1', 10));

    let scenes = [];
    let currentIcon = null;
    let drillData = null;

    const sceneSwitcherEl = document.getElementById('sceneSwitcher');
    const hourBarEl = document.getElementById('hourBar');
    const bannerWrapEl = document.getElementById('bannerWrap');
    const dataStatusEl = document.getElementById('dataStatus');
    const sectionTitleEl = document.getElementById('sectionTitle');
    const problemTextEl = document.getElementById('problemText');
    const jxgBoardEl = document.getElementById('jxgBoard');
    const threeBoardEl = document.getElementById('threeBoard');
    const stageCaptionEl = document.getElementById('stageCaption');
    const hintBoxEl = document.getElementById('hintBox');
    const answerBoxEl = document.getElementById('answerBox');

    function updateUrlParams() {
      const url = new URL(window.location);
      url.searchParams.set('id', unitId);
      url.searchParams.set('scene', currentSceneId);
      url.searchParams.set('hour', String(currentHour));
      window.history.replaceState({}, '', url);
    }

    function renderMath(targetEl) {
      if (typeof renderMathInElement === 'function') {
        renderMathInElement(targetEl, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false
        });
      }
    }

    function getTotalHours() {
      if (drillData?.total_hours) return Number(drillData.total_hours);
      if (Array.isArray(drillData?.lessons) && drillData.lessons.length > 0) {
        return drillData.lessons.length;
      }
      if (currentIcon?.hours) return Number(currentIcon.hours);
      return 1;
    }

    function getActiveLesson() {
      if (!Array.isArray(drillData?.lessons) || drillData.lessons.length === 0) return null;
      return drillData.lessons.find(l => Number(l.hour) === currentHour) || drillData.lessons[0];
    }

    function renderSceneSwitcher() {
      sceneSwitcherEl.innerHTML = scenes.map(sc => {
        const isActive = sc.id === currentSceneId;
        const style = isActive
          ? `background-color: ${sc.accent_color}; border-color: ${sc.accent_color};`
          : `border-color: ${sc.accent_color}; color: ${sc.accent_color};`;
        return `<button type="button" class="scene-chip ${isActive ? 'active' : ''}" data-scene="${sc.id}" style="${style}">${escapeXml(sc.badge_label)}</button>`;
      }).join('');
    }

    function renderHourBar() {
      const total = getTotalHours();
      if (currentHour > total) currentHour = 1;

      if (total <= 1) {
        hourBarEl.classList.add('hidden');
        return;
      }
      hourBarEl.classList.remove('hidden');

      let buttonsHtml = `<span class="hour-bar-label">時限選択（全${total}時間配当）：</span>`;
      for (let h = 1; h <= total; h++) {
        const lesson = Array.isArray(drillData?.lessons)
          ? drillData.lessons.find(l => Number(l.hour) === h)
          : null;
        const label = lesson?.topic ? `第${h}時：${lesson.topic}` : `第${h}時`;
        buttonsHtml += `<button type="button" class="hour-btn ${h === currentHour ? 'active' : ''}" data-hour="${h}">${escapeXml(label)}</button>`;
      }
      hourBarEl.innerHTML = buttonsHtml;
    }

    function renderBanner() {
      const scene = scenes.find(s => s.id === currentSceneId) || scenes[0];
      if (!scene || !currentIcon) return;

      const total = getTotalHours();
      const lesson = getActiveLesson();
      const unitLabel = total > 1
        ? `中${currentIcon.grade}・${currentIcon.unit}（第${currentHour}時 / 全${total}時間）`
        : `中${currentIcon.grade}・${currentIcon.unit}`;
      const titleText = lesson?.topic || drillData?.title || currentIcon.keyword;
      const subText = drillData?.subtitle || currentIcon.motif;

      bannerWrapEl.innerHTML = composeBannerSvg(scene, currentIcon, unitLabel, titleText, subText);
    }

    function initSampleJxgBoard() {
      jxgBoardEl.classList.remove('hidden');
      threeBoardEl.classList.add('hidden');
      jxgBoardEl.innerHTML = '';

      if (typeof JXG === 'undefined') return;
      const board = JXG.JSXGraph.initBoard('jxgBoard', {
        boundingbox: [-5, 5, 5, -5],
        axis: false,
        showCopyright: false,
        showNavigation: false
      });

      const O = board.create('point', [0, 0], { name: 'O', fixed: true, size: 3, color: '#0f172a' });
      const circle = board.create('circle', [O, 3.6], { strokeColor: '#16a34a', strokeWidth: 2.5, fixed: true });
      const A = board.create('glider', [-2.5, -2.6, circle], { name: 'A', size: 4, color: '#ea580c' });
      const B = board.create('glider', [2.5, -2.6, circle], { name: 'B', size: 4, color: '#ea580c' });
      const P = board.create('glider', [0.5, 3.5, circle], { name: 'P', size: 5, color: '#7c3aed' });

      board.create('segment', [O, A], { strokeColor: '#ea580c', strokeWidth: 2 });
      board.create('segment', [O, B], { strokeColor: '#ea580c', strokeWidth: 2 });
      board.create('segment', [P, A], { strokeColor: '#16a34a', strokeWidth: 2 });
      board.create('segment', [P, B], { strokeColor: '#16a34a', strokeWidth: 2 });

      board.create('angle', [B, O, A], { radius: 0.8, name: '2a', color: '#ea580c' });
      board.create('angle', [B, P, A], { radius: 0.9, name: 'a', color: '#16a34a' });

      stageCaptionEl.textContent = '点 P・A・B をドラッグして動かせます（JSXGraph ローカル動作確認用サンプル）';
    }

    function initSampleThreeBoard() {
      jxgBoardEl.classList.add('hidden');
      threeBoardEl.classList.remove('hidden');

      if (typeof THREE === 'undefined') return;
      const w = threeBoardEl.clientWidth || 520;
      const h = threeBoardEl.clientHeight || 360;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
      camera.position.set(3.2, 2.6, 4.2);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setSize(w, h);
      threeBoardEl.innerHTML = '';
      threeBoardEl.appendChild(renderer.domElement);

      const geo = new THREE.OctahedronGeometry(1.6);
      const mat = new THREE.MeshNormalMaterial({ flatShading: true });
      const mesh = new THREE.Mesh(geo, mat);
      scene.add(mesh);

      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0xffffff })
      );
      mesh.add(wire);

      let dragging = false;
      let prev = { x: 0, y: 0 };
      threeBoardEl.addEventListener('pointerdown', e => {
        dragging = true;
        prev = { x: e.clientX, y: e.clientY };
      });
      window.addEventListener('pointerup', () => { dragging = false; });
      window.addEventListener('pointermove', e => {
        if (!dragging) return;
        mesh.rotation.y += (e.clientX - prev.x) * 0.01;
        mesh.rotation.x += (e.clientY - prev.y) * 0.01;
        prev = { x: e.clientX, y: e.clientY };
        renderer.render(scene, camera);
      });

      renderer.render(scene, camera);
      stageCaptionEl.textContent = 'マウスや指でドラッグして立体を回転できます（Three.js ローカル動作確認用サンプル）';
    }

    function applyContent() {
      const total = getTotalHours();
      const lesson = getActiveLesson();
      const sceneContent = lesson?.scenes?.[currentSceneId]
        || (lesson?.scenes ? Object.values(lesson.scenes)[0] : null)
        || drillData;

      document.title = `${currentIcon.keyword}（第${currentHour}時） | JHSmath`;
      sectionTitleEl.textContent = total > 1
        ? `${currentIcon.keyword} ― 第${currentHour}時 / 全${total}時間（中${currentIcon.grade}・${currentIcon.unit}）`
        : `${currentIcon.keyword}（中${currentIcon.grade}・${currentIcon.unit}）`;

      hintBoxEl.classList.remove('open');
      answerBoxEl.classList.remove('open');

      if (drillData) {
        dataStatusEl.textContent = `個別教材データ読み込み済み: ./drills/${unitId}.json（第${currentHour}時・${currentSceneId}）`;
        problemTextEl.innerHTML = sceneContent.problem_html || '<p>この場面の課題データは準備中です。</p>';
        hintBoxEl.innerHTML = sceneContent.hint_html || '<p>ヒントは準備中です。</p>';
        answerBoxEl.innerHTML = sceneContent.answer_html || '<p>解説は準備中です。</p>';
      } else {
        dataStatusEl.textContent = `ひな形プレビュー表示中（個別JSON ./drills/${unitId}.json を配置すると自動で切り替わります）`;
        problemTextEl.innerHTML = `
          <p>単元「<strong>${escapeXml(currentIcon.keyword)}</strong>」（全${total}時間配当のうち <strong>第${currentHour}時</strong>）の学習画面ひな形です。</p>
          <p>数式表示テスト（KaTeX）: $\\angle APB = \\dfrac{1}{2} \\angle AOB$ 、 $y = ax^2$ 、 $x = \\dfrac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$</p>
        `;
        hintBoxEl.innerHTML = `<p><strong>第${currentHour}時のヒント:</strong> 画面上の点や図形をドラッグして、変化しない性質や関係式を見つけましょう。</p>`;
        answerBoxEl.innerHTML = `<p><strong>第${currentHour}時のまとめ:</strong> <code>./drills/${escapeXml(unitId)}.json</code> に <code>lessons</code> 配列を定義すると、時限ごと・学習場面ごとに異なるノートや問題を表示できます。</p>`;
      }

      const stageType = sceneContent?.stage_type || drillData?.stage_type;
      if (stageType === 'three') {
        initSampleThreeBoard();
      } else {
        initSampleJxgBoard();
      }

      renderMath(document.body);
    }

    try {
      const data = await loadMasterData(false);
      scenes = data.scenes;
      currentIcon = data.allIcons.find(i => i.id === unitId) || data.allIcons[0];

      try {
        const res = await fetch(`./drills/${encodeURIComponent(unitId)}.json`);
        if (res.ok) {
          drillData = await res.json();
        }
      } catch (_) {
        drillData = null;
      }

      renderSceneSwitcher();
      renderHourBar();
      renderBanner();
      applyContent();
    } catch (err) {
      bannerWrapEl.textContent = `読み込みエラー: ${err.message}`;
    }

    sceneSwitcherEl.addEventListener('click', e => {
      const btn = e.target.closest('.scene-chip');
      if (!btn) return;
      currentSceneId = btn.dataset.scene;
      updateUrlParams();
      renderSceneSwitcher();
      renderBanner();
      applyContent();
    });

    hourBarEl.addEventListener('click', e => {
      const btn = e.target.closest('.hour-btn');
      if (!btn) return;
      currentHour = Number(btn.dataset.hour);
      updateUrlParams();
      renderHourBar();
      renderBanner();
      applyContent();
    });

    document.getElementById('toggleHintBtn').addEventListener('click', () => {
      hintBoxEl.classList.toggle('open');
    });

    document.getElementById('toggleAnswerBtn').addEventListener('click', () => {
      answerBoxEl.classList.toggle('open');
    });
  }

  // =========================================
  // 3. svg-gallery.html 初期化
  // =========================================
  async function initGalleryPage() {
    let allIcons = [];
    let filteredIcons = [];
    let currentGrade = 'all';
    let currentQuery = '';
    let selectedIndex = 0;

    const viewerPanelEl = document.getElementById('viewerPanel');
    const viewerCenterEl = document.getElementById('viewerCenter');
    const prevBtnEl = document.getElementById('prevBtn');
    const nextBtnEl = document.getElementById('nextBtn');
    const gridEl = document.getElementById('grid');
    const statusEl = document.getElementById('statusMsg');
    const countBadgeEl = document.getElementById('countBadge');
    const searchInputEl = document.getElementById('searchInput');

    function renderViewer() {
      if (filteredIcons.length === 0) {
        viewerPanelEl.style.display = 'none';
        return;
      }
      viewerPanelEl.style.display = 'flex';
      if (selectedIndex < 0) selectedIndex = 0;
      if (selectedIndex >= filteredIcons.length) selectedIndex = filteredIcons.length - 1;

      const item = filteredIcons[selectedIndex];
      prevBtnEl.disabled = filteredIcons.length <= 1;
      nextBtnEl.disabled = filteredIcons.length <= 1;

      const hoursTag = item.hours != null
        ? `<span class="hours-badge">配当: ${escapeXml(item.hours)}時間</span>`
        : '';

      viewerCenterEl.innerHTML = `
        <div class="viewer-svg-box" aria-label="${escapeXml(item.keyword)}">${item.svg}</div>
        <div class="viewer-detail">
          <div class="viewer-meta">
            <span class="viewer-index">${selectedIndex + 1} / ${filteredIcons.length}</span>
            <button type="button" class="id-tag" data-id="${escapeXml(item.id)}" title="クリックでIDをコピー">${escapeXml(item.id)}</button>
            <span class="grade-unit">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
            ${hoursTag}
          </div>
          <h2 class="viewer-title">${escapeXml(item.keyword)}</h2>
          <p class="viewer-motif">${escapeXml(item.motif)}</p>
        </div>
      `;
    }

    function render(resetIndex = false) {
      const q = currentQuery.trim().toLowerCase();
      filteredIcons = allIcons.filter(item => {
        const matchGrade = currentGrade === 'all' || String(item.grade) === currentGrade;
        if (!matchGrade) return false;
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.keyword.toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q) ||
          item.motif.toLowerCase().includes(q)
        );
      });

      if (resetIndex) {
        selectedIndex = 0;
      } else if (selectedIndex >= filteredIcons.length) {
        selectedIndex = Math.max(0, filteredIcons.length - 1);
      }

      const totalHours = filteredIcons.reduce((sum, item) => sum + (Number(item.hours) || 0), 0);
      countBadgeEl.textContent = totalHours > 0
        ? `${filteredIcons.length} / ${allIcons.length} 件（計 ${totalHours} 時間）`
        : `${filteredIcons.length} / ${allIcons.length} 件`;

      renderViewer();

      if (filteredIcons.length === 0) {
        gridEl.innerHTML = '';
        statusEl.style.display = 'block';
        statusEl.textContent = '該当するSVGアイコンが見つかりませんでした。';
        return;
      }

      statusEl.style.display = 'none';
      gridEl.innerHTML = filteredIcons.map((item, idx) => {
        const hoursTag = item.hours != null
          ? `<span class="hours-badge">${escapeXml(item.hours)}時間</span>`
          : '';
        return `
          <article class="card ${idx === selectedIndex ? 'selected' : ''}" data-index="${idx}">
            <div class="svg-box" aria-label="${escapeXml(item.keyword)}">${item.svg}</div>
            <div class="info">
              <div class="meta-top">
                <button type="button" class="id-tag" data-id="${escapeXml(item.id)}" title="クリックでIDをコピー">${escapeXml(item.id)}</button>
                <span class="grade-unit">中${escapeXml(item.grade)}・${escapeXml(item.unit)}</span>
                ${hoursTag}
              </div>
              <h2 class="keyword">${escapeXml(item.keyword)}</h2>
              <p class="motif">${escapeXml(item.motif)}</p>
            </div>
          </article>
        `;
      }).join('');
    }

    function stepSelection(delta) {
      if (filteredIcons.length <= 1) return;
      selectedIndex = (selectedIndex + delta + filteredIcons.length) % filteredIcons.length;
      render(false);
    }

    try {
      const results = await Promise.all(
        ICON_FILES.map(file => fetch(file).then(res => {
          if (!res.ok) throw new Error(`${file} の読み込みに失敗しました (${res.status})`);
          return res.json();
        }))
      );
      allIcons = results.flat();
      render(true);
    } catch (err) {
      viewerPanelEl.style.display = 'none';
      countBadgeEl.textContent = 'エラー';
      statusEl.style.display = 'block';
      statusEl.textContent = `データの読み込みに失敗しました: ${err.message}`;
    }

    prevBtnEl.addEventListener('click', () => stepSelection(-1));
    nextBtnEl.addEventListener('click', () => stepSelection(1));

    document.addEventListener('keydown', e => {
      if (document.activeElement === searchInputEl) return;
      if (e.key === 'ArrowLeft') stepSelection(-1);
      if (e.key === 'ArrowRight') stepSelection(1);
    });

    document.getElementById('gradeTabs').addEventListener('click', e => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentGrade = btn.dataset.grade;
      render(true);
    });

    searchInputEl.addEventListener('input', e => {
      currentQuery = e.target.value;
      render(true);
    });

    document.querySelector('main').addEventListener('click', e => {
      const idBtn = e.target.closest('.id-tag');
      if (idBtn) {
        const id = idBtn.dataset.id;
        navigator.clipboard.writeText(id).then(() => {
          showToast(`「${id}」をコピーしました`);
        });
        return;
      }
      const card = e.target.closest('.card');
      if (card) {
        selectedIndex = Number(card.dataset.index);
        render(false);
      }
    });
  }

  // =========================================
  // 4. svg-banner-composer.html 初期化
  // =========================================
  async function initComposerPage() {
    let scenes = [];
    let icons = [];

    const sceneSelect = document.getElementById('sceneSelect');
    const iconSelect = document.getElementById('iconSelect');
    const unitInput = document.getElementById('unitInput');
    const titleInput = document.getElementById('titleInput');
    const subInput = document.getElementById('subInput');
    const previewArea = document.getElementById('previewArea');
    const allScenesList = document.getElementById('allScenesList');

    function render() {
      const scene = scenes.find(s => s.id === sceneSelect.value) || scenes[0];
      const icon = icons.find(i => i.id === iconSelect.value) || icons[0];
      if (!scene || !icon) return;

      previewArea.innerHTML = composeBannerSvg(
        scene,
        icon,
        unitInput.value,
        titleInput.value,
        subInput.value
      );

      allScenesList.innerHTML = scenes.map(sc => {
        const svgHtml = composeBannerSvg(
          sc,
          icon,
          `中${icon.grade}・${icon.unit}`,
          icon.keyword,
          icon.motif
        );
        return `
          <div class="scene-item">
            ${svgHtml}
            <div class="scene-caption">ID: <code>${escapeXml(sc.id)}</code> ＋ <code>${escapeXml(icon.id)}</code>（${escapeXml(sc.scene_name)}）</div>
          </div>
        `;
      }).join('');
    }

    try {
      const data = await loadMasterData(true);
      scenes = data.scenes;
      icons = data.allIcons;

      sceneSelect.innerHTML = scenes.map(s =>
        `<option value="${escapeXml(s.id)}">${escapeXml(s.scene_name)}（${escapeXml(s.badge_label)}）</option>`
      ).join('');
      sceneSelect.value = 'scene-manipulate';

      iconSelect.innerHTML = icons.map(i =>
        `<option value="${escapeXml(i.id)}">[${escapeXml(i.id)}] 中${escapeXml(i.grade)} ${escapeXml(i.keyword)}</option>`
      ).join('');
      if (icons.some(i => i.id === 'svg-3-19')) {
        iconSelect.value = 'svg-3-19';
      }

      render();
    } catch (err) {
      previewArea.textContent = `読み込みエラー: ${err.message}`;
    }

    [sceneSelect, iconSelect].forEach(el => el.addEventListener('change', () => {
      if (el === iconSelect) {
        const icon = icons.find(i => i.id === iconSelect.value);
        if (icon) {
          unitInput.value = `中${icon.grade}・${icon.unit}`;
          titleInput.value = icon.keyword;
          subInput.value = icon.motif;
        }
      }
      render();
    }));

    [unitInput, titleInput, subInput].forEach(el => el.addEventListener('input', render));

    document.getElementById('copySvgBtn').addEventListener('click', () => {
      navigator.clipboard.writeText(previewArea.innerHTML.trim()).then(() => {
        showToast('合成後のSVGコードをコピーしました');
      });
    });

    document.getElementById('copyJsonBtn').addEventListener('click', () => {
      const snippet = JSON.stringify({
        scene_id: sceneSelect.value,
        icon_id: iconSelect.value,
        unit_label: unitInput.value,
        title: titleInput.value,
        sub_text: subInput.value
      }, null, 2);
      navigator.clipboard.writeText(snippet).then(() => {
        showToast('JSONスニペットをコピーしました');
      });
    });
  }

  // ページ種別に応じた自動起動
  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page;
    if (page === 'index') initIndexPage();
    else if (page === 'drill') initDrillPage();
    else if (page === 'gallery') initGalleryPage();
    else if (page === 'composer') initComposerPage();
  });
})();