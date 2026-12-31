/* Симулятор управления ВЛ-80 — учебная игра-кабина (v8).
   Здесь — физика, HUD и управление. Звук: pages/simaudio.js.
   Спидометр и книжка руководства: pages/simdash.js, туториал с подсветкой кнопок:
   pages/simtutor.js. Порядок запуска: пантограф -> БВ (готовность ~2 с) ->
   реверсор -> тяга. Реалистичность: ЭПК-бдительность (РБМ) каждые 30-40 с в
   движении и случайный пожар в двигательном отсеке (кнопка экстренного тушения). */
"use strict";

(function () {
    const SA = window.SimAudio;
    let SV = window.SimView;
    if (!SV && document.getElementById("simView")) {
        const tag = document.createElement("script");
        tag.src = "simview.js";
        document.head.appendChild(tag);
    }
    function useSV() { if (!SV) SV = window.SimView; return SV; }

    /* ---------- позиции контроллера ---------- */
    const POS_LABELS = ["0 (о)"];
    for (let i = 1; i <= 4; i++) POS_LABELS.push("М" + i);
    for (let i = 1; i <= 33; i++) POS_LABELS.push("Х" + i);
    const NPOS = POS_LABELS.length;

    const STATIONS = [
        { km: 5, name: "Разъезд Сортировочный" },
        { km: 10, name: "Островная" },
        { km: 15, name: "Луговая", final: true }
    ];
    window.SimStations = STATIONS;

    const st = {
        pos: 0, rev: "n", pantR: false, pantF: false, gv: false,
        brake: 0, light: false, v: 0, dist: 0,
        weather: "rain",
        msg: "Подняй пантограф и включи главный выключатель.",
        passed: [], ended: false, score: null, lastJoint: -1,
        gvAt: 0, netReady: false,
        rbmDue: 0, rbmWarned: false,
        fireNext: 0, fireActive: false, fireDone: false, fireUntil: 0
    };
    const sv0 = useSV();
    if (sv0) sv0.setState(st);

    /* ---------- DOM ---------- */
    const $ = function (id) { return document.getElementById(id); };
    const posLabel = $("posLabel"), msgText = $("msgText"), statusText = $("statusText"), taskText = $("taskText");
    const needleSpeed = $("needleSpeed"), needleAmp = $("needleAmp");
    const numSpeed = $("numSpeed"), numAmp = $("numAmp");
    const lampPant = $("lampPant"), lampNet = $("lampNet"), lampTraction = $("lampTraction"), lampBrake = $("lampBrake");
    const wheel = $("wheel"), wheelFace = $("wheelFace");
    const brakeRange = $("brakeRange");
    const btnPantR = $("btnPantR"), btnPantF = $("btnPantF"), btnGv = $("btnGv"), btnLight = $("btnLight"), btnHorn = $("btnHorn"), btnReset = $("btnReset");
    const posUp = $("posUp"), posDown = $("posDown");
    const revBtns = document.querySelectorAll(".rev-btn");

    /* ---------- кнопка погоды (создаётся динамически) ---------- */
    const btnWeather = document.createElement("button");
    btnWeather.id = "btnWeather";
    btnWeather.className = (btnLight.className || "btn").replace("on-amber", "").trim() || "btn";
    btnLight.parentNode.insertBefore(btnWeather, btnLight.nextSibling);
    function setWeather(w) {
        st.weather = w;
        btnWeather.textContent = w === "rain" ? "Дождь: вкл" : "Дождь: выкл";
        btnWeather.classList.toggle("on", w === "rain");
        say(w === "rain" ? "Пошёл дождь. Дворники работают." : "Распогодилось.");
    }
    setWeather("rain");
    btnWeather.addEventListener("click", function () {
        SA.click();
        setWeather(st.weather === "rain" ? "clear" : "rain");
    });

    /* ---------- РБМ (бдительность) и кнопка экстренного тушения ---------- */
    const btnRbm = document.createElement("button");
    btnRbm.id = "btnRbm";
    btnRbm.className = "sim-key sim-key-rbm";
    btnRbm.textContent = "Бдительность (РБМ)";
    btnRbm.addEventListener("click", function () { SA.click(); pressRbm(); });
    btnWeather.parentNode.appendChild(btnRbm);

    const btnFire = document.createElement("button");
    btnFire.id = "btnFire";
    btnFire.className = "sim-key sim-key-fire";
    btnFire.textContent = "Экстренное тушение отсека";
    btnFire.hidden = true;
    btnFire.addEventListener("click", function () { SA.click(); putOutFire(); });
    btnWeather.parentNode.appendChild(btnFire);

    function buildTicks(g, n) {
        if (!g) return;
        let html = "";
        for (let i = 0; i <= n; i++) {
            const ang = -120 + i * (240 / n);
            const big = i % 4 === 0;
            const r1 = big ? 38 : 43;
            const a = ang * Math.PI / 180;
            const x1 = 60 + r1 * Math.sin(a), y1 = 60 - r1 * Math.cos(a);
            const x2 = 60 + 48 * Math.sin(a), y2 = 60 - 48 * Math.cos(a);
            html += '<line class="' + (big ? "big" : "") + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
        }
        g.innerHTML = html;
    }
    buildTicks($("ticksSpeed"), 12);
    buildTicks($("ticksAmp"), 12);

    /* ---------- физика ---------- */
    function tractionRel(pos) {
        if (pos === 0) return 0;
        if (pos <= 4) return [0, 0.06, 0.10, 0.14, 0.18][pos];
        return 0.22 + (pos - 5) * (0.78 / 32);
    }
    function say(text) { st.msg = text; }

    function step(dt) {
        if (st.ended) return;
        const hasNet = st.pantR || st.pantF;
        let F = 0;
        if (hasNet && st.gv && st.netReady && !st.fireActive && st.pos > 0) {
            let f = tractionRel(st.pos) * 450;
            f *= Math.max(0.25, 1 - Math.abs(st.v) / 160);
            F = st.rev === "f" ? f : (st.rev === "r" ? -f : 0);
        }
        const W2 = 10 + 0.004 * st.v * st.v;
        const B = st.brake / 100 * 320;
        const M = 1800, K = 3;
        const moving = Math.abs(st.v) > 0.05;
        let a = 0;
        if (moving) {
            const dec = (W2 + B) / M * K;
            const acc = F / M * K;
            a = st.v > 0 ? acc - dec : dec - acc;
        } else if (st.brake < 10) {
            a = F / M * K;
        } else {
            a = 0;
            if (st.pos > 0 && hasNet && st.gv) say("Отпусти тормоз, чтобы тронуться.");
        }
        st.v += a * dt * 3.6;
        if (Math.abs(st.v) < 0.05 && Math.abs(F) < 1) st.v = 0;
        st.v = Math.max(-40, Math.min(112, st.v));
        st.dist += st.v * dt / 3600;
        if (st.dist < -0.1) { st.dist = -0.1; st.v = 0; }

        if (Math.abs(st.v) > 110) say("Внимание! Превышена конструктивная скорость 110 км/ч — сбрось позицию.");

        for (const s of STATIONS) {
            if (Math.abs(st.dist - s.km) < 0.05 && st.passed.indexOf(s.km) === -1 && Math.abs(st.v) > 0.5) {
                st.passed.push(s.km);
                if (!s.final) say("Станция «" + s.name + "» пройдена на ходу.");
            }
        }
        const fin = STATIONS[STATIONS.length - 1];
        if (!st.ended && Math.abs(st.dist - fin.km) <= 0.25 && Math.abs(st.v) < 0.6) {
            st.ended = true;
            const errM = Math.round(Math.abs(st.dist - fin.km) * 1000);
            st.score = Math.max(10, Math.round(100 - errM / 5));
            say("Поздравляю, машинист! Остановка в створе «Луговой»: ошибка " + errM + " м, очки: " + st.score + "/100.");
        }

        const joint = Math.floor(Math.abs(st.dist) * 1000 / 25);
        if (joint !== st.lastJoint && Math.abs(st.v) > 1) {
            st.lastJoint = joint;
            SA.clack(st.v);
        } else if (joint !== st.lastJoint) st.lastJoint = joint;
    }

    /* ---------- HUD ---------- */
    let needleV = 0, needleA = 0, hudT = 0;
    function setNeedle(el, val, max) {
        el.setAttribute("transform", "rotate(" + (-120 + val / max * 240).toFixed(1) + " 60 60)");
    }

    function updateHud(dt) {
        hudT += dt;
        if (hudT < 0.1) return;
        hudT = 0;
        const I = (st.gv && (st.pantR || st.pantF) && st.pos > 0) ? Math.round(120 + tractionRel(st.pos) * 820) : 0;
        needleV += (Math.abs(st.v) - needleV) * 0.22;
        needleA += (I - needleA) * 0.18;
        setNeedle(needleSpeed, needleV, 120);
        setNeedle(needleAmp, needleA, 1000);
        numSpeed.textContent = String(Math.round(Math.abs(st.v)));
        numAmp.textContent = String(Math.round(needleA));
        const nowMs = performance.now();
        if (st.gv && !st.netReady && nowMs - st.gvAt > 2000) {
            st.netReady = true;
            say("Преобразователи запущены. Сеть 25 кВ — готов к тяге.");
        }
        const netBlink = st.gv && (st.pantR || st.pantF) && !st.netReady && Math.floor(nowMs / 140) % 2 === 0;
        lampPant.className = "lamp " + (st.pantR || st.pantF ? "on-amber" : "");
        lampNet.className = "lamp " + (st.gv && (st.pantR || st.pantF) && (st.netReady || netBlink) ? "on-green" : "");
        if (window.SimDash && window.SimDash.set) window.SimDash.set(Math.abs(st.v));
        lampTraction.className = "lamp " + (I > 0 ? "on-blue" : "");
        lampBrake.className = "lamp " + (st.brake > 50 ? "on-red" : "");
        posLabel.textContent = "Позиция: " + POS_LABELS[st.pos];
        const fin = STATIONS[STATIONS.length - 1];
        statusText.textContent = "Пройдено: " + st.dist.toFixed(2) + " км · До «Луговой»: " + (fin.km - st.dist).toFixed(2) + " км" + (st.score !== null ? " · Очки: " + st.score : "");
        msgText.textContent = st.msg;
        if (SA.ready()) {
            const rel = tractionRel(st.pos);
            SA.humSet(I > 0 ? 0.016 + rel * 0.028 : 0.011, 42 + Math.abs(st.v) * 1.35);
            SA.rollSet(Math.min(0.05, Math.sqrt(Math.abs(st.v)) * 0.005), 260 + Math.abs(st.v) * 2.2);
        }
    }

    /* ---------- безопасность: РБМ и пожар ---------- */
    function pressRbm() {
        if (st.rbmDue === 0) return;
        st.rbmDue = 0;
        btnRbm.classList.remove("on-amber");
        say("Бдительность подтверждена.");
    }
    function armRbm(t) {
        st.rbmDue = t + 30000 + Math.floor(Math.random() * 10000);
        st.rbmWarned = false;
    }
    function putOutFire() {
        if (!st.fireActive) return;
        st.fireActive = false;
        btnFire.hidden = true;
        btnFire.classList.remove("on-red");
        say("Очаг потушен. Продолжай поездку — следи за приборами.");
    }
    function safetyTick(t) {
        if (st.ended) return;
        const moving = Math.abs(st.v) > 1;
        if (st.rbmDue === 0 && moving) armRbm(t);
        if (st.rbmDue > 0 && !moving) { st.rbmDue = 0; btnRbm.classList.remove("on-amber"); }
        if (st.rbmDue > 0) {
            if (t > st.rbmDue) {
                st.rbmDue = 0;
                btnRbm.classList.remove("on-amber");
                setPos(0);
                brakeRange.value = "100";
                st.brake = 100;
                SA.hiss(false);
                say("ЭПК: бдительность не подтверждена — автостоп! Тяга снята, поезд заторможен.");
                armRbm(t);
            } else if (t > st.rbmDue - 3000 && !st.rbmWarned) {
                st.rbmWarned = true;
                btnRbm.classList.add("on-amber");
                say("РБМ: подтверди бдительность! Кнопка мигает — нажми её.");
            }
        }
        if (st.fireNext === 0 && moving && st.netReady) st.fireNext = t + 60000 + Math.floor(Math.random() * 90000);
        if (st.fireNext > 0 && !st.fireActive && !st.fireDone && t > st.fireNext) {
            st.fireActive = true;
            st.fireDone = true;
            st.fireUntil = t + 10000;
            btnFire.hidden = false;
            say("ПОЖАР! Дым из двигательного отсека! Жми «Экстренное тушение отсека»!");
        }
        if (st.fireActive) {
            if (t > st.fireUntil) {
                st.fireActive = false;
                btnFire.hidden = true;
                st.ended = true;
                st.score = 0;
                st.v = 0;
                say("Поездка прервана: пожар не потушен за 10 секунд. Нажми «Сброс поездки».");
            } else if (Math.floor(t / 500) % 2 === 0) {
                btnFire.classList.add("on-red");
            } else {
                btnFire.classList.remove("on-red");
            }
        }
    }

    /* ---------- управление ---------- */
    function setPos(p) {
        const np = Math.max(0, Math.min(NPOS - 1, p));
        if (np !== st.pos) SA.click();
        st.pos = np;
        wheelFace.style.transform = "rotate(" + (-135 + st.pos * (270 / (NPOS - 1))).toFixed(1) + "deg)";
        posLabel.textContent = "Позиция: " + POS_LABELS[st.pos];
    }
    function updateRevButtons() {
        revBtns.forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-rev") === st.rev); });
    }

    wheel.addEventListener("pointerdown", function (e) {
        wheel.setPointerCapture(e.pointerId);
        const move = function (ev) {
            const r = wheel.getBoundingClientRect();
            const dx = ev.clientX - (r.left + r.width / 2);
            const dy = ev.clientY - (r.top + r.height / 2);
            let ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
            if (ang < -135) ang = -135;
            if (ang > 135) ang = 135;
            const p = Math.round((ang + 135) / 270 * (NPOS - 1));
            if (p !== st.pos) {
                setPos(p);
                if (st.pos > 0 && st.brake > 10 && Math.abs(st.v) < 0.05) say("Поезд не тронется: отпусти тормоз краном машиниста.");
            }
        };
        wheel.addEventListener("pointermove", move);
        wheel.addEventListener("pointerup", function () { wheel.removeEventListener("pointermove", move); }, { once: true });
    });

    posUp.addEventListener("click", function () { setPos(st.pos + 1); });
    posDown.addEventListener("click", function () { setPos(st.pos - 1); });

    revBtns.forEach(function (b) {
        b.addEventListener("click", function () {
            if (Math.abs(st.v) > 0.5) { say("Реверсор переключают только на стоянке!"); return; }
            st.rev = b.getAttribute("data-rev");
            updateRevButtons();
            SA.click();
            if (st.rev === "n") say("Реверсор в нейтрали — тяги нет.");
            else say("Реверсор: " + (st.rev === "f" ? "вперёд" : "назад") + ".");
        });
    });

    function togglePant(which) {
        const btn = which === "r" ? btnPantR : btnPantF;
        const key = which === "r" ? "pantR" : "pantF";
        if (st[key]) {
            if (st.gv) { say("Сначала отключи главный выключатель."); return; }
            st[key] = false;
            btn.classList.remove("on");
            say("Пантограф опущен.");
        } else {
            st[key] = true;
            btn.classList.add("on");
            SA.puff();
            say("Пантограф поднят. Теперь включи главный выключатель.");
        }
    }
    btnPantR.addEventListener("click", function () { togglePant("r"); });
    btnPantF.addEventListener("click", function () { togglePant("f"); });

    btnGv.addEventListener("click", function () {
        if (st.gv) {
            st.gv = false;
            btnGv.classList.remove("on");
            SA.humOff();
            SA.puff();
            say("Главный выключатель отключён.");
        } else {
            if (!(st.pantR || st.pantF)) { say("Нельзя: сначала подними пантограф!"); return; }
            st.gv = true;
            st.netReady = false;
            st.gvAt = performance.now();
            btnGv.classList.add("on");
            SA.puff();
            SA.humOn();
            SA.rollOn();
            say("БВ включён. Идёт запуск преобразователей и вентиляторов — подожди около 2 секунд.");
        }
    });

    btnLight.addEventListener("click", function () {
        st.light = !st.light;
        btnLight.classList.toggle("on-amber", st.light);
        SA.click();
        say(st.light ? "Прожектор включён." : "Прожектор выключен.");
    });

    /* тифон: держи кнопку или Space */
    btnHorn.addEventListener("pointerdown", function (e) { e.preventDefault(); SA.hornStart(); btnHorn.classList.add("on"); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
        btnHorn.addEventListener(ev, function () { SA.hornStop(); btnHorn.classList.remove("on"); });
    });

    btnReset.addEventListener("click", function () {
        st.pos = 0; st.rev = "n"; st.pantR = false; st.pantF = false; st.gv = false;
        st.brake = 0; st.light = false; st.v = 0; st.dist = 0;
        st.passed = []; st.ended = false; st.score = null;
        st.netReady = false;
        st.rbmDue = 0; st.rbmWarned = false;
        st.fireNext = 0; st.fireActive = false; st.fireDone = false; st.fireUntil = 0;
        btnFire.hidden = true; btnFire.classList.remove("on-red");
        btnRbm.classList.remove("on-amber");
        brakeRange.value = "0";
        btnPantR.classList.remove("on"); btnPantF.classList.remove("on");
        btnGv.classList.remove("on"); btnLight.classList.remove("on-amber");
        SA.hornStop(); SA.humOff(); SA.rollOff();
        setPos(0); updateRevButtons();
        say("Поездка сброшена. Подняй пантограф и включи главный выключатель.");
    });

    let lastBrake = 0;
    brakeRange.addEventListener("input", function () {
        const v = parseInt(brakeRange.value, 10);
        if (Math.abs(v - lastBrake) >= 5) {
            SA.hiss(v < lastBrake);
            lastBrake = v;
        }
        st.brake = v;
        if (st.brake >= 100) say("Экстренное торможение!");
    });

    document.addEventListener("keydown", function (e) {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === "ArrowUp") { e.preventDefault(); setPos(st.pos + 1); }
        else if (e.key === "ArrowDown") { e.preventDefault(); setPos(st.pos - 1); }
        else if (e.key === " " && !e.repeat) { e.preventDefault(); SA.hornStart(); btnHorn.classList.add("on"); }
        else if (e.key === "b" || e.key === "B" || e.key === "и" || e.key === "И") { pressRbm(); }
    });
    document.addEventListener("keyup", function (e) {
        if (e.key === " ") { SA.hornStop(); btnHorn.classList.remove("on"); }
    });

    /* ---------- главный цикл ---------- */
    taskText.textContent = "Задание: доведи поезд до станции «Луговая» (15 км) и остановись в створе ±250 м.";
    updateRevButtons();
    setPos(0);
    let last = performance.now();
    function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        step(dt);
        updateHud(dt);
        safetyTick(now);
        const sv = useSV();
        if (sv) sv.draw(now);
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
