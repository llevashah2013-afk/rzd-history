/* Скоростемер в углу экрана и «книжка» руководства (v1).
   Подключение: <script src="simdash.js"></script> после vl80sim.js.
   Спидометр обновляется вызовом window.SimDash.set(v) из vl80sim.js;
   на случай, если вызов не дойдёт, есть резервный опрос цифры спидометра пульта.
   Книжка: кнопка «Руководство» на пульте открывает руководство
   «Запуск и эксплуатация электровоза ВЛ-80» — 5 глав с перелистыванием. */
"use strict";
(function () {
    /* ---------- скоростемер ---------- */
    let dash = document.getElementById("simDash");
    if (!dash) {
        dash = document.createElement("div");
        dash.className = "sim-speedo";
        dash.id = "simDash";
        dash.setAttribute("aria-label", "Скоростемер ВЛ-80");
        let ticks = "";
        for (let i = 0; i <= 12; i++) {
            const a = (-120 + i * 20) * Math.PI / 180;
            const big = i % 3 === 0;
            const r1 = big ? 38 : 42;
            ticks += '<line class="' + (big ? "ss-big" : "") + '" x1="' + (60 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (60 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (60 + 48 * Math.sin(a)).toFixed(1) + '" y2="' + (60 - 48 * Math.cos(a)).toFixed(1) + '"/>';
            if (big) {
                ticks += '<text x="' + (60 + 28 * Math.sin(a)).toFixed(1) + '" y="' + (60 - 28 * Math.cos(a) + 3.5).toFixed(1) + '" class="ss-mark">' + (i * 10) + '</text>';
            }
        }
        dash.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true">'
            + '<circle cx="60" cy="60" r="57" class="ss-body"/>'
            + '<circle cx="60" cy="60" r="50" class="ss-face"/>'
            + '<g id="ssTicks">' + ticks + '</g>'
            + '<text x="60" y="44" class="ss-num" id="ssNum">0</text>'
            + '<text x="60" y="55" class="ss-unit">км/ч</text>'
            + '<line id="ssNeedle" x1="60" y1="60" x2="60" y2="17" class="ss-needle" transform="rotate(-120 60 60)"/>'
            + '<circle cx="60" cy="60" r="5" class="ss-hub"/>'
            + '<text x="60" y="96" class="ss-cap">ВЛ-80</text>'
            + '</svg>';
        document.body.appendChild(dash);
    }
    const ssNeedle = document.getElementById("ssNeedle");
    const ssNum = document.getElementById("ssNum");
    let shown = 0;
    function set(v) {
        shown += (v - shown) * 0.4;
        if (Math.abs(v - shown) < 0.3) shown = v;
        ssNeedle.setAttribute("transform", "rotate(" + (-120 + Math.min(120, Math.max(0, shown)) / 120 * 240).toFixed(1) + " 60 60)");
        ssNum.textContent = String(Math.round(shown));
    }
    window.SimDash = { set: set };
    setInterval(function () {
        const el = document.getElementById("numSpeed");
        if (el) set(parseFloat(el.textContent) || 0);
    }, 300);

    /* ---------- книжка «Запуск и эксплуатация электровоза ВЛ-80» ---------- */
    const pages = [
        { h: "Глава 1. Перед отправкой", items: [
            "Осмотри экипаж: у ВЛ-80 две секции и восемь осей, тяговые двигатели питаются от контактной сети 25 кВ, 50 Гц.",
            "Пантографы на реальном ВЛ-80 поднимают по секциям — в нашей игре достаточно одного.",
            "Проверь тормоз: кран машиниста держит тормозную магистраль в рабочем положении.",
            "Прожектор включай перед переездами и станциями, а тифон — клавишей Space."
        ] },
        { h: "Глава 2. Запуск", items: [
            "Подними пантограф — на секцию придёт 25 кВ.",
            "Включи главный выключатель (БВ): гаснет дуга, запускаются преобразователи и мотор-вентиляторы — около 2 секунд.",
            "Лампа «Сеть 25 кВ» мигает, пока идёт запуск, затем горит ровно — машина готова к тяге.",
            "Реверсор переключают только на стоянке: «Вперёд» или «Назад».",
            "Отпусти тормоз краном машиниста (ползунок к 0), затем давай тягу: М1–М4 — маневровые позиции, Х5–Х33 — ходовые.",
            "Не превышай 110 км/ч — конструктивная скорость ВЛ-80."
        ] },
        { h: "Глава 3. В пути: бдительность", items: [
            "Система бдительности (РБМ/ЭПК) проверяет машиниста каждые 30–40 секунд движения.",
            "Когда оранжевая кнопка «Бдительность (РБМ)» начинает мигать — у тебя 3 секунды: нажми её или клавишу B.",
            "Не успел — ЭПК сработает автоматически: тяга снимается, включается экстренное торможение.",
            "После автостопа отпусти тормоз и продолжай поездку.",
            "В реальной кабине РБМ связана со светофором АЛСН: любой смене сигнала сопутствует проверка бдительности."
        ] },
        { h: "Глава 4. Пожар в отсеке", items: [
            "Редкий, но опасный случай: дым и огонь в двигательном отсеке.",
            "При пожаре тяга отключается автоматически — безопасность важнее скорости.",
            "Найди красную кнопку «Экстренное тушение отсека» и нажми её не позднее 10 секунд.",
            "Не успел — поездку прервут до прибытия. После «Сброса поездки» можно начать заново."
        ] },
        { h: "Глава 5. Остановка", items: [
            "Станция «Луговая» — конечная: остановись в створе ±250 метров.",
            "Тормози заранее: сбрось позиции по порядку до М, затем работай краном машиниста.",
            "Очки: из 100 вычитается ошибка остановки — метры, делённые на пять.",
            "После поездки нажми «Сброс поездки» — и снова в путь."
        ] }
    ];
    let overlay = null, pageNum = 0;
    function renderPage() {
        const p = pages[pageNum];
        overlay.querySelector(".book-page").innerHTML = "<h3>" + p.h + "</h3><ul>"
            + p.items.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ul>";
        overlay.querySelector(".book-num").textContent = "Страница " + (pageNum + 1) + " из " + pages.length;
        overlay.querySelector(".book-prev").disabled = pageNum === 0;
        overlay.querySelector(".book-next").disabled = pageNum === pages.length - 1;
    }
    function openBook() {
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "book-overlay";
            overlay.hidden = true;
            overlay.innerHTML = '<div class="book-modal" role="dialog" aria-modal="true">'
                + '<div class="book-cover"><h2>Запуск и эксплуатация электровоза ВЛ-80</h2>'
                + '<p>Учебное руководство проекта «Железные дороги России» · авторство Qwaak</p></div>'
                + '<div class="book-page"></div>'
                + '<div class="book-nav">'
                + '<button type="button" class="book-prev">‹ Назад</button>'
                + '<span class="book-num"></span>'
                + '<button type="button" class="book-next">Далее ›</button>'
                + '</div></div>';
            document.body.appendChild(overlay);
            overlay.querySelector(".book-prev").addEventListener("click", function () { if (pageNum > 0) { pageNum--; renderPage(); } });
            overlay.querySelector(".book-next").addEventListener("click", function () { if (pageNum < pages.length - 1) { pageNum++; renderPage(); } });
            overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.hidden = true; });
        }
        pageNum = 0;
        renderPage();
        overlay.hidden = false;
    }
    const keys = document.querySelector(".sim-keys");
    if (keys) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sim-key sim-key-book";
        b.textContent = "Руководство (книжка)";
        b.addEventListener("click", openBook);
        keys.appendChild(b);
    }
})();
