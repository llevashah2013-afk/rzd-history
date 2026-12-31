"use strict";

/* =====================================================
   История Российских железных дорог — общая логика сайта
   Поиск вынесен в search.js и подгружается автоматически.
   ===================================================== */

window.SECTIONS = [
    { href: "pages/history.html", title: "История железных дорог", text: "8 эпох от первых дорог Российской империи до современных РЖД.", icon: "<svg viewBox='0 0 24 24'><path d='M4 19h16M4 15h10M4 11h13M4 7h8'/></svg>" },
    { href: "pages/locomotives.html", title: "Каталог локомотивов", text: "24 серии: электровозы, тепловозы и электропоезда с историей и ТТХ.", icon: "<svg viewBox='0 0 24 24'><rect x='3' y='10' width='15' height='7' rx='2'/><circle cx='8' cy='19' r='1.5'/><circle cx='13' cy='19' r='1.5'/><path d='M18 13h3v4h-3M6 10V7h6v3'/></svg>" },
    { href: "pages/models3d.html", title: "3D-модели", text: "Витрина Three.js: настоящие GLB-модели из интернета, вращение, зум, загрузка своих файлов.", icon: "<svg viewBox='0 0 24 24'><path d='M12 3l8 4.5v9L12 21l-8-4.5v-9z'/><path d='M12 12l8-4.5M12 12L4 7.5M12 12v9'/></svg>" },
    { href: "pages/vl80sim.html", title: "Симулятор ВЛ-80", text: "Игра-кабина: штурвал, реверсор, пантографы, ГВ и тифон — доведи поезд до станции.", icon: "<svg viewBox='0 0 24 24'><circle cx='12' cy='13' r='8'/><path d='M12 13l3.5-3.5M12 3v2M5 21h14'/></svg>" },
    { href: "pages/evolution.html", title: "От старых к новым", text: "Эволюция тяги: ВЛ60, ВЛ80, ЭР1, ЭД4 и современные машины.", icon: "<svg viewBox='0 0 24 24'><path d='M4 17l6-6 4 4 6-8'/><path d='M20 7v5h-5'/></svg>" },
    { href: "pages/children-railways.html", title: "Детские железные дороги", text: "Что такое ДЖД, как появились первые дороги и чем славится Красноярская.", icon: "<svg viewBox='0 0 24 24'><path d='M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 7-7z'/><circle cx='12' cy='10' r='2.5'/></svg>" },
    { href: "pages/gallery.html", title: "Фотогалереи", text: "Фото 19 серий с фильтрами, подписями и лайтбоксом. Галерея ДЖД появится позже.", icon: "<svg viewBox='0 0 24 24'><rect x='3' y='5' width='18' height='14' rx='2'/><circle cx='8.5' cy='10' r='1.5'/><path d='M21 16l-5-5-4 4-2-2-7 6'/></svg>" },
    { href: "pages/quiz.html", title: "Викторины", text: "Раунд из 10 случайных вопросов: фото, скорость, год выпуска и заводы.", icon: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='9'/><path d='M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 17h.01'/></svg>" },
    { href: "pages/dictionary.html", title: "Словарь и профессии", text: "Что такое перегон и пантограф, кем работают люди железных дорог.", icon: "<svg viewBox='0 0 24 24'><path d='M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z'/><path d='M19 19H6'/></svg>" },
    { href: "pages/map.html", title: "Карта дорог России", text: "Схема Транссиба и БАМа: кликабельные города с фактами.", icon: "<svg viewBox='0 0 24 24'><path d='M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z'/><path d='M9 4v14M15 6v14'/></svg>" }
];

/* База пути: на главной — пусто, на страницах в pages/ — «../».
   Определяется по тому, как подключён сам script.js. */
const SCRIPT_TAG = document.querySelector('script[src$="script.js"]');
const BASE = SCRIPT_TAG ? SCRIPT_TAG.getAttribute("src").replace(/script\.js$/, "") : "";

window.LOCO_FILES = [
    ["data/locomotives/electric.json", "electric"],
    ["data/locomotives/diesel.json", "diesel"],
    ["data/locomotives/emu.json", "emu"],
    ["data/locomotives/electric2.json", "electric"],
    ["data/locomotives/diesel2.json", "diesel"],
    ["data/locomotives/emu2.json", "emu"]
];

window.CATEGORY_TITLES = { electric: "Электровоз", diesel: "Тепловоз", emu: "Электропоезд" };

window.UPDATES = [
    { date: "01.01.2027", text: "Новый раздел — «Симулятор ВЛ-80»: играй машинистом восьмиосного электровоза. Пантограф, главный выключатель, реверсор, штурвал контроллера, кран машиниста, тифон и вид в лобовое стекло." },
    { date: "31.12.2026", text: "Снег исправлен: теперь он идёт всегда, пока включён зимний режим в настройках, и больше не прячется из-за настроек анимаций телефона." },
    { date: "31.12.2026", text: "3D-витрина: настоящие GLB-модели из открытой библиотеки (электровоз, тепловоз, скоростной поезд) — модели Kenney/Quaternius под лицензией CC0, взяты через репозиторий mint.gg. Если модель не подгрузилась, витрина покажет схематичную сцену." },
    { date: "31.12.2026", text: "Зимний режим теперь можно выключить в настройках (шестерёнка в шапке): тумблер «Зимний режим (снег)»." },
    { date: "31.12.2026", text: "Зимнее оформление: на сайте падает снег — он показывается только в декабре–феврале и отключается, если в системе включено «меньше движения»." },
    { date: "31.12.2026", text: "Каталог вырос до 24 серий: добавлены ВЛ11, ВЛ85, ЭП2К, маневровый ЧМЭ3 и двухэтажный «Финист» (ЭГ2ТВ)." },
    { date: "31.12.2026", text: "Мобильные правки: декоративный огонёк в шапке больше не наезжает на текст, подпись «Настройки» прячется на узких экранах, кнопкам вернули воздух." },
    { date: "31.12.2026", text: "Открыты шесть новых разделов: «От старых к новым», «Детские ЖД», «Галереи», «Викторина», «Словарь» и «Карта дорог»." },
    { date: "31.12.2026", text: "Настройки стекла теперь видны и в меню, и подписью у шестерёнки. Починено смещение схем после загрузки своей GLB-модели." },
    { date: "31.12.2026", text: "Создан проект: главная страница, дизайн, база данных 19 локомотивов." },
    { date: "31.12.2026", text: "Добавлены страницы «История» (8 эпох с таймлайном) и «Каталог локомотивов» (19 серий, фильтры, ТТХ)." },
    { date: "31.12.2026", text: "Добавлены реальные фотографии всех 19 серий (Wikimedia Commons, свободные лицензии, авторы указаны в подписях)." },
    { date: "31.12.2026", text: "Открыта 3D-витрина на Three.js (вращение, зум, загрузка своих GLB/GLTF) и усилен эффект «жидкого стекла»." },
    { date: "31.12.2026", text: "Liquid Glass 3.0: блик следует за курсором, а в настройках (шестерёнка в шапке) стекло можно включать/выключать и усиливать ползунком." }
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
                : `<figure class="loco-photo loco-photo-empty"><span>Фото серии пока не найдено</span></figure>`}
<span class="loco-chip chip-${loc.category}">${CATEGORY_TITLES[loc.category]}</span><h3>${loc.name}</h3><p class="loco-years">${loc.years} · ${loc.factory}</p><p>${loc.oneLine}</p></a>`
        ).join("");
    } catch (err) {
        grid.innerHTML = `<p class="section-lead">Не удалось загрузить каталог (${err.message}). Если открыл файл напрямую, запусти сайт через GitHub Pages или локальный сервер — смотри README.</p>`;
    }
}

function initTheme() {
    document.documentElement.setAttribute("data-theme", storeGet("rzd-theme") || "dark");
    const btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
        const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        storeSet("rzd-theme", next);
    });
}

/* Ссылка «Симулятор» в меню всех страниц — добавляем программно */
function ensureSimLink() {
    const nav = document.getElementById("siteNav");
    if (!nav || nav.querySelector("a[href$='vl80sim.html']")) return;
    const link = document.createElement("a");
    link.href = BASE + "pages/vl80sim.html";
    link.className = "nav-link";
    link.textContent = "Симулятор";
    nav.insertBefore(link, nav.firstChild);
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

/* =====================================================
   Зимний режим — падающий снег
   Показывается только в декабре–феврале; уважает настройку
   «меньше движения» и выключается в настройках сайта.
   ===================================================== */
const WINTER_KEY = "rzd-winter-on";

function winterEnabled() {
    return storeGet(WINTER_KEY) !== "0";
}

function initWinter() {
    if (!winterEnabled()) return;
    if (document.querySelector(".winter-snow-layer")) return;
    const count = window.innerWidth < 600 ? 55 : 110;
    const wrap = document.createElement("div");
    wrap.className = "winter-snow-layer";
    wrap.setAttribute("aria-hidden", "true");
    /* Слой стилизуется инлайн — тогда системная настройка
       «уменьшить движение» не может скрыть снег через CSS. */
    wrap.style.cssText = "position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;";
    const light = document.documentElement.getAttribute("data-theme") === "light";
    const color = light ? "rgba(120, 150, 200, 0.9)" : "rgba(255, 255, 255, 0.95)";
    const glow = light ? "0 0 5px rgba(120, 150, 200, 0.5)" : "0 0 6px rgba(255, 255, 255, 0.8)";
    for (let i = 0; i < count; i++) {
        const f = document.createElement("i");
        const size = 3 + Math.random() * 5;
        f.style.cssText = "position:absolute;border-radius:50%;background:" + color
            + ";box-shadow:" + glow + ";";
        f.style.left = (Math.random() * 100).toFixed(2) + "%";
        f.style.width = size.toFixed(1) + "px";
        f.style.height = size.toFixed(1) + "px";
        f.style.opacity = (0.4 + Math.random() * 0.55).toFixed(2);
        wrap.appendChild(f);
        const dx = Math.round(Math.random() * 80 - 40);
        f.animate(
            [
                { transform: "translate(0, -5vh)" },
                { transform: "translate(" + (dx / 2).toFixed(0) + "px, 50vh)" },
                { transform: "translate(" + dx + "px, 105vh)" }
            ],
            {
                duration: Math.round(7000 + Math.random() * 9000),
                iterations: Infinity,
                delay: -Math.round(Math.random() * 16000),
                easing: "linear"
            }
        );
    }
    document.body.appendChild(wrap);
}

/* =====================================================
   Liquid Glass 3.0 — настройки эффекта и блик за курсором
   ===================================================== */
const GLASS_ON_KEY = "rzd-glass-on";
const GLASS_INT_KEY = "rzd-glass-int";

/* localStorage может быть недоступен (например, в приватном режиме) — не падаем */
function storeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* тише, чем ошибка */ }
}

function initGlassSettings() {
    const root = document.documentElement;
    const savedOn = storeGet(GLASS_ON_KEY);
    let glassOn = savedOn === null ? true : savedOn === "1";
    let glassInt = parseFloat(storeGet(GLASS_INT_KEY) || "1");
    if (!(glassInt >= 0.5 && glassInt <= 2)) glassInt = 1;

    const apply = function () {
        if (glassOn) {
            root.setAttribute("data-glass", "on");
            root.style.setProperty("--glass-int", glassInt.toFixed(2));
        } else {
            root.setAttribute("data-glass", "off");
        }
        const cb = document.getElementById("glassOnToggle");
        const rng = document.getElementById("glassIntRange");
        const out = document.getElementById("glassIntValue");
        if (cb) cb.checked = glassOn;
        if (rng) { rng.value = String(Math.round(glassInt * 100)); rng.disabled = !glassOn; }
        if (out) out.textContent = Math.round(glassInt * 100) + "%";
    };

    /* Шестерёнка в шапке — добавляем кнопкой, чтобы не править все страницы */
    const actions = document.querySelector(".header-actions");
    if (!actions) return;
    const btn = document.createElement("button");
    btn.id = "glassSettingsBtn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Настройки эффекта стекла");
    btn.setAttribute("aria-expanded", "false");
    btn.className = "icon-btn glass-gear-btn";
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></svg><span class="glass-btn-label">Настройки</span>';
    actions.appendChild(btn);

    /* Панель настроек */
    const panel = document.createElement("div");
    panel.className = "glass-settings";
    panel.id = "glassSettings";
    panel.hidden = true;
    panel.innerHTML = `
        <div class="glass-panel glass" role="dialog" aria-label="Настройки эффекта стекла">
            <div class="glass-panel-head">
                <p class="glass-panel-title">Настройки</p>
                <button type="button" class="btn-ghost" id="glassClose">Готово</button>
            </div>
            <label class="glass-row">
                <span>Жидкое стекло</span>
                <span class="glass-switch">
                    <input type="checkbox" id="glassOnToggle">
                    <i></i>
                </span>
            </label>
            <div class="glass-row glass-row-col">
                <label class="glass-row-title" for="glassIntRange">Усиление эффекта: <span class="glass-int-badge" id="glassIntValue">100%</span></label>
                <input type="range" id="glassIntRange" min="50" max="200" step="5" value="100">
                <p class="glass-hint">50% — слабое стекло, 100% — как в iOS, 200% — самый заметный эффект. На слабых устройствах выбирай значения ниже 100%.</p>
            </div>
            <label class="glass-row">
                <span>Зимний режим (снег)</span>
                <span class="glass-switch">
                    <input type="checkbox" id="winterToggle">
                    <i></i>
                </span>
            </label>
            <p class="glass-hint">Снег идёт, пока включён зимний режим. Выключи тумблер, если мешает, — он сразу исчезнет.</p>
        </div>`;
    document.body.appendChild(panel);

    const setOpen = function (open) {
        panel.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
    };

    /* Пункт «Настройки» в меню — чтобы настройку точно было видно */
    const nav = document.getElementById("siteNav");
    if (nav && !nav.querySelector("#glassNavBtn")) {
        const link = document.createElement("a");
        link.href = "#";
        link.id = "glassNavBtn";
        link.className = "nav-link";
        link.textContent = "Настройки";
        link.addEventListener("click", (e) => {
            e.preventDefault();
            setOpen(true);
        });
        nav.appendChild(link);
    }

    btn.addEventListener("click", () => setOpen(panel.hidden));
    document.getElementById("glassClose").addEventListener("click", () => setOpen(false));
    panel.addEventListener("click", (e) => { if (e.target === panel) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) setOpen(false); });

    document.getElementById("glassOnToggle").addEventListener("change", (e) => {
        glassOn = e.target.checked;
        storeSet(GLASS_ON_KEY, glassOn ? "1" : "0");
        apply();
    });
    document.getElementById("glassIntRange").addEventListener("input", (e) => {
        glassInt = parseInt(e.target.value, 10) / 100;
        storeSet(GLASS_INT_KEY, e.target.value);
        apply();
    });

    const winterToggle = document.getElementById("winterToggle");
    if (winterToggle) {
        winterToggle.checked = winterEnabled();
        winterToggle.addEventListener("change", (e) => {
            storeSet(WINTER_KEY, e.target.checked ? "1" : "0");
            if (e.target.checked) initWinter();
            else {
                const w = document.querySelector(".winter-snow-layer");
                if (w) w.remove();
            }
        });
    }

    apply();
}

/* Блик под курсором: на элементе .glass задаём координаты для ::before */
function initGlassCursor() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let lastEl = null;
    document.addEventListener("pointermove", (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
            raf = 0;
            const t = e.target;
            const el = t && t.closest ? t.closest(".glass") : null;
            if (lastEl && lastEl !== el) {
                lastEl.style.removeProperty("--mx");
                lastEl.style.removeProperty("--my");
                lastEl = null;
            }
            if (el) {
                const r = el.getBoundingClientRect();
                el.style.setProperty("--mx", (e.clientX - r.left) + "px");
                el.style.setProperty("--my", (e.clientY - r.top) + "px");
                lastEl = el;
            }
        });
    }, { passive: true });
}

(function boot() {
    const y = document.getElementById("yearNow");
    if (y) y.textContent = new Date().getFullYear();
    ensureSimLink();
    initTheme(); initBurger(); initReveal(); initScrollTop(); initGlassSettings(); initGlassCursor(); initWinter();
    if (document.getElementById("sectionsGrid")) renderSections();
    if (document.getElementById("updatesList")) renderUpdates();
    if (document.getElementById("popularLocos")) renderPopularLocos();
    const s = document.createElement("script");
    s.src = BASE + "search.js";
    document.body.appendChild(s);
})();
