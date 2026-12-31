/* Симулятор управления ВЛ-80 — учебная игра-кабина (v3).
   Динамика упрощена и ускорена примерно втрое, приборы условные.
   Порядок запуска повторяет реальный: пантограф -> ГВ -> реверсор -> тяга.
   Звуковой движок — в pages/simaudio.js (window.SimAudio).
   Сцена v3: небо с солнцем/облаками/птицами, параллакс-холмы с дымкой и
   лесополосой, поля, ели, платформы с навесами у станций, пешеходные мосты,
   кривая перегона, контактная сеть, светофоры, трава у насыпи. */
"use strict";

(function () {
    const SA = window.SimAudio;
    const canvas = document.getElementById("simView");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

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

    const st = {
        pos: 0, rev: "n", pantR: false, pantF: false, gv: false,
        brake: 0, light: false, v: 0, dist: 0,
        msg: "Подняй пантограф и включи главный выключатель.",
        passed: [], ended: false, score: null, lastJoint: -1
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

    /* детерминированный хеш — сцена не мигает между кадрами */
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

    function curveOff(worldZ) { return 9 * Math.sin(worldZ / 620 * Math.PI * 2); }

    function poly(points) {
        ctx.beginPath();
        for (let k = 0; k < points.length; k++) k ? ctx.lineTo(points[k][0], points[k][1]) : ctx.moveTo(points[0][0], points[0][1]);
        ctx.closePath();
        ctx.fill();
    }

    function drawSky(time) {
        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, "#4f7ec2");
        sky.addColorStop(0.7, "#a8c6e8");
        sky.addColorStop(1, "#e9ddc8");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, horizon + 2);
        const sx = W * 0.74, sy = horizon * 0.4;
        const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 46 * dpr);
        sg.addColorStop(0, "rgba(255,244,200,0.95)");
        sg.addColorStop(0.25, "rgba(255,236,170,0.55)");
        sg.addColorStop(1, "rgba(255,236,170,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 60 * dpr, sy - 60 * dpr, 120 * dpr, 120 * dpr);
        const warm = ctx.createRadialGradient(sx, sy, 10, sx, sy, W * 0.8);
        warm.addColorStop(0, "rgba(255,222,150,0.10)");
        warm.addColorStop(1, "rgba(255,222,150,0)");
        ctx.fillStyle = warm;
        ctx.fillRect(0, 0, W, horizon);
        for (let i = 0; i < 4; i++) {
            const span = W + 360 * dpr;
            const cx = ((i * span / 4 + time * 0.004 - st.dist * 1000 * 0.03) % span + span) % span - 180 * dpr;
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

    function drawBirds(time) {
        ctx.strokeStyle = "rgba(40,50,60,0.7)";
        for (let i = 0; i < 3; i++) {
            const span = W + 240;
            const x = ((i * span / 3 + time * 0.012) % span + span) % span - 120;
            const y = H * (0.09 + i * 0.04) + Math.sin(time * 0.0012 + i * 2) * 8 * dpr;
            const flap = Math.sin(time * 0.008 + i * 1.7) * 4 * dpr;
            const s = (7 - i) * dpr;
            ctx.lineWidth = Math.max(1, 1.6 * dpr);
            ctx.beginPath();
            ctx.moveTo(x - s, y + flap);
            ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.3, x, y);
            ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.3, x + s, y + flap);
            ctx.stroke();
        }
    }

    function drawHills() {
        ctx.fillStyle = "#8fa3b8";
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        for (let x = 0; x <= W; x += 12 * dpr) {
            const wx = x + st.dist * 1000 * 0.1 * dpr;
            const y = horizon - 54 * dpr - 58 * dpr * (0.6 * Math.sin(wx * 0.0032 + 3) + 0.4 * Math.sin(wx * 0.009 + 11));
            ctx.lineTo(x, Math.min(y, horizon));
        }
        ctx.lineTo(W, horizon);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#6b8158";
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        for (let x = 0; x <= W; x += 10 * dpr) {
            const wx = x + st.dist * 1000 * 0.26 * dpr;
            const y = horizon - 34 * dpr - 86 * dpr * (0.55 * Math.sin(wx * 0.0046 + 7) + 0.45 * Math.sin(wx * 0.012 + 2));
            ctx.lineTo(x, Math.min(y, horizon));
        }
        ctx.lineTo(W, horizon);
        ctx.closePath();
        ctx.fill();
        const haze = ctx.createLinearGradient(0, horizon - 70 * dpr, 0, horizon + 4);
        haze.addColorStop(0, "rgba(222,232,242,0)");
        haze.addColorStop(1, "rgba(222,232,242,0.4)");
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizon - 70 * dpr, W, 74 * dpr);
        ctx.fillStyle = "#42563a";
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        for (let x = 0; x <= W; x += 8 * dpr) {
            const wx = x + st.dist * 1000 * 0.42 * dpr;
            const y = horizon - (8 + 9 * Math.sin(wx * 0.02 + 5) + 5 * Math.sin(wx * 0.053 + 1)) * dpr;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(W, horizon);
        ctx.closePath();
        ctx.fill();
        const g = ctx.createLinearGradient(0, horizon, 0, H);
        g.addColorStop(0, "#93a077");
        g.addColorStop(0.4, "#7a8a63");
        g.addColorStop(1, "#45503a");
        ctx.fillStyle = g;
        ctx.fillRect(0, horizon, W, H - horizon);
    }

    function drawFields() {
        const zc = st.dist * 1000;
        const cols = ["#8a9a5f", "#9caf68", "#a8b06a", "#7e9159"];
        const i0 = Math.floor((zc - 40) / 40);
        for (let i = i0; i < i0 + 8; i++) {
            const z1 = i * 40, z2 = z1 + 40 * (0.6 + hash(i) * 0.4);
            const dz1 = z1 - zc, dz2 = z2 - zc;
            if (dz2 < 5 || dz1 > 240) continue;
            ctx.fillStyle = cols[Math.floor(hash(i * 5) * 4)];
            for (const side of [-1, 1]) {
                const xin = side * 5.2, xout = side * (26 + hash(i * 3) * 8);
                const p1 = proj(Math.max(4, dz1), xin + curveOff(z1), 0.02);
                const p2 = proj(Math.max(4, dz2), xin + curveOff(z2), 0.02);
                const p3 = proj(Math.max(4, dz2), xout + curveOff(z2), 0.02);
                const p4 = proj(Math.max(4, dz1), xout + curveOff(z1), 0.02);
                if (p4[1] < horizon - 2) continue;
                poly([p1, p2, p3, p4]);
            }
        }
    }

    function drawTrees() {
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
        const b0 = proj(Math.min(28, 0.6), -5.2, 0), b1 = proj(Math.min(28, 0.6), 5.2, 0), b2 = proj(28, 5.2, 0), b3 = proj(28, -5.2, 0);
        ctx.fillStyle = "#6b655c";
        ctx.beginPath();
        ctx.moveTo(b0[0], Math.max(b0[1], horizon));
        ctx.lineTo(b1[0], Math.max(b1[1], horizon));
        ctx.lineTo(b2[0], b2[1]);
        ctx.lineTo(b3[0], b3[1]);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#7d776c";
        for (let k = 0; k < 42; k++) {
            const zz = Math.floor(zc) + k * 0.7;
            const dz = zz - zc;
            if (dz < 0.6 || dz > 24) continue;
            const x = (hash(zz) * 9 - 4.5) + curveOff(zz);
            const p = proj(dz, x, 0);
            ctx.fillRect(p[0], p[1] - 1.2 * dpr, Math.max(1.4, 2.4 * dpr), Math.max(1.2, 2 * dpr));
        }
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

    function drawGrass() {
        const zc = st.dist * 1000;
        const i0 = Math.floor(zc / 2);
        for (let i = i0; i < i0 + 26; i++) {
            const z = i * 2 + hash(i) * 1.5;
            const dz = z - zc;
            if (dz < 0.6 || dz > 30) continue;
            for (const side of [-1, 1]) {
                const x = side * (5.4 + hash(i * 3 + side) * 2) + curveOff(z);
                const b = proj(dz, x, 0), t = proj(dz, x, 0.28 + hash(i * 7) * 0.2);
                ctx.strokeStyle = "#5e7046";
                ctx.lineWidth = Math.max(0.8, 1.1 * dpr);
                ctx.beginPath();
                ctx.moveTo(b[0], b[1]);
                ctx.lineTo(t[0], t[1]);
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

    function drawBridges() {
        const zc = st.dist * 1000;
        const i0 = Math.floor((zc - 100) / 2000);
        for (let i = i0; i < i0 + 2; i++) {
            const z = i * 2000 + 1000;
            const dz = z - zc;
            if (dz < 1 || dz > 160) continue;
            const c = curveOff(z);
            for (const sx of [-6.5, 6.5]) {
                const b = proj(dz, sx + c, 0), t = proj(dz, sx + c, 5.6);
                ctx.strokeStyle = "#6d7076";
                ctx.lineWidth = Math.max(2, 4 * dpr);
                ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
            }
            const l = proj(dz, -7 + c, 5.2), r = proj(dz, 7 + c, 5.2);
            const l2 = proj(dz, -7 + c, 6.4);
            ctx.fillStyle = "#7d8087";
            ctx.fillRect(l[0], Math.min(l[1], r[1]) - 2 * dpr, r[0] - l[0], Math.max(3, l2[1] - l[1]));
            const r2 = proj(dz, 7 + c, 6.4);
            ctx.strokeStyle = "#5f636a";
            ctx.lineWidth = Math.max(1, 1.6 * dpr);
            ctx.beginPath(); ctx.moveTo(l2[0], l2[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke();
        }
    }

    function drawStations() {
        const zc = st.dist * 1000;
        for (const s of STATIONS) {
            const dz0 = s.km * 1000 - zc;
            if (dz0 <= -70 || dz0 > 260) continue;
            const c = curveOff(s.km * 1000);
            const zA = Math.max(dz0 - 60, 0.6), zB = dz0 + 60;
            const zw1 = Math.max(s.km * 1000 - 60, 0.6), zw2 = s.km * 1000 + 60;
            const pf = [proj(zA, 4.6 + c, 0.9), proj(zB, 4.6 + curveOff(zw2), 0.9), proj(zB, 9.5 + curveOff(zw2), 0.9), proj(zA, 9.5 + c, 0.9)];
            ctx.fillStyle = "#b9bcc2";
            poly(pf);
            const col0 = Math.floor(zw1 / 8) * 8;
            for (let z = col0; z <= zw2; z += 8) {
                const dzz = z - zc;
                if (dzz < 1) continue;
                const cc = curveOff(z);
                const b = proj(dzz, 7.4 + cc, 0.9), t = proj(dzz, 7.4 + cc, 3.4);
                ctx.strokeStyle = "#8d9098";
                ctx.lineWidth = Math.max(1.2, 2 * dpr);
                ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
                if (Math.round(z / 8) % 3 === 0) {
                    const fg = proj(dzz, 7.4 + cc, 3.7);
                    ctx.beginPath();
                    ctx.arc(fg[0], fg[1], Math.max(1.4, 2.2 * dpr), 0, Math.PI * 2);
                    ctx.fillStyle = "#ffe9a0";
                    ctx.shadowColor = "#ffe9a0"; ctx.shadowBlur = 6 * dpr;
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
            }
            const h1 = proj(zA, 5.8 + c, 3.4), h2 = proj(zB, 5.8 + curveOff(zw2), 3.4), h3 = proj(zB, 8.6 + curveOff(zw2), 3.4), h4 = proj(zA, 8.6 + c, 3.4);
            ctx.fillStyle = "#77808f";
            poly([h1, h2, h3, h4]);
            /* табличка названия за платформой */
            const px = 11 + c;
            const pb = proj(dz0, px, 0), pt = proj(dz0, px, 4.4);
            ctx.strokeStyle = "#4d525c";
            ctx.lineWidth = Math.max(1.4, 3 * dpr);
            ctx.beginPath(); ctx.moveTo(pb[0], pb[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke();
            const fs = Math.max(9, Math.min(26, 800 / Math.max(6, dz0)) * dpr);
            const bw = fs * s.name.length * 0.56 + fs;
            ctx.fillStyle = "#1e5aa8";
            ctx.fillRect(pt[0], pt[1] - fs * 1.8, bw, fs * 1.6);
            ctx.strokeStyle = "#e8eaf0";
            ctx.lineWidth = Math.max(0.8, 1.4 * dpr);
            ctx.strokeRect(pt[0], pt[1] - fs * 1.8, bw, fs * 1.6);
            ctx.fillStyle = "#ffffff";
            ctx.font = fs + "px sans-serif";
            ctx.textBaseline = "middle";
            ctx.fillText(s.name, pt[0] + fs * 0.5, pt[1] - fs);
            ctx.textBaseline = "alphabetic";
        }
    }

    function drawKmPosts() {
        const zc = st.dist * 1000;
        const i0 = Math.floor(zc / 1000);
        for (let i = i0; i < i0 + 3; i++) {
            const z = i * 1000, dz = z - zc;
            if (dz < 1 || dz > 120) continue;
            const c = curveOff(z);
            const b = proj(dz, 4.9 + c, 0), t = proj(dz, 4.9 + c, 1.6);
            ctx.strokeStyle = "#e8eaf0";
            ctx.lineWidth = Math.max(1.6, 3 * dpr);
            ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
            const fs = Math.max(8, Math.min(22, 600 / Math.max(6, dz)) * dpr);
            ctx.fillStyle = "#1f2430";
            ctx.font = fs + "px sans-serif";
            ctx.fillText(String(i), t[0] - fs * 0.4, t[1] - fs * 0.3);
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
        const side = Math.round(W * 0.09), topH = Math.round(H * 0.13), botH = Math.round(H * 0.05);
        const frame = ctx.createLinearGradient(0, 0, 0, H);
        frame.addColorStop(0, "#23262c");
        frame.addColorStop(1, "#14171c");
        ctx.fillStyle = frame;
        ctx.fillRect(0, 0, side, H);
        ctx.fillRect(W - side, 0, side, H);
        ctx.fillRect(0, 0, W, topH);
        ctx.fillRect(0, H - botH, W, botH);
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 2 * dpr;
        ctx.strokeRect(side + 1, topH + 1, W - 2 * side - 2, H - topH - botH - 2);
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
        drawBirds(time);
        drawHills();
        drawFields();
        drawTrees();
        drawTrack();
        drawGrass();
        drawCatenary();
        drawSignals();
        drawBridges();
        drawStations();
        drawKmPosts();
        drawLight();
        drawCabin();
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
        lampPant.className = "lamp " + (st.pantR || st.pantF ? "on-amber" : "");
        lampNet.className = "lamp " + (st.gv && (st.pantR || st.pantF) ? "on-green" : "");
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
            btnGv.classList.add("on");
            SA.puff();
            SA.humOn();
            SA.rollOn();
            say("Сеть 25 кВ под напряжением. Поставь реверсор «Вперёд» и отпусти тормоз.");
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
        draw(now);
        requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
})();
