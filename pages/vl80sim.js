/* Симулятор управления ВЛ-80 — учебная игра-кабина (v2).
   Динамика упрощена и ускорена примерно втрое, приборы условные.
   Порядок запуска повторяет реальный: пантограф -> ГВ -> реверсор -> тяга.
   Сцена: параллакс-ландшафт, кривая перегона, контактная сеть, светофоры.
   Звук: Web Audio — гул двигателей, стук колёс на стыках, шипение тормозов,
   пшик ГВ, щелчки контроллера, держащийся тифон. */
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
        pos: 0, rev: "n", pantR: false, pantF: false, gv: false,
        brake: 0, light: false, v: 0, dist: 0,
        msg: "Подняй пантограф и включи главный выключатель.",
        passed: [], ended: false, score: null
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

    /* детерминированный псевдослучайный хеш — сцена не мигает между кадрами */
    function hash(n) {
        const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return s - Math.floor(s);
    }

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

    /* ================== звуковой движок ================== */
    let AC = null, master = null, noiseBuf = null;
    function ensureAudio() {
        if (!AC) {
            try {
                AC = new (window.AudioContext || window.webkitAudioContext)();
                master = AC.createGain();
                master.gain.value = 0.9;
                master.connect(AC.destination);
                const len = AC.sampleRate * 2;
                noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
                const d = noiseBuf.getChannelData(0);
                for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            } catch (e) { AC = null; }
        }
        if (AC && AC.state === "suspended") AC.resume();
        return AC;
    }

    function noiseBurst(dur, fType, freq, q, vol, delay) {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime + (delay || 0);
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;
        const fl = ac.createBiquadFilter();
        fl.type = fType; fl.frequency.value = freq; fl.Q.value = q || 1;
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(fl).connect(g).connect(master);
        src.start(t0);
        src.stop(t0 + dur + 0.05);
    }

    function keyClick() { /* щелчок контроллера при смене позиции */
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "square"; o.frequency.value = 900;
        g.gain.setValueAtTime(0.05, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
        o.connect(g).connect(master);
        o.start(t0); o.stop(t0 + 0.05);
    }

    function clack(v) { /* стук колёс на стыках рельсов: тук-тук */
        const vol = Math.min(0.3, 0.05 + Math.abs(v) * 0.003);
        noiseBurst(0.07, "lowpass", 480, 1, vol);
        noiseBurst(0.05, "lowpass", 380, 1, vol * 0.55, 0.13);
    }

    function airPuff() { /* пшик сжатого воздуха: ГВ, кран */
        noiseBurst(0.5, "bandpass", 1800, 0.7, 0.13);
    }

    function brakeHiss(release) { /* шипение тормозов при изменении крана */
        noiseBurst(release ? 0.9 : 0.4, "highpass", 1400, 0.7, 0.07);
    }

    /* гул тяговых двигателей + вент */
    let hum = null;
    function humOn() {
        const ac = ensureAudio();
        if (!ac || hum) return;
        const g = ac.createGain(); g.gain.value = 0.012;
        const fl = ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 420;
        const o1 = ac.createOscillator(); o1.type = "sawtooth"; o1.frequency.value = 60;
        const o2 = ac.createOscillator(); o2.type = "sawtooth"; o2.frequency.value = 90;
        const g2 = ac.createGain(); g2.gain.value = 0.4;
        o1.connect(fl); o2.connect(g2).connect(fl);
        fl.connect(g).connect(master);
        o1.start(); o2.start();
        hum = { o1: o1, o2: o2, g: g, fl: fl };
    }
    function humOff() {
        if (!hum) return;
        try { hum.o1.stop(); hum.o2.stop(); } catch (e) { }
        hum = null;
    }
    function humSet(vol, freq) {
        if (!hum) return;
        const now = AC.currentTime;
        hum.g.gain.setTargetAtTime(vol, now, 0.25);
        hum.o1.frequency.setTargetAtTime(freq, now, 0.3);
        hum.o2.frequency.setTargetAtTime(freq * 1.5, now, 0.3);
        hum.fl.frequency.setTargetAtTime(380 + freq * 2.2, now, 0.3);
    }

    /* постоянный шум хода поезда (стук об колёса, ветер) */
    let roll = null;
    function rollOn() {
        const ac = ensureAudio();
        if (!ac || roll) return;
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 340;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(fl).connect(g).connect(master);
        src.start();
        roll = { g: g, fl: fl };
    }
    function rollSet(vol, freq) {
        if (!roll) return;
        roll.g.gain.setTargetAtTime(vol, AC.currentTime, 0.2);
        roll.fl.frequency.setTargetAtTime(freq, AC.currentTime, 0.2);
    }
    function rollOff() {
        if (!roll) return;
        try { roll.g.gain.setTargetAtTime(0, AC.currentTime, 0.3); } catch (e) { }
        const r = roll; roll = null;
        setTimeout(function () { try { r.g.disconnect(); } catch (e) { } }, 1200);
    }

    /* держащийся тифон: два тона + призвук воздуха */
    let horn = null;
    function hornStart() {
        const ac = ensureAudio();
        if (!ac || horn) return;
        const t0 = ac.currentTime;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.09);
        const parts = [[311, 1], [415, 0.85], [622, 0.3]].map(function (p) {
            const o = ac.createOscillator(), og = ac.createGain();
            o.type = "triangle"; o.frequency.value = p[0];
            og.gain.value = p[1];
            o.connect(og).connect(g);
            o.start(t0);
            return o;
        });
        const ns = ac.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
        const nf = ac.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 800; nf.Q.value = 0.8;
        const ng = ac.createGain(); ng.gain.value = 0.05;
        ns.connect(nf).connect(ng).connect(g); ns.start(t0);
        g.connect(master);
        horn = { g: g, oscs: parts.concat([ns]) };
        btnHorn.classList.add("on");
    }
    function hornStop() {
        if (!horn || !AC) return;
        const now = AC.currentTime;
        horn.g.gain.setTargetAtTime(0.0001, now, 0.07);
        const h = horn; horn = null;
        setTimeout(function () {
            h.oscs.forEach(function (o) { try { o.stop(); } catch (e) { } });
        }, 500);
        btnHorn.classList.remove("on");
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
            const dec = (W + B) / M * K;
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

        /* станции */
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

        /* стук колёс на стыках (звено 25 м) */
        const joint = Math.floor(Math.abs(st.dist) * 1000 / 25);
        if (joint !== st.lastJoint && Math.abs(st.v) > 1) {
            st.lastJoint = joint;
            clack(st.v);
        } else if (joint !== st.lastJoint) st.lastJoint = joint;
    }

    /* ================== вид из кабины ================== */
    let dpr = 1, W = 0, H = 0, horizon = 0;
    function resize() {
        dpr = window.devicePixelRatio || 1;
        const r = canvas.getBoundingClientRect();
        const nw = Math.round(r.width * dpr), nh = Math.round(r.height * dpr);
        if (nw && (canvas.width !== nw || canvas.height !== nh)) {
            canvas.width = nw; canvas.height = nh;
        }
        W = canvas.width; H = canvas.height;
        horizon = H * 0.38;
    }

    function proj(z, x, y) {
        const f = 320 * dpr, camH = 2.2 * dpr;
        const zz = Math.max(0.6, z);
        const s = f / (zz + f * 0.06);
        return [W / 2 + x * s, horizon + (camH - y) * s];
    }

    /* плавная кривая перегона */
    function curveOff(worldZ) { return 9 * Math.sin(worldZ / 620 * Math.PI * 2); }

    function drawSky(time) {
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, "#4f7ec2");
        sky.addColorStop(0.7, "#a8c6e8");
        sky.addColorStop(1, "#e9ddc8");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, horizon + 2);
        /* солнце */
        const sx = W * 0.74, sy = horizon * 0.4;
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 46 * dpr);
        sg.addColorStop(0, "rgba(255,244,200,0.95)");
        sg.addColorStop(0.25, "rgba(255,236,170,0.55)");
        sg.addColorStop(1, "rgba(255,236,170,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 60 * dpr, sy - 60 * dpr, 120 * dpr, 120 * dpr);
        /* облака: детерминированные, слегка плывут */
        for (let i = 0; i < 4; i++) {
            const span = W + 360 * dpr;
            let cx = ((i * span / 4 + time * 0.004 - st.dist * 1000 * 0.03) % span + span) % span - 180 * dpr;
            const cy = H * (0.07 + (i % 3) * 0.07);
            const cs = (18 + hash(i) * 16) * dpr;
            ctx.fillStyle = "rgba(255,255,255,0.8)";
            ctx.beginPath();
            ctx.ellipse(cx, cy, cs * 2.2, cs * 0.7, 0, 0, Math.PI * 2);
            ctx.ellipse(cx - cs, cy + cs * 0.15, cs * 1.4, cs * 0.55, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + cs * 1.5, cy + cs * 0.2, cs * 1.6, cs * 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function drawHills() {
        const layers = [
            { off: 0.1, amp: 58 * dpr, base: 54 * dpr, col: "#8fa3b8" },
            { off: 0.26, amp: 86 * dpr, base: 34 * dpr, col: "#6b8158" }
        ];
        for (const L of layers) {
            ctx.fillStyle = L.col;
            ctx.beginPath();
            ctx.moveTo(0, horizon);
            for (let x = 0; x <= W; x += 12 * dpr) {
                const wx = x + st.dist * 1000 * L.off * dpr;
                const y = horizon - L.base - L.amp * (0.6 * Math.sin(wx * 0.0032 + 3) + 0.4 * Math.sin(wx * 0.009 + 11));
                ctx.lineTo(x, Math.min(y, horizon));
            }
            ctx.lineTo(W, horizon);
            ctx.closePath();
            ctx.fill();
        }
        /* земля */
        const g = ctx.createLinearGradient(0, horizon, 0, H);
        g.addColorStop(0, "#93a077");
        g.addColorStop(0.4, "#7a8a63");
        g.addColorStop(1, "#45503a");
        ctx.fillStyle = g;
        ctx.fillRect(0, horizon, W, H - horizon);
    }

    function drawTrees() {
        /* ели по обеим сторонам, параллакс средний */
        const zc = st.dist * 1000;
        const step = 16;
        const i0 = Math.floor((zc - 8) / step);
        for (let i = i0; i < i0 + 11; i++) {
            const z = i * step + hash(i) * 8;
            const dz = z - zc;
            if (dz < 1) continue;
            const side = i % 2 === 0 ? -1 : 1;
            const x = side * (7 + hash(i * 7) * 7) + curveOff(z);
            const hgt = 2.6 + hash(i * 3) * 2.8;
            const base = proj(dz, x, 0), top = proj(dz, x, hgt);
            if (base[1] < horizon - 2) continue;
            const w = Math.max(1.5, (hgt * 0.9) * (320 * dpr) / (dz + 320 * dpr * 0.06));
            ctx.fillStyle = "#2e4432";
            ctx.beginPath();
            ctx.moveTo(top[0], top[1]);
            ctx.lineTo(base[0] - w, base[1]);
            ctx.lineTo(base[0] + w, base[1]);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#243528";
            ctx.beginPath();
            ctx.moveTo(top[0], top[1] + (base[1] - top[1]) * 0.35);
            ctx.lineTo(base[0] - w * 0.62, base[1]);
            ctx.lineTo(base[0] + w * 0.62, base[1]);
            ctx.closePath();
            ctx.fill();
        }
    }

    function drawTrack() {
        const zc = st.dist * 1000;
        /* балласт */
        const b0 = proj(Math.min(28, 0.6), -5.2, 0), b1 = proj(Math.min(28, 0.6), 5.2, 0), b2 = proj(28, 5.2, 0), b3 = proj(28, -5.2, 0);
        ctx.fillStyle = "#6b655c";
        ctx.beginPath();
        ctx.moveTo(b0[0], Math.max(b0[1], horizon));
        ctx.lineTo(b1[0], Math.max(b1[1], horizon));
        ctx.lineTo(b2[0], b2[1]);
        ctx.lineTo(b3[0], b3[1]);
        ctx.closePath();
        ctx.fill();
        /* щебень */
        ctx.fillStyle = "#7d776c";
        for (let k = 0; k < 42; k++) {
            const zz = (Math.floor(zc) + k * 0.7);
            const dz = zz - zc;
            if (dz < 0.6 || dz > 24) continue;
            const x = (hash(zz) * 9 - 4.5) + curveOff(zz);
            const p = proj(dz, x, 0);
            ctx.fillRect(p[0], p[1] - 1.2 * dpr, Math.max(1.4, 2.4 * dpr), Math.max(1.2, 2 * dpr));
        }
        /* шпалы + стыки */
        const tie0 = Math.floor(zc / 4) * 4;
        for (let zi = 0; zi < 14; zi++) {
            const z = tie0 + zi * 4;
            const dz = z - zc;
            if (dz < 0.6) continue;
            const c = curveOff(z);
            const a = proj(dz, -3.4 + c, 0.02), b = proj(dz, 3.4 + c, 0.02);
            if (a[1] > H + 4) continue;
            const grad = ctx.createLinearGradient(0, a[1] - 3 * dpr, 0, a[1] + 3 * dpr);
            grad.addColorStop(0, "#5a4732");
            grad.addColorStop(1, "#382b1e");
            ctx.strokeStyle = grad;
            ctx.lineWidth = Math.max(2, 4.4 * dpr);
            ctx.beginPath();
            ctx.moveTo(a[0], a[1]);
            ctx.lineTo(b[0], b[1]);
            ctx.stroke();
        }
        /* стыки рельсов каждые 25 м — тёмные насечки (со звуком совпадают) */
        const j0 = Math.floor(zc / 25) * 25;
        for (let ji = 0; ji < 6; ji++) {
            const z = j0 + ji * 25, dz = z - zc;
            if (dz < 0.6) continue;
            const c = curveOff(z);
            for (const rx of [-1.44, 1.44]) {
                const a = proj(dz, rx + c, 0.2), b = proj(dz, rx + c, 0.05);
                ctx.strokeStyle = "#2b2f36";
                ctx.lineWidth = Math.max(1.4, 2.6 * dpr);
                ctx.beginPath();
                ctx.moveTo(a[0], a[1]);
                ctx.lineTo(b[0], b[1]);
                ctx.stroke();
            }
        }
        /* рельсы с бликом, полилиния с кривой */
        for (const rx of [-1.44, 1.44]) {
            ctx.lineWidth = Math.max(2, 3.2 * dpr);
            for (let z = 2; z <= 150; z += 4) {
                const c = curveOff(zc + z);
                const p1 = proj(z, rx + c, 0.18), p2 = proj(Math.min(154, z + 4), rx + curveOff(zc + z + 4), 0.18);
                if (p1[1] < horizon - 1) break;
                const t = Math.min(1, z / 90);
                ctx.strokeStyle = z < 30 ? "#7b838e" : blend("#7b838e", "#555c66", t);
                ctx.beginPath();
                ctx.moveTo(p1[0], p1[1]);
                ctx.lineTo(p2[0], p2[1]);
                ctx.stroke();
            }
        }
    }

    function blend(c1, c2, t) {
        const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
        const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
        return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(",") + ")";
    }

    function drawCatenary() {
        const zc = st.dist * 1000;
        const p0 = Math.floor(zc / 50) * 50;
        for (let pi = -1; pi < 4; pi++) {
            const z = p0 + pi * 50, dz = z - zc;
            if (dz < 0.8 || dz > 210) continue;
            const c = curveOff(z);
            const bot = proj(dz, -4.4 + c, 0), top = proj(dz, -4.4 + c, 6.4);
            const arm = proj(dz, 0.4 + c, 5.9);
            ctx.strokeStyle = "#4d525c";
            ctx.lineWidth = Math.max(1.4, 3 * dpr);
            ctx.beginPath();
            ctx.moveTo(bot[0], bot[1]);
            ctx.lineTo(top[0], top[1]);
            ctx.lineTo(arm[0], arm[1]);
            ctx.stroke();
            /* провода к следующему столбу с провисанием */
            const zn = z + 50;
            if (zn - zc <= 210) {
                for (const wire of [{ y: 5.9, col: "#3c4149", lw: 1.6 }, { y: 6.6, col: "#2f343c", lw: 1.2 }]) {
                    ctx.strokeStyle = wire.col;
                    ctx.lineWidth = Math.max(0.8, wire.lw * dpr);
                    ctx.beginPath();
                    for (let zz = z; zz <= zn; zz += 6) {
                        const frac = (zz - z) / 50;
                        const sag = 0.35 * Math.sin(frac * Math.PI);
                        const p = proj(zz - zc, 0.4 + curveOff(zz), wire.y - sag);
                        if (zz === z) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
                    }
                    ctx.stroke();
                }
            }
        }
    }

    function drawSignals() {
        const zc = st.dist * 1000;
        const s0 = Math.floor(zc / 300) * 300;
        for (let si = -1; si < 3; si++) {
            const z = s0 + si * 300, dz = z - zc;
            if (dz < 1 || dz > 260) continue;
            const c = curveOff(z);
            const bot = proj(dz, -5.6 + c, 0), top = proj(dz, -5.6 + c, 5);
            ctx.strokeStyle = "#3c4149";
            ctx.lineWidth = Math.max(1.4, 2.6 * dpr);
            ctx.beginPath(); ctx.moveTo(bot[0], bot[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
            const kind = Math.floor(hash(si + Math.floor(z / 300) * 31) * 3);
            const cols = ["#ff4444", "#ffc23d", "#46e06a"];
            for (let li = 0; li < 3; li++) {
                const p = proj(dz, -5.6 + c, 4.8 - li * 0.32);
                const r = Math.max(1.4, 2.4 * dpr);
                ctx.beginPath();
                ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
                ctx.fillStyle = li === kind ? cols[li] : "#22262c";
                if (li === kind) { ctx.shadowColor = cols[li]; ctx.shadowBlur = 8 * dpr; }
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }
    }

    function drawStations() {
        const zc = st.dist * 1000;
        for (const s of STATIONS) {
            const dz = s.km * 1000 - zc;
            if (dz > -70 && dz < 160) {
                const c = curveOff(s.km * 1000);
                const p = proj(dz, 6 + c, 2.2), pt = proj(dz, 6 + c, 4.6);
                ctx.strokeStyle = "#4d525c";
                ctx.lineWidth = Math.max(1.4, 3 * dpr);
                ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke();
                const fs = Math.max(9, Math.min(30, 900 / Math.max(6, dz)) * dpr);
                const bw = fs * s.name.length * 0.56 + fs;
                ctx.fillStyle = "#1e5aa8";
                ctx.fillRect(pt[0], pt[1] - fs * 1.8, bw, fs * 1.6);
                ctx.strokeStyle = "#e8eaf0";
                ctx.lineWidth = Math.max(0.8, 1.4 * dpr);
                ctx.strokeRect(pt[0], pt[1] - fs * 1.8, bw, fs * 1.6);
                ctx.fillStyle = "#ffffff";
                ctx.font = (fs * 1) + "px sans-serif";
                ctx.textBaseline = "middle";
                ctx.fillText(s.name, pt[0] + fs * 0.5, pt[1] - fs);
                ctx.textBaseline = "alphabetic";
            }
        }
    }

    function drawLight() {
        if (!st.light) return;
        const g = ctx.createLinearGradient(0, H, 0, horizon);
        g.addColorStop(0, "rgba(255,250,220,0.22)");
        g.addColorStop(1, "rgba(255,250,220,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 30 * dpr, H);
        ctx.lineTo(W / 2 - W * 0.1, horizon + 8);
        ctx.lineTo(W / 2 + W * 0.1, horizon + 8);
        ctx.lineTo(W / 2 + 30 * dpr, H);
        ctx.closePath();
        ctx.fill();
    }

    function drawCabin() {
        /* рама лобового окна: козырёк, стойки, низ */
        const side = Math.round(W * 0.09), topH = Math.round(H * 0.13), botH = Math.round(H * 0.05);
        const frame = ctx.createLinearGradient(0, 0, 0, H);
        frame.addColorStop(0, "#23262c");
        frame.addColorStop(1, "#14171c");
        ctx.fillStyle = frame;
        ctx.fillRect(0, 0, side, H);
        ctx.fillRect(W - side, 0, side, H);
        ctx.fillRect(0, 0, W, topH);
        ctx.fillRect(0, H - botH, W, botH);
        /* внутренняя окантовка окна */
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2 * dpr;
        ctx.strokeRect(side + 1, topH + 1, W - 2 * side - 2, H - topH - botH - 2);
        /* блик на стекле */
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side, topH);
        ctx.lineTo(side + W * 0.22, topH);
        ctx.lineTo(side + W * 0.1, H - botH);
        ctx.lineTo(side, H - botH);
        ctx.closePath();
        ctx.clip();
        const sheen = ctx.createLinearGradient(side, topH, side + W * 0.3, H);
        sheen.addColorStop(0, "rgba(255,255,255,0.10)");
        sheen.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
        /* виньетка */
        const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.75);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(0,0,0,0.28)");
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, W, H);
    }

    function draw(time) {
        resize();
        ctx.clearRect(0, 0, W, H);
        drawSky(time);
        drawHills();
        drawTrees();
        drawTrack();
        drawCatenary();
        drawSignals();
        drawStations();
        drawLight();
        drawCabin();
    }

    /* ---------- HUD ---------- */
    let needleV = 0, needleA = 0;
    function setNeedleSmooth(el, cur, target, max) {
        const deg = -120 + cur / max * 240;
        el.setAttribute("transform", "rotate(" + deg.toFixed(1) + " 60 60)");
    }

    let hudT = 0;
    function updateHud(dt) {
        hudT += dt;
        if (hudT < 0.1) return;
        const step = 0.1;
        hudT = 0;
        const I = (st.gv && (st.pantR || st.pantF) && st.pos > 0) ? Math.round(120 + tractionRel(st.pos) * 820) : 0;
        needleV += (Math.abs(st.v) - needleV) * 0.22;
        needleA += (I - needleA) * 0.18;
        setNeedleSmooth(needleSpeed, needleV, null, 120);
        setNeedleSmooth(needleAmp, needleA, null, 1000);
        numSpeed.textContent = String(Math.round(Math.abs(st.v)));
        numAmp.textContent = String(Math.round(needleA));
        lampPant.className = "lamp " + (st.pantR || st.pantF ? "on-amber" : "");
        lampNet.className = "lamp " + (st.gv && (st.pantR || st.pantF) ? "on-green" : "");
        lampTraction.className = "lamp " + (I > 0 ? "on-blue" : "");
        lampBrake.className = "lamp " + (st.brake > 50 ? "on-red" : "");
        posLabel.textContent = "Позиция: " + POS_LABELS[st.pos];
        const fin = STATIONS[STATIONS.length - 1];
        statusText.textContent = "Пройдено: " + st.dist.toFixed(2) + " км · До «Луговой»: " + (fin.km - st.dist).toFixed(2) + " км" + (st.score !== null ? " · Очки: " + st.score : "");
        msgText.textContent = st.msg;
        /* звук: гул и ход */
        if (AC) {
            const rel = tractionRel(st.pos);
            if (hum) {
                humSet(I > 0 ? 0.016 + rel * 0.028 : 0.011, 42 + Math.abs(st.v) * 1.35);
            }
            if (roll) rollSet(Math.min(0.05, Math.sqrt(Math.abs(st.v)) * 0.005), 260 + Math.abs(st.v) * 2.2);
        }
    }

    /* ---------- управление ---------- */
    function setPos(p) {
        const np = Math.max(0, Math.min(NPOS - 1, p));
        if (np !== st.pos) keyClick();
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
            keyClick();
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
            airPuff();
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
            airPuff();
            say("Главный выключатель отключён.");
        } else {
            if (!(st.pantR || st.pantF)) { say("Нельзя: сначала подними пантограф!"); return; }
            st.gv = true;
            btnGv.classList.add("on");
            airPuff();
            humOn();
            rollOn();
            say("Сеть 25 кВ под напряжением. Поставь реверсор «Вперёд» и отпусти тормоз.");
        }
    });

    btnLight.addEventListener("click", function () {
        st.light = !st.light;
        btnLight.classList.toggle("on-amber", st.light);
        keyClick();
        say(st.light ? "Прожектор включён." : "Прожектор выключен.");
    });

    /* тифон: держи кнопку или Space */
    btnHorn.addEventListener("pointerdown", function (e) { e.preventDefault(); hornStart(); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
        btnHorn.addEventListener(ev, hornStop);
    });

    btnReset.addEventListener("click", function () {
        st.pos = 0; st.rev = "n"; st.pantR = false; st.pantF = false; st.gv = false;
        st.brake = 0; st.light = false; st.v = 0; st.dist = 0;
        st.passed = []; st.ended = false; st.score = null;
        brakeRange.value = "0";
        btnPantR.classList.remove("on"); btnPantF.classList.remove("on");
        btnGv.classList.remove("on"); btnLight.classList.remove("on-amber");
        hornStop(); humOff(); rollOff();
        setPos(0); updateRevButtons();
        say("Поездка сброшена. Подняй пантограф и включи главный выключатель.");
    });

    let lastBrake = 0;
    brakeRange.addEventListener("input", function () {
        const v = parseInt(brakeRange.value, 10);
        if (Math.abs(v - lastBrake) >= 5) {
            brakeHiss(v < lastBrake);
            lastBrake = v;
        }
        st.brake = v;
        if (st.brake >= 100) say("Экстренное торможение!");
    });

    document.addEventListener("keydown", function (e) {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === "ArrowUp") { e.preventDefault(); setPos(st.pos + 1); }
        else if (e.key === "ArrowDown") { e.preventDefault(); setPos(st.pos - 1); }
        else if (e.key === " " && !e.repeat) { e.preventDefault(); hornStart(); }
    });
    document.addEventListener("keyup", function (e) {
        if (e.key === " ") hornStop();
    });

    /* ---------- главный цикл ---------- */
    st.lastJoint = -1;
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
