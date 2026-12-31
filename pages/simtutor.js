/* Интерактивный туториал по запуску ВЛ-80 (v2).
   Подключение: <script src="simtutor.js"></script> после vl80sim.js.
   Создаёт кнопку «Туториал» на пульте, ведёт по шагам и подсвечивает кнопку,
   которую нужно нажать (класс .tutor-glow). Состояние читает из DOM пульта:
   лампы, реверсор, кран машиниста, подпись позиции и спидометр. */
"use strict";
(function () {
    const hud = document.querySelector(".sim-hud");
    const keys = document.querySelector(".sim-keys");
    if (!hud || !keys) return;
    function byId(id) { return document.getElementById(id); }
    function lit(el) { return !!el && /on-(green|amber|blue|red)/.test(el.className); }
    function num(el) {
        const m = el && el.textContent.match(/[\d.,]+/);
        return m ? parseFloat(m[0].replace(",", ".")) : 0;
    }
    const steps = [
        { t: "Подними пантограф — нажми «Пантограф передний».",
            target: "#btnPantF",
            ok: function () { return lit(byId("lampPant")); } },
        { t: "Включи главный выключатель. Лампа «Сеть 25 кВ» мигает, пока запускаются преобразователи — подожди 2 секунды.",
            target: "#btnGv",
            ok: function () { return lit(byId("lampNet")); } },
        { t: "Переведи реверсор на «Вперёд».",
            target: ".rev-btn[data-rev='f']",
            ok: function () {
                const b = document.querySelector(".rev-btn.on");
                return !!b && b.getAttribute("data-rev") === "f";
            } },
        { t: "Отпусти тормоз: кран машиниста — в 0.",
            target: "#brakeRange",
            ok: function () {
                const r = byId("brakeRange");
                return !!r && parseFloat(r.value) === 0;
            } },
        { t: "Дай тягу: крути штурвал (или кнопка «+ Позиция») до позиции 5 и выше.",
            target: "#wheel",
            ok: function () { return num(byId("posLabel")) >= 5; } },
        { t: "Разгонись до 40 км/ч. И запомни: раз в 30–40 секунд мигает оранжевая кнопка «Бдительность» — успевай её нажимать, иначе автостоп затормозит поезд.",
            target: "#btnRbm",
            ok: function () { return num(byId("numSpeed")) >= 40; } },
        { t: "Если из отсека пойдёт дым — загорится красная кнопка «Экстренное тушение отсека». Жми её не позднее 10 секунд.",
            target: null,
            ok: null },
        { t: "Доведи поезд до «Луговой», тормози краном и остановись в створе ±250 м.",
            target: "#brakeRange",
            ok: null }
    ];
    let timer = null, idx = 0, box = null, btn = null, glowEl = null;
    function beep() {
        if (window.SimAudio && window.SimAudio.click) window.SimAudio.click();
    }
    function setGlow(sel) {
        if (glowEl) glowEl.classList.remove("tutor-glow");
        glowEl = sel ? document.querySelector(sel) : null;
        if (glowEl) glowEl.classList.add("tutor-glow");
    }
    function render() {
        if (!box) return;
        box.querySelector(".tutor-title").textContent =
            "Туториал: шаг " + Math.min(idx + 1, steps.length) + " из " + steps.length;
        const lis = box.querySelectorAll(".tutor-steps li");
        for (let i = 0; i < lis.length; i++) {
            lis[i].className = i < idx ? "done" : (i === idx ? "active" : "");
        }
        const next = box.querySelector(".tutor-next");
        const s = steps[idx];
        if (next) {
            if (s && s.ok === null) {
                next.hidden = false;
                next.textContent = idx === steps.length - 1 ? "Завершить" : "Дальше";
            } else {
                next.hidden = true;
            }
        }
        setGlow(s && s.target ? s.target : null);
    }
    function stop() {
        if (timer) { clearInterval(timer); timer = null; }
        setGlow(null);
        if (box) box.hidden = true;
        if (btn) btn.classList.remove("on-amber");
    }
    function finish() {
        if (timer) { clearInterval(timer); timer = null; }
        setGlow(null);
        if (box) {
            box.querySelector(".tutor-title").textContent = "Туториал завершён";
            const lis = box.querySelectorAll(".tutor-steps li");
            for (let i = 0; i < lis.length; i++) lis[i].className = "done";
            const next = box.querySelector(".tutor-next");
            if (next) {
                next.hidden = false;
                next.textContent = "Закрыть";
                next.dataset.fin = "1";
            }
        }
        if (btn) btn.classList.remove("on-amber");
        beep();
    }
    function nextClick() {
        const b = box.querySelector(".tutor-next");
        if (b && b.dataset.fin === "1") { stop(); return; }
        if (idx >= steps.length) return;
        idx++;
        beep();
        if (idx >= steps.length) finish(); else render();
    }
    function check() {
        if (idx >= steps.length) return;
        const s = steps[idx];
        if (s.ok && s.ok()) {
            idx++;
            beep();
            if (idx >= steps.length) finish(); else render();
        }
    }
    function start() {
        if (timer) clearInterval(timer);
        if (!box) {
            box = document.createElement("div");
            box.className = "tutor-box";
            box.hidden = true;
            const title = document.createElement("p");
            title.className = "tutor-title";
            const ol = document.createElement("ol");
            ol.className = "tutor-steps";
            steps.forEach(function (s, i) {
                const li = document.createElement("li");
                li.textContent = (i + 1) + ". " + s.t;
                ol.appendChild(li);
            });
            const row = document.createElement("div");
            row.className = "tutor-btn-row";
            const nextB = document.createElement("button");
            nextB.type = "button";
            nextB.className = "tutor-stop tutor-next";
            nextB.hidden = true;
            nextB.addEventListener("click", nextClick);
            const stopB = document.createElement("button");
            stopB.type = "button";
            stopB.className = "tutor-stop";
            stopB.textContent = "Стоп";
            stopB.addEventListener("click", stop);
            row.appendChild(nextB);
            row.appendChild(stopB);
            box.appendChild(title);
            box.appendChild(ol);
            box.appendChild(row);
            hud.appendChild(box);
        }
        idx = 0;
        box.hidden = false;
        const nextB = box.querySelector(".tutor-next");
        if (nextB) nextB.dataset.fin = "";
        render();
        timer = setInterval(check, 350);
        if (btn) btn.classList.add("on-amber");
        beep();
    }
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sim-key sim-key-tutor";
    btn.textContent = "Туториал";
    btn.addEventListener("click", function () {
        if (box && !box.hidden) stop(); else start();
    });
    keys.insertBefore(btn, keys.firstChild);
})();
