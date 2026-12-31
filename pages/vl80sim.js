/* Симулятор управления ВЛ-80 — учебная игра-кабина.
   Динамика упрощена и ускорена примерно втрое, приборы условные.
   Порядок запуска повторяет реальный: пантограф -> ГВ -> реверсор -> тяга. */
"use strict";

(function () {
    const canvas = document.getElementById("simView");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    /* ---------- позиции контроллера ---------- */
    const POS_LABELS = ["0 (о)"];
    for (let i = 1; i <= 4; i++) POS_LABELS.push("М" + i);
    for (let i = 1; i <= 33; i++) POS_LABELS.push("Х" + i);
    const NPOS = POS_LABELS.length; /* 38: 0 + 4 маневровые + 33 ходовые */

    const STATIONS = [
        { km: 5, name: "Разъезд Сортировочный" },
        { km: 10, name: "Островная" },
        { km: 15, name: "Луговая", final: true }
    ];

    const st = {
        pos: 0,
        rev: "n",
        pantR: false,
        pantF: false,
        gv: false,
        brake: 0,
        light: false,
        v: 0,
        dist: 0,
        msg: "Подняй пантограф и включи главный выключатель.",
        passed: [],
        ended: false,
        score: null
    };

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

    /* тики приборов: от -120 до +120 градусов */
    function buildTicks(g, n) {
        if (!g) return;
        let html = "";
        for (let i = 0; i <= n; i++) {
            const ang = -120 + i * (240 / n);
            const big = i % 4 === 0;
            const r1 = big ? 38 : 43;
            const a = ang * Math.PI / 180;
            const x1 = 60 + r1 * Math.sin(a);
            const y1 = 60 - r1 * Math.cos(a);
            const x2 = 60 + 48 * Math.sin(a);
            const y2 = 60 - 48 * Math.cos(a);
            html += '<line class="' + (big ? "big" : "") + '" x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
        }
        g.innerHTML = html;
    }
    buildTicks($("ticksSpeed"), 12);
    buildTicks($("ticksAmp"), 12);

    /* ---------- звук ---------- */
    let audio = null;
    function ensureAudio() {
        if (!audio) {
            try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
        }
        if (audio && audio.state === "suspended") audio.resume();
        return audio;
    }
    let humOsc = null, humGain = null;
    function humOn() {
        const ac = ensureAudio();
        if (!ac || humOsc) return;
        humOsc = ac.createOscillator();
        humGain = ac.createGain();
        humOsc.type = "sawtooth";
        humGain.gain.value = 0.015;
        humOsc.connect(humGain).connect(ac.destination);
        humOsc.frequency.value = 60;
        humOsc.start();
    }
    function humOff() {
        if (humOsc) { try { humOsc.stop(); } catch (e) { } humOsc = null; humGain = null; }
    }
    function horn() {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        [392, 494].forEach(function (freq) {
            const o = ac.createOscillator();
            const g = ac.createGain();
            o.type = "sine";
            o.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.08);
            g.gain.setValueAtTime(0.18, t0 + 0.9);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3);
            o.connect(g).connect(ac.destination);
            o.start(t0);
            o.stop(t0 + 1.35);
        });
        btnHorn.classList.add("on");
        setTimeout(function () { btnHorn.classList.remove("on"); }, 1300);
    }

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
        if (hasNet && st.gv && st.pos > 0) {
            let f = tractionRel(st.pos) * 450;
            f *= Math.max(0.25, 1 - Math.abs(st.v) / 160);
            F = st.rev === "f" ? f : (st.rev === "r" ? -f : 0);
        }
        const W = 10 + 0.004 * st.v * st.v;
        const B = st.brake / 100 * 320;
        const M = 1800, K = 3;
        const moving = Math.abs(st.v) > 0.05;
        let a = 0;
        if (moving) {
            const dir = st.v > 0 ? 1 : -1;
            const dec = (W + B) / M * K;
            const acc = F / M * K;
            a = acc * dir - dec * dir; /* знак совпадает со скоростью */
            if (dir > 0) a = acc - dec; else a = dec - acc;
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

        /* сообщения */
        if (Math.abs(st.v) > 110) say("Внимание! Превышена конструктивная скорость 110 км/ч — сбрось позицию.");

        /* станции */
        for (const s of STATIONS) {
            if (Math.abs(st.dist - s.km) < 0.05 && st.passed.indexOf(s.km) === -1 && Math.abs(st.v) > 0.5) {
                st.passed.push(s.km);
                if (!s.final) say("Станция «" + s.name + "» пройдена на ходу. Следующая — через " + (STATIONS[STATIONS.indexOf(s) + 1].km - s.km) + " км.");
            }
        }
        const fin = STATIONS[STATIONS.length - 1];
        if (!st.ended && Math.abs(st.dist - fin.km) <= 0.25 && Math.abs(st.v) < 0.6) {
            st.ended = true;
            const errM = Math.round(Math.abs(st.dist - fin.km) * 1000);
            st.score = Math.max(10, Math.round(100 - errM / 5));
            say("Поздравляю, машинист! Поезд остановлен в створе станции «Луговая»: ошибка " + errM + " м, очки: " + st.score + "/100.");
        }
    }

    /* ---------- вид из кабины ---------- */
    function resize() {
        const r = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.round(r.width * dpr)) {
            canvas.width = Math.round(r.width * dpr);
            canvas.height = Math.round(r.height * dpr);
        }
    }

    function draw(time) {
        resize();
        const W = canvas.width, H = canvas.height;
        const dpr = window.devicePixelRatio || 1;
        ctx.clearRect(0, 0, W, H);
        const horizon = H * 0.36;
        /* небо и земля */
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, "#7fa8d9");
        sky.addColorStop(1, "#d7e5f2");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, horizon + 1);
        ctx.fillStyle = "#7c8b6d";
        ctx.fillRect(0, horizon, W, H - horizon);
        const ground = ctx.createLinearGradient(0, horizon, 0, H);
        ground.addColorStop(0, "#8a997a");
        ground.addColorStop(1, "#4d5a43");
        ctx.fillStyle = ground;
        ctx.fillRect(0, horizon, W, H - horizon);

        const f = 320 * dpr, camH = 2.2 * dpr, cx = W / 2;
        const zcam = (st.dist * 1000) % 100;
        function proj(z, x, y) {
            const zz = Math.max(0.6, z - zcam);
            const s = f / (zz + f * 0.06);
            return [cx + x * s, horizon + (camH - y) * s];
        }

        /* шпалы каждые 4 м */
        ctx.strokeStyle = "#4a3a2a";
        ctx.lineWidth = 2.2 * dpr;
        const zstart = Math.floor(st.dist * 1000 / 4) * 4;
        for (let zi = 0; zi < 16; zi++) {
            const z = zstart + zi * 4;
            if (z - zcam < 0.6) continue;
            const a = proj(z, -3.4, 0), b = proj(z, 3.4, 0);
            if (a[1] > H + 4) continue;
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.stroke();
        }
        /* рельсы */
        ctx.strokeStyle = "#5a616b";
        ctx.lineWidth = 3.4 * dpr;
        [[-1.44], [1.44]].forEach(function (rx) {
            const a = proj(1, rx[0], 0.18), b = proj(140, rx[0], 0.18);
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.stroke();
        });
        /* столбы контактной сети каждые 50 м */
        const pstart = Math.floor(st.dist * 1000 / 50) * 50;
        for (let pi = 0; pi < 4; pi++) {
            const z = pstart + pi * 50;
            if (z - zcam < 1) continue;
            const top = proj(z, -3.4, 6.2), bot = proj(z, -3.4, 0), top2 = proj(z, 3.4, 6.2);
            ctx.strokeStyle = "#565b64";
            ctx.lineWidth = 3 * dpr;
            ctx.beginPath();
            ctx.moveTo(bot[0], bot[1]);
            ctx.lineTo(top[0], top[1]);
            ctx.lineTo(top2[0], top2[1]);
            ctx.stroke();
            /* провод к следующему столбу */
            const next = proj(z + 50, -3.4, 5.8);
            if (pi < 3) {
                ctx.lineWidth = 1.2 * dpr;
                ctx.beginPath();
                ctx.moveTo(top[0], top[1] + 6 * dpr);
                ctx.lineTo(next[0], next[1]);
                ctx.stroke();
            }
        }
        /* километровые столбики */
        const kstart = Math.floor(st.dist / 1) * 1;
        for (let k = 0; k < 2; k++) {
            const zk = (kstart + k) * 1000;
            if (zk - zcam < 1) continue;
            const p = proj(zk, -5.5, 1.2);
            ctx.fillStyle = "#e8eaf0";
            ctx.fillRect(p[0] - 6 * dpr, p[1] - 40 * dpr, 12 * dpr, 40 * dpr);
            ctx.fillStyle = "#333a44";
            ctx.font = (9 * dpr) + "px sans-serif";
            ctx.fillText(String(kstart + k), p[0] - 6 * dpr, p[1] - 24 * dpr);
        }
        /* табличка станции */
        for (const s of STATIONS) {
            const zs = s.km * 1000;
            const dz = zs - zcam;
            if (dz > -60 && dz < 140) {
                const p = proj(zs, 5.5, 2.4), p2 = proj(zs, 5.5, 4.4);
                ctx.strokeStyle = "#565b64";
                ctx.lineWidth = 3 * dpr;
                ctx.beginPath();
                ctx.moveTo(p[0], p[1]);
                ctx.lineTo(p2[0], p2[1]);
                ctx.stroke();
                const fs = Math.max(8, 26 / Math.max(1, dz / 30) * dpr);
                ctx.fillStyle = "#1f66c2";
                ctx.fillRect(p2[0], p2[1] - fs * 1.7, fs * s.name.length * 0.62, fs * 1.5);
                ctx.fillStyle = "#ffffff";
                ctx.font = fs + "px sans-serif";
                ctx.fillText(s.name, p2[0] + fs * 0.3, p2[1] - fs * 0.55);
            }
        }
        /* прожектор */
        if (st.light) {
            const g = ctx.createRadialGradient(cx, horizon + H * 0.05, 10 * dpr, cx, horizon + H * 0.3, W * 0.5);
            g.addColorStop(0, "rgba(255,255,220,0.18)");
            g.addColorStop(1, "rgba(255,255,220,0)");
            ctx.fillStyle = g;
            ctx.fillRect(0, horizon, W, H - horizon);
        }
    }

    /* ---------- HUD ---------- */
    function setNeedle(el, val, max) {
        const deg = -120 + Math.max(0, Math.min(max, val)) / max * 240;
        el.setAttribute("transform", "rotate(" + deg.toFixed(1) + " 60 60)");
    }

    let hudT = 0;
    function updateHud(dt) {
        hudT += dt;
        if (hudT < 0.12) return;
        hudT = 0;
        const I = (st.gv && (st.pantR || st.pantF) && st.pos > 0) ? Math.round(120 + tractionRel(st.pos) * 820) : 0;
        setNeedle(needleSpeed, Math.abs(st.v), 120);
        setNeedle(needleAmp, I, 1000);
        numSpeed.textContent = String(Math.round(Math.abs(st.v)));
        numAmp.textContent = String(I);
        lampPant.className = "lamp " + (st.pantR || st.pantF ? "on-amber" : "");
        lampNet.className = "lamp " + (st.gv && (st.pantR || st.pantF) ? "on-green" : "");
        lampTraction.className = "lamp " + (I > 0 ? "on-blue" : "");
        lampBrake.className = "lamp " + (st.brake > 50 ? "on-red" : "");
        posLabel.textContent = "Позиция: " + POS_LABELS[st.pos];
        const fin = STATIONS[STATIONS.length - 1];
        const toFin = fin.km - st.dist;
        statusText.textContent = "Пройдено: " + st.dist.toFixed(2) + " км · До «Луговой»: " + toFin.toFixed(2) + " км" + (st.score !== null ? " · Очки: " + st.score : "");
        msgText.textContent = st.msg;
        if (humGain) humGain.gain.value = I > 0 ? 0.012 : 0.004;
        if (humOsc) humOsc.frequency.value = 55 + Math.abs(st.v) * 1.8;
    }

    /* ---------- управление ---------- */
    function setPos(p) {
        st.pos = Math.max(0, Math.min(NPOS - 1, p));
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
            if (p !== st.pos) { setPos(p); if (st.pos > 0 && st.brake > 10 && Math.abs(st.v) < 0.05) say("Поезд не тронется: отпусти тормоз краном машиниста."); }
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
            if (st.rev === "n") say("Реверсор в нейтрали — тяги нет.");
            else say("Реверсор: " + (st.rev === "f" ? "вперёд" : "назад") + ".");
        });
    });

    function togglePant(which) {
        const btn = which === "r" ? btnPantR : btnPantF;
        const key = which === "r" ? "pantR" : "pantF";
        if (st[key]) {
            if (st.gv) { say("Сначала отключи главный выключатель."); return; }
            if ((which === "r" ? st.pantF : st.pantR)) { /* второй остаётся */ }
            st[key] = false;
            btn.classList.remove("on");
            if (st.gv) { st.gv = false; btnGv.classList.remove("on"); humOff(); }
            say("Пантограф опущен.");
        } else {
            st[key] = true;
            btn.classList.add("on");
            say("Пантограф поднят. Теперь включи главный выключатель.");
        }
    }
    btnPantR.addEventListener("click", function () { togglePant("r"); });
    btnPantF.addEventListener("click", function () { togglePant("f"); });

    btnGv.addEventListener("click", function () {
        if (st.gv) {
            st.gv = false;
            btnGv.classList.remove("on");
            humOff();
            say("Главный выключатель отключён.");
        } else {
            if (!(st.pantR || st.pantF)) { say("Нельзя: сначала подними пантограф!"); return; }
            st.gv = true;
            btnGv.classList.add("on");
            humOn();
            say("Сеть 25 кВ под напряжением. Поставь реверсор «Вперёд» и отпусти тормоз.");
        }
    });

    btnLight.addEventListener("click", function () {
        st.light = !st.light;
        btnLight.classList.toggle("on-amber", st.light);
        say(st.light ? "Прожектор включён." : "Прожектор выключен.");
    });

    btnHorn.addEventListener("click", horn);
    btnReset.addEventListener("click", function () {
        st.pos = 0; st.rev = "n"; st.pantR = false; st.pantF = false; st.gv = false;
        st.brake = 0; st.light = false; st.v = 0; st.dist = 0;
        st.passed = []; st.ended = false; st.score = null;
        brakeRange.value = "0";
        btnPantR.classList.remove("on"); btnPantF.classList.remove("on");
        btnGv.classList.remove("on"); btnLight.classList.remove("on-amber");
        humOff(); setPos(0); updateRevButtons();
        say("Поездка сброшена. Подняй пантограф и включи главный выключатель.");
    });

    brakeRange.addEventListener("input", function () {
        st.brake = parseInt(brakeRange.value, 10);
        if (st.brake >= 100) say("Экстренное торможение!");
    });

    document.addEventListener("keydown", function (e) {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === "ArrowUp") { e.preventDefault(); setPos(st.pos + 1); }
        else if (e.key === "ArrowDown") { e.preventDefault(); setPos(st.pos - 1); }
        else if (e.key === " " ) { e.preventDefault(); horn(); }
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
        draw(now);
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
