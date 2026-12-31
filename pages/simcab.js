/* Интерьер кабины ВЛ-80 (v4): нарисованная текстура пульта, приборы, штурвал
   контроллера, кран машиниста, тумблеры, лампы, шум-паттерн металла.
   Подключается из simview.js (динамически, если нет). API: window.SimCab
   .draw(ctx, st, W, H, dpr, horizon, time). Штурвал и кран связаны с состоянием. */
"use strict";
(function () {
  let noisePat = null;
  function ensureNoise(ctx) {
    if (noisePat) return noisePat;
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const g = c.getContext("2d");
    const img = g.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 110 + Math.random() * 70;
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
      img.data[i + 3] = 22 + Math.random() * 24;
    }
    g.putImageData(img, 0, 0);
    noisePat = ctx.createPattern(c, "repeat");
    return noisePat;
  }
  function noiseOver(ctx, x, y, w, h) {
    const np = ensureNoise(ctx);
    if (np) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = np; ctx.fillRect(x, y, w, h); ctx.restore(); }
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) k ? ctx.lineTo(pts[k][0], pts[k][1]) : ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.closePath(); ctx.fill();
  }
  function gauge(ctx, x, y, r, frac, cap) {
    const ring = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    ring.addColorStop(0, "#4a4e54");
    ring.addColorStop(0.5, "#23262b");
    ring.addColorStop(1, "#101215");
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#17191d";
    ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(235,225,190,0.75)";
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    for (let k = 0; k <= 10; k++) {
      const a = (-135 + k * 27) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a));
      ctx.lineTo(x + r * 0.72 * Math.cos(a), y + r * 0.72 * Math.sin(a));
      ctx.stroke();
    }
    const na = (-135 + frac * 270) * Math.PI / 180;
    ctx.strokeStyle = "#ffb347";
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.shadowColor = "rgba(255,180,80,0.8)";
    ctx.shadowBlur = 4 * dpr;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + r * 0.7 * Math.cos(na), y + r * 0.7 * Math.sin(na));
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#3a3e44";
    ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, Math.PI * 2); ctx.fill();
    if (cap) {
      ctx.fillStyle = "rgba(230,220,190,0.6)";
      ctx.font = Math.max(5, r * 0.3) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(cap, x, y + r * 0.62);
      ctx.textAlign = "start";
    }
  }
  function controllerWheel(ctx, cx, cy, r, pos) {
    const ang = (-135 + pos * (270 / 37)) * Math.PI / 180;
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.72, r * 1.05, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2e3136";
    ctx.lineWidth = Math.max(2, r * 0.13);
    for (let k = 0; k < 3; k++) {
      const a = ang + k * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.42);
      ctx.stroke();
    }
    ctx.strokeStyle = "#23262b";
    ctx.lineWidth = r * 0.28;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = r * 0.07;
    ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.06, r * 0.97, r * 0.36, 0, Math.PI, Math.PI * 2); ctx.stroke();
    const hx = cx + Math.cos(ang + Math.PI / 2) * r, hy = cy + Math.sin(ang + Math.PI / 2) * r * 0.42;
    ctx.fillStyle = "#0f1114";
    ctx.beginPath(); ctx.arc(hx, hy, r * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath(); ctx.arc(hx, hy, r * 0.1, 0, Math.PI * 2); ctx.stroke();
  }
  function brakeLever(ctx, cx, cy, h, brake) {
    const w = h * 0.2;
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.08, w * 2.1, h * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
    g.addColorStop(0, "#6b5530");
    g.addColorStop(0.4, "#c9a066");
    g.addColorStop(1, "#7a5f38");
    ctx.fillStyle = g;
    ctx.fillRect(cx - w, cy - h, w * 2, h);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(cx - w * 0.55, cy - h, w * 0.3, h);
    const ang = (-120 + brake * 2.4) * Math.PI / 180;
    ctx.strokeStyle = "#1d1f22";
    ctx.lineWidth = Math.max(2, h * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.lineTo(cx + Math.cos(ang) * h * 0.75, cy - h + Math.sin(ang) * h * 0.75);
    ctx.stroke();
    ctx.fillStyle = "#101214";
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * h * 0.75, cy - h + Math.sin(ang) * h * 0.75, h * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  function radio(ctx, x, y, w, h, dpr) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#2c2f34");
    g.addColorStop(1, "#15171a");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#0a0c0e";
    ctx.lineWidth = Math.max(1, 1.6 * dpr);
    ctx.strokeRect(x, y, w, h);
    /* решётка динамика */
    ctx.fillStyle = "#0d0f12";
    for (let k = 0; k < 4; k++) ctx.fillRect(x + w * 0.08, y + h * 0.12 + k * h * 0.16, w * 0.32, h * 0.08);
    /* индикатор связи */
    ctx.beginPath();
    ctx.arc(x + w * 0.7, y + h * 0.28, h * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = "#66d98a";
    ctx.shadowColor = "#66d98a";
    ctx.shadowBlur = 5 * dpr;
    ctx.fill();
    ctx.shadowBlur = 0;
    /* ручка громкости */
    ctx.beginPath();
    ctx.arc(x + w * 0.7, y + h * 0.66, h * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = "#3a3e44";
    ctx.fill();
    ctx.strokeStyle = "#cfd2cc";
    ctx.lineWidth = Math.max(1, 1.4 * dpr);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.7, y + h * 0.66);
    ctx.lineTo(x + w * 0.7 + h * 0.1, y + h * 0.56);
    ctx.stroke();
  }
  function display(ctx, x, y, w, h, st, dpr, time) {
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#2a2d33";
    ctx.lineWidth = Math.max(1.4, 2.2 * dpr);
    ctx.strokeRect(x, y, w, h);
    const glare = ctx.createLinearGradient(x, y, x, y + h);
    glare.addColorStop(0, "rgba(140,180,220,0.07)");
    glare.addColorStop(1, "rgba(140,180,220,0)");
    ctx.fillStyle = glare;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#7ef0a0";
    ctx.shadowColor = "#7ef0a0";
    ctx.shadowBlur = 6 * dpr;
    ctx.font = "bold " + Math.max(9, h * 0.42) + "px monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(Math.round(Math.abs(st.v))), x + w / 2, y + h * 0.48);
    ctx.font = Math.max(6, h * 0.2) + "px monospace";
    ctx.fillStyle = "#ffd97e";
    ctx.fillText("огр 110", x + w / 2, y + h * 0.75);
    if (Math.floor(time / 600) % 2 === 0) {
      ctx.fillStyle = "#7ef0a0";
      ctx.fillRect(x + w * 0.82, y + h * 0.2, w * 0.06, h * 0.14);
    }
    ctx.shadowBlur = 0;
    ctx.textAlign = "start";
  }
  function toggle(ctx, x, y, up) {
    ctx.fillStyle = "#0d0f12";
    ctx.fillRect(x - 2.2 * dpr, y - 5 * dpr, 4.4 * dpr, 9 * dpr);
    ctx.strokeStyle = "#6b7078";
    ctx.lineWidth = Math.max(1, 2 * dpr);
    ctx.beginPath();
    ctx.moveTo(x, y + 1 * dpr);
    ctx.lineTo(x + (up ? -2 : 2) * dpr, y - (up ? 7 : 2) * dpr);
    ctx.stroke();
  }
  function lampDot(ctx, x, y, r, on, color) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = on ? color : "#23262b";
    if (on) { ctx.shadowColor = color; ctx.shadowBlur = 6 * dpr; }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  window.SimCab = {
    draw: function (ctx, st, W, H, dpr, horizon, time) {
      const ceilH = H * 0.11;
      ctx.fillStyle = "#1c1f24";
      ctx.fillRect(0, 0, W, ceilH);
      noiseOver(ctx, 0, 0, W, ceilH);
      for (const gx of [W * 0.2, W * 0.62]) {
        ctx.fillStyle = "#101215";
        ctx.fillRect(gx, ceilH * 0.3, W * 0.09, ceilH * 0.42);
        ctx.strokeStyle = "#2e3238";
        ctx.lineWidth = Math.max(0.8, 1.2 * dpr);
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(gx, ceilH * 0.3 + k * ceilH * 0.42 / 4);
          ctx.lineTo(gx + W * 0.09, ceilH * 0.3 + k * ceilH * 0.42 / 4);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#2e3238";
      ctx.fillRect(W * 0.44, ceilH * 0.2, W * 0.12, ceilH * 0.6);
      ctx.fillStyle = "rgba(200,235,255,0.1)";
      ctx.fillRect(W * 0.445, ceilH * 0.22, W * 0.11, ceilH * 0.56);
      const shH = H * 0.03;
      const sh = ctx.createLinearGradient(0, ceilH, 0, ceilH + shH);
      sh.addColorStop(0, "#33413a");
      sh.addColorStop(1, "#20291f");
      ctx.fillStyle = sh;
      ctx.fillRect(0, ceilH, W, shH);
      const shd = ctx.createLinearGradient(0, ceilH + shH, 0, ceilH + shH + 9 * dpr);
      shd.addColorStop(0, "rgba(0,0,0,0.28)");
      shd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = shd;
      ctx.fillRect(0, ceilH + shH, W, 9 * dpr);
      const postG = ctx.createLinearGradient(W / 2 - 6 * dpr, 0, W / 2 + 6 * dpr, 0);
      postG.addColorStop(0, "#0d0f12");
      postG.addColorStop(0.5, "#26292e");
      postG.addColorStop(1, "#0d0f12");
      ctx.fillStyle = postG;
      ctx.fillRect(W / 2 - 5 * dpr, ceilH + shH, 10 * dpr, H * 0.8 - (ceilH + shH));
      const side = W * 0.09, botH = H * 0.28;
      ctx.fillStyle = "#14171b";
      poly(ctx, [[0, 0], [side * 0.9, 0], [side + 8 * dpr, H - botH], [0, H - botH]]);
      poly(ctx, [[W, 0], [W - side * 0.9, 0], [W - side - 8 * dpr, H - botH], [W, H - botH]]);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      poly(ctx, [[side * 0.72, 0], [side * 0.9, 0], [side + 8 * dpr, H - botH], [side * 0.86, H - botH]]);
      poly(ctx, [[W - side * 0.72, 0], [W - side * 0.9, 0], [W - side - 8 * dpr, H - botH], [W - side * 0.86, H - botH]]);
      for (const fl of [1, -1]) {
        const edge = fl === 1 ? side + 8 * dpr : W - side - 8 * dpr;
        const wx1 = edge + fl * W * 0.035;
        const xa = Math.min(edge, wx1), xb = Math.max(edge, wx1);
        const winG = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.62);
        winG.addColorStop(0, "rgba(40,50,62,0.55)");
        winG.addColorStop(1, "#141920");
        ctx.fillStyle = winG;
        ctx.fillRect(xa, H * 0.16, xb - xa, H * 0.46);
        ctx.strokeStyle = "#0c0e11";
        ctx.lineWidth = Math.max(1.4, 2.4 * dpr);
        ctx.strokeRect(xa, H * 0.16, xb - xa, H * 0.46);
        ctx.fillStyle = "rgba(110,130,150,0.2)";
        ctx.fillRect(xa + 2 * dpr, H * 0.52, xb - xa - 4 * dpr, H * 0.05);
        ctx.fillStyle = "#26292e";
        ctx.fillRect(xa + (xb - xa) / 2 - 2 * dpr, H * 0.5, 4 * dpr, H * 0.055);
      }
      /* пульт: тёмная наклонная полка */
      const sTop = W * 0.13, sBot = W * 0.07;
      const shelfG = ctx.createLinearGradient(0, H * 0.72, 0, H * 0.83);
      shelfG.addColorStop(0, "#31353b");
      shelfG.addColorStop(1, "#23262b");
      ctx.fillStyle = shelfG;
      poly(ctx, [[sTop, H * 0.72], [W - sTop, H * 0.72], [W - sBot, H * 0.83], [sBot, H * 0.83]]);
      noiseOver(ctx, 0, H * 0.72, W, H * 0.11);
      const wallG = ctx.createLinearGradient(0, H * 0.83, 0, H);
      wallG.addColorStop(0, "#1e2126");
      wallG.addColorStop(1, "#121417");
      ctx.fillStyle = wallG;
      poly(ctx, [[sBot * 0.9, H * 0.83], [W - sBot * 0.9, H * 0.83], [W, H], [0, H]]);
      noiseOver(ctx, 0, H * 0.83, W, H * 0.17);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(sBot * 0.9, H * 0.83, W - sBot * 1.8, 3 * dpr);
      /* тёмная панель-крышка прямо перед лобовым */
      const cov = ctx.createLinearGradient(0, H * 0.705, 0, H * 0.735);
      cov.addColorStop(0, "#0e1013");
      cov.addColorStop(1, "#1c1f24");
      ctx.fillStyle = cov;
      ctx.fillRect(sTop * 0.75, H * 0.705, W - sTop * 1.5, H * 0.03);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(sTop * 0.75, H * 0.705, W - sTop * 1.5, 1.4 * dpr);
      /* потёртости */
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.95, H * 0.3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      /* подсветка пульта при дожде/сумерках */
      if (st.weather === "rain") {
        ctx.fillStyle = "rgba(255,205,140,0.05)";
        ctx.fillRect(0, H * 0.705, W, H * 0.295);
      }
      /* приборы: вольтметр, амперметр, манометры */
      const gy = H * 0.785, gr = H * 0.036;
      const hasTraction = st.gv && (st.pantR || st.pantF) && st.pos > 0;
      const ampFrac = hasTraction ? Math.min(1, 0.12 + st.pos / 38) : 0.02;
      const vk = Math.sin(time * 0.001) * 0.02;
      gauge(ctx, W * 0.3, gy, gr, 0.55 + vk, "кВ");
      gauge(ctx, W * 0.44, gy - gr * 0.25, gr * 1.25, ampFrac, "А");
      gauge(ctx, W * 0.58, gy, gr, 0.45 - vk, "кгс");
      /* тумблеры */
      for (let k = 0; k < 7; k++) {
        toggle(ctx, W * (0.16 + k * 0.07), H * 0.818, ((k * 7 + Math.floor(st.pos)) % 2) === 0);
      }
      /* лампы сигнализации */
      lampDot(ctx, W * 0.66, H * 0.785, 2.6 * dpr, hasTraction, "#7ee08a");
      lampDot(ctx, W * 0.66, H * 0.815, 2.6 * dpr, st.gv && (st.pantR || st.pantF), "#e0c67e");
      lampDot(ctx, W * 0.66, H * 0.845, 2.6 * dpr, st.brake > 50, "#e07e7e");
      /* радиостанция слева */
      radio(ctx, W * 0.09, H * 0.86, W * 0.11, H * 0.075, dpr);
      /* дисплей справа: скорость */
      display(ctx, W * 0.905, H * 0.86, W * 0.085, H * 0.075, st, dpr, time);
      /* кран машиниста (слева внизу) */
      brakeLever(ctx, W * 0.12, H * 0.985, H * 0.09, st.brake);
      /* штурвал контроллера — по центру, как на фото */
      controllerWheel(ctx, W * 0.55, H * 0.93, H * 0.085, st.pos);
      const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.32)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
  };
})();