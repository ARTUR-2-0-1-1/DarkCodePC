/* ============ FPS-калькулятор: 5 игр ============ */
/* gpuBase — кадров/с на видеокарте с индексом 100 (Radeon RX 9060 XT 16 ГБ) в 1080p
   cpuCap  — предел кадров/с на процессоре с индексом 100 (Ryzen 7 9800X3D)
   res     — множители для 1440p и 4K относительно 1080p */
window.RESOLUTIONS = [
  { id: "1080p", label: "1080p", sub: "Full HD" },
  { id: "1440p", label: "1440p", sub: "QHD" },
  { id: "4K",    label: "4K",    sub: "UHD" }
];

window.GAMES = [
  {
    id: "rust", short: "R", name: "Rust", genre: "Survival · PvP", accent: "#8b949e",
    gpuBase: 92, cpuCap: 150, res: { "1080p": 1, "1440p": 0.70, "4K": 0.45 }, settings: "Высокие настройки",
    desc: "Требовательна к процессору, особенно на серверах с сотней построек."
  },
  {
    id: "cyberpunk", short: "C77", name: "Cyberpunk 2077", genre: "RPG · Открытый мир", accent: "#9aa4ae",
    gpuBase: 80, cpuCap: 155, res: { "1080p": 1, "1440p": 0.66, "4K": 0.40 }, settings: "Высокие настройки, без RT",
    desc: "Главный тест видеокарты: чем больше кадров, тем плавнее Найт-Сити."
  },
  {
    id: "forza", short: "FH5", name: "Forza Horizon 5", genre: "Racing · Открытый мир", accent: "#b1bac4",
    gpuBase: 135, cpuCap: 230, res: { "1080p": 1, "1440p": 0.76, "4K": 0.52 }, settings: "Настройки Extreme",
    desc: "Отлично оптимизирована: высокий FPS даже на сборках среднего уровня."
  },
  {
    id: "fortnite", short: "FN", name: "Fortnite", genre: "Battle Royale · Шутер", accent: "#c9d1d9",
    gpuBase: 130, cpuCap: 200, res: { "1080p": 1, "1440p": 0.70, "4K": 0.44 }, settings: "Настройки Epic, DX12",
    desc: "Быстрая в обычных режимах и тяжелее в креативе с высокой дальностью прорисовки."
  },
  {
    id: "cs2", short: "CS2", name: "Counter-Strike 2", genre: "Шутер · Киберспорт", accent: "#e6edf3",
    gpuBase: 240, cpuCap: 360, res: { "1080p": 1, "1440p": 0.76, "4K": 0.52 }, settings: "Высокие настройки",
    desc: "Классика киберспорта: здесь решает процессор, а не видеокарта."
  }
];
