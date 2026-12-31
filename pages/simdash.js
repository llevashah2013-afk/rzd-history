/* Скоростемер и книжка «Запуск и эксплуатация электровоза ВЛ-80».
   Спидометр: круглый прибор с кремовым циферблатом и красной стрелкой; на ПК закреплён
   в правом верхнем углу экрана, на телефоне — блок внутри пульта (см. vl80sim.css).
   Книжка: 5 глав с перелистыванием, открывается кнопкой «Руководство (книжка)». */
"use strict";

(function () {
    /* ================= Скоростемер ================= */
    function buildDash() {
        if (document.getElementById("simDash")) return;
        const dash = document.createElement("div");
        dash.id = "simDash";
        dash.className = "sim-speedo";
        let marks = "";
        for (let i = 0; i <= 12; i++) {
            const big = i % 3 === 0;
            const a = (-120 + i * 20) * Math.PI / 180;
            const r1 = big ? 38 : 43;
            const x1 = 60 + r1 * Math.sin(a), y1 = 60 - r1 * Math.cos(a);
            const x2 = 60 + 48 * Math.sin(a), y2 = 60 - 48 * Math.cos(a);
            marks += '<line class="' + (big ? "ss-big" : "") + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
            if (big) {
                const rx = 60 + 30 * Math.sin(a), ry = 60 - 30 * Math.cos(a);
                marks += '<text class="ss-mark" x="' + rx.toFixed(1) + '" y="' + (ry + 3).toFixed(1) + '">' + (i * 10) + '</text>';
            }
        }
        dash.innerHTML =
            '<svg viewBox="0 0 120 120" aria-hidden="true">' +
            '<circle class="ss-body" cx="60" cy="60" r="58"/>' +
            '<circle class="ss-face" cx="60" cy="60" r="52"/>' +
            marks +
            '<line id="ssNeedle" class="ss-needle" x1="60" y1="66" x2="60" y2="16" transform="rotate(-120 60 60)"/>' +
            '<circle class="ss-hub" cx="60" cy="60" r="4"/>' +
            '<text class="ss-num" id="ssNum" x="60" y="88">0</text>' +
            '<text class="ss-unit" x="60" y="99">км/ч</text>' +
            '<text class="ss-cap" x="60" y="108">ВЛ-80</text>' +
            '</svg>';
        const panel = document.querySelector(".sim-panel");
        (panel || document.body).appendChild(dash);
    }

    let shown = 0;
    function setSpeed(v) {
        shown += Math.max(-12, Math.min(12, (v - shown) * 0.4));
        if (Math.abs(v - shown) < 0.5) shown = v;
        const n = document.getElementById("ssNeedle");
        if (n) n.setAttribute("transform", "rotate(" + (-120 + Math.min(120, Math.max(0, shown)) / 120 * 240).toFixed(1) + " 60 60)");
        const t = document.getElementById("ssNum");
        if (t) t.textContent = String(Math.round(shown));
    }

    buildDash();
    setSpeed(0);
    setInterval(function () {
        const el = document.getElementById("numSpeed");
        if (el) setSpeed(parseFloat(el.textContent) || 0);
    }, 300);

    window.SimDash = { set: setSpeed };

    /* ================= Книжка-руководство ================= */
    const CHAPTERS = [
        {
            title: "Глава 1. Перед отправкой",
            items: [
                "Осмотри локомотив: ВЛ-80 — восьмиосный электровоз переменного тока 25 кВ, 50 Гц. Обе секции сцеплены жёстко: управляем как одним локомотивом.",
                "Проверь тормоза: в поездном положении ручки крана машиниста тормоз должен держать состав. Отпуск — только по команде.",
                "Помни про вес: грузовой состав из 57 вагонов разгоняется медленно и тормозит долго — заранее планируй остановку."
            ]
        },
        {
            title: "Глава 2. Запуск",
            items: [
                "Подними пантограф кнопкой — на ВЛ-80 их два, передний и задний. Без пантографа электроэнергии нет.",
                "Включи главный выключатель (БВ): он подаст 25 кВ на тяговые преобразователи. Лампа мигает около 2 секунд, пока запускаются преобразователи и вентиляторы, потом загорается ровно.",
                "Реверсор переключают только на стоянке: «Назад», «Нейтраль», «Вперёд».",
                "Крути штурвал контроллера: М1–М4 — маневровые позиции для трогания, Х5–Х33 — ходовые для разгона. Конструктивная скорость ВЛ-80 — 110 км/ч, выше не поднимай."
            ]
        },
        {
            title: "Глава 3. Бдительность машиниста (РБМ)",
            items: [
                "Устройство безопасности следит, не уснул ли машинист: каждые 30–40 секунд оно требует подтверждения бдительности.",
                "Когда оранжевая кнопка мигает — нажми её (или клавишу B) в течение 3 секунд.",
                "Не успел — срабатывает автостоп ЭПК: тяга снимается, поезд экстренно тормозит. Так же это работает и в реальной кабине."
            ]
        },
        {
            title: "Глава 4. Пожар в отсеке",
            items: [
                "Если из двигательного отсека пошёл дым — счёт на секунды: у тебя 10 секунд, чтобы нажать красную кнопку «Экстренное тушение отсека».",
                "Во время пожара тяга отключается автоматически: сначала потуши очаг, потом разгоняйся заново.",
                "Не потушил — поездка прервана. В реальности пожар на локомотиве — самая страшная неисправность, поэтому на ВЛ-80 огнетушители установлены в каждой секции."
            ]
        },
        {
            title: "Глава 5. Остановка на станции",
            items: [
                "К станции «Луговая» подойди заранее со сниженной скоростью: тормозной путь грузового поезда — сотни метров.",
                "Тормози краном машиниста плавно: чем раньше начал торможение, тем мягче остановка.",
                "Остановись в створе платформы ±250 м: чем точнее остановка, тем выше очки. 100 очков — идеально в створ."
            ]
        }
    ];

    let page = 0;
    let overlay = null;

    function renderPage() {
        const ch = CHAPTERS[page];
        const body = overlay.querySelector(".book-page");
        body.innerHTML = "<h3>" + ch.title + "</h3><ul>" + ch.items.map(function (s) { return "<li>" + s + "</li>"; }).join("") + "</ul>";
        overlay.querySelector(".book-prev").disabled = page === 0;
        overlay.querySelector(".book-next").disabled = page === CHAPTERS.length - 1;
        overlay.querySelector(".book-num").textContent = "Страница " + (page + 1) + " из " + CHAPTERS.length;
    }

    function openBook() {
        if (overlay) return;
        overlay = document.createElement("div");
        overlay.className = "book-overlay";
        overlay.innerHTML =
            '<div class="book-modal" role="dialog" aria-label="Руководство машиниста">' +
            '<div class="book-cover"><h2>Запуск и эксплуатация электровоза ВЛ-80</h2><p>Руководство машиниста · учебное издание проекта Qwaak</p></div>' +
            '<div class="book-page"></div>' +
            '<div class="book-nav"><button type="button" class="book-prev">‹ Назад</button><span class="book-num"></span><button type="button" class="book-next">Далее ›</button></div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.addEventListener("click", function (e) { if (e.target === overlay) closeBook(); });
        overlay.querySelector(".book-prev").addEventListener("click", function () { if (page > 0) { page--; renderPage(); } });
        overlay.querySelector(".book-next").addEventListener("click", function () { if (page < CHAPTERS.length - 1) { page++; renderPage(); } });
        renderPage();
    }

    function closeBook() {
        if (overlay) { overlay.remove(); overlay = null; }
    }

    function addBookButton() {
        if (document.getElementById("btnBook")) return;
        const keys = document.querySelector(".sim-keys");
        if (!keys) return;
        const b = document.createElement("button");
        b.type = "button";
        b.id = "btnBook";
        b.className = "sim-key sim-key-book";
        b.textContent = "Руководство (книжка)";
        b.addEventListener("click", function () {
            if (window.SimAudio) window.SimAudio.click();
            openBook();
        });
        keys.appendChild(b);
    }

    addBookButton();
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeBook(); });
})();
