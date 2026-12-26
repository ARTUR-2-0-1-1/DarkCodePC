/* ============ DarkCodePC — общие данные каталога ============ */
window.CATEGORIES = [
  { id: "gpu",     name: "Видеокарты",          short: "GPU",  icon: "ic-gpu" },
  { id: "cpu",     name: "Процессоры",          short: "CPU",  icon: "ic-cpu" },
  { id: "ram",     name: "Оперативная память",  short: "RAM",  icon: "ic-ram" },
  { id: "mb",      name: "Материнские платы",   short: "MB",   icon: "ic-mb" },
  { id: "storage", name: "Накопители",          short: "SSD",  icon: "ic-storage" },
  { id: "psu",     name: "Блоки питания",       short: "PSU",  icon: "ic-psu" },
  { id: "cooler",  name: "Охлаждение",          short: "COOL", icon: "ic-cooler" },
  { id: "case",    name: "Корпуса",             short: "CASE", icon: "ic-case" }
];

window.COLORS = { black: "Чёрный", white: "Белый" };

/* Комплектующие добавляются файлами gpu.js, cpu.js, ram.js, ... в этом же порядке */
window.PARTS = [];

/* Игры для FPS-калькулятора (заполняется в games.js) */
window.GAMES = [];

/* Инструкция по сборке (guide.js) */
window.BUILD_STEPS = [];
window.CABLES = [];
window.CARE_TIPS = [];

/* FAQ (faq.js) */
window.FAQS = [];
