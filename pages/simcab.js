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
    ring.addColorStop(0, "#cfd2cc");
    ring.addColorStop(0.5, "#8d938c");
    ring.addColorStop(1, "#5c6158");
    ctx.fillStyle = ring;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ecebe2";
    ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#3a3d38";
    ctx.lineWidth = Math.max(0.8, r * 0.05);
    for (let k = 0; k <= 10; k++) {
      const a = (-135 + k * 27) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(x + r * 0.62 * Math.cos(a), y + r * 0.62 * Math.sin(a));
      ctx.lineTo(x + r * 0.72 * Math.cos(a), y + r * 0.72 * Math.sin(a));
      ctx.stroke();
    }
    const na = (-135 + frac * 270) * Math.PI / 180;
    ctx.strokeStyle = "#c33a2e";
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + r * 0.7 * Math.cos(na), y + r * 0.7 * Math.sin(na));
    ctx.stroke();
    ctx.fillStyle = "#2c2f2a";
    ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, Math.PI * 2); ctx.fill();
    if (cap) {
      ctx.fillStyle = "#4a4e46";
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
  function toggle(ctx, x, y, up) {
    ctx.fillStyle = "#0d0f12";
    ctx.fillRect(x - 2.2 * dpr, y - 5 * dpr, 4.4 * dpr, 9 * dpr);
    ctx.strokeStyle = "#4a4f57";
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
      /* потолок с решётками и плафоном */
      ctx.fillStyle = "#23262b";
      ctx.fillRect(0, 0, W, ceilH);
      noiseOver(ctx, 0, 0, W, ceilH);
      for (const gx of [W * 0.2, W * 0.62]) {
        ctx.fillStyle = "#14161a";
        ctx.fillRect(gx, ceilH * 0.3, W * 0.09, ceilH * 0.42);
        ctx.strokeStyle = "#3a3f46";
        ctx.lineWidth = Math.max(0.8, 1.2 * dpr);
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(gx, ceilH * 0.3 + k * ceilH * 0.42 / 4);
          ctx.lineTo(gx + W * 0.09, ceilH * 0.3 + k * ceilH * 0.42 / 4);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#3c4148";
      ctx.fillRect(W * 0.44, ceilH * 0.2, W * 0.12, ceilH * 0.6);
      ctx.fillStyle = "rgba(255,248,225,0.14)";
      ctx.fillRect(W * 0.445, ceilH * 0.22, W * 0.11, ceilH * 0.56);
      /* солнцезащитная шторка */
      const shH = H * 0.03;
      const sh = ctx.createLinearGradient(0, ceilH, 0, ceilH + shH);
      sh.addColorStop(0, "#39503e");
      sh.addColorStop(1, "#26342a");
      ctx.fillStyle = sh;
      ctx.fillRect(0, ceilH, W, shH);
      const shd = ctx.createLinearGradient(0, ceilH + shH, 0, ceilH + shH + 9 * dpr);
      shd.addColorStop(0, "rgba(0,0,0,0.28)");
      shd.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = shd;
      ctx.fillRect(0, ceilH + shH, W, 9 * dpr);
      /* центральная стойка лобового */
      const postG = ctx.createLinearGradient(W / 2 - 6 * dpr, 0, W / 2 + 6 * dpr, 0);
      postG.addColorStop(0, "#171a1e");
      postG.addColorStop(0.5, "#3a3f46");
      postG.addColorStop(1, "#171a1e");
      ctx.fillStyle = postG;
      ctx.fillRect(W / 2 - 5 * dpr, ceilH + shH, 10 * dpr, H * 0.8 - (ceilH + shH));
      /* боковые стойки */
      const side = W * 0.09, botH = H * 0.28;
      ctx.fillStyle = "#1a1d22";
      poly(ctx, [[0, 0], [side * 0.9, 0], [side + 8 * dpr, H - botH], [0, H - botH]]);
      poly(ctx, [[W, 0], [W - side * 0.9, 0], [W - side - 8 * dpr, H - botH], [W, H - botH]]);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      poly(ctx, [[side * 0.72, 0], [side * 0.9, 0], [side + 8 * dpr, H - botH], [side * 0.86, H - botH]]);
      poly(ctx, [[W - side * 0.72, 0], [W - side * 0.9, 0], [W - side - 8 * dpr, H - botH], [W - side * 0.86, H - botH]]);
      /* боковые окна с форточками */
      for (const fl of [1, -1]) {
        const edge = fl === 1 ? side + 8 * dpr : W - side - 8 * dpr;
        const wx0 = edge, wx1 = edge + fl * W * 0.035;
        const xa = Math.min(wx0, wx1), xb = Math.max(wx0, wx1);
        const winG = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.62);
        winG.addColorStop(0, "rgba(60,80,100,0.5)");
        winG.addColorStop(1, "#1a2026");
        ctx.fillStyle = winG;
        ctx.fillRect(xa, H * 0.16, xb - xa, H * 0.46);
        ctx.strokeStyle = "#14161a";
        ctx.lineWidth = Math.max(1.4, 2.4 * dpr);
        ctx.strokeRect(xa, H * 0.16, xb - xa, H * 0.46);
        ctx.fillStyle = "rgba(120,140,160,0.25)";
        ctx.fillRect(xa + 2 * dpr, H * 0.52, xb - xa - 4 * dpr, H * 0.05);
        ctx.fillStyle = "#3a3f46";
        ctx.fillRect(xa + (xb - xa) / 2 - 2 * dpr, H * 0.5, 4 * dpr, H * 0.055);
      }
      /* пульт: наклонная полка */
      const sTop = W * 0.13, sBot = W * 0.07;
      const shelfG = ctx.createLinearGradient(0, shelfY0 = H * 0.72, 0, H * 0.83);
      shelfG.addColorStop(0, "#9aa39a");
      shelfG.addColorStop(1, "#788076");
      ctx.fillStyle = shelfG;
      poly(ctx, [[sTop, H * 0.72], [W - sTop, H * 0.72], [W - sBot, H * 0.83], [sBot, H * 0.83]]);
      noiseOver(ctx, 0, H * 0.72, W, H * 0.11);
      /* вертикальная стенка пульта */
      const wallG = ctx.createLinearGradient(0, H * 0.83, 0, H);
      wallG.addColorStop(0, "#757c74");
      wallG.addColorStop(1, "#565c56");
      ctx.fillStyle = wallG;
      poly(ctx, [[sBot * 0.9, H * 0.83], [W - sBot * 0.9, H * 0.83], [W, H], [0, H]]);
      noiseOver(ctx, 0, H * 0.83, W, H * 0.17);
      /* тень между полкой и стенкой */
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(sBot * 0.9, H * 0.83, W - sBot * 1.8, 3 * dpr);
      /* потёртости на полке */
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.lineWidth = 3 * dpr;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.95, H * 0.3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      /* приборы: вольтметр, амперметр, манометры */
      const gy = H * 0.785, gr = H * 0.036;
      const hasTraction = st.gv && (st.pantR || st.pantF) && st.pos > 0;
      const ampFrac = hasTraction ? Math.min(1, 0.12 + st.pos / 38) : 0.02;
      const vk = Math.sin(time * 0.001) * 0.02;
      gauge(ctx, W * 0.32, gy, gr, 0.55 + vk, "кВ");
      gauge(ctx, W * 0.5, gy - gr * 0.25, gr * 1.25, ampFrac, "А");
      gauge(ctx, W * 0.68, gy, gr, 0.45 - vk, "кгс");
      /* тумблеры */
      for (let k = 0; k < 7; k++) {
        toggle(ctx, W * (0.2 + k * 0.1), H * 0.818, ((k * 7 + Math.floor(st.pos)) % 2) === 0);
      }
      /* лампы сигнализации */
      lampDot(ctx, W * 0.86, H * 0.785, 2.6 * dpr, hasTraction, "#7ee08a");
      lampDot(ctx, W * 0.86, H * 0.815, 2.6 * dpr, st.gv && (st.pantR || st.pantF), "#e0c67e");
      lampDot(ctx, W * 0.86, H * 0.845, 2.6 * dpr, st.brake > 50, "#e07e7e");
      /* кран машиниста (слева) */
      brakeLever(ctx, W * 0.12, H * 0.97, H * 0.11, st.brake);
      /* штурвал контроллера (справа) */
      controllerWheel(ctx, W * 0.78, H * 0.93, H * 0.085, st.pos);
      /* блик солнца на стекле */
      const gl = ctx.createRadialGradient(W * 0.8, H * 0.2, 4, W * 0.8, H * 0.2, W * 0.22);
      gl.addColorStop(0, "rgba(255,240,210,0.1)");
      gl.addColorStop(1, "rgba(255,240,210,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, W, H);
      /* виньетка */
      const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.3)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }
  };
})();