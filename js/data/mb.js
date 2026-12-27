/* ============ Материнские платы — 10 моделей ============ */
PARTS.push(
  {
    id: "mb-a520m", cat: "mb", name: "MSI PRO A520M-S", price: 5600, power: 30, socket: "AM4", ramType: "DDR4", color: "black",
    desc: "Простая и доступная плата AM4 для бюджетных сборок на Ryzen 5 5500 или 5600.",
    chips: ["AM4", "DDR4", "Micro-ATX"],
    specs: { "Сокет": "AM4", "Чипсет": "AMD A520", "Тип памяти": "DDR4, 2 слота, до 64 ГБ", "Слоты M.2": "1 (PCIe 3.0 ×4)", "Сеть": "1GbE Ethernet", "Форм-фактор": "Micro-ATX" },
    tip: "Бери, если собираешь недорогой ПК на Ryzen 5 5500 или 5600: всё необходимое есть, а переплачивать за разгон и лишние слоты не нужно."
  },
  {
    id: "mb-b550m-pro4", cat: "mb", name: "ASRock B550M Pro4", price: 14000, power: 30, socket: "AM4", ramType: "DDR4", color: "black",
    desc: "Компактная и доступная плата для процессоров Ryzen на сокете AM4 с памятью DDR4.",
    chips: ["AM4", "DDR4", "Micro-ATX"],
    specs: { "Сокет": "AM4", "Чипсет": "AMD B550", "Тип памяти": "DDR4, 4 слота, до 128 ГБ", "Слоты M.2": "2 (PCIe 4.0 / 3.0)", "Сеть": "1GbE Ethernet", "Форм-фактор": "Micro-ATX" },
    tip: "Лучший бюджетный выбор под Ryzen 5 5600 и Ryzen 7 5700X. Для 5700X желательно обновить BIOS."
  },
  {
    id: "mb-b760m-prime", cat: "mb", name: "ASUS PRIME B760M-K D4", price: 11400, power: 30, socket: "LGA1700", ramType: "DDR4", color: "black",
    desc: "Компактная плата для Intel с поддержкой недорогой памяти DDR4 — база бюджетной сборки.",
    chips: ["LGA1700", "DDR4", "Micro-ATX"],
    specs: { "Сокет": "LGA1700", "Чипсет": "Intel B760", "Тип памяти": "DDR4, 2 слота, до 64 ГБ", "Слоты M.2": "2 (PCIe 4.0)", "Сеть": "1GbE Ethernet", "Форм-фактор": "Micro-ATX" },
    tip: "Хороша с Core i3-12100F и i5-12400F. Под горячий Core i7/i9 лучше взять плату с более мощным питанием."
  },
  {
    id: "mb-b650-tuf", cat: "mb", name: "ASUS TUF Gaming B650-PLUS WIFI", price: 26600, power: 35, socket: "AM5", ramType: "DDR5", color: "black",
    desc: "Надёжная плата для Ryzen 7000/9000: усиленное питание, Wi-Fi 6 и три слота M.2.",
    chips: ["AM5", "DDR5", "ATX", "Wi-Fi 6"],
    specs: { "Сокет": "AM5", "Чипсет": "AMD B650", "Тип памяти": "DDR5, 4 слота, до 128 ГБ", "Слоты M.2": "3 (PCIe 5.0 / 4.0)", "Сеть": "2.5GbE, Wi-Fi 6", "Форм-фактор": "ATX" },
    tip: "Универсальный выбор под Ryzen 5 9600X и Ryzen 7 9800X3D без переплаты за флагманские функции."
  },
  {
    id: "mb-b650m-ice", cat: "mb", name: "Gigabyte B650M AORUS ELITE AX ICE", price: 21900, power: 35, socket: "AM5", ramType: "DDR5", color: "white",
    desc: "Белая плата формата Micro-ATX для Ryzen: стильная основа компактной светлой сборки.",
    chips: ["AM5", "DDR5", "Micro-ATX", "Wi-Fi 6E"],
    specs: { "Сокет": "AM5", "Чипсет": "AMD B650", "Тип памяти": "DDR5, 4 слота, до 192 ГБ", "Слоты M.2": "2 (PCIe 5.0 / 4.0)", "Сеть": "2.5GbE, Wi-Fi 6E", "Форм-фактор": "Micro-ATX" },
    tip: "Отлично смотрится с белыми видеокартой, памятью и кулером. Убедись, что корпус поддерживает Micro-ATX."
  },
  {
    id: "mb-z790-eagle", cat: "mb", name: "Gigabyte Z790 EAGLE", price: 18400, power: 40, socket: "LGA1700", ramType: "DDR5", color: "black",
    desc: "Плата на чипсете Z790 для процессоров Intel с разблокированным множителем и памятью DDR5.",
    chips: ["LGA1700", "DDR5", "ATX"],
    specs: { "Сокет": "LGA1700", "Чипсет": "Intel Z790", "Тип памяти": "DDR5, 4 слота, до 192 ГБ", "Слоты M.2": "3 (PCIe 4.0)", "Сеть": "2.5GbE Ethernet", "Форм-фактор": "ATX" },
    tip: "Подойдёт для Core i5-14600KF и Core i7-14700K. Чипсет Z790 позволяет разгонять процессор и память."
  },
  {
    id: "mb-b760-a", cat: "mb", name: "ASUS ROG STRIX B760-A GAMING WIFI", price: 27700, power: 35, socket: "LGA1700", ramType: "DDR5", color: "white",
    desc: "Белая плата ROG Strix для Intel с мощным питанием и современным оснащением.",
    chips: ["LGA1700", "DDR5", "ATX", "Wi-Fi 6E"],
    specs: { "Сокет": "LGA1700", "Чипсет": "Intel B760", "Тип памяти": "DDR5, 4 слота, до 192 ГБ", "Слоты M.2": "3 (PCIe 4.0)", "Сеть": "2.5GbE, Wi-Fi 6E", "Форм-фактор": "ATX" },
    tip: "Одна из немногих по-настоящему белых плат под Intel. Хорошо сочетается с белой RTX 4070/5060 Ti."
  },
  {
    id: "mb-z890-tomahawk", cat: "mb", name: "MSI MAG Z890 TOMAHAWK WIFI II", price: 35000, power: 40, socket: "LGA1851", ramType: "DDR5", color: "black",
    desc: "Плата для процессоров Intel Core Ultra: мощное питание, Wi-Fi 7 и четыре слота M.2.",
    chips: ["LGA1851", "DDR5", "ATX", "Wi-Fi 7"],
    specs: { "Сокет": "LGA1851", "Чипсет": "Intel Z890", "Тип памяти": "DDR5, 4 слота, до 256 ГБ", "Слоты M.2": "4 (PCIe 5.0 / 4.0)", "Сеть": "5GbE, Wi-Fi 7", "Форм-фактор": "ATX" },
    tip: "Нужна только для процессоров Core Ultra (LGA1851) — с LGA1700 несовместима."
  },
  {
    id: "mb-x870-a", cat: "mb", name: "ASUS ROG STRIX X870-A GAMING WIFI", price: 42400, power: 40, socket: "AM5", ramType: "DDR5", color: "white",
    desc: "Белая плата на топовом чипсете X870 с PCIe 5.0 для видеокарт и накопителей и Wi-Fi 7.",
    chips: ["AM5", "DDR5", "ATX", "Wi-Fi 7"],
    specs: { "Сокет": "AM5", "Чипсет": "AMD X870", "Тип памяти": "DDR5, 4 слота, до 192 ГБ", "Слоты M.2": "4 (PCIe 5.0 / 4.0)", "Сеть": "2.5GbE, Wi-Fi 7", "Форм-фактор": "ATX" },
    tip: "Идеальна для Ryzen 7 9800X3D и Ryzen 9 9950X3D в белой сборке. Есть USB4."
  },
  {
    id: "mb-z890-a", cat: "mb", name: "ASUS ROG STRIX Z890-A GAMING WIFI", price: 38200, power: 40, socket: "LGA1851", ramType: "DDR5", color: "white",
    desc: "Флагманская белая плата ROG Strix для Core Ultra с богатыми возможностями разгона.",
    chips: ["LGA1851", "DDR5", "ATX", "Wi-Fi 7"],
    specs: { "Сокет": "LGA1851", "Чипсет": "Intel Z890", "Тип памяти": "DDR5, 4 слота, до 256 ГБ", "Слоты M.2": "4 (PCIe 5.0 / 4.0)", "Сеть": "2.5GbE, Wi-Fi 7", "Форм-фактор": "ATX" },
    tip: "Подойдёт под Core Ultra 7 265K и Ultra 9 285K. Убедись, что корпус поддерживает радиаторы высокой высоты."
  }
);
