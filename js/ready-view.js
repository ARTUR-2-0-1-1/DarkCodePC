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
      V.setLabel(rb.build.gpu);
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
     3D-ПК на Three.js r128 — детализированная модель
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
    const camera = new THREE.PerspectiveCamera(34, 1, 0.08, 120);
    const pc = new THREE.Group();
    scene.add(pc);

    const HALF_PI = Math.PI / 2;
    const srgb = hex => new THREE.Color(hex).convertSRGBToLinear();
    const mstd = (hex, roughness, metalness, extra) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ roughness, metalness }, extra || {}));
      m.color.copy(srgb(hex));
      return m;
    };

    /* ---------- Палитры ---------- */
    const PAL = {
      white: { shell: 0xe3e9f0, shellMatte: 0xd4dce6, interior: 0xa7b2c2, trim: 0x8a98ab, cooler: 0xcdd6e1, fin: 0xc4ccd6, gpuShroud: 0xeef1f5, gpuDark: 0x7e8b9d, psu: 0xdde4ec, ssd: 0xd9e1ea, fanFrame: 0xd7dfe8, blade: 0xcfd6de, cable: 0xe7eaee, cableAlt: 0x2a3038 },
      black: { shell: 0x0d1219, shellMatte: 0x090d13, interior: 0x0b1017, trim: 0x1f2733, cooler: 0x141a22, fin: 0x2b3440, gpuShroud: 0x11161e, gpuDark: 0x06090d, psu: 0x0d1219, ssd: 0x161d26, fanFrame: 0x0e141b, blade: 0x1b2129, cable: 0x15181d, cableAlt: 0x3b424b }
    };
    const MAT = {
      shell: mstd(PAL.white.shell, 0.4, 0.36),
      shellMatte: mstd(PAL.white.shellMatte, 0.72, 0.14),
      interior: mstd(PAL.white.interior, 0.82, 0.08),
      trim: mstd(PAL.white.trim, 0.32, 0.66),
      cooler: mstd(PAL.white.cooler, 0.44, 0.36),
      fin: mstd(PAL.white.fin, 0.3, 0.78),
      gpuShroud: mstd(PAL.white.gpuShroud, 0.38, 0.32),
      gpuDark: mstd(PAL.white.gpuDark, 0.5, 0.42),
      psu: mstd(PAL.white.psu, 0.46, 0.3),
      ssd: mstd(PAL.white.ssd, 0.42, 0.3),
      fanFrame: mstd(PAL.white.fanFrame, 0.62, 0.18),
      blade: mstd(PAL.white.blade, 0.5, 0.06, { transparent: false, side: THREE.DoubleSide }),
      cable: mstd(PAL.white.cable, 0.86, 0.02),
      cableAlt: mstd(PAL.white.cableAlt, 0.86, 0.02),
      pcb: mstd(0x121a22, 0.62, 0.22),
      pcbEdge: mstd(0x0c1117, 0.6, 0.25),
      metal: mstd(0xa8b3c0, 0.26, 0.92),
      steel: mstd(0x7e8894, 0.34, 0.86),
      gold: mstd(0xb08e52, 0.34, 0.86),
      copper: mstd(0xa9775a, 0.34, 0.86),
      dark: mstd(0x0d1218, 0.58, 0.38),
      black: mstd(0x06080b, 0.55, 0.2),
      rubber: mstd(0x050607, 0.92, 0.02),
      label: mstd(0x1a1f26, 0.6, 0.15)
    };
    const glassSideMat = new THREE.MeshPhysicalMaterial({ color: srgb(0xa9d6ff), roughness: 0.04, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
    const glassTintMat = new THREE.MeshBasicMaterial({ color: srgb(0xffffff), transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide });

    /* ---------- Свет ---------- */
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const hemi = new THREE.HemisphereLight(0xffffff, 0x1a1d22, 0.22);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xa9bfd8, 0.34);
    fillLight.position.set(-7, 3, -5);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.18);
    rimLight.position.set(0, -6, -6);
    scene.add(rimLight);

    /* ---------- Текстуры на canvas ---------- */
    function canvasTex(w, h, draw, opts) {
      opts = opts || {};
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      draw(ctx, w, h);
      const t = new THREE.CanvasTexture(c);
      if (opts.srgb !== false) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      if (opts.repeat) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(opts.repeat[0], opts.repeat[1]);
      }
      return t;
    }
    const MESH_ALPHA = canvasTex(64, 64, (ctx, w, h) => {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 23);
      g.addColorStop(0, "#fff"); g.addColorStop(0.82, "#fff"); g.addColorStop(1, "#000");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(32, 32, 23, 0, Math.PI * 2); ctx.fill();
    }, { srgb: false, repeat: [26, 54] });
    const GRILLE_ALPHA = canvasTex(256, 256, (ctx) => {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#fff";
      for (let r = 14; r <= 120; r += 16) { ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.lineWidth = 8;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20); ctx.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); ctx.stroke();
      }
    }, { srgb: false });
    const MESH_MAT = mstd(0x2a3038, 0.62, 0.42, { alphaMap: MESH_ALPHA, alphaTest: 0.5, side: THREE.DoubleSide, transparent: false });

    // Печатная плата: дорожки, подписи, компоненты
    const MB_TEX = canvasTex(512, 640, (ctx, w, h) => {
      ctx.fillStyle = "#121a23"; ctx.fillRect(0, 0, w, h);
      const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
      for (let i = 0; i < 150; i++) {
        const horiz = rnd() > 0.45;
        const x = rnd() * w, y = rnd() * h, len = 30 + rnd() * 130;
        ctx.strokeStyle = rnd() > 0.5 ? "rgba(58,86,112,0.55)" : "rgba(36,56,76,0.7)";
        ctx.lineWidth = rnd() > 0.8 ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(x, y);
        if (horiz) { ctx.lineTo(x + len, y); ctx.lineTo(x + len + 10, y + (rnd() > 0.5 ? 10 : -10)); }
        else { ctx.lineTo(x, y + len); ctx.lineTo(x + (rnd() > 0.5 ? 10 : -10), y + len + 10); }
        ctx.stroke();
      }
      for (let i = 0; i < 90; i++) { ctx.fillStyle = "rgba(190,160,95,0.7)"; ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 1.6, 0, 6.3); ctx.fill(); }
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = "rgba(8,11,15,0.85)"; const x = rnd() * (w - 40), y = rnd() * (h - 26);
        ctx.fillRect(x, y, 12 + rnd() * 28, 6 + rnd() * 12);
        ctx.fillStyle = "rgba(120,134,148,0.7)"; ctx.fillRect(x, y, 4, 3);
      }
      ctx.fillStyle = "rgba(190,205,220,0.62)"; ctx.font = "600 13px Consolas, monospace";
      const labels = ["CPU_FAN", "DDR5 A2 / B2", "PCIe 5.0 x16", "M.2_1 2280", "ATX_24P", "EPS12V", "FAN_HUB", "DARKCODE", "REV 1.2", "SATA 6G", "ARG B"];
      labels.forEach((t, i) => { ctx.fillStyle = "rgba(190,205,220,0.6)"; ctx.fillText(t, 18 + (i % 2) * 240, 34 + Math.floor(i / 2) * 96 + (i % 2) * 14); });
      ctx.strokeStyle = "rgba(150,170,190,0.25)"; ctx.lineWidth = 2; ctx.strokeRect(8, 8, w - 16, h - 16);
    });
    const MB_FACE = mstd(0xffffff, 0.58, 0.25, { map: MB_TEX });

    const GPU_BACK_TEX = canvasTex(640, 320, (ctx, w, h) => {
      ctx.fillStyle = "#161b22"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(160,176,192,0.22)"; ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, 36 + i * 30); ctx.lineTo(w, 14 + i * 33); ctx.stroke(); }
      ctx.strokeStyle = "rgba(210,220,232,0.5)"; ctx.lineWidth = 3; ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.fillStyle = "rgba(220,228,238,0.78)"; ctx.font = "700 30px Arial, sans-serif";
      ctx.fillText("DARKCODE GRAPHICS", 36, 62);
      ctx.font = "600 16px Consolas, monospace"; ctx.fillStyle = "rgba(160,172,186,0.75)";
      ctx.fillText("TRIPLE FAN · VAPOR CHAMBER · RGB", 36, 88);
      for (let i = 0; i < 14; i++) { ctx.fillStyle = "rgba(5,7,10,0.75)"; ctx.fillRect(50 + i * 40, 214, 20, 62); }
      for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30], [w / 2, 22], [w / 2, h - 22]]) {
        ctx.fillStyle = "#7c8795"; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.3); ctx.fill();
        ctx.fillStyle = "#20262e"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.3); ctx.fill();
      }
    });
    const GPU_BACK_MAT = mstd(0xffffff, 0.5, 0.5, { map: GPU_BACK_TEX });

    const PSU_LABEL_TEX = canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#171b21"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(210,220,232,0.35)"; ctx.lineWidth = 3; ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = "#e8edf3"; ctx.font = "800 64px Arial, sans-serif"; ctx.fillText("850W", 22, 92);
      ctx.fillStyle = "#b9c3cf"; ctx.font = "700 20px Consolas, monospace"; ctx.fillText("80 PLUS GOLD", 24, 128);
      ctx.fillStyle = "#7f8b99"; ctx.font = "600 15px Consolas, monospace";
      ctx.fillText("FULL MODULAR · ATX 3.1", 24, 160); ctx.fillText("DARKCODE POWER", 24, 190);
      ctx.fillStyle = "rgba(210,220,232,0.5)"; for (let i = 0; i < 5; i++) ctx.fillRect(24 + i * 40, 212, 26, 6);
    });
    const PSU_LABEL_MAT = mstd(0xffffff, 0.5, 0.2, { map: PSU_LABEL_TEX });

    const SSD_LABEL_TEX = canvasTex(256, 160, (ctx, w, h) => {
      ctx.fillStyle = "#1b2027"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(220,228,238,0.35)"; ctx.lineWidth = 2; ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = "#e8edf3"; ctx.font = "800 34px Arial, sans-serif"; ctx.fillText("DARKCODE", 20, 58);
      ctx.fillStyle = "#9aa6b4"; ctx.font = "600 16px Consolas, monospace"; ctx.fillText("SSD 2TB · NVMe PCIe 4.0", 20, 88);
      ctx.fillStyle = "#7f8b99"; ctx.font = "500 13px Consolas, monospace"; ctx.fillText("READ 7400 MB/s", 20, 118);
      ctx.fillStyle = "#c7d0da"; ctx.fillRect(20, 130, 60, 5); ctx.fillStyle = "#58616c"; ctx.fillRect(84, 130, 30, 5);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = "#0b0e12"; ctx.beginPath(); ctx.arc(w - 26, 30 + i * 32, 5, 0, 6.3); ctx.fill(); }
    });
    const SSD_LABEL_MAT = mstd(0xffffff, 0.5, 0.3, { map: SSD_LABEL_TEX });

    const BADGE_TEX = canvasTex(256, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.font = "800 30px Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("DARKCODE", w / 2, h / 2 + 2);
    });
    const BADGE_MAT = new THREE.MeshBasicMaterial({ map: BADGE_TEX, transparent: true, opacity: 0.55, depthWrite: false });
    BADGE_MAT.color.copy(srgb(0x20262e));

    // Динамическая надпись на видеокарте
    let gpuLabelText = "GEFORCE RTX";
    let gpuLabelColor = 0x2a3340;
    const gpuLabelCanvas = document.createElement("canvas");
    gpuLabelCanvas.width = 1024; gpuLabelCanvas.height = 96;
    const gpuLabelTex = new THREE.CanvasTexture(gpuLabelCanvas);
    gpuLabelTex.encoding = THREE.sRGBEncoding;
    gpuLabelTex.anisotropy = 4;
    const gpuLabelMat = new THREE.MeshBasicMaterial({ map: gpuLabelTex, transparent: true, depthWrite: false });
    function drawGpuLabel() {
      const ctx = gpuLabelCanvas.getContext("2d");
      ctx.clearRect(0, 0, 1024, 96);
      ctx.fillStyle = "#" + ("000000" + gpuLabelColor.toString(16)).slice(-6);
      ctx.font = "800 58px Arial, Helvetica, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(gpuLabelText, 512, 52);
      gpuLabelTex.needsUpdate = true;
    }
    drawGpuLabel();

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
      const mat = mstd(0x1b212a, 0.35, 0.1, { emissive: 0x000000, emissiveIntensity: 0 });
      rgbMats.push({ mat, hueOffset });
      return mat;
    }
    function addGlow(parent, hueOffset, x, y, z, size, base) {
      const mat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const sp = new THREE.Sprite(mat);
      sp.position.set(x, y, z);
      sp.scale.set(size, size, 1);
      parent.add(sp);
      glows.push({ sprite: sp, hueOffset, base: base == null ? 0.7 : base });
      return sp;
    }
    function addRgbLight(x, y, z, hueOffset, baseIntensity) {
      const light = new THREE.PointLight(0xffffff, 0, 8, 2);
      light.position.set(x, y, z);
      pc.add(light);
      rgbLights.push({ light, hueOffset, base: baseIntensity });
    }
    addRgbLight(0.9, 0.9, 1.1, 0.55, 1.15);
    addRgbLight(0.55, 0.75, -0.65, 0.82, 0.95);
    addRgbLight(0.1, 0.35, 1.85, 0.02, 0.7);
    addRgbLight(0.6, -1.0, -0.9, 0.36, 0.55);

    /* ---------- Примитивы ---------- */
    function box(w, h, d, mat, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return m;
    }
    function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      return m;
    }
    function roundedRectShape(w, h, r) {
      const s = new THREE.Shape();
      const x = -w / 2, y = -h / 2;
      r = Math.min(r, w / 2 - 0.002, h / 2 - 0.002);
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    function rboxGeo(w, h, d, r, bevel) {
      r = r == null ? 0.04 : r;
      bevel = bevel == null ? Math.min(0.014, d * 0.2) : bevel;
      const shape = roundedRectShape(w, h, r);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.002, d - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
      geo.translate(0, 0, -(d - bevel * 2) / 2);
      return geo;
    }
    function rbox(w, h, d, r, mat, x = 0, y = 0, z = 0, bevel) {
      const m = new THREE.Mesh(rboxGeo(w, h, d, r, bevel), mat);
      m.position.set(x, y, z);
      return m;
    }
    function tube(points, radius, mat, seg) {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, "catmullrom", 0.45);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg || 40, radius, 8, false), mat);
      return m;
    }
    function plane(w, h, mat) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); }

    /* ---------- Вентилятор ---------- */
    const fans = [];
    const bladeGeoCache = new Map();
    function bladeGeo(R) {
      const key = R.toFixed(3);
      if (bladeGeoCache.has(key)) return bladeGeoCache.get(key);
      const s = new THREE.Shape();
      s.moveTo(R * 0.28, -R * 0.10);
      s.quadraticCurveTo(R * 0.60, -R * 0.34, R * 0.94, -R * 0.24);
      s.quadraticCurveTo(R * 1.04, 0.0, R * 0.94, R * 0.27);
      s.quadraticCurveTo(R * 0.60, R * 0.19, R * 0.28, R * 0.15);
      s.lineTo(R * 0.28, -R * 0.10);
      const geo = new THREE.ExtrudeGeometry(s, { depth: R * 0.045, bevelEnabled: false, curveSegments: 10 });
      geo.translate(0, 0, -R * 0.0225);
      geo.rotateX(-0.5);
      bladeGeoCache.set(key, geo);
      return geo;
    }

    // Вентилятор: локально смотрит в +z
    function makeFan(o) {
      const R = o.radius || 0.3;
      const thick = o.thick || 0.1;
      const frame = o.frame == null ? 0 : o.frame;
      const hue = o.hue == null ? 0 : o.hue;
      const frameMat = o.frameMat || MAT.fanFrame || MAT.dark;
      const g = new THREE.Group();

      if (frame) {
        const fs = typeof frame === "number" && frame > R * 2.2 ? frame : R * 2.42;
        const outer = roundedRectShape(fs, fs, R * 0.16);
        const hole = new THREE.Path();
        hole.absarc(0, 0, R * 1.05, 0, Math.PI * 2, true);
        outer.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(outer, { depth: thick - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.014, bevelSegments: 2, curveSegments: 30 });
        geo.translate(0, 0, -(thick - 0.02) / 2);
        g.add(new THREE.Mesh(geo, frameMat));
        // декоративная фаска на рамке
        const ringFront = new THREE.Mesh(new THREE.TorusGeometry(R * 1.14, R * 0.045, 8, 40), frameMat);
        ringFront.position.z = thick / 2 - 0.004;
        g.add(ringFront);
        const hs = fs / 2 - R * 0.22;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          const pad = cyl(R * 0.085, R * 0.085, 0.012, 12, MAT.rubber, sx * hs, sy * hs, thick / 2 + 0.004);
          pad.rotation.x = HALF_PI; g.add(pad);
          const sc = cyl(R * 0.05, R * 0.05, 0.022, 8, MAT.metal, sx * hs, sy * hs, thick / 2 + 0.012);
          sc.rotation.x = HALF_PI; g.add(sc);
        });
      }
      // статор: 4 стойки
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        const st = box(R * 0.92, R * 0.085, 0.022, MAT.dark, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, -thick * 0.16);
        st.rotation.z = a;
        g.add(st);
      }
      // ротор
      const rotor = new THREE.Group();
      const hub = cyl(R * 0.34, R * 0.31, R * 0.44, 28, o.hubMat || MAT.dark, 0, 0, 0);
      hub.rotation.x = HALF_PI; rotor.add(hub);
      const cap = cyl(R * 0.27, R * 0.27, 0.018, 28, MAT.metal, 0, 0, R * 0.225);
      cap.rotation.x = HALF_PI; rotor.add(cap);
      const capIn = cyl(R * 0.17, R * 0.17, 0.02, 24, MAT.dark, 0, 0, R * 0.232);
      capIn.rotation.x = HALF_PI; rotor.add(capIn);
      const bgeo = bladeGeo(R);
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(bgeo, MAT.blade);
        b.rotation.z = (i / 9) * Math.PI * 2;
        rotor.add(b);
      }
      rotor.position.z = thick * 0.16;
      g.add(rotor);
      // RGB-кольца
      if (o.rgb !== false) {
        const ringMat = rgbMat(hue);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, R * 0.075, 10, 52), ringMat);
        ring.position.z = thick * 0.34;
        g.add(ring);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.135, R * 0.028, 8, 52), ringMat);
        ring2.position.z = thick * 0.32;
        g.add(ring2);
        addGlow(g, hue, 0, 0, thick * 0.95, R * 3.4, o.glow == null ? 0.44 : o.glow);
      }
      // внешний обод
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, R * 0.06, 10, 52), frameMat);
      rim.position.z = thick * 0.42;
      g.add(rim);
      // наклейка на ступице (сзади)
      const backSticker = cyl(R * 0.29, R * 0.29, 0.008, 24, MAT.label, 0, 0, -thick * 0.14);
      backSticker.rotation.x = HALF_PI; g.add(backSticker);

      fans.push({ rotor, dir: o.dir || 1, speed: o.speed || 1 });
      if (o.axis === "x") g.rotation.y = HALF_PI;
      else if (o.axis === "-x") g.rotation.y = -HALF_PI;
      else if (o.axis === "-z") g.rotation.y = Math.PI;
      else if (o.axis === "y") g.rotation.x = -HALF_PI;
      return g;
    }

    /* ---------- Размеры корпуса ---------- */
    const W = 2.4, H = 4.8, D = 4.6;
    const HW = W / 2, HH = H / 2, HD = D / 2;
    const SH = -1.5;          // верх кожуха БП
    const caseGroup = new THREE.Group();
    pc.add(caseGroup);

    /* ================= КОРПУС ================= */
    (function buildCase() {
      const t = 0.075;
      // Левая глухая стенка + внутренняя облицовка
      caseGroup.add(rbox(t, H + t, D + t, 0.05, MAT.shell, -HW, 0, 0, 0.018));
      caseGroup.add(box(0.03, H - 0.24, D - 0.24, MAT.shellMatte, -HW + t / 2 + 0.022, 0, 0));
      // шумоизоляционные вставки на внутренней стороне
      [-1.25, 0.0, 1.25].forEach(z => caseGroup.add(box(0.02, 3.7, 1.05, MAT.black, -HW + t / 2 + 0.045, 0.1, z)));
      // Крыша и дно
      caseGroup.add(rbox(W + t, t, D + t, 0.05, MAT.shell, 0, HH, 0, 0.018));
      caseGroup.add(rbox(W + t, t, D + t, 0.05, MAT.shell, 0, -HH, 0, 0.018));
      // Задняя стенка
      caseGroup.add(box(W + t, H + t, t, MAT.shellMatte, 0, 0, -HD));
      // Внутренние панели
      caseGroup.add(box(0.045, H - 0.2, D - 0.22, MAT.interior, -HW + t / 2 + 0.05, 0, 0)); // поддон материнской платы
      caseGroup.add(box(W - 0.24, 0.03, D - 0.24, MAT.interior, 0, HH - t / 2 - 0.02, 0));
      caseGroup.add(box(W - 0.24, 0.03, D - 0.24, MAT.interior, 0, -HH + t / 2 + 0.02, 0));

      // Ножки с резиновыми кольцами
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const fx = sx * (HW - 0.26), fz = sz * (HD - 0.34);
        caseGroup.add(cyl(0.16, 0.17, 0.17, 22, MAT.dark, fx, -HH - 0.085, fz));
        caseGroup.add(cyl(0.175, 0.175, 0.035, 22, MAT.rubber, fx, -HH - 0.16, fz));
        caseGroup.add(cyl(0.115, 0.115, 0.02, 22, MAT.metal, fx, -HH - 0.005, fz));
      });

      // Верхняя панель: сетка, вентиляторы, I/O-панель
      const topMesh = plane(1.86, 2.1, MESH_MAT);
      topMesh.rotation.x = -HALF_PI;
      topMesh.position.set(-0.1, HH + t / 2 + 0.006, 0.45);
      caseGroup.add(topMesh);
      // рамка сетки
      caseGroup.add(box(1.94, 0.022, 0.05, MAT.shellMatte, -0.1, HH + t / 2 + 0.012, 1.52));
      caseGroup.add(box(1.94, 0.022, 0.05, MAT.shellMatte, -0.1, HH + t / 2 + 0.012, -0.62));
      caseGroup.add(box(0.05, 0.022, 2.14, MAT.shellMatte, -1.08, HH + t / 2 + 0.012, 0.45));
      caseGroup.add(box(0.05, 0.022, 2.14, MAT.shellMatte, 0.87, HH + t / 2 + 0.012, 0.45));
      // I/O-панель сверху справа
      const io = new THREE.Group();
      io.position.set(0.62, HH + t / 2 + 0.012, 1.9);
      caseGroup.add(io);
      io.add(rbox(0.62, 0.028, 0.34, 0.05, MAT.dark, 0, 0.012, 0, 0.008));
      // кнопка питания с RGB-кольцом
      const pwrRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 28), rgbMat(0.5));
      pwrRing.rotation.x = HALF_PI; pwrRing.position.set(0.19, 0.05, 0);
      io.add(pwrRing);
      io.add(cyl(0.062, 0.062, 0.03, 20, MAT.metal, 0.19, 0.045, 0));
      addGlow(io, 0.5, 0.19, 0.07, 0, 0.36, 0.4);
      // USB-A ×2, USB-C, аудио
      [-0.17, -0.04].forEach((x, i) => {
        io.add(box(0.055, 0.03, 0.085, MAT.metal, x, 0.036, -0.035));
        io.add(box(0.045, 0.034, 0.03, MAT.black, x, 0.038, -0.035));
      });
      io.add(rbox(0.03, 0.03, 0.085, 0.012, MAT.metal, 0.08, 0.036, -0.035, 0.004));
      io.add(rbox(0.02, 0.034, 0.06, 0.008, MAT.black, 0.08, 0.038, -0.035, 0.003));
      io.add(cyl(0.022, 0.022, 0.03, 12, MAT.black, 0.0, 0.038, -0.035));
      io.add(cyl(0.022, 0.022, 0.03, 12, MAT.black, 0.19, 0.038, -0.035));
      // индикатор работы
      io.add(cyl(0.01, 0.01, 0.012, 8, rgbMat(0.5), 0.19, 0.036, 0.055));

      // Стеклянная боковая панель (справа) + винты
      // (сама стеклянная панель создаётся ниже как sideGlass, чтобы скрывать её в режиме «внутрь»)
      // Верхняя/нижняя направляющие стекла
      caseGroup.add(box(0.035, 0.06, D - 0.12, MAT.shellMatte, HW + 0.012, HH - 0.035, 0));
      caseGroup.add(box(0.035, 0.06, D - 0.12, MAT.shellMatte, HW + 0.012, -HH + 0.035, 0));
      // барашковые винты стекла
      [[HH - 0.24, -HD + 0.22], [HH - 0.24, HD - 0.22], [-HH + 0.24, -HD + 0.22], [-HH + 0.24, HD - 0.22]].forEach(([y, z]) => {
        const screw = cyl(0.05, 0.05, 0.05, 16, MAT.metal, HW + 0.05, y, z);
        screw.rotation.z = HALF_PI; caseGroup.add(screw);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 20), MAT.dark);
        ring.rotation.y = HALF_PI; ring.position.set(HW + 0.026, y, z); caseGroup.add(ring);
      });

      // Передняя панель: каркас + перфорированная сетка
      const fz = HD - 0.02;
      // передние угловые стойки со скруглением
      caseGroup.add(rbox(0.12, H + t, 0.15, 0.04, MAT.shell, -HW + 0.03, 0, fz, 0.018));
      caseGroup.add(rbox(0.12, H + t, 0.15, 0.04, MAT.shell, HW - 0.03, 0, fz, 0.018));
      // акцентная алюминиевая вставка на левой стойке
      caseGroup.add(box(0.028, H - 0.5, 0.03, MAT.trim, -HW + 0.098, 0, fz + 0.075));
      // сетка
      const frontMesh = plane(W - 0.26, H - 0.12, MESH_MAT);
      frontMesh.position.set(0, 0, fz + 0.015);
      caseGroup.add(frontMesh);
      // рамка сетки
      caseGroup.add(box(W - 0.2, 0.07, 0.06, MAT.shellMatte, 0, HH - 0.075, fz + 0.035));
      caseGroup.add(box(W - 0.2, 0.09, 0.06, MAT.shellMatte, 0, -HH + 0.085, fz + 0.035));
      // нижняя вентиляционная решётка-полоса
      caseGroup.add(box(W - 0.24, 0.035, 0.03, MAT.trim, 0, -HH + 0.19, fz + 0.06));
      // логотип-табличка снизу
      const badge = plane(0.6, 0.15, BADGE_MAT);
      badge.position.set(0.35, -HH + 0.34, fz + 0.07); badge.rotation.y = 0;
      caseGroup.add(badge);
      // вертикальная RGB-полоса на правой стойке
      const fStrip = box(0.02, 3.4, 0.022, rgbMat(0.55), HW - 0.1, 0.05, fz + 0.082);
      caseGroup.add(fStrip);
      addGlow(caseGroup, 0.55, HW - 0.08, 0.05, fz + 0.12, 2.6, 0.3);

      // Задняя стенка: решётка вентилятора, I/O, слоты расширения
      const rz = -HD - 0.04;
      const rearGrille = plane(0.86, 0.86, mstd(0x1b2129, 0.6, 0.4, { alphaMap: GRILLE_ALPHA, alphaTest: 0.45, side: THREE.DoubleSide }));
      rearGrille.position.set(0.42, 1.08, rz - 0.006);
      rearGrille.rotation.y = Math.PI;
      caseGroup.add(rearGrille);
      // рамка вокруг решётки
      caseGroup.add(box(0.94, 0.05, 0.03, MAT.shellMatte, 0.42, 1.54, rz));
      caseGroup.add(box(0.94, 0.05, 0.03, MAT.shellMatte, 0.42, 0.62, rz));
      caseGroup.add(box(0.05, 0.94, 0.03, MAT.shellMatte, -0.03, 1.08, rz));
      caseGroup.add(box(0.05, 0.94, 0.03, MAT.shellMatte, 0.87, 1.08, rz));
      // задние слоты PCIe (7 планок)
      for (let i = 0; i < 7; i++) {
        const sy = 0.62 - i * 0.19;
        if (i === 0 || i === 1) continue; // заняты видеокартой (вертикальная установка)
        caseGroup.add(box(0.34, 0.028, 0.03, MAT.steel, 0.46, sy, rz - 0.005));
        const scr = cyl(0.022, 0.022, 0.035, 8, MAT.metal, 0.62, sy, rz - 0.01);
        scr.rotation.x = HALF_PI; caseGroup.add(scr);
      }
      // I/O-окно материнской платы
      caseGroup.add(box(0.5, 0.62, 0.05, MAT.black, -0.88, 1.45, rz + 0.005));
      // Блок задних разъёмов
      const ioBack = new THREE.Group();
      ioBack.position.set(-0.88, 1.45, rz - 0.03);
      caseGroup.add(ioBack);
      ioBack.add(box(0.44, 0.56, 0.05, MAT.metal, 0, 0, 0));
      for (let i = 0; i < 4; i++) ioBack.add(box(0.085, 0.045, 0.045, MAT.black, -0.13 + (i % 2) * 0.1, 0.19 - Math.floor(i / 2) * 0.075, -0.02));
      ioBack.add(box(0.15, 0.07, 0.05, MAT.dark, 0.15, 0.19, -0.02));          // LAN
      ioBack.add(box(0.1, 0.05, 0.05, MAT.black, 0.14, 0.1, -0.02));           // USB-C
      ioBack.add(box(0.085, 0.085, 0.05, MAT.dark, -0.13, 0.0, -0.02));        // HDMI
      ioBack.add(box(0.12, 0.06, 0.05, MAT.black, 0.04, 0.01, -0.02));         // DP
      [0.19, 0.13, 0.07].forEach((y, i) => {
        const a = cyl(0.03, 0.03, 0.05, 10, i === 2 ? MAT.gold : MAT.dark, -0.13, -0.12 - i * 0.045, -0.02);
        a.rotation.x = HALF_PI; ioBack.add(a);
      });
      const j1 = cyl(0.022, 0.022, 0.05, 8, MAT.gold, 0.16, -0.09, -0.02); j1.rotation.x = HALF_PI; ioBack.add(j1);
      const j2 = cyl(0.022, 0.022, 0.05, 8, MAT.gold, 0.16, -0.15, -0.02); j2.rotation.x = HALF_PI; ioBack.add(j2);
      // Задняя часть БП: разъём питания и выключатель
      caseGroup.add(box(0.22, 0.16, 0.05, MAT.black, 0.42, -1.94, rz - 0.01));
      [[-0.05, 0.03], [0.05, 0.03], [0, -0.035]].forEach(([dx, dy]) => caseGroup.add(box(0.018, 0.03, 0.03, MAT.metal, 0.42 + dx, -1.94 + dy, rz - 0.04)));
      caseGroup.add(box(0.11, 0.07, 0.04, MAT.dark, 0.62, -1.94, rz - 0.02));
      caseGroup.add(box(0.05, 0.04, 0.05, MAT.black, 0.62, -1.94, rz - 0.04));

      // Внутренние кабельные вводы (резиновые люверсы)
      [[0.3, 0.95, -1.2, 0.7], [-0.2, 0.95, -1.76, 0.62], [0.35, -1.16, 0.72, 0.7], [-0.85, -1.16, 0.9, 0.5]].forEach(([x, y, z, len]) => {
        const lb = rbox(0.34, 0.16, 0.05, 0.06, MAT.rubber, x, y, -HD + 0.08, 0.012);
        caseGroup.add(lb);
        const hole = box(0.26, 0.08, 0.06, MAT.black, x, y, -HD + 0.082);
        caseGroup.add(hole);
      });

      // Кожух БП: верхняя полка + передняя стенка + боковая перегородка
      caseGroup.add(rbox(2.02, 0.05, 3.5, 0.03, MAT.shellMatte, -0.05, SH, -0.53, 0.012)); // полка кожуха
      caseGroup.add(box(2.02, 0.86, 0.045, MAT.shellMatte, -0.05, SH - 0.45, 1.2));       // передняя стенка кожуха
      caseGroup.add(box(0.045, 0.86, 0.72, MAT.shellMatte, 0.955, SH - 0.45, 0.83));      // боковая перегородка (передняя часть)
      // вентиляционные прорези на кожухе
      for (let i = 0; i < 7; i++) {
        caseGroup.add(box(0.18, 0.012, 0.035, MAT.black, -0.72 + i * 0.24, SH + 0.028, 0.55));
        caseGroup.add(box(0.18, 0.012, 0.035, MAT.black, -0.72 + i * 0.24, SH + 0.028, 0.72));
      }
      // RGB-линия по кромке кожуха
      const shroudStrip = box(1.92, 0.02, 0.024, rgbMat(0.6), -0.05, SH + 0.035, 1.215);
      caseGroup.add(shroudStrip);
      addGlow(caseGroup, 0.6, 0.2, SH + 0.08, 1.28, 2.2, 0.26);
      // люверс на кожухе для 24-pin
      caseGroup.add(rbox(0.44, 0.04, 0.16, 0.05, MAT.rubber, -0.3, SH + 0.032, 0.12, 0.01));
      caseGroup.add(box(0.36, 0.045, 0.08, MAT.black, -0.3, SH + 0.033, 0.12));

      // Кабельная стяжка / кронштейн видеокарты
      const support = new THREE.Group();
      support.position.set(0.46, -1.28, 0.95);
      caseGroup.add(support);
      support.add(box(0.06, 0.34, 0.22, MAT.dark, 0, 0, 0));
      support.add(box(0.1, 0.05, 0.3, MAT.trim, 0, 0.18, 0.02));
      support.add(cyl(0.035, 0.035, 0.02, 12, MAT.rubber, 0, 0.21, 0.06));
      // кронштейн-полка под вертикальную видеокарту
      caseGroup.add(box(0.5, 0.03, 0.3, MAT.shellMatte, 0.38, -0.48, -1.2));
    })();

    // Стеклянная боковая панель (скрывается в режиме «внутрь»)
    const sideGlass = new THREE.Group();
    pc.add(sideGlass);
    const glassPane = rbox(0.028, H - 0.08, D - 0.08, 0.05, glassSideMat, HW + 0.035, 0, 0, 0.006);
    sideGlass.add(glassPane);
    // лёгкий блик на стекле
    const glare = plane(1.5, 3.6, glassTintMat);
    glare.rotation.y = HALF_PI; glare.rotation.z = -0.32;
    glare.position.set(HW + 0.055, 0.15, 0.35);
    sideGlass.add(glare);
    const glare2 = plane(0.34, 3.6, glassTintMat);
    glare2.rotation.y = HALF_PI; glare2.rotation.z = -0.32;
    glare2.position.set(HW + 0.056, 0.15, -0.55);
    sideGlass.add(glare2);

    /* ================= ВЕНТИЛЯТОРЫ КОРПУСА ================= */
    const caseFansGroup = new THREE.Group();
    pc.add(caseFansGroup);
    // 3 фронтальных на вдув
    for (let i = 0; i < 3; i++) {
      const f = makeFan({ radius: 0.37, axis: "z", frame: 0.94, thick: 0.12, hue: 0.55 + i * 0.035, frameMat: MAT.fanFrame, dir: -1, speed: 0.9, glow: 0.4 });
      f.position.set(-0.14, 1.28 - i * 1.0, 2.0);
      caseFansGroup.add(f);
    }
    // 2 верхних на выдув
    for (let i = 0; i < 2; i++) {
      const f = makeFan({ radius: 0.34, axis: "y", frame: 0.88, thick: 0.11, hue: 0.66 + i * 0.03, frameMat: MAT.fanFrame, dir: 1, speed: 0.85, glow: 0.34 });
      f.position.set(-0.5 + i * 0.82, HH - 0.24, 0.55);
      caseFansGroup.add(f);
    }
    // Задний на выдув
    const rearFan = makeFan({ radius: 0.32, axis: "-z", frame: 0.84, thick: 0.11, hue: 0.62, frameMat: MAT.fanFrame, dir: 1, speed: 0.85, glow: 0.34 });
    rearFan.position.set(0.42, 1.08, -2.02);
    caseFansGroup.add(rearFan);

    /* ================= МАТЕРИНСКАЯ ПЛАТА ================= */
    const MBX = -1.0;           // лицевая плоскость платы
    const mbGroup = new THREE.Group();
    pc.add(mbGroup);
    (function buildMotherboard() {
      const bc = { x: -1.035, y: 0.43, z: -0.45 }, bw = 0.06, bh = 2.9, bd = 2.62;
      mbGroup.add(box(bw, bh, bd, MAT.pcb, bc.x, bc.y, bc.z));
      // текстурная лицевая сторона
      const face = plane(bd - 0.02, bh - 0.02, MB_FACE);
      face.rotation.y = HALF_PI;
      face.position.set(MBX + 0.002, bc.y, bc.z);
      mbGroup.add(face);
      // стойки
      [[-0.85, 1.72], [0.85, 1.72], [-0.85, -0.95], [0.85, -0.95], [0.2, 1.72], [0.2, -0.95], [-0.85, 0.4], [0.85, 0.4]].forEach(([dz, dy]) => {
        const st = cyl(0.055, 0.055, 0.05, 10, MAT.gold, -1.085, bc.y + dy, bc.z + dz);
        st.rotation.z = HALF_PI; mbGroup.add(st);
      });

      // --- Сокет и процессор ---
      const sockZ = -0.55, sockY = 0.86;
      // рамка сокета
      mbGroup.add(box(0.035, 0.08, 0.78, MAT.steel, MBX + 0.018, sockY + 0.36, sockZ));
      mbGroup.add(box(0.035, 0.08, 0.78, MAT.steel, MBX + 0.018, sockY - 0.36, sockZ));
      mbGroup.add(box(0.035, 0.72, 0.08, MAT.steel, MBX + 0.018, sockY, sockZ - 0.36));
      mbGroup.add(box(0.035, 0.72, 0.08, MAT.steel, MBX + 0.018, sockY, sockZ + 0.36));
      // рычаг сокета
      const lever = box(0.03, 0.03, 0.86, MAT.metal, MBX + 0.05, sockY - 0.4, sockZ + 0.06);
      mbGroup.add(lever);
      const leverEnd = box(0.05, 0.2, 0.035, MAT.metal, MBX + 0.055, sockY - 0.5, sockZ + 0.5);
      mbGroup.add(leverEnd);
      // процессор (виден, если снять кулер)
      const cpuGroup = new THREE.Group();
      mbGroup.add(cpuGroup);
      cpuGroup.add(box(0.028, 0.52, 0.62, mstd(0x1d2b22, 0.5, 0.3), MBX + 0.045, sockY, sockZ));
      // теплораспределитель с «ушками»
      cpuGroup.add(rbox(0.05, 0.5, 0.5, 0.04, MAT.metal, MBX + 0.075, sockY, sockZ, 0.01));
      cpuGroup.add(box(0.052, 0.5, 0.1, MAT.metal, MBX + 0.074, sockY, sockZ - 0.27));
      cpuGroup.add(box(0.052, 0.5, 0.1, MAT.metal, MBX + 0.074, sockY, sockZ + 0.27));
      // гравировка на крышке
      const cpuFace = plane(0.4, 0.18, mstd(0x3b434d, 0.4, 0.5));
      cpuFace.rotation.y = HALF_PI; cpuFace.position.set(MBX + 0.103, sockY, sockZ + 0.02);
      cpuGroup.add(cpuFace);

      // --- VRM-радиаторы с рёбрами ---
      function vrmBlock(len, y, z, vertical) {
        const g = new THREE.Group();
        if (!vertical) {
          g.add(box(0.14, 0.07, len, MAT.dark, MBX + 0.08, y - 0.01, z));
          g.add(box(0.017, 0.13, len, MAT.dark, MBX + 0.145, y + 0.05, z));
          for (let i = 0; i < Math.floor(len / 0.07); i++) g.add(box(0.11, 0.11, 0.026, MAT.trim, MBX + 0.06, y + 0.075, z - len / 2 + 0.045 + i * 0.07));
          g.add(box(0.018, 0.012, len - 0.06, MAT.shellMatte, MBX + 0.156, y + 0.116, z));
        } else {
          g.add(box(0.14, len, 0.07, MAT.dark, MBX + 0.08, y, z - 0.02));
          g.add(box(0.017, len, 0.13, MAT.dark, MBX + 0.145, y, z - 0.085));
          for (let i = 0; i < Math.floor(len / 0.07); i++) g.add(box(0.11, 0.026, 0.11, MAT.trim, MBX + 0.06, y - len / 2 + 0.045 + i * 0.07, z - 0.07));
          g.add(box(0.018, len - 0.06, 0.012, MAT.shellMatte, MBX + 0.156, y, z - 0.155));
        }
        return g;
      }
      mbGroup.add(vrmBlock(1.62, 1.72, sockZ, false));
      mbGroup.add(vrmBlock(1.06, sockY + 0.04, sockZ - 1.05, true));

      // --- I/O-кожух с подсветкой ---
      mbGroup.add(rbox(0.2, 0.86, 0.3, 0.04, MAT.dark, MBX + 0.1, 1.32, -1.66, 0.02));
      mbGroup.add(box(0.02, 0.5, 0.035, MAT.trim, MBX + 0.203, 1.3, -1.56));
      const mbLogo = box(0.022, 0.34, 0.03, rgbMat(0.56), MBX + 0.212, 1.3, -1.5);
      mbGroup.add(mbLogo);
      addGlow(mbGroup, 0.56, MBX + 0.3, 1.3, -1.48, 0.95, 0.26);

      // --- Слоты памяти ---
      for (let i = 0; i < 4; i++) {
        const sz = 0.3 + i * 0.17;
        mbGroup.add(box(0.075, 1.02, 0.038, MAT.dark, MBX + 0.04, 0.95, sz));
        // защёлки по краям
        mbGroup.add(box(0.085, 0.06, 0.05, i % 2 === 0 ? MAT.trim : MAT.dark, MBX + 0.045, 1.48, sz));
        mbGroup.add(box(0.07, 0.05, 0.045, i % 2 === 0 ? MAT.trim : MAT.dark, MBX + 0.04, 0.44, sz));
      }
      mbGroup.add(box(0.012, 0.05, 0.72, MAT.shellMatte, MBX + 0.012, 1.52, 0.56));

      // --- Слоты PCIe ---
      const pcieY = 0.05;
      mbGroup.add(box(0.1, 0.075, 1.0, MAT.metal, MBX + 0.05, pcieY + 0.36, -1.0)); // армированный x16 (свободный)
      mbGroup.add(box(0.06, 0.03, 0.9, MAT.black, MBX + 0.1, pcieY + 0.36, -1.0));
      mbGroup.add(box(0.09, 0.065, 0.42, MAT.dark, MBX + 0.045, pcieY - 0.32, -1.28));
      mbGroup.add(box(0.09, 0.065, 0.42, MAT.dark, MBX + 0.045, pcieY - 0.62, -1.28));
      mbGroup.add(box(0.06, 0.06, 0.25, MAT.dark, MBX + 0.04, -0.98, 0.5)); // нижний x1

      // --- Чипсетный радиатор ---
      mbGroup.add(rbox(0.09, 0.56, 0.62, 0.05, MAT.dark, MBX + 0.055, -0.3, -1.12, 0.015));
      for (let i = 0; i < 5; i++) mbGroup.add(box(0.02, 0.48, 0.03, MAT.trim, MBX + 0.1, -0.3, -1.36 + i * 0.12));
      mbGroup.add(box(0.014, 0.1, 0.3, MAT.shellMatte, MBX + 0.118, -0.12, -1.12));

      // --- M.2 радиаторы ---
      [[-0.72, 0.72], [-0.9, 0.72]].forEach(([y, len], idx) => {
        mbGroup.add(rbox(0.04, 0.26, len, 0.03, MAT.shellMatte, MBX + 0.03, y, -0.18, 0.01));
        for (let i = 0; i < 7; i++) mbGroup.add(box(0.012, 0.2, 0.025, MAT.dark, MBX + 0.052, y, -0.18 - len / 2 + 0.1 + i * 0.085));
        const m2s = cyl(0.035, 0.035, 0.02, 12, MAT.metal, MBX + 0.058, y, 0.12);
        m2s.rotation.z = HALF_PI; mbGroup.add(m2s);
      });

      // --- Батарейка CMOS, конденсаторы, разъёмы ---
      const cmos = cyl(0.11, 0.11, 0.025, 24, MAT.metal, MBX + 0.03, -0.48, -0.55);
      cmos.rotation.z = HALF_PI; mbGroup.add(cmos);
      const cmosIn = cyl(0.08, 0.08, 0.03, 20, MAT.dark, MBX + 0.04, -0.48, -0.55);
      cmosIn.rotation.z = HALF_PI; mbGroup.add(cmosIn);
      [[-0.68], [-0.82], [-0.36]].forEach(([hy]) => {
        for (let i = 0; i < 3; i++) {
          const cap = cyl(0.032, 0.032, 0.11, 10, MAT.gold, MBX + 0.055, 0.36 - Math.abs(hy + 0.5) * 0, -0.98 + i * 0.085);
          cap.rotation.z = HALF_PI; mbGroup.add(cap);
        }
      });
      // 24-pin ATX (вертикальный, у переднего края)
      mbGroup.add(box(0.12, 0.62, 0.13, MAT.dark, MBX + 0.06, -0.28, 0.775));
      mbGroup.add(box(0.02, 0.56, 0.1, MAT.black, MBX + 0.125, -0.28, 0.775));
      // EPS 8-pin сверху
      mbGroup.add(box(0.12, 0.11, 0.46, MAT.dark, MBX + 0.06, 1.8, -1.22));
      // SATA-порты
      for (let i = 0; i < 3; i++) mbGroup.add(box(0.1, 0.1, 0.2, MAT.dark, MBX + 0.05, -0.86, 0.38 + i * 0.02 - 0.0));
      mbGroup.add(box(0.08, 0.3, 0.12, MAT.dark, MBX + 0.04, 0.68, 0.79));       // USB 3.0 header
      mbGroup.add(box(0.06, 0.14, 0.2, MAT.dark, MBX + 0.03, -0.72, 0.74));      // front panel
      mbGroup.add(box(0.05, 0.1, 0.16, MAT.dark, MBX + 0.025, 1.18, 0.78));      // ARGB header
      // вентиляторные разъёмы
      [[1.62, 0.2, 0], [1.7, 0.45, 0], [0.2, -0.86, 1]].forEach(([y, z, r]) => {
        const h = box(0.04, 0.12, 0.07, MAT.black, MBX + 0.025, y, z); mbGroup.add(h);
      });
      // Аудио-конденсаторы в углу
      for (let i = 0; i < 4; i++) {
        const cap = cyl(0.032, 0.032, 0.09, 10, MAT.gold, MBX + 0.05, 0.34 - (i % 2) * 0.1, -1.86 + Math.floor(i / 2) * 0.1);
        cap.rotation.z = HALF_PI; mbGroup.add(cap);
      }
      // RGB-полоска вдоль нижней кромки платы
      mbGroup.add(box(0.014, 0.03, 0.9, rgbMat(0.08), MBX + 0.02, -1.07, -0.2));
    })();

    /* ================= ОПЕРАТИВНАЯ ПАМЯТЬ ================= */
    const ramGroup = new THREE.Group();
    pc.add(ramGroup);
    (function buildRam() {
      const ramStripMat = rgbMat(0.78);
      [0.47, 0.81].forEach((rz, idx) => {
        const stick = new THREE.Group();
        stick.position.set(0, 0, rz);
        ramGroup.add(stick);
        // текстолит
        stick.add(box(0.56, 1.16, 0.03, MAT.pcbEdge, MBX + 0.43, 0.95, 0));
        // золотые контакты (видны над слотами)
        stick.add(box(0.52, 0.035, 0.034, MAT.gold, MBX + 0.43, 0.38, 0));
        // радиаторы с двух сторон
        [-1, 1].forEach(side => {
          const hx = MBX + 0.43 + side * 0.04;
          stick.add(rbox(0.05, 1.06, 0.075, 0.025, MAT.cooler, hx, 0.96, 0, 0.012));
          // рёбра
          for (let i = 0; i < 6; i++) stick.add(box(0.06, 0.04, 0.06, MAT.cooler, hx, 0.62 + i * 0.145, 0));
          // скошенные «плавники» сверху
          stick.add(box(0.052, 0.24, 0.03, MAT.trim, hx, 1.36, 0.045));
          stick.add(box(0.052, 0.24, 0.03, MAT.trim, hx, 1.36, -0.045));
        });
        // верхний RGB-диффузор
        stick.add(rbox(0.115, 0.085, 0.072, 0.03, ramStripMat, MBX + 0.43, 1.52, 0, 0.01));
        // логотип на боковине
        stick.add(plane(0.38, 0.06, mstd(0x2a3340, 0.5, 0.2)));
        const lg = stick.children[stick.children.length - 1];
        lg.rotation.y = HALF_PI; lg.position.set(MBX + 0.43 + 0.073, 0.98, 0);
        if (idx === 0) addGlow(ramGroup, 0.78, MBX + 0.6, 1.56, 0.64, 1.35, 0.34);
      });
    })();

    /* ================= ОХЛАЖДЕНИЕ ПРОЦЕССОРА ================= */
    const coolerGroup = new THREE.Group();
    pc.add(coolerGroup);
    (function buildCooler() {
      const cx = -0.5, cz = -0.55;
      // основание и крепление
      coolerGroup.add(rbox(0.16, 0.1, 0.66, 0.03, MAT.copper, -0.9, 0.86, cz, 0.012));
      coolerGroup.add(box(0.12, 0.05, 0.86, MAT.metal, -0.9, 0.8, cz));
      // стойки крепления
      [-0.36, 0.36].forEach(dz => {
        coolerGroup.add(box(0.1, 0.05, 0.1, MAT.dark, -0.9, 0.75, cz + dz));
        const sp = cyl(0.03, 0.03, 0.12, 10, MAT.metal, -0.94, 0.71, cz + dz);
        coolerGroup.add(sp);
      });
      // тепловые трубки (6 шт): поднимаются от основания сквозь рёбра
      [-0.27, -0.16, -0.05, 0.05, 0.16, 0.27].forEach(dz => {
        [-1, 1].forEach(side => {
          const px = cx + side * 0.21;
          const pipe = cyl(0.032, 0.032, 1.68, 10, MAT.metal, px, 0.9, cz + dz * 0.95);
          coolerGroup.add(pipe);
          // заглушка-запайка сверху
          coolerGroup.add(cyl(0.036, 0.036, 0.03, 10, MAT.metal, px, 1.75, cz + dz * 0.95));
        });
      });
      // стопка рёбер
      const FIN_N = 40, finH = 1.32, finW = 0.68, finD = 1.26, y0 = 0.22;
      for (let i = 0; i < FIN_N; i++) {
        const fy = y0 + i * ((finH - 0.06) / (FIN_N - 1));
        // крайние рёбра короче — профиль «башни»
        const w = finW - (i === 0 || i === FIN_N - 1 ? 0.06 : 0);
        coolerGroup.add(box(w, 0.022, finD, MAT.fin, cx, fy, cz));
      }
      // верхняя крышка с гравировкой
      coolerGroup.add(rbox(finW + 0.05, 0.055, finD + 0.04, 0.05, MAT.shellMatte, cx, 1.56, cz, 0.012));
      const capLine = box(0.03, 0.012, 0.9, rgbMat(0.52), cx + 0.1, 1.595, cz);
      coolerGroup.add(capLine);
      // вентилятор кулера + проволочные скобы
      const coolFan = makeFan({ radius: 0.37, axis: "x", frame: 0.92, thick: 0.12, hue: 0.52, frameMat: MAT.fanFrame, speed: 1.15, glow: 0.42 });
      coolFan.position.set(-0.06, 0.9, cz);
      coolerGroup.add(coolFan);
      [-0.3, 0.3].forEach(dz => {
        const clip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16, Math.PI * 1.2), MAT.metal);
        clip.position.set(-0.06, 0.9 + dz, cz + 0.44); clip.rotation.y = HALF_PI;
        coolerGroup.add(clip);
        coolerGroup.add(box(0.3, 0.018, 0.018, MAT.metal, -0.2, 0.9 + dz * 1.38, cz + 0.44));
      });
    })();

    /* ================= ВИДЕОКАРТА ================= */
    const gpuGroup = new THREE.Group();
    gpuGroup.position.set(0, 0, -0.25);
    pc.add(gpuGroup);
    let gpuStripMat;
    (function buildGpu() {
      const GX = 0.4, GY = 0.02;
      // печатная плата
      gpuGroup.add(box(0.045, 0.66, 2.2, MAT.pcbEdge, GX - 0.25, GY, 0));
      // бэкплейт с текстурой
      gpuGroup.add(box(0.03, 0.7, 2.26, MAT.gpuDark, GX - 0.285, GY, 0));
      const back = plane(2.2, 0.66, GPU_BACK_MAT);
      back.rotation.y = -HALF_PI; back.position.set(GX - 0.302, GY, 0);
      gpuGroup.add(back);
      // радиатор: текстура рёбер сверху и снизу
      const finTex = canvasTex(64, 256, (ctx, w, h) => {
        ctx.fillStyle = "#4a535e"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#1c2128"; for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      }, { repeat: [1, 1] });
      const finMat = mstd(0xffffff, 0.35, 0.75, { map: finTex });
      const topFins = plane(0.44, 2.06, finMat);
      topFins.rotation.x = -HALF_PI; topFins.position.set(GX - 0.04, GY + 0.35, 0); gpuGroup.add(topFins);
      const botFins = plane(0.44, 2.06, finMat);
      botFins.rotation.x = HALF_PI; botFins.position.set(GX - 0.04, GY - 0.35, 0); gpuGroup.add(botFins);
      // тепловые трубки по краям
      [-0.12, 0.08].forEach(dx => {
        [0.37, -0.37].forEach(dy => {
          const hp = cyl(0.024, 0.024, 2.06, 8, MAT.metal, GX + dx, GY + dy, 0);
          hp.rotation.x = HALF_PI; gpuGroup.add(hp);
        });
      });
      // кожух
      gpuGroup.add(rbox(0.14, 0.68, 2.32, 0.07, MAT.gpuShroud, GX + 0.2, GY, 0, 0.03));
      gpuGroup.add(box(0.05, 0.6, 2.2, MAT.gpuDark, GX + 0.115, GY, 0));
      // декоративные вставки-шевроны и торцевые накладки
      [-0.36, 0.36].forEach(dz => {
        const chev = box(0.03, 0.07, 0.52, MAT.gpuDark, GX + 0.275, GY + 0.27, dz);
        gpuGroup.add(chev);
        const chev2 = box(0.03, 0.07, 0.52, MAT.gpuDark, GX + 0.275, GY - 0.27, dz);
        gpuGroup.add(chev2);
      });
      gpuGroup.add(rbox(0.17, 0.7, 0.1, 0.035, MAT.trim, GX + 0.2, GY, -1.16, 0.018));
      gpuGroup.add(rbox(0.17, 0.7, 0.1, 0.035, MAT.trim, GX + 0.2, GY, 1.16, 0.018));
      // 3 вентилятора + окантовка
      for (let i = 0; i < 3; i++) {
        const fz = -0.73 + i * 0.73;
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.247, 0.022, 8, 40), MAT.gpuShroud);
        bezel.rotation.y = HALF_PI; bezel.position.set(GX + 0.262, GY, fz);
        gpuGroup.add(bezel);
        const f = makeFan({ radius: 0.205, axis: "x", frame: 0, thick: 0.085, hue: 0.02 + i * 0.015, speed: 1.5, glow: 0.3 });
        f.position.set(GX + 0.285, GY, fz);
        gpuGroup.add(f);
      }
      // RGB-полоса по нижней кромке кожуха
      gpuStripMat = rgbMat(0.02);
      gpuGroup.add(box(0.028, 0.045, 2.0, gpuStripMat, GX + 0.275, GY - 0.31, 0));
      gpuGroup.add(box(0.022, 0.026, 2.0, rgbMat(0.1), GX + 0.272, GY + 0.325, 0));
      addGlow(gpuGroup, 0.02, GX + 0.42, GY, 0, 2.7, 0.3);
      // надпись на верхнем ребре кожуха
      const labelStrip = plane(1.44, 0.12, gpuLabelMat);
      labelStrip.rotation.x = -HALF_PI; labelStrip.rotation.z = HALF_PI;
      labelStrip.position.set(GX + 0.2, GY + 0.352, 0);
      gpuGroup.add(labelStrip);
      // разъём питания 12V-2x6 сверху
      gpuGroup.add(box(0.14, 0.05, 0.2, MAT.black, GX + 0.2, GY + 0.365, 0.62));
      gpuGroup.add(box(0.1, 0.06, 0.15, MAT.dark, GX + 0.2, GY + 0.4, 0.62));
      // PCI-планка сDisplayPort/HDMI (сзади)
      gpuGroup.add(box(0.6, 0.72, 0.035, MAT.metal, GX + 0.02, GY, -1.2));
      gpuGroup.add(box(0.08, 0.72, 0.05, MAT.metal, GX + 0.36, GY, -1.2));
      [[0.2, 0.12], [0.28, 0.12], [0.36, 0.1]].forEach(([dx, dh]) => {
        gpuGroup.add(box(0.065, dh * 0.55, 0.05, MAT.black, GX + dx - 0.12, GY - 0.12, -1.205));
        gpuGroup.add(box(0.08, dh * 0.76, 0.02, MAT.steel, GX + dx - 0.12, GY - 0.12, -1.182));
      });
      for (let i = 0; i < 5; i++) gpuGroup.add(box(0.02, 0.2, 0.04, MAT.black, GX - 0.18 + i * 0.05, GY + 0.14, -1.2));
    })();

    /* ================= БЛОК ПИТАНИЯ ================= */
    const psuGroup = new THREE.Group();
    pc.add(psuGroup);
    (function buildPsu() {
      const PX = 0.43, PY = -1.94, PZ = -0.86, PW = 0.8, PH = 0.66, PD = 1.58;
      // корпус БП
      psuGroup.add(rbox(PW, PH, PD, 0.05, MAT.psu, PX, PY, PZ, 0.018));
      // нижние резиновые ножки
      [[-0.3, -0.6], [0.3, -0.6], [-0.3, 0.6], [0.3, 0.6]].forEach(([dx, dz]) => {
        psuGroup.add(box(0.16, 0.03, 0.1, MAT.rubber, PX + dx, PY - PH / 2 - 0.015, PZ + dz));
      });
      const faceX = PX + PW / 2 + 0.001;
      // вентилятор БП + решётка
      const psuFan = makeFan({ radius: 0.21, axis: "x", frame: 0, thick: 0.085, hue: 0.58, dir: -1, speed: 0.9, glow: 0.22 });
      psuFan.position.set(faceX - 0.03, PY - 0.02, PZ - 0.32);
      psuGroup.add(psuFan);
      // обод вентилятора
      psuGroup.add(box(PW * 0.7, PH * 0.86, 0.02, MAT.dark, faceX + 0.005, PY, PZ - 0.3));
      // решётка из радиальных и кольцевых прутьев
      [0.07, 0.135, 0.2].forEach(r => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 30), MAT.steel);
        ring.rotation.y = HALF_PI; ring.position.set(faceX + 0.03, PY - 0.02, PZ - 0.32);
        psuGroup.add(ring);
      });
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 4;
        const bar = box(0.016, 0.44, 0.025, MAT.steel, faceX + 0.035, PY - 0.02, PZ - 0.32);
        bar.rotation.x = a; psuGroup.add(bar);
      }
      // наклейка-характеристика
      const label = plane(0.36, 0.36, PSU_LABEL_MAT);
      label.rotation.y = HALF_PI; label.position.set(faceX + 0.008, PY - 0.05, PZ + 0.36);
      psuGroup.add(label);
      // RGB-акцент на боку БП
      psuGroup.add(box(0.018, 0.03, 1.28, rgbMat(0.58), faceX + 0.012, PY + PH / 2 - 0.075, PZ));
      addGlow(psuGroup, 0.58, faceX + 0.22, PY + 0.05, PZ, 1.5, 0.26);
      // модульная панель спереди (+Z): ряд разъёмов
      const modZ = PZ + PD / 2 + 0.004;
      psuGroup.add(box(0.68, 0.52, 0.012, MAT.dark, PX, PY, modZ));
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        const sx = PX - 0.24 + c * 0.16, sy = PY + 0.12 - r * 0.22;
        psuGroup.add(box(0.1, 0.09, 0.03, (r === 0 && (c === 1 || c === 2)) || (r === 1 && c === 1) ? MAT.steel : MAT.black, sx, sy, modZ + 0.012));
      }
      // задняя панель: сетка и разъём
      const rearPsu = plane(0.56, 0.42, mstd(0x161b22, 0.6, 0.4, { alphaMap: GRILLE_ALPHA, alphaTest: 0.45, side: THREE.DoubleSide }));
      rearPsu.position.set(PX, PY, PZ - PD / 2 - 0.004); rearPsu.rotation.y = Math.PI;
      psuGroup.add(rearPsu);
    })();

    /* ================= SSD ================= */
    const ssdGroup = new THREE.Group();
    pc.add(ssdGroup);
    (function buildSsd() {
      const sx = 0.1, sy = SH + 0.045, sz = 0.52;
      ssdGroup.add(rbox(0.66, 0.07, 0.44, 0.04, MAT.ssd, sx, sy, sz, 0.012));
      const lbl = plane(0.52, 0.32, SSD_LABEL_MAT);
      lbl.rotation.x = -HALF_PI; lbl.position.set(sx - 0.02, sy + 0.037, sz);
      ssdGroup.add(lbl);
      // RGB-полоска на торце
      ssdGroup.add(box(0.62, 0.025, 0.02, rgbMat(0.36), sx, sy + 0.01, sz - 0.225));
      addGlow(ssdGroup, 0.36, sx, sy + 0.1, sz - 0.26, 0.9, 0.26);
      // SATA-кабели
      ssdGroup.add(box(0.09, 0.05, 0.05, MAT.dark, sx - 0.28, sy, sz + 0.235));
      ssdGroup.add(box(0.09, 0.05, 0.05, MAT.dark, sx - 0.16, sy, sz + 0.235));
    })();

    /* ================= КАБЕЛИ ================= */
    (function buildCables() {
      const sleeveTex = canvasTex(32, 32, (ctx, w, h) => {
        ctx.fillStyle = "#9aa0a8"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(0,0,0,0.38)"; ctx.lineWidth = 2;
        for (let i = -32; i < 32; i += 6) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 32, 32); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(i + 32, 0); ctx.lineTo(i, 32); ctx.stroke();
        }
      }, { srgb: false, repeat: [16, 1] });
      const sleeve = mstd(0xffffff, 0.85, 0.02, { map: sleeveTex });
      const cableMats = [];
      function cable(points, radius, mat, seg) {
        const m = tube(points, radius, mat, seg || 44);
        pc.add(m); cableMats.push(m);
        return m;
      }
      const addCableSet = (matFn, extra) => { extra.push(matFn); };

      // 24-pin ATX: от модульной панели БП к разъёму на плате
      cable([[0.27, -1.64, -0.06], [0.2, -1.44, 0.02], [-0.08, -1.3, 0.06], [-0.3, -1.16, 0.12], [-0.46, -0.9, 0.36], [-0.64, -0.56, 0.66], [-0.86, -0.3, 0.8]], 0.062, MAT.cable);
      pc.add(box(0.16, 0.64, 0.15, MAT.dark, -0.9, -0.28, 0.775)); // колодка 24-pin
      // EPS 8-pin: вдоль верхней кромки
      cable([[0.59, -1.64, -0.08], [0.72, -1.2, -0.5], [0.5, 0.6, -1.9], [0.0, 2.1, -1.72], [-0.62, 2.1, -1.36], [-0.86, 1.9, -1.24]], 0.05, MAT.cable);
      pc.add(box(0.16, 0.14, 0.46, MAT.dark, -0.9, 1.82, -1.22));
      // 12V-2x6 к видеокарте
      cable([[0.435, -1.64, -0.08], [0.93, -1.36, -0.1], [1.0, -0.9, 0.5], [0.78, -0.1, 1.25], [0.62, 0.36, 1.05], [0.6, 0.42, 0.58]], 0.042, MAT.cable);
      // SATA-питание SSD
      cable([[0.7, -1.66, -0.08], [0.86, -1.36, 0.4], [0.55, -1.44, 0.8], [-0.02, -1.42, 0.78]], 0.03, MAT.cable);
      // Кабели передней панели (тонкие, тёмные)
      cable([[-0.72, 2.28, 1.86], [-0.86, 2.1, 1.2], [-0.9, 1.4, 0.6], [-0.9, 0.5, 0.9], [-0.92, -0.62, 0.84]], 0.022, MAT.cableAlt);
      cable([[-0.25, 2.3, 1.88], [-0.3, 2.08, 0.9], [-0.42, 1.2, 1.2], [-0.76, 0.78, 0.86]], 0.02, MAT.cableAlt);
      // Кабели вентиляторов к хабу
      cable([[-0.14, 1.83, 1.86], [-0.3, 2.12, 1.3], [-0.78, 2.12, 0.55], [-0.88, 1.64, 0.22]], 0.014, MAT.cableAlt, 28);
      cable([[0.42, 1.44, -1.86], [0.3, 1.86, -1.6], [-0.3, 1.96, -1.3], [-0.84, 1.7, -0.9]], 0.012, MAT.cableAlt, 24);
      // Кабель кулера CPU
      cable([[-0.02, 1.28, -0.55], [-0.06, 1.62, -0.15], [-0.35, 1.76, 0.05], [-0.84, 1.62, 0.2]], 0.014, MAT.cableAlt, 28);
      // PCIe-райзер от видеокарты к слоту (виден внизу)
      cable([[0.16, -0.3, -0.9], [0.04, -0.86, -0.74], [-0.42, -1.2, -0.7], [-0.86, -1.12, -0.86], [-0.94, -0.4, -0.85]], 0.034, MAT.cableAlt);
    })();

    /* ---------- Подиум и тень ---------- */
    const podiumTex = canvasTex(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(60,68,78,0.55)"); g.addColorStop(0.62, "rgba(34,40,48,0.4)"); g.addColorStop(0.9, "rgba(14,17,21,0.28)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
    const podium = new THREE.Mesh(new THREE.CircleGeometry(3.5, 64), new THREE.MeshBasicMaterial({ map: podiumTex, transparent: true, depthWrite: false }));
    podium.rotation.x = -HALF_PI;
    podium.position.y = -HH - 0.185;
    scene.add(podium);
    const podiumRing = new THREE.Mesh(new THREE.RingGeometry(2.72, 2.76, 80), new THREE.MeshBasicMaterial({ color: srgb(0x9aa3ad), transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    podiumRing.rotation.x = -HALF_PI;
    podiumRing.position.y = -HH - 0.18;
    scene.add(podiumRing);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.7, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }));
    shadow.rotation.x = -HALF_PI;
    shadow.position.set(0.05, -HH - 0.165, 0.05);
    shadow.scale.set(0.95, 1.15, 1);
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
      view.zoom = clamp(view.zoom + d * 0.07, 0.56, 1.42);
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
        r.mat.emissive.setHSL(hue, 1.0, 0.5).convertSRGBToLinear();
        r.mat.emissiveIntensity = pl * 1.35;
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
      view.spin += dt * (0.45 + pl * 8.5);
      for (let i = 0; i < fans.length; i++) {
        const f = fans[i];
        f.rotor.rotation.z = view.spin * f.dir * f.speed;
      }
      // лёгкое покачивание корпуса при включении
      pc.position.y = Math.sin(t * 1.3) * 0.015 * pl;
      renderer.render(scene, camera);
    }

    const api = {
      setTheme(color) {
        const p = PAL[color] || PAL.white;
        const set = (mat, hex) => mat.color.setHex(hex).convertSRGBToLinear();
        ["shell", "shellMatte", "interior", "trim", "cooler", "fin", "gpuShroud", "gpuDark", "psu", "ssd", "fanFrame", "blade", "cable", "cableAlt"].forEach(key => set(MAT[key], p[key]));
        set(glassSideMat, color === "white" ? 0xd8dde3 : 0xaab1b9);
        glassSideMat.opacity = color === "white" ? 0.1 : 0.14;
        set(MESH_MAT, color === "white" ? 0xe9edf2 : 0x161b21);
        set(BADGE_MAT, color === "white" ? 0x2a3038 : 0xc9d2dc);
        gpuLabelColor = color === "white" ? 0x2a3340 : 0xc9d2dc;
        drawGpuLabel();
        stage.classList.toggle("pc3d--white", color === "white");
        stage.classList.toggle("pc3d--black", color !== "white");
        lightScale = color === "white" ? 0.5 : 1;
        glowScale = color === "white" ? 0.74 : 1;
      },
      setLabel(partId) {
        const part = DC.partById[partId];
        const nm = part ? part.name : "";
        const m = nm.match(/(RTX|RX)\s*([A-Z0-9]+(?:\s*(?:Ti|SUPER|XT|XTX))?)/i);
        gpuLabelText = m ? (m[1].toUpperCase() === "RTX" ? "GEFORCE RTX " : "RADEON RX ") + m[2].toUpperCase() : "DARKCODE GRAPHICS";
        drawGpuLabel();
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
      if (window.console && console.error) console.error("3D init failed:", err);
    }
    if (V) {
      V.setTheme(rState.color);
      V.setLabel(READY[rState.idx].build.gpu);
      V.setPower(false);
    }
  }

  window.DarkReady = { state: rState, setReady, getViewer: () => V };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
