/* ============ DarkCodePC — логика сайта ============ */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const CATS = window.CATEGORIES || [];
  const PARTS = window.PARTS || [];
  const GAMES = window.GAMES || [];
  const RESOLUTIONS = window.RESOLUTIONS || [{ id: "1080p", label: "1080p", sub: "Full HD" }];
  const STEPS = window.BUILD_STEPS || [];
  const CABLES = window.CABLES || [];
  const CARE = window.CARE_TIPS || [];
  const FAQS = window.FAQS || [];
  const COLORS = window.COLORS || { black: "Чёрный", white: "Белый" };
  const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
  const partById = Object.fromEntries(PARTS.map(p => [p.id, p]));
  const gameById = Object.fromEntries(GAMES.map(g => [g.id, g]));

  const BASE_POWER = 50; // вентиляторы корпуса, периферия и прочее
  const STORAGE_KEY = "darkcodepc-build-v3";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const DEMO_BUILD = {
    cpu: "cpu-9800x3d", mb: "mb-b650m-ice", ram: "ram-lancer-w", gpu: "gpu-5070ti",
    storage: "ssd-legend970-w", psu: "psu-c750w", cooler: "cool-pa120-w", "case": "case-ch510-w"
  };

  const PLACEHOLDERS = {
    cpu: "Например: Ryzen 7 9800X3D или Core i5-14600KF",
    gpu: "Например: RTX 5070 Ti или RX 9070 XT",
    ram: "Например: DDR5 32 ГБ или Trident Z5",
    mb: "Например: B650M AORUS или X870-A",
    storage: "Например: Samsung 990 PRO 2 ТБ",
    psu: "Например: 750 Вт или Corsair RM850e",
    cooler: "Например: Peerless Assassin или Liquid Freezer",
    "case": "Например: Lancool 216 или O11 Vision"
  };

  function loadState() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (e) { stored = null; }
    if (!stored) return { build: { ...DEMO_BUILD }, custom: {}, mode: "manual" };
    const build = {}, custom = {};
    Object.keys(stored.build || {}).forEach(cat => {
      const p = partById[stored.build[cat]];
      if (p && p.cat === cat) build[cat] = p.id;
    });
    Object.keys(stored.custom || {}).forEach(cat => {
      const v = stored.custom[cat];
      if (catById[cat] && typeof v === "string" && v.trim()) custom[cat] = v.trim().slice(0, 90);
    });
    return { build, custom, mode: stored.mode === "catalog" ? "catalog" : "manual" };
  }
  const initial = loadState();

  const state = {
    filter: "all",
    color: "all",
    build: initial.build,
    custom: initial.custom,
    buildMode: initial.mode,
    game: "cyberpunk",
    res: "1080p",
    step: 0
  };

  function saveBuild() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ build: state.build, custom: state.custom, mode: state.buildMode }));
    } catch (e) { /* ignore */ }
  }

  const icon = (name, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#ic-${name}"/></svg>`;
  const catIcon = cat => icon(cat.icon.replace("ic-", ""));
  const fmt = n => new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const selected = cat => partById[state.build[cat]];

  /* ---------- Фотографии комплектующих ---------- */
  function partImage(p) {
    if (!p) return "img/cpu.jpg";
    switch (p.cat) {
      case "gpu": return `img/gpu-${p.color === "white" ? "white" : "black"}.jpg`;
      case "case": return `img/case-${p.color === "white" ? "white" : "black"}.jpg`;
      case "cpu": return "img/cpu.jpg";
      case "ram": return "img/ram.jpg";
      case "mb": return "img/mb.jpg";
      case "storage": return "img/ssd.jpg";
      case "psu": return "img/psu.jpg";
      case "cooler": return "img/cooler.png";
      default: return "img/cpu.jpg";
    }
  }

  /* ---------- Уведомления ---------- */
  let toastTimer = null;
  function toast(msg, warn = false) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("toast--warn", warn);
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 2600);
  }

  /* ---------- Анимация чисел ---------- */
  function animateNumber(el, from, to, dur = 550, suffix = "") {
    if (!el) return;
    if (reduceMotion) { el.textContent = to + suffix; return; }
    if (el._raf) cancelAnimationFrame(el._raf);
    const start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * eased) + suffix;
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  /* ============ КАТАЛОГ ============ */
  function renderFilters() {
    const all = [{ id: "all", name: "Все", icon: "ic-bolt" }, ...CATS];
    $("#filters").innerHTML = all.map(c => {
      const count = c.id === "all" ? PARTS.length : PARTS.filter(p => p.cat === c.id).length;
      return `<button class="filter${state.filter === c.id ? " is-active" : ""}" data-filter="${c.id}" role="tab" aria-selected="${state.filter === c.id}">
        ${icon(c.icon.replace("ic-", ""))}<span>${esc(c.name)}</span><span class="filter__count">${count}</span>
      </button>`;
    }).join("");

    const colors = [
      { id: "all", name: "Все цвета" },
      { id: "black", name: "Чёрные" },
      { id: "white", name: "Белые" }
    ];
    $("#color-filters").innerHTML = colors.map(c => {
      const count = c.id === "all" ? PARTS.length : PARTS.filter(p => p.color === c.id).length;
      return `<button class="filter filter--color${state.color === c.id ? " is-active" : ""}" data-color="${c.id}" role="tab" aria-selected="${state.color === c.id}">
        <span class="swatch-dot swatch-dot--${c.id}"></span><span>${c.name}</span><span class="filter__count">${count}</span>
      </button>`;
    }).join("");
  }

  function renderCards() {
    const list = PARTS.filter(p =>
      (state.filter === "all" || p.cat === state.filter) &&
      (state.color === "all" || p.color === state.color)
    );
    const wrap = $("#cards");
    if (!list.length) {
      wrap.innerHTML = `<p class="cards__empty">Ничего не найдено — попробуй другую категорию или цвет.</p>`;
      return;
    }
    wrap.innerHTML = list.map((p, i) => {
      const cat = catById[p.cat];
      const added = state.build[p.cat] === p.id;
      const colorChip = p.color ? `<span class="spec spec--color"><span class="swatch-dot swatch-dot--${p.color}"></span>${COLORS[p.color]}</span>` : "";
      return `<article class="card" data-id="${p.id}" style="animation-delay:${Math.min(i * 22, 260)}ms">
        <div class="card__media" style="--img:url('../${partImage(p)}')">
          <img src="${partImage(p)}" alt="${esc(p.name)}" loading="lazy" draggable="false">
          <span class="card__cat">${catIcon(cat)}${esc(cat.name)}</span>
          ${p.color ? `<span class="card__color" title="Цвет: ${COLORS[p.color]}"><span class="swatch-dot swatch-dot--${p.color}"></span>${COLORS[p.color]}</span>` : ""}
        </div>
        <div class="card__body">
          <h3 class="card__title">${esc(p.name)}</h3>
          <p class="card__desc">${esc(p.desc)}</p>
          <div class="card__specs">${colorChip}${p.chips.map(c => `<span class="spec">${esc(c)}</span>`).join("")}</div>
          <div class="card__foot">
            <div class="card__price">${fmt(p.price)}<small>цена ориент.</small></div>
            <div class="card__btns">
              <button class="icon-btn" data-action="details" data-id="${p.id}" aria-label="Подробнее о ${esc(p.name)}" title="Подробнее">${icon("info")}</button>
              <button class="icon-btn icon-btn--add${added ? " is-added" : ""}" data-action="add" data-id="${p.id}" aria-label="${added ? "Убрать из сборки" : "Добавить в сборку"}: ${esc(p.name)}" title="${added ? "В сборке — нажми, чтобы убрать" : "Добавить в сборку"}">${icon(added ? "check" : "plus")}</button>
            </div>
          </div>
        </div>
      </article>`;
    }).join("");
  }

  /* ============ МОДАЛЬНОЕ ОКНО ============ */
  let lastFocused = null;
  function openModal(part) {
    const cat = catById[part.cat];
    const added = state.build[part.cat] === part.id;
    const rows = Object.entries(part.specs || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
    const colorRow = part.color ? `<tr><td>Цвет</td><td>${COLORS[part.color]}</td></tr>` : "";
    $("#modal-body").innerHTML = `
      <div class="modal__media" style="--img:url('../${partImage(part)}')">
        <img src="${partImage(part)}" alt="${esc(part.name)}" draggable="false">
        <span class="modal__cat">${catIcon(cat)}${esc(cat.name)}</span>
      </div>
      <div class="modal__head">
        <div>
          <h3 class="modal__title" id="modal-title">${esc(part.name)}</h3>
        </div>
      </div>
      <p class="modal__desc">${esc(part.desc)}</p>
      <table class="modal__table"><tbody>${colorRow}${rows}</tbody></table>
      <div class="modal__tip">${icon("bolt")}<span><strong>Совет:</strong> ${esc(part.tip)}</span></div>
      <div class="modal__foot">
        <span class="modal__price">${fmt(part.price)}</span>
        <button class="btn ${added ? "btn--added" : "btn--primary"}" data-action="modal-add" data-id="${part.id}">
          ${icon(added ? "check" : "plus")}${added ? "Уже в сборке — убрать" : "Добавить в сборку"}
        </button>
      </div>`;
    const modal = $("#modal");
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    lastFocused = document.activeElement;
    $(".modal__close", modal).focus();
  }
  function closeModal() {
    const modal = $("#modal");
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  /* ============ КОНФИГУРАТОР ============ */
  function addPart(id) {
    const part = partById[id];
    if (!part) return;
    if (state.build[part.cat] === id) {
      delete state.build[part.cat];
      toast(`«${part.name}» убрано из сборки`);
    } else {
      state.build[part.cat] = id;
      delete state.custom[part.cat];
      toast(`«${part.name}» добавлено в сборку`);
    }
    saveBuild();
    sync();
    if ($("#modal").classList.contains("is-open")) openModal(part);
  }
  function removePart(cat) {
    const part = selected(cat);
    const hadCustom = state.custom[cat];
    delete state.build[cat];
    delete state.custom[cat];
    saveBuild();
    if (part) toast(`«${part.name}» убрано из сборки`);
    else if (hadCustom) toast(`«${hadCustom}» убрано из сборки`);
    sync();
  }

  /* --- Поиск по каталогу для ручного ввода --- */
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, "е"); }
  function matchParts(cat, query) {
    const q = norm(query).trim();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const compactQ = q.replace(/[\s\-]+/g, "");
    return PARTS.filter(p => p.cat === cat).map(p => {
      const hay = norm(p.name + " " + p.id);
      const compactHay = hay.replace(/[\s\-]+/g, "");
      const ok = tokens.every(t => hay.includes(t)) || compactHay.includes(compactQ);
      if (!ok) return null;
      const rank = hay.indexOf(tokens[0]);
      return { p, rank, len: p.name.length };
    }).filter(Boolean)
      .sort((a, b) => a.rank - b.rank || a.p.name.indexOf(" ") - b.p.name.indexOf(" ") || a.len - b.len)
      .slice(0, 6)
      .map(x => x.p);
  }

  function commitManual(cat, value, forcedPart = null) {
    if (!catById[cat]) return;
    const text = String(value || "").trim();
    const match = forcedPart || (text ? matchParts(cat, text)[0] : null);
    if (!text) {
      delete state.build[cat];
      delete state.custom[cat];
    } else if (match) {
      state.build[cat] = match.id;
      delete state.custom[cat];
      if (!forcedPart && match.name !== text) toast(`Найдено в каталоге: ${match.name}`);
    } else {
      delete state.build[cat];
      state.custom[cat] = text.slice(0, 90);
    }
    saveBuild();

    // В ручном режиме обновляем только изменившийся слот,
    // чтобы не сбрасывать фокус в других полях ввода.
    if (state.buildMode === "manual") {
      const active = document.activeElement;
      const wasInside = !!(active && active.dataset && active.dataset.manual === cat);
      const res = calc();
      const el = $(`#builder-slots .mslot[data-slot="${cat}"]`);
      if (el) el.outerHTML = renderManualSlot(catById[cat], res);
      if (wasInside) {
        const inp = document.getElementById("m-" + cat);
        if (inp) {
          inp.focus({ preventScroll: true });
          const end = inp.value.length;
          try { inp.setSelectionRange(end, end); } catch (e) { /* ignore */ }
        }
      }
      renderSummary(res);
      renderCards();
      renderGames();
      updateTerminal();
    } else {
      sync();
    }
  }

  function suggestHtml(cat, query) {
    const list = matchParts(cat, query);
    if (!query.trim()) return "";
    if (!list.length) {
      return `<div class="suggest suggest--empty">В каталоге ничего не нашлось. Оставь как есть — позиция сохранится как «вручную».</div>`;
    }
    return list.map(p => `<button type="button" class="suggest" data-suggest-part="${p.id}">
      <img src="${partImage(p)}" alt="" draggable="false">
      <span><b>${esc(p.name)}</b><small>${fmt(p.price)} · ${esc((p.chips || []).slice(0, 2).join(" · "))}</small></span>
    </button>`).join("");
  }

  function calc() {
    const sel = CATS.map(c => selected(c.id)).filter(Boolean);
    const selIds = new Set(sel.map(p => p.id));
    const customCats = CATS.filter(c => state.custom[c.id] && !selIds.has(state.build[c.id])).map(c => c.id);
    const customNames = customCats.map(cat => state.custom[cat]).filter(Boolean);
    const total = sel.reduce((s, p) => s + p.price, 0);
    const chosen = sel.length + customCats.length;
    const power = sel.reduce((s, p) => s + (p.power || 0), 0) + (chosen ? BASE_POWER : 0);
    const cpu = selected("cpu"), mb = selected("mb"), ram = selected("ram"), psu = selected("psu"), cooler = selected("cooler");
    const checks = [];
    const badCats = new Set();

    if (!chosen) checks.push({ type: "hint", text: "Впиши названия комплектующих или выбери их из каталога — здесь появятся проверки совместимости." });
    if (cpu && mb) {
      if (cpu.socket === mb.socket) checks.push({ type: "ok", text: `Сокет ${cpu.socket}: процессор и материнская плата совместимы.` });
      else { checks.push({ type: "bad", text: `Процессор (${cpu.socket}) не подходит к плате (${mb.socket}).` }); badCats.add("cpu"); badCats.add("mb"); }
    }
    if (ram && mb) {
      if (ram.ramType === mb.ramType) checks.push({ type: "ok", text: `Память ${ram.ramType} подходит к материнской плате.` });
      else { checks.push({ type: "bad", text: `Память ${ram.ramType} не подойдёт к плате с ${mb.ramType}.` }); badCats.add("ram"); badCats.add("mb"); }
    }
    if (cooler && cpu) {
      if (cooler.tdpMax >= cpu.power) checks.push({ type: "ok", text: `Кулер справится с процессором (${cpu.power} Вт из ${cooler.tdpMax} Вт).` });
      else { checks.push({ type: "warn", text: `Кулер рассчитан на ${cooler.tdpMax} Вт, а процессор — ${cpu.power} Вт. Возможен перегрев.` }); badCats.add("cooler"); }
    }
    if (psu) {
      const need = Math.ceil((power * 1.3) / 50) * 50;
      if (psu.watt >= need) checks.push({ type: "ok", text: `Блока питания ${psu.watt} Вт хватает с запасом (нужно от ${need} Вт).` });
      else if (psu.watt >= power) { checks.push({ type: "warn", text: `БП ${psu.watt} Вт работает впритык: запас меньше 30%. Желательно от ${need} Вт.` }); badCats.add("psu"); }
      else { checks.push({ type: "bad", text: `БП ${psu.watt} Вт не хватит: системе нужно минимум ${Math.ceil(power / 50) * 50} Вт.` }); badCats.add("psu"); }
    }
    if (chosen && !psu) checks.push({ type: "hint", text: `Ориентировочное потребление — ${power} Вт. Подбери блок питания.` });
    if (customCats.length) {
      checks.push({ type: "hint", text: `Вручную (${customCats.map(c => catById[c].name.toLowerCase()).join(", ")}) — проверка совместимости для этих позиций недоступна.` });
    }
    if (chosen && chosen < CATS.length && !checks.some(c => c.type === "bad") && !checks.some(c => c.type === "warn")) {
      checks.push({ type: "hint", text: `Осталось выбрать категорий: ${CATS.length - chosen}.` });
    }
    if (chosen === CATS.length && !customCats.length && checks.every(c => c.type === "ok")) {
      checks.push({ type: "ok", text: "Сборка полностью совместима — можно собирать!" });
    }
    return { sel, total, power, psu, checks, badCats, customCats, customNames, chosen };
  }

  function renderManualSlot(c, res) {
    const p = selected(c.id);
    const custom = p ? null : state.custom[c.id];
    const bad = p && res.badCats.has(c.id);
    const value = p ? p.name : (custom || "");
    return `<div class="mslot${p ? " is-filled" : ""}${custom ? " is-custom" : ""}${bad ? " is-incompatible" : ""}" data-slot="${c.id}">
        <div class="mslot__icon">${catIcon(c)}</div>
        <div class="mslot__main">
          <label class="slot__label" for="m-${c.id}">${esc(c.name)}</label>
          <div class="mslot__field">
            <input id="m-${c.id}" class="mslot__input" type="text" data-manual="${c.id}" value="${esc(value)}" placeholder="${esc(PLACEHOLDERS[c.id] || "Впиши название…")}" autocomplete="off" spellcheck="false" aria-label="${esc(c.name)} — впиши название">
            ${p ? `<span class="mslot__price">${fmt(p.price)}</span>` : custom ? `<span class="mslot__tag">вручную</span>` : ""}
            ${p || custom ? `<button class="slot__remove" data-remove="${c.id}" aria-label="Убрать ${esc(c.name)} из сборки" title="Убрать">${icon("close")}</button>` : ""}
          </div>
          <div class="mslot__suggest" data-suggest="${c.id}"></div>
          <div class="mslot__hint">${p
            ? `<span class="mslot__found">${icon("check")}Найдено в каталоге</span>`
            : custom ? `Нет в каталоге — позиция сохранена как «вручную», проверка для неё недоступна`
            : "Начни вводить название — покажем подходящие варианты из каталога"}</div>
        </div>
      </div>`;
  }
  function renderManualSlots(res) {
    return CATS.map(c => renderManualSlot(c, res)).join("");
  }

  function renderCatalogSlot(c, res) {
    const p = selected(c.id);
    const custom = p ? null : state.custom[c.id];
    const bad = p && res.badCats.has(c.id);
    return `<div class="slot${p || custom ? " is-filled" : ""}${custom ? " is-custom" : ""}${bad ? " is-incompatible" : ""}" data-slot="${c.id}"${p || custom ? "" : ' role="button" tabindex="0"'}>
        ${p ? `<span class="slot__thumb"><img src="${partImage(p)}" alt="" draggable="false"></span>` : `<div class="slot__icon">${catIcon(c)}</div>`}
        <div class="slot__info">
          <div class="slot__label">${esc(c.name)}</div>
          <div class="slot__name">${p ? esc(p.name) : custom ? esc(custom) + ' <span class="mslot__tag">вручную</span>' : "Не выбрано — нажми, чтобы выбрать"}</div>
        </div>
        ${p ? `<span class="slot__price">${fmt(p.price)}</span>` : ""}
        ${p || custom ? `<button class="slot__remove" data-remove="${c.id}" aria-label="Убрать ${esc(c.name)} из сборки" title="Убрать">${icon("close")}</button>` : ""}
      </div>`;
  }
  function renderCatalogSlots(res) {
    return CATS.map(c => renderCatalogSlot(c, res)).join("");
  }

  function renderSummary(res) {
    $("#builder-total").textContent = fmt(res.total);
    $("#builder-power").textContent = res.power + " Вт";
    const need = Math.max(1, Math.ceil((res.power * 1.3) / 50) * 50);
    const meter = $("#meter-fill");
    const psuWatt = res.psu ? res.psu.watt : 0;
    const ratio = psuWatt ? res.power / psuWatt : res.power / need;
    meter.style.width = Math.min(100, Math.round(ratio * 100)) + "%";
    meter.classList.toggle("is-warn", ratio > 0.77 && ratio <= 1);
    meter.classList.toggle("is-bad", ratio > 1);
    $("#builder-psu-hint").textContent = res.psu
      ? (psuWatt >= need ? `БП ${psuWatt} Вт · запас ${Math.max(0, 100 - Math.round(ratio * 100))}% · рекомендуется от ${need} Вт` : `БП ${psuWatt} Вт · рекомендуется от ${need} Вт`)
      : (res.chosen ? `Рекомендуемый блок питания: от ${need} Вт` : "Выбери комплектующие, чтобы рассчитать питание");

    $("#builder-checks").innerHTML = res.checks.map(c => {
      const ic = c.type === "ok" ? "check" : c.type === "bad" ? "alert" : c.type === "warn" ? "alert" : "bolt";
      return `<li class="check check--${c.type}">${icon(ic)}<span>${esc(c.text)}</span></li>`;
    }).join("");
  }

  function renderBuilder() {
    const res = calc();
    const slotsEl = $("#builder-slots");
    slotsEl.classList.toggle("builder__slots--manual", state.buildMode === "manual");
    slotsEl.innerHTML = state.buildMode === "manual" ? renderManualSlots(res) : renderCatalogSlots(res);
    $$(".build-mode__btn").forEach(b => {
      const on = b.dataset.mode === state.buildMode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on);
    });
    renderSummary(res);
  }

  function randomBuild() {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const byCat = cat => PARTS.filter(p => p.cat === cat);
    const build = {};
    const cpu = pick(byCat("cpu"));
    build.cpu = cpu.id;
    const mb = pick(byCat("mb").filter(m => m.socket === cpu.socket));
    build.mb = mb.id;
    build.ram = pick(byCat("ram").filter(r => r.ramType === mb.ramType)).id;
    const coolers = byCat("cooler").filter(c => c.tdpMax >= cpu.power);
    build.cooler = pick(coolers.length ? coolers : byCat("cooler")).id;
    build.gpu = pick(byCat("gpu")).id;
    build.storage = pick(byCat("storage")).id;
    build.case = pick(byCat("case")).id;
    const pre = CATS.reduce((s, c) => s + (partById[build[c.id]]?.power || 0), 0) + BASE_POWER;
    const need = Math.ceil((pre * 1.3) / 50) * 50;
    const psus = byCat("psu").filter(p => p.watt >= need);
    build.psu = (psus.length ? pick(psus) : byCat("psu").sort((a, b) => b.watt - a.watt)[0]).id;
    state.build = build;
    state.custom = {};
    saveBuild();
    sync();
    toast("Случайная сборка готова — проверь совместимость и FPS!");
  }

  function applyBuild(ids, label) {
    const build = {};
    Object.keys(ids || {}).forEach(cat => {
      const p = partById[ids[cat]];
      if (p && p.cat === cat) build[cat] = p.id;
    });
    state.build = build;
    state.custom = {};
    saveBuild();
    sync();
    toast(label ? `Сборка «${label}» загружена в твой конфигуратор` : "Сборка загружена в конфигуратор");
  }

  /* ============ FPS-КАЛЬКУЛЯТОР ============ */
  function fpsFor(game, resId, cpu, gpu) {
    if (!game || !cpu || !gpu) return null;
    const rf = game.res[resId] ?? 1;
    const gpuFps = game.gpuBase * (gpu.score / 100) * rf;
    const cpuFps = game.cpuCap * (cpu.score / 100);
    return { fps: Math.round(Math.min(gpuFps, cpuFps)), gpuFps, cpuFps, cpuLimited: cpuFps <= gpuFps };
  }
  function verdictOf(fps) {
    if (fps >= 120) return { cls: "great", label: "Отлично" };
    if (fps >= 60) return { cls: "good", label: "Комфортно" };
    if (fps >= 35) return { cls: "warn", label: "Играбельно" };
    return { cls: "bad", label: "Тяжело" };
  }

  let displayedFps = 0;

  function renderGameSelects() {
    const fill = (sel, cat, placeholder) => {
      const cur = state.build[cat] || "";
      sel.innerHTML = `<option value="">${placeholder}</option>` +
        PARTS.filter(p => p.cat === cat).map(p => `<option value="${p.id}"${p.id === cur ? " selected" : ""}>${esc(p.name)}</option>`).join("");
      sel.value = cur;
      sel.classList.toggle("is-empty", !cur);
    };
    fill($("#game-cpu"), "cpu", "— выбери процессор —");
    fill($("#game-gpu"), "gpu", "— выбери видеокарту —");
  }

  function renderResSwitch() {
    $("#res-switch").innerHTML = RESOLUTIONS.map(r =>
      `<button class="seg__btn${state.res === r.id ? " is-active" : ""}" data-res="${r.id}" role="tab" aria-selected="${state.res === r.id}">${r.label}<small>${r.sub}</small></button>`
    ).join("");
  }

  function renderGames() {
    renderGameSelects();
    renderResSwitch();
    const cpu = selected("cpu"), gpu = selected("gpu");
    const game = gameById[state.game] || GAMES[0];
    state.game = game.id;

    $("#games-list").innerHTML = GAMES.map(g => {
      const r = fpsFor(g, state.res, cpu, gpu);
      const fps = r ? r.fps : null;
      const w = fps == null ? 0 : Math.min(100, (fps / 240) * 100);
      return `<button class="game${g.id === state.game ? " is-active" : ""}" data-game="${g.id}" role="tab" aria-selected="${g.id === state.game}" style="--g-accent:${g.accent}">
        <span class="game__mono">${esc(g.short)}</span>
        <span class="game__info"><span class="game__name">${esc(g.name)}</span><span class="game__genre">${esc(g.genre)}</span></span>
        <span class="game__fps"><strong>${fps == null ? "—" : fps}</strong><span>${fps == null ? "FPS" : "FPS · " + state.res}</span></span>
        <span class="game__bar" data-w="${w}"></span>
      </button>`;
    }).join("");

    const detail = $("#game-detail");
    const resInfo = RESOLUTIONS.find(r => r.id === state.res) || RESOLUTIONS[0];
    const r = fpsFor(game, state.res, cpu, gpu);
    if (!r) {
      displayedFps = 0;
      const missing = [];
      if (!cpu) missing.push("процессор");
      if (!gpu) missing.push("видеокарту");
      detail.innerHTML = `<div class="fd__empty">${icon("gpu")}<b>Выбери ${missing.join(" и ")}</b><span>Укажи комплектующие в полях выше или в «Своей сборке» — и здесь появится, сколько кадров выдаст сборка в ${esc(game.name)}.</span></div>`;
    } else {
      const v = verdictOf(r.fps);
      const from = displayedFps;
      displayedFps = r.fps;
      const w = Math.min(100, (r.fps / 240) * 100);
      detail.innerHTML = `
        <div class="fd__head" style="--g-accent:${game.accent}">
          <span class="gtile gtile--lg">${esc(game.short)}</span>
          <div><div class="fd__name">${esc(game.name)}</div><div class="fd__genre">${esc(game.genre)}</div></div>
          <span class="fd__settings">${esc(game.settings)}</span>
        </div>
        <div class="fd__fpsrow">
          <span class="fd__num" id="fd-num">${from}</span><span class="fd__unit">кадров/с · ${resInfo.label}</span>
          <span class="fd__verdict v-${v.cls}">${v.label}</span>
        </div>
        <div class="fd__gauge"><div class="fd__fill v-${v.cls}" id="fd-fill" data-w="${w}"></div></div>
        <div class="fd__scale"><span>0</span><span>60</span><span>120</span><span>180</span><span>240+ FPS</span></div>
        <div class="fd__meta">
          <span class="fd__chip"><img class="chip-img" src="${partImage(cpu)}" alt="" draggable="false">${icon("cpu")}Процессор: <b>${esc(cpu.name)}</b></span>
          <span class="fd__chip"><img class="chip-img" src="${partImage(gpu)}" alt="" draggable="false">${icon("gpu")}Видеокарта: <b>${esc(gpu.name)}</b></span>
          <span class="fd__chip">${icon("alert")}Узкое место: <b>${r.cpuLimited ? "процессор" : "видеокарта"}</b></span>
        </div>
        <p class="fd__note">${esc(game.desc)} ${r.cpuLimited ? "Кадры ограничивает процессор — более быстрая видеокарта почти не добавит FPS." : "Кадры ограничивает видеокарта — апгрейд GPU даст наибольший прирост."}</p>`;
      animateNumber($("#fd-num"), from, r.fps);
    }

    requestAnimationFrame(() => {
      $$(".game__bar").forEach(b => { b.style.width = (Number(b.dataset.w) || 0) + "%"; });
      const f = $("#fd-fill");
      if (f) f.style.width = (Number(f.dataset.w) || 0) + "%";
    });
  }

  /* ============ ТЕРМИНАЛ В HERO ============ */
  function terminalResult(cmd) {
    const id = (cmd.match(/--game\s+(\w+)/) || [])[1];
    const game = gameById[id];
    const r = fpsFor(game, "1080p", selected("cpu"), selected("gpu"));
    const el = $("#t-result");
    if (!el || !game) return;
    if (!r) { el.innerHTML = `${esc(game.name)} · 1080p → <span class="t-dim">добавь CPU и GPU в сборку</span>`; return; }
    el.innerHTML = `${esc(game.name)} · 1080p → <b>~${r.fps} FPS</b>`;
  }
  function initTerminal() {
    const typed = $("#t-typed");
    const cmds = GAMES.map(g => `fps --game ${g.id}`);
    if (!typed || !cmds.length) return;
    if (reduceMotion) {
      typed.textContent = cmds[1] || cmds[0];
      terminalResult(cmds[1] || cmds[0]);
      return;
    }
    let ci = 1 % cmds.length, pos = 0, deleting = false, timer = null;
    function tick() {
      const cmd = cmds[ci];
      const res = $("#t-result");
      if (!deleting) {
        pos++;
        typed.textContent = cmd.slice(0, pos);
        if (pos >= cmd.length) {
          terminalResult(cmd);
          deleting = true;
          timer = setTimeout(tick, 2200);
          return;
        }
      } else {
        if (res) res.style.opacity = "0";
        pos--;
        typed.textContent = cmd.slice(0, pos);
        if (pos <= 0) {
          deleting = false;
          ci = (ci + 1) % cmds.length;
          if (res) res.style.opacity = "";
          timer = setTimeout(tick, 350);
          return;
        }
      }
      timer = setTimeout(tick, deleting ? 22 : 50 + Math.random() * 45);
    }
    typed.textContent = "";
    timer = setTimeout(tick, 900);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearTimeout(timer);
    });
  }
  function updateTerminal() {
    const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
    const cpu = selected("cpu"), gpu = selected("gpu"), ram = selected("ram"), psu = selected("psu");
    set("#t-cpu", cpu ? esc(cpu.name) : `<span class="t-empty">не выбран</span>`);
    set("#t-gpu", gpu ? esc(gpu.name) : `<span class="t-empty">не выбран</span>`);
    set("#t-ram", ram ? `${ram.ramType} · ${esc(ram.chips[1] || "")}` : `<span class="t-empty">не выбрана</span>`);
    set("#t-psu", psu ? `${psu.watt} Вт · ${esc(psu.name.split(" ").slice(0, 2).join(" "))}` : `<span class="t-empty">не выбран</span>`);
  }

  /* ============ ИНСТРУКЦИЯ ============ */
  function renderGuide() {
    const stepsEl = $("#guide-steps");
    const s = STEPS[state.step] || STEPS[0];
    if (!s) return;
    stepsEl.innerHTML = STEPS.map((st, i) =>
      `<li><button class="gstep${i === state.step ? " is-active" : ""}${i < state.step ? " is-done" : ""}" data-step="${i}" aria-current="${i === state.step ? "step" : "false"}">
        <span class="gstep__num">${st.num}</span><span class="gstep__title">${esc(st.title)}</span>
      </button></li>`
    ).join("");

    const detail = $("#guide-detail");
    detail.style.animation = "none";
    void detail.offsetHeight;
    detail.style.animation = "";
    detail.innerHTML = `
      <div class="gd__head">
        <span class="gd__num">${s.num}</span>
        <div>
          <h3 class="gd__title">${esc(s.title)}</h3>
          <span class="gd__time">${icon("clock")}${esc(s.time)}</span>
        </div>
      </div>
      <p class="gd__text">${esc(s.text)}</p>
      <ul class="gd__points">${s.points.map(p => `<li>${icon("check")}<span>${esc(p)}</span></li>`).join("")}</ul>
      <div class="gd__warn">${icon("alert")}<span>${esc(s.warn)}</span></div>`;

    $("#guide-counter").textContent = `Шаг ${state.step + 1} из ${STEPS.length}`;
    $("#guide-prev").disabled = state.step === 0;
    $("#guide-next").disabled = state.step === STEPS.length - 1;
  }

  function renderGuideStatic() {
    $("#cables").innerHTML = CABLES.map(c => `
      <div class="cable">
        <div class="cable__name">${esc(c.name)}</div>
        <div class="cable__where">${esc(c.where)}</div>
        <div class="cable__note">${esc(c.note)}</div>
      </div>`).join("");
    $("#care").innerHTML = CARE.map(c => `
      <div class="care__card">
        <div class="care__top">
          <span class="care__icon">${icon(c.icon.replace("ic-", ""))}</span>
          <div><div class="care__title">${esc(c.title)}</div><div class="care__when">${esc(c.when)}</div></div>
        </div>
        <p class="care__text">${esc(c.text)}</p>
      </div>`).join("");
  }

  /* ============ FAQ ============ */
  function renderFaq() {
    $("#faq-list").innerHTML = FAQS.map((f, i) => `
      <div class="faq__item${i === 0 ? " is-open" : ""}">
        <button class="faq__q" aria-expanded="${i === 0}"><span>${esc(f.q)}</span>${icon("plus")}</button>
        <div class="faq__a"><div class="faq__a-inner"><p>${esc(f.a)}</p></div></div>
      </div>`).join("");
  }

  /* ============ СИНХРОНИЗАЦИЯ ============ */
  function sync() {
    renderCards();
    renderBuilder();
    renderGames();
    updateTerminal();
  }

  /* ============ СОБЫТИЯ ============ */
  function bindEvents() {
    // фильтры
    $("#filters").addEventListener("click", e => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      state.filter = btn.dataset.filter;
      renderFilters();
      renderCards();
    });
    $("#color-filters").addEventListener("click", e => {
      const btn = e.target.closest("[data-color]");
      if (!btn) return;
      state.color = btn.dataset.color;
      renderFilters();
      renderCards();
    });

    // карточки: «+» добавляет, остальное открывает подробности
    $("#cards").addEventListener("click", e => {
      const card = e.target.closest(".card");
      if (!card) return;
      const part = partById[card.dataset.id];
      if (!part) return;
      const btn = e.target.closest("[data-action]");
      if (btn && btn.dataset.action === "add") {
        addPart(part.id);
        const fresh = $(`.icon-btn--add[data-id="${part.id}"]`);
        if (fresh) { fresh.classList.add("is-pop"); setTimeout(() => fresh.classList.remove("is-pop"), 380); }
        return;
      }
      openModal(part);
    });

    // модалка
    const modal = $("#modal");
    modal.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) { closeModal(); return; }
      const addBtn = e.target.closest('[data-action="modal-add"]');
      if (addBtn) addPart(addBtn.dataset.id);
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && modal.classList.contains("is-open")) closeModal();
      if (e.key === "Tab" && modal.classList.contains("is-open")) {
        const focusables = $$("button, [href], select", modal).filter(el => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // FPS-калькулятор
    $("#game-cpu").addEventListener("change", e => {
      const v = e.target.value;
      if (v) { state.build.cpu = v; delete state.custom.cpu; } else { delete state.build.cpu; delete state.custom.cpu; }
      saveBuild();
      sync();
    });
    $("#game-gpu").addEventListener("change", e => {
      const v = e.target.value;
      if (v) { state.build.gpu = v; delete state.custom.gpu; } else { delete state.build.gpu; delete state.custom.gpu; }
      saveBuild();
      sync();
    });
    $("#res-switch").addEventListener("click", e => {
      const btn = e.target.closest("[data-res]");
      if (!btn || btn.dataset.res === state.res) return;
      state.res = btn.dataset.res;
      renderGames();
    });
    $("#games-list").addEventListener("click", e => {
      const btn = e.target.closest("[data-game]");
      if (!btn || btn.dataset.game === state.game) return;
      state.game = btn.dataset.game;
      renderGames();
    });

    // режим «Своей сборки»
    $("#build-mode").addEventListener("click", e => {
      const btn = e.target.closest("[data-mode]");
      if (!btn || btn.dataset.mode === state.buildMode) return;
      state.buildMode = btn.dataset.mode;
      saveBuild();
      renderBuilder();
    });

    // конфигуратор
    const slotsEl = $("#builder-slots");
    slotsEl.addEventListener("click", e => {
      const rem = e.target.closest("[data-remove]");
      if (rem) { removePart(rem.dataset.remove); return; }
      const sp = e.target.closest("[data-suggest-part]");
      if (sp) {
        const row = sp.closest("[data-slot]");
        const part = partById[sp.dataset.suggestPart];
        if (row && part) commitManual(row.dataset.slot, part.name, part);
        return;
      }
      const slot = e.target.closest("[data-slot]");
      if (slot && state.buildMode === "catalog" && !slot.classList.contains("is-filled")) {
        state.filter = slot.dataset.slot;
        state.color = "all";
        renderFilters();
        renderCards();
        const cat = $("#categories");
        if (cat) cat.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      }
    });
    slotsEl.addEventListener("mousedown", e => {
      if (e.target.closest("[data-suggest-part]")) e.preventDefault();
    });
    slotsEl.addEventListener("input", e => {
      const input = e.target.closest("[data-manual]");
      if (!input) return;
      const cat = input.dataset.manual;
      const box = input.closest("[data-slot]").querySelector("[data-suggest]");
      const html = suggestHtml(cat, input.value);
      box.innerHTML = html;
      box.classList.toggle("is-open", !!html);
      // если поле очистили — сразу убираем позицию
      if (!input.value.trim()) {
        const had = state.build[cat] || state.custom[cat];
        delete state.build[cat];
        delete state.custom[cat];
        if (had) {
          saveBuild();
          // слот сразу возвращается в пустое состояние, но поле ввода не пересоздаём — фокус остаётся в нём
          const row = input.closest("[data-slot]");
          if (row) {
            row.classList.remove("is-filled", "is-custom", "is-incompatible");
            row.querySelectorAll(".mslot__tag, .mslot__price, .slot__remove").forEach(n => n.remove());
            const hint = row.querySelector(".mslot__hint");
            if (hint) hint.textContent = "Начни вводить название — покажем подходящие варианты из каталога";
          }
          renderBuilderSummaryOnly();
        }
      }
    });
    slotsEl.addEventListener("focusin", e => {
      const input = e.target.closest("[data-manual]");
      if (!input) return;
      const cat = input.dataset.manual;
      const box = input.closest("[data-slot]").querySelector("[data-suggest]");
      if (input.value.trim() && !state.build[cat]) {
        box.innerHTML = suggestHtml(cat, input.value);
        box.classList.toggle("is-open", !!box.innerHTML);
      }
      input.select();
    });
    slotsEl.addEventListener("focusout", e => {
      const input = e.target.closest("[data-manual]");
      if (!input) return;
      const cat = input.dataset.manual;
      const val = input.value;
      setTimeout(() => {
        if (!document.body.contains(input) || document.activeElement === input) return;
        const box = input.closest("[data-slot]")?.querySelector("[data-suggest]");
        if (box) box.classList.remove("is-open");
        const p = selected(cat);
        const cur = p ? p.name : (state.custom[cat] || "");
        if (val.trim() !== cur.trim()) commitManual(cat, val);
      }, 180);
    });
    slotsEl.addEventListener("keydown", e => {
      const input = e.target.closest("[data-manual]");
      if (input) {
        if (e.key === "Enter") {
          e.preventDefault();
          commitManual(input.dataset.manual, input.value);
        } else if (e.key === "Escape") {
          const box = input.closest("[data-slot]").querySelector("[data-suggest]");
          box.classList.remove("is-open");
          input.blur();
        }
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-slot]:not(.is-filled)")) {
        e.preventDefault();
        e.target.click();
      }
    });
    $("#btn-random").addEventListener("click", randomBuild);
    $("#btn-clear").addEventListener("click", () => {
      if (!Object.keys(state.build).length && !Object.keys(state.custom).length) { toast("Сборка уже пуста"); return; }
      state.build = {};
      state.custom = {};
      saveBuild();
      sync();
      toast("Сборка очищена");
    });

    // инструкция
    $("#guide-steps").addEventListener("click", e => {
      const btn = e.target.closest("[data-step]");
      if (!btn) return;
      state.step = Number(btn.dataset.step);
      renderGuide();
    });
    $("#guide-prev").addEventListener("click", () => {
      if (state.step > 0) { state.step--; renderGuide(); }
    });
    $("#guide-next").addEventListener("click", () => {
      if (state.step < STEPS.length - 1) { state.step++; renderGuide(); }
    });

    // FAQ
    $("#faq-list").addEventListener("click", e => {
      const q = e.target.closest(".faq__q");
      if (!q) return;
      const item = q.parentElement;
      const open = item.classList.toggle("is-open");
      q.setAttribute("aria-expanded", open);
    });

    // мобильное меню
    const burger = $("#burger"), nav = $("#nav");
    burger.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      burger.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", open);
    });
    nav.addEventListener("click", e => {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        burger.classList.remove("is-open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  // лёгкое обновление сводки без перерисовки полей ввода (при очистке поля)
  function renderBuilderSummaryOnly() {
    renderSummary(calc());
    renderCards();
    renderGames();
    updateTerminal();
  }

  /* ============ СКРОЛЛ: шапка, активная ссылка, появление, счётчики ============ */
  function initScrollFx() {
    const header = $("#header");
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const links = $$(".nav__link");
    const sections = links.map(a => $(a.getAttribute("href"))).filter(Boolean);
    const spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          links.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id));
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    sections.forEach(s => spy.observe(s));

    const revealObs = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); obs.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
    $$(".reveal").forEach(el => {
      if (reduceMotion) el.classList.add("is-visible"); else revealObs.observe(el);
    });

    const counters = $$(".stat__num");
    const runCounter = el => {
      const target = Number(el.dataset.count) || 0;
      if (reduceMotion) { el.textContent = target; return; }
      const start = performance.now(), dur = 1000;
      const tick = now => {
        const p = Math.min(1, (now - start) / dur);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const counterObs = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { runCounter(en.target); obs.unobserve(en.target); } });
    }, { threshold: 0.4 });
    counters.forEach(c => counterObs.observe(c));
  }

  /* ============ ЗАПУСК ============ */
  function init() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const counters = $$(".stat__num");
    const real = [PARTS.length, CATS.length, GAMES.length, STEPS.length];
    counters.forEach((el, i) => { if (real[i] != null) el.dataset.count = real[i]; });

    renderFilters();
    renderFaq();
    renderGuideStatic();
    renderGuide();
    sync();
    bindEvents();
    initScrollFx();
    initTerminal();
  }

  // API для раздела готовых сборок и 3D-сцены
  window.DarkCode = {
    state, CATS, PARTS, GAMES, partById, catById, selected, calc, fpsFor, verdictOf,
    fmt, esc, icon, catIcon, partImage, toast, sync, applyBuild, BASE_POWER
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
