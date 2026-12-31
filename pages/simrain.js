/* Дождь на лобовом стекле (v4): капли, стекающие струйки, полосы от скорости,
   работающий дворник. Подключается из simview.js (динамически, если нет).
   API: window.SimRain.draw(ctx, st, W, H, dpr, time). Работает только при st.weather === "rain". */
"use strict";
(function () {
  let seed = 77;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return (seed % 1000) / 1000;
  }
  window.SimRain = {
    draw: function (ctx, st, W, H, dpr, time) {
      if (st.weather !== "rain") return;
      const x0 = W * 0.115, x1 = W * 0.885, y0 = H * 0.145, y1 = H * 0.715;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
      /* мелкие капли на стекле */
      seed = 77;
      for (let k = 0; k < 150; k++) {
        const rx = x0 + rnd() * (x1 - x0);
        const ry = y0 + rnd() * (y1 - y0);
        const rs = 0.8 + rnd() * 2.2;
        ctx.fillStyle = "rgba(205,220,238,0.32)";
        ctx.beginPath();
        ctx.arc(rx, ry, rs * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      /* стекающие капли с хвостом */
      for (let k = 0; k < 10; k++) {
        const phase = (time * 0.00005 + k * 0.1) % 1;
        const px = x0 + ((k * 977) % 1000) / 1000 * (x1 - x0);
        const py = y0 + phase * (y1 - y0);
        const ln = (12 + (k % 5) * 6) * dpr;
        const g = ctx.createLinearGradient(0, py - ln, 0, py);
        g.addColorStop(0, "rgba(205,220,238,0)");
        g.addColorStop(1, "rgba(205,220,238,0.5)");
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(1, 2.2 * dpr);
        ctx.beginPath();
        ctx.moveTo(px, py - ln);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = "rgba(230,240,250,0.7)";
        ctx.beginPath();
        ctx.ellipse(px, py, 1.6 * dpr, 2.6 * dpr, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      /* полосы сноса от скорости */
      const sp = Math.min(1, Math.abs(st.v) / 112);
      if (sp > 0.2) {
        seed = 991;
        for (let k = 0; k < 28; k++) {
          const rx = x0 + rnd() * (x1 - x0);
          const ry = y0 + rnd() * (y1 - y0);
          ctx.strokeStyle = "rgba(220,232,245,0.08)";
          ctx.lineWidth = Math.max(0.8, 1.4 * dpr);
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - sp * 26 * dpr, ry + 30 * dpr);
          ctx.stroke();
        }
      }
      ctx.restore();
      /* дворник: крепится внизу по центру, качается */
      const ang = Math.sin(time * 0.0035) * 0.55;
      const bx = (x0 + x1) / 2, by = y1;
      const tx = bx + Math.sin(ang) * (x1 - x0) * 0.42;
      const ty = by - Math.cos(ang) * (y1 - y0) * 0.42;
      ctx.strokeStyle = "#101214";
      ctx.lineWidth = Math.max(2.4, 4 * dpr);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.strokeStyle = "rgba(200,215,230,0.5)";
      ctx.lineWidth = Math.max(1.2, 2.4 * dpr);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx + Math.sin(ang) * (x1 - x0) * 0.5, by - Math.cos(ang) * (y1 - y0) * 0.5);
      ctx.stroke();
    }
  };
})();