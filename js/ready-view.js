/* ============ DarkCodePC — готовые сборки и интерактивный 3D-ПК ============ */
(function () {
  "use strict";

  const DC = window.DarkCode;
  const READY = window.READY_BUILDS || [];
  if (!DC || !READY.length) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = DC.esc, icon = DC.icon, fmt = DC.fmt, partImage = DC.partImage;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const rState = {
    idx: 0,
    power: false,
    inside: false,
    color: READY[0].color,
    removed: {}
  };
  const REMOVABLE = [
    { key: "gpu", label: "Видеокарта" },
    { key: "cooler", label: "Кулер" },
    { key: "ram", label: "ОЗУ" },
    { key: "psu", label: "БП" },
    { key: "ssd", label: "SSD" }
  ];

  let V = null; // API 3D-вьюера

  /* ---------- Вспомогательные расчёты ---------- */
  function presetParts(rb) {
    return DC.CATS.map(c => DC.partById[rb.build[c.id]]).filter(Boolean);
  }
  function presetStats(rb) {
    const parts = presetParts(rb);
    const total = parts.reduce((s, p) => s + p.price, 0);
    const power = parts.reduce((s, p) => s + (p.power || 0), 0) + DC.BASE_POWER;
    const need = Math.ceil((power * 1.3) / 50) * 50;
    return { parts, total, power, need };
  }
  function fpsOfPreset(rb, game, resId) {
    return DC.fpsFor(game, resId || rb.fpsRes, DC.partById[rb.build.cpu], DC.partById[rb.build.gpu]);
  }

  /* ============ ПРЕСЕТЫ (табы) ============ */
  function renderTabs() {
    const host = $("#ready-tabs");
    if (!host) return;
    const cyber = DC.GAMES.find(g => g.id === "cyberpunk") || DC.GAMES[0];
    host.innerHTML = READY.map((rb, i) => {
      const st = presetStats(rb);
      const r = fpsOfPreset(rb, cyber, "1080p");
      return `<button class="rtab${i === rState.idx ? " is-active" : ""}" data-ready="${i}" role="tab" aria-selected="${i === rState.idx}" style="--tier:${rb.accent}">
        <span class="rtab__top"><span class="rtab__lvl">${esc(rb.level)}</span><span class="rtab__badge">${esc(rb.badge)}</span></span>
        <span class="rtab__tier">${esc(rb.tier)}</span>
        <span class="rtab__title">${esc(rb.title)}</span>
        <span class="rtab__tag">${esc(rb.tagline)}</span>
        <span class="rtab__foot"><b>${fmt(st.total)}</b><small>${r ? `${esc(cyber.name)} · ${r.fps} FPS на 1080p` : ""}</small></span>
      </button>`;
    }).join("");
  }

  /* ============ ПАНЕЛЬ СБОРКИ СПРАВА ============ */
  function renderInfo() {
    const host = $("#ready-info");
    if (!host) return;
    const rb = READY[rState.idx];
    const st = presetStats(rb);
    const psu = DC.partById[rb.build.psu];
    host.innerHTML = `
      <div class="ready-info__head">
        <span class="ready-info__tier" style="--tier:${rb.accent}">${esc(rb.level)} · ${esc(rb.tier)}</span>
        <h3 class="ready-info__title">${esc(rb.title)}</h3>
        <p class="ready-info__tag">${esc(rb.tagline)}</p>
      </div>
      <div class="ready-info__stats">
        <div><small>Цена сборки</small><b>${fmt(st.total)}</b></div>
        <div><small>Потребление</small><b>${st.power} Вт</b></div>
        <div><small>Блок питания</small><b>${psu ? psu.watt + " Вт" : "—"}</b></div>
      </div>
      <ul class="rparts">
        ${st.parts.map(p => `<li>
          <img src="${partImage(p)}" alt="" loading="lazy" draggable="false">
          <span class="rparts__txt"><small>${esc(DC.catById[p.cat].name)}</small><b>${esc(p.name)}</b></span>
          <em>${fmt(p.price)}</em>
        </li>`).join("")}
      </ul>
      <div class="ready-info__actions">
        <button class="btn btn--primary btn--full" data-ready-load>${icon("check")}Загрузить в свою сборку</button>
        <span class="ready-info__ok">${icon("check")}Всё совместимо · БП ${psu ? psu.watt + " Вт" : ""} (нужно от ${st.need} Вт)</span>
      </div>`;
  }

  /* ============ FPS-СТРОКА ПРЕСЕТА ============ */
  function renderFps() {
    const host = $("#ready-fps");
    if (!host) return;
    const rb = READY[rState.idx];
    const res = (window.RESOLUTIONS || []).find(r => r.id === rb.fpsRes);
    host.innerHTML = `
      <div class="ready-fps__head">
        <h3 class="subtitle">FPS этой сборки</h3>
        <span class="ready-fps__res">${res ? esc(res.label) + " · " + esc(res.sub) : esc(rb.fpsRes)}</span>
      </div>
      <div class="ready-fps__grid" style="--tier:${rb.accent}">
        ${DC.GAMES.map(g => {
          const r = fpsOfPreset(rb, g);
          if (!r) return "";
          const v = DC.verdictOf(r.fps);
          const w = Math.min(100, (r.fps / 240) * 100);
          return `<div class="rfps" style="--g-accent:${g.accent}">
            <div class="rfps__top"><span class="game__mono">${esc(g.short)}</span><span class="rfps__name">${esc(g.name)}</span></div>
            <div class="rfps__val"><strong>${r.fps}</strong><span>FPS</span><span class="fd__verdict v-${v.cls}">${v.label}</span></div>
            <div class="rfps__bar"><i style="width:${w}%"></i></div>
          </div>`;
        }).join("")}
      </div>`;
  }

  /* ============ КНОПКИ 3D-СЦЕНЫ ============ */
  function renderControls() {
    const host = $("#pc3d-controls");
    if (!host) return;
    const inside = rState.inside;
    host.innerHTML = `
      <div class="pc3d__row pc3d__row--main">
        <button class="pc-btn pc-btn--power${rState.power ? " is-on" : ""}" data-pc="power" aria-pressed="${rState.power}">${icon("power")}<span>${rState.power ? "Выключить ПК" : "Включить ПК"}</span></button>
        <button class="pc-btn${inside ? " is-on" : ""}" data-pc="inside" aria-pressed="${inside}">${icon("zoom")}<span>${inside ? "Выйти наружу" : "Заглянуть внутрь"}</span></button>
        <button class="pc-btn" data-pc="color">${icon("palette")}<span>Корпус: ${rState.color === "white" ? "белый" : "чёрный"}</span></button>
        <button class="pc-btn" data-pc="reset">${icon("rotate")}<span>Сбросить вид</span></button>
      </div>
      <div class="pc3d__row pc3d__row--parts">
        <span class="pc3d__row-label">Снять деталь:</span>
        ${REMOVABLE.map(p => `<button class="part-chip${rState.removed[p.key] ? " is-removed" : ""}" data-pc="remove" data-part="${p.key}" aria-pressed="${!!rState.removed[p.key]}">${icon(rState.removed[p.key] ? "plus" : "close")}<span>${rState.removed[p.key] ? "Вернуть: " : ""}${esc(p.label)}</span></button>`).join("")}
      </div>`;
    const hint = $("#pc3d-hint");
    if (hint) {
      hint.innerHTML = inside
        ? `${icon("eye")}<span>Ты внутри корпуса: боковая стенка снята. Потяни мышью, чтобы осмотреться</span>`
        : `${icon("rotate")}<span>Потяни мышью, чтобы вращать · колесо — приблизить</span>`;
    }
    const stage = $("#pc3d");
    if (stage) stage.classList.toggle("is-powered", rState.power);
  }

  function setReady(idx, keepPower) {
    if (idx < 0 || idx >= READY.length) return;
    rState.idx = idx;
    const rb = READY[idx];
    rState.color = rb.color;
    rState.removed = {};
    if (!keepPower) rState.power = false;
    if (V) {
      V.setTheme(rState.color);
      V.setRemoved(rState.removed);
      if (!rState.power) V.setPower(false);
      V.resetView(true);
    }
    renderTabs();
    renderInfo();
    renderFps();
    renderControls();
  }

  function bindReadyEvents() {
    const tabs = $("#ready-tabs");
    if (tabs) {
      tabs.addEventListener("click", e => {
        const btn = e.target.closest("[data-ready]");
        if (!btn) return;
        const idx = Number(btn.dataset.ready);
        if (idx === rState.idx) return;
        setReady(idx, true);
      });
    }
    const info = $("#ready-info");
    if (info) {
      info.addEventListener("click", e => {
        const btn = e.target.closest("[data-ready-load]");
        if (!btn) return;
        const rb = READY[rState.idx];
        DC.applyBuild(rb.build, rb.tier);
        const builder = $("#builder");
        if (builder) builder.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      });
    }
    const controls = $("#pc3d-controls");
    if (controls) {
      controls.addEventListener("click", e => {
        const btn = e.target.closest("[data-pc]");
        if (!btn) return;
        const act = btn.dataset.pc;
        if (act === "power") {
          rState.power = !rState.power;
          if (V) V.setPower(rState.power);
          renderControls();
        } else if (act === "inside") {
          rState.inside = !rState.inside;
          if (V) V.setInside(rState.inside);
          renderControls();
        } else if (act === "color") {
          rState.color = rState.color === "white" ? "black" : "white";
          if (V) V.setTheme(rState.color);
          renderControls();
        } else if (act === "reset") {
          rState.inside = false;
          if (V) { V.setInside(false); V.resetView(false); }
          renderControls();
        } else if (act === "remove") {
          const key = btn.dataset.part;
          rState.removed[key] = !rState.removed[key];
          if (V) V.setRemoved(rState.removed);
          renderControls();
        }
      });
    }
  }

  /* =====================================================================
     3D-ПК на Three.js r128
     ===================================================================== */
  function initViewer() {
    const canvas = $("#pc3d-canvas");
    const stage = $("#pc3d");
    const wrap = $(".pc3d__canvas-wrap");
    const fallback = $("#pc3d-fallback");
    if (!canvas || !wrap) return null;

    function showFallback() {
      if (fallback) fallback.hidden = false;
      wrap.style.display = "none";
      const hint = $("#pc3d-hint");
      if (hint) hint.style.display = "none";
    }
    if (!window.THREE) { showFallback(); return null; }

    const THREE = window.THREE;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch (err) {
      showFallback();
      return null;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
    const pc = new THREE.Group();
    scene.add(pc);

    /* ---------- Палитры ---------- */
    const PAL = {
      white: { shell: 0xe3e9f0, shellMatte: 0xd4dce6, interior: 0xa7b2c2, trim: 0x8a98ab, cooler: 0xcdd6e1, gpuShroud: 0xeef1f5, gpuDark: 0x7e8b9d, psu: 0xdde4ec, ssd: 0xd9e1ea, fanFrame: 0xd7dfe8 },
      black: { shell: 0x0d1219, shellMatte: 0x090d13, interior: 0x0b1017, trim: 0x1f2733, cooler: 0x141a22, gpuShroud: 0x11161e, gpuDark: 0x06090d, psu: 0x0d1219, ssd: 0x161d26, fanFrame: 0x0e141b }
    };
    const std = o => new THREE.MeshStandardMaterial(o);
    const MAT = {
      shell: std({ color: PAL.white.shell, roughness: 0.42, metalness: 0.32 }),
      shellMatte: std({ color: PAL.white.shellMatte, roughness: 0.75, metalness: 0.12 }),
      interior: std({ color: PAL.white.interior, roughness: 0.82, metalness: 0.08 }),
      trim: std({ color: PAL.white.trim, roughness: 0.34, metalness: 0.62 }),
      cooler: std({ color: PAL.white.cooler, roughness: 0.45, metalness: 0.34 }),
      gpuShroud: std({ color: PAL.white.gpuShroud, roughness: 0.4, metalness: 0.28 }),
      gpuDark: std({ color: PAL.white.gpuDark, roughness: 0.55, metalness: 0.3 }),
      psu: std({ color: PAL.white.psu, roughness: 0.48, metalness: 0.28 }),
      ssd: std({ color: PAL.white.ssd, roughness: 0.42, metalness: 0.3 }),
      fanFrame: std({ color: PAL.white.fanFrame, roughness: 0.65, metalness: 0.15 }),
      pcb: std({ color: 0x16202b, roughness: 0.62, metalness: 0.25 }),
      metal: std({ color: 0xa8b3c0, roughness: 0.28, metalness: 0.92 }),
      dark: std({ color: 0x0d1218, roughness: 0.6, metalness: 0.35 }),
      black: std({ color: 0x070a0f, roughness: 0.5, metalness: 0.2 })
    };
    const glassSideMat = new THREE.MeshPhysicalMaterial({ color: 0xa9d6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
    const glassFrontMat = new THREE.MeshPhysicalMaterial({ color: 0xa9d6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });

    /* ---------- Свет ---------- */
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.92);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x9fc4ff, 0.36);
    fillLight.position.set(-7, 3, -5);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.16);
    rimLight.position.set(0, -6, -6);
    scene.add(rimLight);

    /* ---------- RGB-подсветка ---------- */
    const rgbMats = [], glows = [], rgbLights = [];
    let lightScale = 1, glowScale = 1;
    function glowTexture() {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.3, "rgba(255,255,255,0.42)");
      g.addColorStop(0.65, "rgba(255,255,255,0.1)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }
    const GLOW_TEX = glowTexture();
    function rgbMat(hueOffset) {
      const mat = std({ color: 0x1b212a, roughness: 0.35, metalness: 0.1, emissive: 0x000000, emissiveIntensity: 0 });
      rgbMats.push({ mat, hueOffset });
      return mat;
    }
    function addGlow(parent, hueOffset, x, y, z, size, base) {
      const mat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0x58a6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, y, z);
      sp.scale.set(size, size, 1);
      parent.add(sp);
      glows.push({ sprite: sp, hueOffset, base: base == null ? 0.7 : base });
      return sp;
    }
    function addRgbLight(x, y, z, hueOffset, baseIntensity) {
      const light = new THREE.PointLight(0x58a6ff, 0, 8, 2);
      light.position.set(x, y, z);
      pc.add(light);
      rgbLights.push({ light, hueOffset, base: baseIntensity });
    }
    addRgbLight(0.7, 1.0, 0.8, 0.55, 1.15);
    addRgbLight(0.5, -0.6, -0.7, 0.82, 0.9);
    addRgbLight(-0.2, 0.3, 1.6, 0.02, 0.7);

    /* ---------- Примитивы ---------- */
    function box(w, h, d, mat, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return m;
    }
    const fans = [];

    // Вентилятор: локально смотрит в +z; axis='x' поворачивает группу на +x
    function makeFan(opts) {
      const radius = opts.radius || 0.3;
      const frame = opts.frame || 0;
      const hue = opts.hue || 0;
      const dir = opts.dir || 1;
      const g = new THREE.Group();
      if (frame > 0) {
        g.add(box(frame, frame, 0.09, opts.frameMat || MAT.dark, 0, 0, 0));
        // внутреннее тёмное окно
        const win = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.08, 32), MAT.black);
        win.position.z = 0.047;
        g.add(win);
      }
      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.3, radius * 0.3, radius * 0.26, 20), MAT.black);
      hub.rotation.x = Math.PI / 2;
      rotor.add(hub);
      const bladeGeo = new THREE.BoxGeometry(radius * 0.66, radius * 0.24, 0.028);
      const bladeMat = std({ color: 0x1a2029, roughness: 0.45, metalness: 0.2 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.position.set(Math.cos(a) * radius * 0.6, Math.sin(a) * radius * 0.6, 0);
        blade.rotation.z = a;
        blade.rotation.x = 0.42;
        rotor.add(blade);
      }
      rotor.position.z = 0.055;
      g.add(rotor);
      // RGB-кольцо
      const ringMat = rgbMat(hue);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.02, radius * 0.085, 10, 40), ringMat);
      ring.position.z = 0.1;
      g.add(ring);
      // тёмный обод снаружи
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.12, radius * 0.045, 8, 40), MAT.dark);
      rim.position.z = 0.055;
      g.add(rim);
      addGlow(g, hue, 0, 0, 0.22, radius * 3.8, 0.5);
      fans.push({ rotor, dir, speed: 1 });
      if (opts.axis === "x") g.rotation.y = Math.PI / 2;
      return g;
    }

    /* ---------- Корпус ---------- */
    const W = 2.4, H = 4.8, D = 4.6, T = 0.075;
    const caseGroup = new THREE.Group();
    pc.add(caseGroup);
    // сплошные панели
    caseGroup.add(box(T, H + T, D + T, MAT.shell, -W / 2, 0, 0)); // левая стенка
    caseGroup.add(box(W + T, T, D + T, MAT.shell, 0, H / 2, 0)); // крыша
    caseGroup.add(box(W + T, T, D + T, MAT.shell, 0, -H / 2, 0)); // дно
    caseGroup.add(box(W + T, H + T, T, MAT.shellMatte, 0, 0, -D / 2)); // задняя стенка
    // внутренняя облицовка
    caseGroup.add(box(0.03, H - 0.3, D - 0.3, MAT.interior, -W / 2 + T / 2 + 0.02, 0, 0));
    caseGroup.add(box(W - 0.3, 0.03, D - 0.3, MAT.interior, 0, H / 2 - T / 2 - 0.02, 0));
    caseGroup.add(box(W - 0.3, 0.03, D - 0.3, MAT.interior, 0, -H / 2 + T / 2 + 0.02, 0));
    // стойки спереди
    caseGroup.add(box(0.11, H + T, 0.13, MAT.shell, -W / 2 + 0.03, 0, D / 2 - 0.01));
    caseGroup.add(box(0.11, H + T, 0.13, MAT.shell, W / 2 - 0.03, 0, D / 2 - 0.01));
    // ножки
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 18), MAT.dark);
      foot.position.set(sx * (W / 2 - 0.28), -H / 2 - 0.09, sz * (D / 2 - 0.35));
      caseGroup.add(foot);
    });
    // стекла
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.022, H - 0.1, D - 0.1), glassSideMat);
    sideGlass.position.set(W / 2 + 0.015, 0, 0);
    pc.add(sideGlass);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, H - 0.1, 0.022), glassFrontMat);
    frontGlass.position.set(0, 0, D / 2 + 0.02);
    pc.add(frontGlass);
    // едва заметные рамки стекла
    [[W / 2 + 0.02, H / 2 - 0.05, 0, 0.03, 0.05, D - 0.1], [W / 2 + 0.02, -H / 2 + 0.05, 0, 0.03, 0.05, D - 0.1]].forEach(a => {
      caseGroup.add(box(a[3], a[4], a[5], MAT.shellMatte, a[0], a[1], a[2]));
    });

    /* ---------- Материнская плата ---------- */
    const mbGroup = new THREE.Group();
    pc.add(mbGroup);
    mbGroup.add(box(0.07, 3.0, 2.5, MAT.pcb, -1.0, 0.42, -0.45));
    mbGroup.add(box(0.15, 0.2, 1.55, MAT.trim, -0.9, 1.8, -0.5));      // VRM сверху
    mbGroup.add(box(0.15, 1.0, 0.2, MAT.trim, -0.9, 1.24, -1.65));     // VRM слева
    mbGroup.add(box(0.09, 0.62, 0.62, MAT.metal, -0.95, 0.78, -0.5));  // сокет
    mbGroup.add(box(0.11, 0.52, 0.62, MAT.trim, -0.92, -0.25, -1.15)); // чипсет
    mbGroup.add(box(0.05, 0.34, 0.14, MAT.metal, -0.93, -0.1, 0.28));  // M.2 радиатор
    mbGroup.add(box(0.03, 0.16, 1.5, MAT.dark, -0.955, -1.0, -0.45));  // нижний слот
    mbGroup.add(box(0.02, 0.2, 0.2, rgbMat(0.55), -0.95, 1.62, -1.05)); // RGB-логотип платы
    addGlow(mbGroup, 0.55, -0.85, 1.62, -1.05, 0.55, 0.28);

    /* ---------- Охлаждение CPU ---------- */
    const coolerGroup = new THREE.Group();
    pc.add(coolerGroup);
    coolerGroup.add(box(0.16, 0.5, 0.72, MAT.trim, -0.86, 0.8, -0.5)); // основание
    for (let i = 0; i < 11; i++) {
      coolerGroup.add(box(0.56, 0.05, 1.2, MAT.cooler, -0.5, 0.24 + i * 0.118, -0.5));
    }
    [-0.82, -0.45, -0.08].forEach(z => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.62, 12), MAT.metal);
      pipe.position.set(-0.43, 0.78, -0.5 + z);
      coolerGroup.add(pipe);
    });
    coolerGroup.add(box(0.6, 0.05, 1.24, MAT.shellMatte, -0.5, 0.17, -0.5));
    coolerGroup.add(box(0.6, 0.05, 1.24, MAT.shellMatte, -0.5, 1.46, -0.5));
    const coolFan = makeFan({ radius: 0.36, axis: "x", frame: 0.8, hue: 0.52, frameMat: MAT.shellMatte });
    coolFan.position.set(-0.13, 0.83, -0.5);
    coolerGroup.add(coolFan);

    /* ---------- Оперативная память ---------- */
    const ramGroup = new THREE.Group();
    pc.add(ramGroup);
    const ramStripMat = rgbMat(0.78);
    for (let i = 0; i < 4; i++) {
      const z = 0.32 + i * 0.24;
      ramGroup.add(box(0.6, 1.2, 0.06, MAT.cooler, -0.68, 0.93, z));
      ramGroup.add(box(0.045, 1.14, 0.085, ramStripMat, -0.36, 0.93, z));
    }
    ramGroup.add(box(0.07, 0.055, 1.02, ramStripMat, -0.68, 1.57, 0.68));
    addGlow(ramGroup, 0.78, -0.3, 0.95, 0.68, 1.7, 0.4);
    addGlow(ramGroup, 0.78, -0.68, 1.72, 0.68, 1.05, 0.32);

    /* ---------- Видеокарта ---------- */
    const gpuGroup = new THREE.Group();
    gpuGroup.position.set(0.38, 0.02, -0.25);
    pc.add(gpuGroup);
    gpuGroup.add(box(0.46, 0.6, 2.15, MAT.gpuShroud, 0, 0, 0));
    gpuGroup.add(box(0.05, 0.68, 2.22, MAT.gpuDark, -0.25, 0, 0));
    gpuGroup.add(box(0.07, 0.14, 2.22, MAT.gpuDark, 0.22, 0.25, 0));
    gpuGroup.add(box(0.52, 0.72, 0.06, MAT.trim, 0, -0.02, -1.12));
    for (let i = 0; i < 3; i++) {
      const f = makeFan({ radius: 0.205, axis: "x", frame: 0, hue: 0.02 + i * 0.015 });
      f.position.set(0.25, 0, -0.7 + i * 0.7);
      gpuGroup.add(f);
    }
    const gpuStrip = box(0.035, 0.05, 1.9, rgbMat(0.02), 0.255, -0.285, 0);
    gpuGroup.add(gpuStrip);
    gpuGroup.add(box(0.035, 0.035, 1.9, rgbMat(0.1), 0.255, -0.345, 0.0));
    addGlow(gpuGroup, 0.02, 0.42, 0, 0, 2.7, 0.34);

    /* ---------- Блок питания ---------- */
    const psuGroup = new THREE.Group();
    pc.add(psuGroup);
    psuGroup.add(box(0.95, 0.62, 1.55, MAT.psu, 0.08, -1.88, -0.55));
    psuGroup.add(box(0.04, 0.5, 1.3, MAT.dark, 0.56, -1.88, -0.55));
    const psuFan = makeFan({ radius: 0.21, axis: "x", frame: 0, hue: 0.58, dir: -1 });
    psuFan.position.set(0.585, -1.88, -0.55);
    psuGroup.add(psuFan);
    psuGroup.add(box(0.03, 0.045, 1.3, rgbMat(0.58), 0.575, -1.6, -0.55));
    addGlow(psuGroup, 0.58, 0.75, -1.85, -0.55, 1.45, 0.36);

    /* ---------- SSD ---------- */
    const ssdGroup = new THREE.Group();
    pc.add(ssdGroup);
    ssdGroup.add(box(0.62, 0.09, 0.44, MAT.ssd, 0.06, -1.51, 0.6));
    ssdGroup.add(box(0.64, 0.022, 0.12, rgbMat(0.36), 0.06, -1.46, 0.48));
    addGlow(ssdGroup, 0.36, 0.06, -1.4, 0.48, 1.0, 0.3);

    /* ---------- Корпусные вентиляторы ---------- */
    const caseFansGroup = new THREE.Group();
    pc.add(caseFansGroup);
    for (let i = 0; i < 3; i++) {
      const f = makeFan({ radius: 0.36, axis: "z", frame: 0.86, hue: 0.55 + i * 0.035, frameMat: MAT.fanFrame });
      f.position.set(-0.12, 1.32 - i * 0.98, 1.98);
      caseFansGroup.add(f);
    }
    // задний вентилятор
    const rearFan = makeFan({ radius: 0.32, axis: "z", frame: 0.78, hue: 0.62, frameMat: MAT.fanFrame });
    rearFan.position.set(0.55, 1.2, -2.12);
    caseFansGroup.add(rearFan);

    /* ---------- Тень-подложка ---------- */
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.7, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -H / 2 - 0.24;
    shadow.scale.set(1, 1.12, 1);
    scene.add(shadow);

    /* ---------- Управление камерой ---------- */
    const view = {
      yaw: 0.72, pitch: 0.22, zoom: 1,
      curYaw: 0.72, curPitch: 0.22, curDist: 11.8,
      dragging: false, userMoved: false, lastX: 0, lastY: 0,
      inside: false, time: 0, powerLevel: 0, spin: 0
    };
    const lookAt = new THREE.Vector3(0, 0, 0);
    const tmpLook = new THREE.Vector3();

    function resize() {
      const w = wrap.clientWidth || 800;
      const h = wrap.clientHeight || 520;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(wrap);
    window.addEventListener("resize", resize);

    // взаимодействие
    canvas.addEventListener("pointerdown", e => {
      view.dragging = true;
      view.userMoved = true;
      view.lastX = e.clientX;
      view.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      stage.classList.add("is-grabbing");
    });
    canvas.addEventListener("pointermove", e => {
      if (!view.dragging) return;
      const dx = e.clientX - view.lastX;
      const dy = e.clientY - view.lastY;
      view.lastX = e.clientX;
      view.lastY = e.clientY;
      view.yaw = clamp(view.yaw - dx * 0.0075, -1.9, 2.6);
      view.pitch = clamp(view.pitch + dy * 0.0055, view.inside ? -0.2 : -0.3, 0.9);
    });
    const endDrag = e => {
      view.dragging = false;
      stage.classList.remove("is-grabbing");
      try { if (e && e.pointerId != null) canvas.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const d = e.deltaY > 0 ? 1 : -1;
      view.zoom = clamp(view.zoom + d * 0.07, 0.62, 1.38);
      view.userMoved = true;
    }, { passive: false });
    canvas.addEventListener("dblclick", () => api.resetView(false));

    // рендерим только когда сцена на экране
    let onScreen = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; }, { rootMargin: "150px 0px" }).observe(stage);
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) onScreen = false; else onScreen = true; });

    let prev = performance.now();
    let rafId = 0;
    function frame(now) {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      if (!onScreen || document.hidden) return;
      view.time += dt;

      // плавная камера
      const inside = view.inside;
      if (!view.userMoved && !inside && !reduceMotion) {
        view.yaw = 0.72 + Math.sin(view.time * 0.32) * 0.2;
        view.pitch = 0.22 + Math.sin(view.time * 0.21) * 0.035;
      }
      const k = 1 - Math.exp(-dt * 6.5);
      view.curYaw += (view.yaw - view.curYaw) * k;
      view.curPitch += (view.pitch - view.curPitch) * k;
      const fit = Math.max(1, 1.06 / Math.max(0.55, camera.aspect));
      const baseDist = (inside ? 8.2 : 11.8) * fit;
      view.curDist += (baseDist * view.zoom - view.curDist) * k;
      const cx = inside ? 0.05 : 0, cy = inside ? -0.32 : -0.42, cz = inside ? -0.25 : 0;
      camera.position.set(
        cx + view.curDist * Math.cos(view.curPitch) * Math.sin(view.curYaw),
        cy + view.curDist * Math.sin(view.curPitch),
        cz + view.curDist * Math.cos(view.curPitch) * Math.cos(view.curYaw)
      );
      tmpLook.set(cx, cy, cz);
      lookAt.lerp(tmpLook, k);
      camera.lookAt(lookAt);

      // включение / подсветка
      const target = rState.power ? 1 : 0;
      view.powerLevel += (target - view.powerLevel) * (1 - Math.exp(-dt * 4.5));
      const pl = view.powerLevel;
      const t = view.time;
      for (let i = 0; i < rgbMats.length; i++) {
        const r = rgbMats[i];
        const hue = (t * 0.055 + r.hueOffset) % 1;
        r.mat.emissive.setHSL(hue, 0.95, 0.55);
        r.mat.emissiveIntensity = pl * 1.9;
        r.mat.color.setHSL(hue, 0.16 + pl * 0.6, 0.012 + pl * 0.3);
      }
      for (let i = 0; i < glows.length; i++) {
        const g = glows[i];
        const hue = (t * 0.055 + g.hueOffset) % 1;
        g.sprite.material.color.setHSL(hue, 0.9, 0.6);
        g.sprite.material.opacity = pl * g.base * glowScale * (0.86 + 0.14 * Math.sin(t * 2 + g.hueOffset * 12));
      }
      for (let i = 0; i < rgbLights.length; i++) {
        const l = rgbLights[i];
        const hue = (t * 0.055 + l.hueOffset) % 1;
        l.light.color.setHSL(hue, 0.85, 0.55);
        l.light.intensity = pl * l.base * lightScale * (inside ? 0.72 : 1);
      }
      // вентиляторы
      view.spin += dt * (0.5 + pl * 8.5);
      for (let i = 0; i < fans.length; i++) {
        const f = fans[i];
        f.rotor.rotation.z = view.spin * f.dir * f.speed * (0.25 + 0.1 * i);
      }
      // лёгкое покачивание корпуса при включении
      pc.position.y = Math.sin(t * 1.3) * 0.015 * pl;
      renderer.render(scene, camera);
    }

    const api = {
      setTheme(color) {
        const p = PAL[color] || PAL.white;
        const set = (mat, hex) => mat.color.setHex(hex).convertSRGBToLinear();
        set(MAT.shell, p.shell);
        set(MAT.shellMatte, p.shellMatte);
        set(MAT.interior, p.interior);
        set(MAT.trim, p.trim);
        set(MAT.cooler, p.cooler);
        set(MAT.gpuShroud, p.gpuShroud);
        set(MAT.gpuDark, p.gpuDark);
        set(MAT.psu, p.psu);
        set(MAT.ssd, p.ssd);
        set(MAT.fanFrame, p.fanFrame);
        set(glassSideMat, color === "white" ? 0xc4e2ff : 0x9fc8ff);
        set(glassFrontMat, color === "white" ? 0xc4e2ff : 0x9fc8ff);
        stage.classList.toggle("pc3d--white", color === "white");
        stage.classList.toggle("pc3d--black", color !== "white");
        lightScale = color === "white" ? 0.5 : 1;
        glowScale = color === "white" ? 0.74 : 1;
      },
      setRemoved(map) {
        gpuGroup.visible = !map.gpu;
        coolerGroup.visible = !map.cooler;
        ramGroup.visible = !map.ram;
        psuGroup.visible = !map.psu;
        ssdGroup.visible = !map.ssd;
      },
      setPower(on) {
        rState.power = !!on;
      },
      setInside(on) {
        view.inside = !!on;
        sideGlass.visible = !view.inside;
        glassFrontMat.opacity = view.inside ? 0.07 : 0.16;
        view.yaw = view.inside ? 0.7 : 0.72;
        view.pitch = view.inside ? 0.06 : 0.22;
        view.zoom = 1;
        view.userMoved = true;
      },
      resetView(soft) {
        view.yaw = view.inside ? 0.7 : 0.72;
        view.pitch = view.inside ? 0.06 : 0.22;
        view.zoom = 1;
        view.userMoved = false;
        if (!soft) { /* вид плавно вернётся сам */ }
      },
      getInfo() { return { powerLevel: view.powerLevel, inside: view.inside, zoom: view.zoom, yaw: view.yaw }; }
    };

    api.setTheme(rState.color);
    rafId = requestAnimationFrame(frame);
    return api;
  }

  /* ============ Запуск ============ */
  function init() {
    renderTabs();
    renderInfo();
    renderFps();
    renderControls();
    bindReadyEvents();
    try { V = initViewer(); } catch (err) {
      V = null;
      const fallback = $("#pc3d-fallback");
      if (fallback) fallback.hidden = false;
    }
    if (V) {
      V.setTheme(rState.color);
      V.setPower(false);
    }
  }

  window.DarkReady = { state: rState, setReady, getViewer: () => V };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
