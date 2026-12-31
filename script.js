"use strict";

/* =====================================================
   История Российских железных дорог — общая логика сайта
   Поиск вынесен в search.js и подгружается автоматически.
   ===================================================== */

window.SECTIONS = [
    { href: "pages/history.html", title: "История железных дорог", text: "8 эпох от первых дорог Российской империи до современных РЖД.", icon: "<svg viewBox='0 0 24 24'><path d='M4 19h16M4 15h10M4 11h13M4 7h8'/></svg>" },
    { href: "pages/locomotives.html", title: "Каталог локомотивов", text: "19 серий: электровозы, тепловозы и электропоезда с историей и ТТХ.", icon: "<svg viewBox='0 0 24 24'><rect x='3' y='10' width='15' height='7' rx='2'/><circle cx='8' cy='19' r='1.5'/><circle cx='13' cy='19' r='1.5'/><path d='M18 13h3v4h-3M6 10V7h6v3'/></svg>" },
    { href: "pages/models3d.html", title: "3D-модели", text: "Витрина Three.js: вращение, зум, загрузка своих GLB/GLTF. Настоящие модели серий пока не добавлены — честно помечаем.", icon: "<svg viewBox='0 0 24 24'><path d='M12 3l8 4.5v9L12 21l-8-4.5v-9z'/><path d='M12 12l8-4.5M12 12L4 7.5M12 12v9'/></svg>" },
    { href: "pages/evolution.html", title: "От старых к новым", text: "Эволюция тяги: ВЛ60, ВЛ80, ЭР1, ЭД4 и современные машины.", icon: "<svg viewBox='0 0 24 24'><path d='M4 17l6-6 4 4 6-8'/><path d='M20 7v5h-5'/></svg>" },
    { href: "pages/children-railways.html", title: "Детские железные дороги", text: "От Калининграда до Дальнего Востока: история, карточки и карта ДЖД.", icon: "<svg viewBox='0 0 24 24'><path d='M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 7-7z'/><circle cx='12' cy='10' r='2.5'/></svg>" },
    { href: "pages/gallery.html", title: "Фотогалереи", text: "«Локомотивы РЖД» и «Локомотивы ДЖД» с фильтрами и лайтбоксом.", icon: "<svg viewBox='0 0 24 24'><rect x='3' y='5' width='18' height='14' rx='2'/><circle cx='8.5' cy='10' r='1.5'/><path d='M21 16l-5-5-4 4-2-2-7 6'/></svg>" },
    { href: "pages/quiz.html", title: "Викторины", text: "Четыре уровня сложности по истории, локомотивам и профессиям.", icon: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 17h.01'/></svg>" },
    { href: "pages/dictionary.html", title: "Словарь и профессии", text: "Что такое перегон и пантограф, кем работают люди железных дорог.", icon: "<svg viewBox='0 0 24 24'><path d='M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'/><path d='M19 19H6'/></svg>" },
    { href: "pages/map.html", title: "Карта дорог России", text: "Транссиб, БАМ, Кругобайкальская и другие магистрали.", icon: "<svg viewBox='0 0 24 24'><path d='M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z'/><path d='M9 4v14M15 6v14'/></svg>" }
];

/* База пути: на главной — пусто, на страницах в pages/ — «../».
   Определяется по тому, как подключён сам script.js. */
const SCRIPT_TAG = document.querySelector('script[src$="script.js"]');
const BASE = SCRIPT_TAG ? SCRIPT_TAG.getAttribute("src").replace(/script\.js$/, "") : "";

window.LOCO_FILES = [
    ["data/locomotives/electric.json", "electric"],
    ["data/locomotives/diesel.json", "diesel"],
    ["data/locomotives/emu.json", "emu"]
];

window.CATEGORY_TITLES = { electric: "Электровоз", diesel: "Тепловоз", emu: "Электропоезд" };

window.UPDATES = [
    { date: "31.12.2026", text: "Создан проект: главная страница, дизайн, база данных 19 локомотивов." },
    { date: "31.12.2026", text: "Добавлены страницы «История» (8 эпох с таймлайном) и «Каталог локомотивов» (19 серий, фильтры, ТТХ)." },
    { date: "31.12.2026", text: "Добавлены реальные фотографии всех 19 серий (Wikimedia Commons, свободные лицензии, авторы указаны в подписях)." },
    { date: "31.12.2026", text: "Открыта 3D-витрина на Three.js (вращение, зум, загрузка своих GLB/GLTF) и усилен эффект «жидкого стекла»." }
];

/* Фото локомотивов: реальные снимки с Викисклада (свободные лицензии),
   автор и лицензия указаны в подписях. Загружаются один раз и кешируются. */
window.fetchPhotos = function () {
    if (window.PHOTOS_CACHE) return Promise.resolve(window.PHOTOS_CACHE);
    return fetch(BASE + "data/photos.json").then(function (r) {
        if (!r.ok) throw new Error("data/photos.json — HTTP " + r.status);
        return r.json();
    }).then(function (data) {
        window.PHOTOS_CACHE = data.photos || {};
        return window.PHOTOS_CACHE;
    });
};

/* Загрузка всех локомотивов. Категория определяется по файлу-источнику. */
window.fetchLocos = function () {
    return Promise.all(window.LOCO_FILES.map(function (pair) {
        return fetch(BASE + pair[0]).then(function (r) {
            if (!r.ok) throw new Error(pair[0] + " — HTTP " + r.status);
            return r.json();
        }).then(function (data) {
            return data.items.map(function (item) {
                item.category = item.category || pair[1];
                return item;
            });
        });
    })).then(function (batches) {
        const all = batches.flat();
        /* Прикрепляем фото по id серии; если фото нет — карточка честно это покажет. */
        return window.fetchPhotos().then(function (ph) {
            all.forEach(function (item) { if (ph[item.id]) item.photo = ph[item.id]; });
            return all;
        });
    });
};

function renderSections() {
    const grid = document.getElementById("sectionsGrid");
    if (!grid) return;
    grid.innerHTML = SECTIONS.map(s => `<a class="section-card glass" href="${s.href}"><span class="card-icon">${s.icon}</span><h3>${s.title}</h3><p>${s.text}</p></a>`).join("");
}

function renderUpdates() {
    const list = document.getElementById("updatesList");
    if (!list) return;
    list.innerHTML = UPDATES.map(u => `<li class="glass"><span class="upd-date">${u.date}</span><span class="upd-text">${u.text}</span></li>`).join("");
}

async function renderPopularLocos() {
    const grid = document.getElementById("popularLocos");
    if (!grid) return;
    const ids = ["tep70", "chs2", "es2g", "2te116", "ed4", "ep2d"];
    try {
        const all = await fetchLocos();
        grid.innerHTML = ids.map(id => all.find(l => l.id === id)).filter(Boolean).map(loc =>
            `<a class="loco-card glass" href="pages/locomotives.html#loco-${loc.id}">${loc.photo
                ? `<figure class="loco-photo"><img src="${loc.photo.url}" alt="${loc.name}" loading="lazy"></figure>`
                : `<figure class="loco-photo loco-photo-empty"><span>Фото серии пока не найдено</span></figure>`}<span class="loco-chip chip-${loc.category}">${CATEGORY_TITLES[loc.category]}</span><h3>${loc.name}</h3><p class="loco-years">${loc.years} · ${loc.factory}</p><p>${loc.oneLine}</p></a>`
        ).join("");
    } catch (err) {
        grid.innerHTML = `<p class="section-lead">Не удалось загрузить каталог (${err.message}). Если открыл файл напрямую, запусти сайт через GitHub Pages или локальный сервер — смотри README.</p>`;
    }
}

function initTheme() {
    document.documentElement.setAttribute("data-theme", localStorage.getItem("rzd-theme") || "dark");
    const btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("rzd-theme", next);
    });
}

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

function initReveal() {
    const els = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(entries => entries.forEach(e => {
            if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
        }), { threshold: 0.12 });
        els.forEach(el => io.observe(el));
    } else {
        els.forEach(el => el.classList.add("visible"));
    }
}

function initScrollTop() {
    const btn = document.getElementById("scrollTop");
    if (!btn) return;
    window.addEventListener("scroll", () => { btn.hidden = window.scrollY < 500; }, { passive: true });
    btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

(function boot() {
    const y = document.getElementById("yearNow");
    if (y) y.textContent = new Date().getFullYear();
    initTheme(); initBurger(); initReveal(); initScrollTop();
    if (document.getElementById("sectionsGrid")) renderSections();
    if (document.getElementById("updatesList")) renderUpdates();
    if (document.getElementById("popularLocos")) renderPopularLocos();
    const s = document.createElement("script");
    s.src = BASE + "search.js";
    document.body.appendChild(s);
})();

