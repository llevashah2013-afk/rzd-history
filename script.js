"use strict";

/* =====================================================
   История Российских железных дорог — главная страница
   ===================================================== */

const SECTIONS = [
    {
        href: "pages/history.html",
        title: "История железных дорог",
        text: "8 эпох от первых дорог Российской империи до современных РЖД с интерактивной временной шкалой.",
        icon: "<svg viewBox='0 0 24 24'><path d='M4 19h16M4 15h10M4 11h13M4 7h8'/></svg>"
    },
    {
        href: "pages/locomotives.html",
        title: "Каталог локомотивов",
        text: "19 серий: электровозы, тепловозы и электропоезда — с историей, ТТХ и 3D-витриной.",
        icon: "<svg viewBox='0 0 24 24'><rect x='3' y='10' width='15' height='7' rx='2'/><circle cx='8' cy='19' r='1.5'/><circle cx='13' cy='19' r='1.5'/><path d='M18 13h3v4h-3M6 10V7h6v3'/></svg>"
    },
    {
        href: "pages/evolution.html",
        title: "От старых к новым",
        text: "Эволюция тяги: ВЛ60 → ВЛ80 → современные машины и ЭР1 → ЭД4 → ЭП2Д со сравнением.",
        icon: "<svg viewBox='0 0 24 24'><path d='M4 17l6-6 4 4 6-8'/><path d='M20 7v5h-5'/></svg>"
    },
    {
        href: "pages/children-railways.html",
        title: "Детские железные дороги",
        text: "Путь от Калининграда до Дальнего Востока: история, карточки дорог, сравнение и интерактивная карта.",
        icon: "<svg viewBox='0 0 24 24'><path d='M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 7-7z'/><circle cx='12' cy='10' r='2.5'/></svg>"
    },
    {
        href: "pages/gallery.html",
        title: "Фотогалереи",
        text: "«Локомотивы РЖД» и «Локомотивы ДЖД» с фильтрами, лайтбоксом и указанием авторов снимков.",
        icon: "<svg viewBox='0 0 24 24'><rect x='3' y='5' width='18' height='14' rx='2'/><circle cx='8.5' cy='10' r='1.5'/><path d='M21 16l-5-5-4 4-2-2-7 6'/></svg>"
    },
    {
        href: "pages/quiz.html",
        title: "Викторины",
        text: "Четыре уровня сложности по истории, локомотивам, детским дорогам и железнодорожным профессиям.",
        icon: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 17h.01'/></svg>"
    },
    {
        href: "pages/dictionary.html",
        title: "Словарь и профессии",
        text: "Что такое перегон, стрелка и пантограф, а также кем работают люди железных дорог.",
        icon: "<svg viewBox='0 0 24 24'><path d='M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'/><path d='M19 19H6'/></svg>"
    },
    {
        href: "pages/map.html",
        title: "Карта дорог России",
        text: "Интерактивная карта с магистралями: Транссиб, БАМ, Кругобайкальская и другие.",
        icon: "<svg viewBox='0 0 24 24'><path d='M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z'/><path d='M9 4v14M15 6v14'/></svg>"
    }
];

const POPULAR_IDS = ["tep70", "chs2", "es2g", "2te116", "ed4", "ep2d"];

const UPDATES = [
    { date: "31.12.2026", text: "Создан проект: главная страница, дизайн, база данных 19 локомотивов." }
];

const CATEGORY_TITLES = { electric: "Электровоз", diesel: "Тепловоз", emu: "Электропоезд" };

/* ---------- Рендер карточек разделов ---------- */
function renderSections() {
    const grid = document.getElementById("sectionsGrid");
    if (!grid) return;
    grid.innerHTML = SECTIONS.map(s => `
        <a class="section-card glass" href="${s.href}">
            <span class="card-icon">${s.icon}</span>
            <h3>${s.title}</h3>
            <p>${s.text}</p>
        </a>`).join("");
}

/* ---------- Рендер популярных локомотивов ---------- */
function locoCard(loc, pageHref) {
    return `
        <a class="loco-card glass" href="${pageHref}#loco-${loc.id}">
            <span class="loco-chip chip-${loc.category}">${CATEGORY_TITLES[loc.category] || loc.category}</span>
            <h3>${loc.name}</h3>
            <p class="loco-years">${loc.years} · ${loc.factory}</p>
            <p>${loc.oneLine}</p>
        </a>`;
}

async function renderPopularLocos() {
    const grid = document.getElementById("popularLocos");
    if (!grid) return;
    try {
        const files = ["data/locomotives/electric.json", "data/locomotives/diesel.json", "data/locomotives/emu.json"];
        const batches = await Promise.all(files.map(f => fetch(f).then(r => {
            if (!r.ok) throw new Error(f + ": " + r.status);
            return r.json();
        })));
        const all = batches.flatMap(b => b.items);
        const popular = POPULAR_IDS.map(id => all.find(l => l.id === id)).filter(Boolean);
        grid.innerHTML = popular.map(l => locoCard(l, "pages/locomotives.html")).join("");
        grid.querySelectorAll(".reveal").forEach(el => el.classList.add("visible"));
    } catch (err) {
        grid.innerHTML = `<p class="section-lead">Не удалось загрузить каталог локомотивов (${err.message}). Если открыл файл напрямую, запусти сайт через GitHub Pages или локальный сервер — инструкция есть в README.</p>`;
    }
}

/* ---------- Последние обновления ---------- */
function renderUpdates() {
    const list = document.getElementById("updatesList");
    if (!list) return;
    list.innerHTML = UPDATES.map(u => `
        <li class="glass"><span class="upd-date">${u.date}</span><span class="upd-text">${u.text}</span></li>`).join("");
}

/* ---------- Тема ---------- */
function initTheme() {
    const saved = localStorage.getItem("rzd-theme");
    const theme = saved || "dark";
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("themeToggle");
    if (btn) btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("rzd-theme", next);
    });
}

/* ---------- Меню для телефонов ---------- */
function initBurger() {
    const burger = document.getElementById("burgerBtn");
    const nav = document.getElementById("siteNav");
    if (!burger || !nav) return;
    burger.addEventListener("click", () => {
        const open = nav.classList.toggle("open");
        burger.classList.toggle("open", open);
        burger.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
        nav.classList.remove("open"); burger.classList.remove("open");
    }));
}

/* ---------- Поиск ---------- */
async function initSearch() {
    const overlay = document.getElementById("searchOverlay");
    const btn = document.getElementById("searchBtn");
    const closeBtn = document.getElementById("searchClose");
    const input = document.getElementById("searchInput");
    const results = document.getElementById("searchResults");
    if (!overlay || !btn) return;

    let index = SECTIONS.map(s => ({ title: s.title, href: s.href, kind: "Раздел", text: s.text }));
    try {
        const files = ["data/locomotives/electric.json", "data/locomotives/diesel.json", "data/locomotives/emu.json"];
        const batches = await Promise.all(files.map(f => fetch(f).then(r => r.json())));
        batches.flatMap(b => b.items).forEach(l => {
            index.push({ title: l.name, href: "pages/locomotives.html#loco-" + l.id, kind: CATEGORY_TITLES[l.category] || "Локомотив", text: l.oneLine });
        });
    } catch (e) { /* индекс локомотивов подгрузится при Pages */ }

    const open = () => { overlay.hidden = false; input.value = ""; render(""); input.focus(); };
    const close = () => { overlay.hidden = true; };
    btn.addEventListener("click", open);
    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click