/* Вид из кабины ВЛ-80: рендер сцены (v4). Подключается после simaudio.js и до vl80sim.js.
   SimView.setState(st) — состояние из vl80sim.js; SimView.draw(time) — отрисовка кадра.
   v4: туман глубины, тени, просёлок, вокзалы, интерьер кабины, тряска камеры. */
"use strict";
(function () {
  const canvas = document.getElementById("simView");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const ST_FALLBACK = [{ km: 5, name: "Разъезд Сортировочный" }, { km: 10, name: "Островная" }, { km: 15, name: "Луговая", final: true }];
  let dpr = 1, W = 0, H = 0, horizon = 0;
  let st = { v: 0, dist: 0, light: false };
  window.SimView = {
    setState: function (s) { st = s; },
    draw: function (time) { render(time); }
  };
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    const nw = Math.round(r.width * dpr), nh = Math.round(r.height * dpr);
    if (nw && (canvas.width !== nw || canvas.height !== nh)) { canvas.width = nw; canvas.height = nh; }
    W = canvas.width; H = canvas.height; horizon = H * 0.38;
  }
  function proj(z, x, y) {
    const f = 320 * dpr, camH = 2.2 * dpr, zz = Math.max(0.6, z);
    const s = f / (zz + f * 0.06);
    return [W / 2 + x * s, horizon + (camH - y) * s];
  }
  function curveOff(wz) { return 9 * Math.sin(wz / 620 * Math.PI * 2); }
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  const FOG = "#cdd9e4";
  function hexMix(c1, c2, t) {
    const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
    const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
    return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(",") + ")";
  }
  function fog(col, z) {
    const t = Math.min(0.55, Math.max(0, (z - 70) / 320));
    return t > 0 ? hexMix(col, FOG, t) : col;
  }
  function poly(pts) {
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) k ? ctx.lineTo(pts[k][0], pts[k][1]) : ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.closePath(); ctx.fill();
  }
  function drawSky(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#3f6fb8");
    sky.addColorStop(0.55, "#8db4dd");
    sky.addColorStop(0.85, "#cfd9e4");
    sky.addColorStop(1, "#ead9c4");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon + 2);
    const sx = W * 0.74, sy = horizon * 0.4;
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 46 * dpr);
    sg.addColorStop(0, "rgba(255,246,210,0.98)");
    sg.addColorStop(0.25, "rgba(255,236,170,0.55)");
    sg.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(sx - 60 * dpr, sy - 60 * dpr, 120 * dpr, 120 * dpr);
    for (let i = 0; i < 2; i++) {
      const span = W + 500 * dpr;
      const cx = ((i * span / 2 + time * 0.002 - st.dist * 1000 * 0.02) % span + span) % span - 250 * dpr;
      const cy = H * (0.05 + i * 0.03);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 130 * dpr, 5 * dpr, -0.05, 0, Math.PI * 2);
      ctx.ellipse(cx + 60 * dpr, cy + 7 * dpr, 90 * dpr, 3.5 * dpr, -0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const span = W + 360 * dpr;
      const cx = ((i * span / 4 + time * 0.004 - st.dist * 1000 * 0.03) % span + span) % span - 180 * dpr;
      const cy = H * (0.09 + (i % 3) * 0.07);
      const cs = (16 + hash(i) * 14) * dpr;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, cs * 2.2, cs * 0.65, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cs, cy + cs * 0.14, cs * 1.4, cs * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cs * 1.5, cy + cs * 0.18, cs * 1.6, cs * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const warm = ctx.createRadialGradient(sx, sy, 10, sx, sy, W * 0.8);
    warm.addColorStop(0, "rgba(255,222,150,0.12)");
    warm.addColorStop(1, "rgba(255,222,150,0)");
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, W, horizon);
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
    ctx.fillStyle = fog("#8fa3b8", 320);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W; x += 12 * dpr) {
      const wx = x + st.dist * 1000 * 0.1 * dpr;
      const y = horizon - 54 * dpr - 58 * dpr * (0.6 * Math.sin(wx * 0.0032 + 3) + 0.4 * Math.sin(wx * 0.009 + 11));
      ctx.lineTo(x, Math.min(y, horizon));
    }
    ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
    ctx.fillStyle = fog("#6b8158", 180);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W; x += 10 * dpr) {
      const wx = x + st.dist * 1000 * 0.26 * dpr;
      const y = horizon - 34 * dpr - 86 * dpr * (0.55 * Math.sin(wx * 0.0046 + 7) + 0.45 * Math.sin(wx * 0.012 + 2));
      ctx.lineTo(x, Math.min(y, horizon));
    }
    ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
    const haze = ctx.createLinearGradient(0, horizon - 70 * dpr, 0, horizon + 4);
    haze.addColorStop(0, "rgba(222,232,242,0)");
    haze.addColorStop(1, "rgba(222,232,242,0.45)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizon - 70 * dpr, W, 74 * dpr);
    ctx.fillStyle = fog("#42563a", 120);
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W; x += 8 * dpr) {
      const wx = x + st.dist * 1000 * 0.42 * dpr;
      const y = horizon - (8 + 9 * Math.sin(wx * 0.02 + 5) + 5 * Math.sin(wx * 0.053 + 1)) * dpr;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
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
      ctx.fillStyle = fog(cols[Math.floor(hash(i * 5) * 4)], (dz1 + dz2) / 2);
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
  function drawRoad() {
    const zc = st.dist * 1000, zB = zc + 250;
    const p1 = proj(2, -7.5 + curveOff(zc + 2), 0), p2 = proj(250, -7.5 + curveOff(zB), 0);
    const p3 = proj(250, -10.5 + curveOff(zB), 0), p4 = proj(2, -10.5 + curveOff(zc + 2), 0);
    if (p4[1] < horizon - 2) return;
    ctx.fillStyle = fog("#8a8377", 60);
    poly([p1, p2, p3, p4]);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = Math.max(1, 2 * dpr);
    ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
  }
  function drawTrees() {
    const zc = st.dist * 1000, step = 16;
    const i0 = Math.floor((zc - 8) / step);
    for (let i = i0; i < i0 + 11; i++) {
      const z = i * step + hash(i) * 8, dz = z - zc;
      if (dz < 1) continue;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (7 + hash(i * 7) * 7) + curveOff(z);
      const hgt = 2.6 + hash(i * 3) * 2.8;
      const base = proj(dz, x, 0), top = proj(dz, x, hgt);
      if (base[1] < horizon - 2) continue;
      const w = Math.max(1.5, (hgt * 0.9) * (320 * dpr) / (dz + 320 * dpr * 0.06));
      ctx.fillStyle = fog("rgba(20,26,16,0.16)", dz);
      ctx.beginPath();
      ctx.ellipse(base[0] + w * 1.2, base[1] - 1.5 * dpr, w * 1.7, w * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = fog("#2e4432", dz);
      ctx.beginPath();
      ctx.moveTo(top[0], top[1]);
      ctx.lineTo(base[0] - w, base[1]);
      ctx.lineTo(base[0] + w, base[1]);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = fog("#243528", dz);
      ctx.beginPath();
      ctx.moveTo(top[0], top[1] + (base[1] - top[1]) * 0.35);
      ctx.lineTo(base[0] - w * 0.62, base[1]);
      ctx.lineTo(base[0] + w * 0.62, base[1]);
      ctx.closePath(); ctx.fill();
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
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7d776c";
    for (let k = 0; k < 42; k++) {
      const zz = Math.floor(zc) + k * 0.7, dz = zz - zc;
      if (dz < 0.6 || dz > 24) continue;
      const x = (hash(zz) * 9 - 4.5) + curveOff(zz);
      const p = proj(dz, x, 0);
      ctx.fillRect(p[0], p[1] - 1.2 * dpr, Math.max(1.4, 2.4 * dpr), Math.max(1.2, 2 * dpr));
    }
    const tie0 = Math.floor(zc / 4) * 4;
    for (let zi = 0; zi < 14; zi++) {
      const z = tie0 + zi * 4, dz = z - zc;
      if (dz < 0.6) continue;
      const c = curveOff(z);
      const a = proj(dz, -3.4 + c, 0.02), b = proj(dz, 3.4 + c, 0.02);
      if (a[1] > H + 4) continue;
      const grad = ctx.createLinearGradient(0, a[1] - 3 * dpr, 0, a[1] + 3 * dpr);
      grad.addColorStop(0, "#5a4732");
      grad.addColorStop(1, "#382b1e");
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(2, 4.4 * dpr);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    for (const rx of [-1.44, 1.44]) {
      ctx.strokeStyle = "rgba(20,22,18,0.22)";
      ctx.lineWidth = Math.max(3, 6.4 * dpr);
      const a1 = proj(2, rx + curveOff(zc + 2), 0.02), a2 = proj(140, rx + curveOff(zc + 140), 0.02);
      if (a1[1] > horizon) { ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.stroke(); }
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
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    for (const rx of [-1.44, 1.44]) {
      ctx.lineWidth = Math.max(2, 3.2 * dpr);
      for (let z = 2; z <= 150; z += 4) {
        const c = curveOff(zc + z);
        const p1 = proj(z, rx + c, 0.18), p2 = proj(Math.min(154, z + 4), rx + curveOff(zc + z + 4), 0.18);
        if (p1[1] < horizon - 1) break;
        const t = Math.min(1, z / 90);
        ctx.strokeStyle = z < 30 ? "#8d959e" : hexMix("#8d959e", FOG, t * 0.55);
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
      }
    }
  }
  function drawGrass() {
    const zc = st.dist * 1000, i0 = Math.floor(zc / 2);
    for (let i = i0; i < i0 + 26; i++) {
      const z = i * 2 + hash(i) * 1.5, dz = z - zc;
      if (dz < 0.6 || dz > 30) continue;
      for (const side of [-1, 1]) {
        const x = side * (5.4 + hash(i * 3 + side) * 2) + curveOff(z);
        const b = proj(dz, x, 0), t = proj(dz, x, 0.28 + hash(i * 7) * 0.2);
        ctx.strokeStyle = fog("#5e7046", dz);
        ctx.lineWidth = Math.max(0.8, 1.1 * dpr);
        ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
      }
    }
  }
  function drawCatenary() {
    const zc = st.dist * 1000, p0 = Math.floor(zc / 50) * 50;
    for (let pi = -1; pi < 4; pi++) {
      const z = p0 + pi * 50, dz = z - zc;
      if (dz < 0.8 || dz > 210) continue;
      const c = curveOff(z);
      const bot = proj(dz, -4.4 + c, 0), top = proj(dz, -4.4 + c, 6.4);
      const arm = proj(dz, 0.4 + c, 5.9);
      ctx.strokeStyle = fog("#4d525c", dz);
      ctx.lineWidth = Math.max(1.4, 3 * dpr);
      ctx.beginPath(); ctx.moveTo(bot[0], bot[1]); ctx.lineTo(top[0], top[1]); ctx.lineTo(arm[0], arm[1]); ctx.stroke();
      const sh = proj(dz, -3.4 + c, 0);
      ctx.fillStyle = fog("rgba(20,22,18,0.14)", dz);
      ctx.beginPath(); ctx.ellipse(sh[0], sh[1], 4 * dpr, 1.2 * dpr, 0, 0, Math.PI * 2); ctx.fill();
      const zn = z + 50;
      if (zn - zc <= 210) {
        for (const wire of [{ y: 5.9, col: "#3c4149", lw: 1.6 }, { y: 6.6, col: "#2f343c", lw: 1.2 }]) {
          ctx.strokeStyle = fog(wire.col, (dz + zn - zc) / 2);
          ctx.lineWidth = Math.max(0.8, wire.lw * dpr);
          ctx.beginPath();
          for (let zz = z; zz <= zn; zz += 6) {
            const frac = (zz - z) / 50, sag = 0.35 * Math.sin(frac * Math.PI);
            const p = proj(zz - zc, 0.4 + curveOff(zz), wire.y - sag);
            if (zz === z) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
          }
          ctx.stroke();
        }
      }
    }
  }
  function drawSignals() {
    const zc = st.dist * 1000, s0 = Math.floor(zc / 300) * 300;
    for (let si = -1; si < 3; si++) {
      const z = s0 + si * 300, dz = z - zc;
      if (dz < 1 || dz > 260) continue;
      const c = curveOff(z);
      const bot = proj(dz, -5.6 + c, 0), top = proj(dz, -5.6 + c, 5);
      ctx.strokeStyle = fog("#3c4149", dz);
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
    const zc = st.dist * 1000, i0 = Math.floor((zc - 100) / 2000);
    for (let i = i0; i < i0 + 2; i++) {
      const z = i * 2000 + 1000, dz = z - zc;
      if (dz < 1 || dz > 160) continue;
      const c = curveOff(z);
      for (const sx of [-6.5, 6.5]) {
        const b = proj(dz, sx + c, 0), t = proj(dz, sx + c, 5.6);
        ctx.strokeStyle = fog("#6d7076", dz);
        ctx.lineWidth = Math.max(2, 4 * dpr);
        ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
      }
      const l = proj(dz, -7 + c, 5.2), r = proj(dz, 7 + c, 5.2);
      const l2 = proj(dz, -7 + c, 6.4);
      ctx.fillStyle = fog("#7d8087", dz);
      ctx.fillRect(l[0], Math.min(l[1], r[1]) - 2 * dpr, r[0] - l[0], Math.max(3, l2[1] - l[1]));
      const r2 = proj(dz, 7 + c, 6.4);
      ctx.strokeStyle = fog("#5f636a", dz);
      ctx.lineWidth = Math.max(1, 1.6 * dpr);
      ctx.beginPath(); ctx.moveTo(l2[0], l2[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke();
    }
  }
  function drawStations() {
    const zc = st.dist * 1000;
    for (const s of (window.SimStations || ST_FALLBACK)) {
      const dz0 = s.km * 1000 - zc;
      if (dz0 <= -70 || dz0 > 260) continue;
      const c = curveOff(s.km * 1000);
      const zA = Math.max(dz0 - 60, 0.6), zB = dz0 + 60;
      const zw1 = Math.max(s.km * 1000 - 60, 0.6), zw2 = s.km * 1000 + 60;
      const pf = [proj(zA, 4.6 + c, 0.9), proj(zB, 4.6 + curveOff(zw2), 0.9), proj(zB, 9.5 + curveOff(zw2), 0.9), proj(zA, 9.5 + c, 0.9)];
      ctx.fillStyle = fog("#b9bcc2", dz0);
      poly(pf);
      const col0 = Math.floor(zw1 / 8) * 8;
      for (let z = col0; z <= zw2; z += 8) {
        const dzz = z - zc;
        if (dzz < 1) continue;
        const cc = curveOff(z);
        const b = proj(dzz, 7.4 + cc, 0.9), t = proj(dzz, 7.4 + cc, 3.4);
        ctx.strokeStyle = fog("#8d9098", dzz);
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
      ctx.fillStyle = fog("#77808f", dz0);
      poly([h1, h2, h3, h4]);
      if (dz0 > 2 && dz0 < 240) {
        const zB2 = dz0 + 16, zF = zB2 + 14, bx = 12.5;
        const b1p = proj(zB2, bx + curveOff(s.km * 1000 + zB2), 0);
        const b2p = proj(zF, bx + curveOff(s.km * 1000 + zF), 0);
        const t1p = proj(zB2, bx + curveOff(s.km * 1000 + zB2), 3.6);
        const t2p = proj(zF, bx + curveOff(s.km * 1000 + zF), 3.6);
        ctx.fillStyle = fog("#d9cdb8", dz0);
        poly([b1p, b2p, t2p, t1p]);
        const r1 = proj(zB2, bx + curveOff(s.km * 1000 + zB2), 3.6);
        const r2 = proj(zF, bx + curveOff(s.km * 1000 + zF), 3.6);
        const r1t = proj(zB2, bx + curveOff(s.km * 1000 + zB2), 4.1);
        const r2t = proj(zF, bx + curveOff(s.km * 1000 + zF), 4.1);
        ctx.fillStyle = fog("#6e5b45", dz0);
        poly([r1, r2, r2t, r1t]);
        for (let k = 0; k < 3; k++) {
          const wx = bx + 0.6 + k * 1.3;
          const w1 = proj(dz0 + 0.4, wx + c, 1.2), w2 = proj(dz0 + 0.4, wx + c, 2.6);
          ctx.fillStyle = fog("#3a4550", dz0);
          ctx.fillRect(w1[0], w2[1], Math.max(2, w2[0] - w1[0] + 2 * dpr), Math.max(2, w1[1] - w2[1]));
        }
      }
      const px = 11 + c;
      const pb = proj(dz0, px, 0), pt = proj(dz0, px, 4.4);
      ctx.strokeStyle = fog("#4d525c", dz0);
      ctx.lineWidth = Math.max(1.4, 3 * dpr);
      ctx.beginPath(); ctx.moveTo(pb[0], pb[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke();
      const fs = Math.max(9, Math.min(26, 800 / Math.max(6, dz0)) * dpr);
      const bw = fs * s.name.length * 0.56 + fs;
      ctx.fillStyle = fog("#1e5aa8", dz0);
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
    const zc = st.dist * 1000, i0 = Math.floor(zc / 1000);
    for (let i = i0; i < i0 + 3; i++) {
      const z = i * 1000, dz = z - zc;
      if (dz < 1 || dz > 120) continue;
      const c = curveOff(z);
      const b = proj(dz, 4.9 + c, 0), t = proj(dz, 4.9 + c, 1.6);
      ctx.strokeStyle = fog("#e8eaf0", dz);
      ctx.lineWidth = Math.max(1.6, 3 * dpr);
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
      const fs = Math.max(8, Math.min(22, 600 / Math.max(6, dz)) * dpr);
      ctx.fillStyle = fog("#1f2430", dz);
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
    ctx.closePath(); ctx.fill();
  }
  function drawCab() {
    const side = Math.round(W * 0.1), topH = Math.round(H * 0.14), botH = Math.round(H * 0.1);
    const frame = ctx.createLinearGradient(0, 0, 0, H);
    frame.addColorStop(0, "#2a2d33");
    frame.addColorStop(1, "#14161a");
    ctx.fillStyle = frame;
    poly([[0, 0], [side * 0.92, 0], [side + 6 * dpr, H - botH], [0, H - botH]]);
    poly([[W, 0], [W - side * 0.92, 0], [W - side - 6 * dpr, H - botH], [W, H - botH]]);
    const can = ctx.createLinearGradient(0, 0, 0, topH);
    can.addColorStop(0, "#1c1f24");
    can.addColorStop(1, "#2e3238");
    ctx.fillStyle = can;
    ctx.fillRect(0, 0, W, topH);
    ctx.fillStyle = "rgba(255,238,200,0.07)";
    ctx.fillRect(0, topH - 3 * dpr, W, 3 * dpr);
    const con = ctx.createLinearGradient(0, H - botH, 0, H);
    con.addColorStop(0, "#22252b");
    con.addColorStop(1, "#101216");
    ctx.fillStyle = con;
    poly([[0, H], [0, H - botH + 12 * dpr], [W * 0.12, H - botH - 4 * dpr], [W * 0.88, H - botH - 4 * dpr], [W, H - botH + 12 * dpr], [W, H]]);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    poly([[0, H - botH + 12 * dpr], [W * 0.12, H - botH - 4 * dpr], [W * 0.88, H - botH - 4 * dpr], [W, H - botH + 12 * dpr], [W, H - botH + 18 * dpr], [W * 0.88, H - botH + 2 * dpr], [W * 0.12, H - botH + 2 * dpr], [0, H - botH + 18 * dpr]]);
    for (let k = 0; k < 5; k++) {
      const tx = W * (0.3 + k * 0.1), ty = H - botH * 0.45;
      ctx.fillStyle = "#0d0f12";
      ctx.fillRect(tx, ty - 7 * dpr, 3.4 * dpr, 12 * dpr);
      ctx.fillStyle = k % 2 ? "#4a4f57" : "#3a3f46";
      ctx.fillRect(tx - 0.8 * dpr, ty - 9 * dpr + (k % 2 ? 0 : 6 * dpr), 5 * dpr, 7 * dpr);
    }
    for (let k = 0; k < 3; k++) {
      const lx = W * (0.18 + k * 0.09), ly = H - botH * 0.72;
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = k === 0 ? "#7ee08a" : (k === 1 ? "#e0c67e" : "#e07e7e");
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 5 * dpr;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    const gl = ctx.createRadialGradient(W * 0.8, H * 0.2, 4, W * 0.8, H * 0.2, W * 0.22);
    gl.addColorStop(0, "rgba(255,240,210,0.12)");
    gl.addColorStop(1, "rgba(255,240,210,0)");
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = Math.max(1, 1.4 * dpr);
    for (let k = 0; k < 3; k++) {
      const sx = W * (0.2 + k * 0.22);
      ctx.beginPath();
      ctx.moveTo(sx, H * 0.3);
      ctx.quadraticCurveTo(sx + 30 * dpr, H * 0.55, sx - 10 * dpr, H * 0.82);
      ctx.stroke();
    }
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.3)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
  function render(time) {
    resize();
    ctx.clearRect(0, 0, W, H);
    const sp = Math.min(1, Math.abs(st.v) / 112);
    ctx.save();
    if (sp > 0.02) {
      const dy = Math.sin(time * 0.02) * 1.4 * dpr * sp + Math.sin(time * 0.043) * 0.7 * dpr * sp;
      ctx.translate(0, dy);
    }
    drawSky(time);
    drawBirds(time);
    drawHills();
    drawFields();
    drawRoad();
    drawTrees();
    drawTrack();
    drawGrass();
    drawCatenary();
    drawSignals();
    drawBridges();
    drawStations();
    drawKmPosts();
    drawLight();
    ctx.restore();
    drawCab();
  }
})();