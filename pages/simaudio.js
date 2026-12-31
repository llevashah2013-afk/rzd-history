/* Звуковой движок симулятора ВЛ-80 (Web Audio).
   Подключается перед vl80sim.js; API — window.SimAudio.
   Звук запускается после первого клика/нажатия (политика браузеров). */
"use strict";

(function () {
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

    /* щелчок контроллера при смене позиции */
    function click() {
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

    /* стук колёс на стыках: тук-тук */
    function clack(v) {
        const vol = Math.min(0.3, 0.05 + Math.abs(v) * 0.003);
        noiseBurst(0.07, "lowpass", 480, 1, vol);
        noiseBurst(0.05, "lowpass", 380, 1, vol * 0.55, 0.13);
    }

    /* пшик сжатого воздуха: пантограф, ГВ */
    function puff() { noiseBurst(0.5, "bandpass", 1800, 0.7, 0.13); }

    /* шипение тормозов при изменении крана */
    function hiss(release) { noiseBurst(release ? 0.9 : 0.4, "highpass", 1400, 0.7, 0.07); }

    /* гул тяговых двигателей */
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

    /* постоянный шум хода поезда */
    let roll = null;
    function rollOn() {
        const ac = ensureAudio();
        if (!ac || roll) return;
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 340;
        const g = ac.createGain(); g.gain.value = 0;
        src.connect(fl).connect(g).connect(master);
        src.start();
        roll = { g: g };
    }
    function rollSet(vol, freq) {
        if (!roll) return;
        roll.g.gain.setTargetAtTime(vol, AC.currentTime, 0.2);
    }
    function rollOff() {
        if (!roll) return;
        try { roll.g.gain.setTargetAtTime(0, AC.currentTime, 0.3); } catch (e) { }
        const r = roll; roll = null;
        setTimeout(function () { try { r.g.disconnect(); } catch (e) { } }, 1200);
    }

    /* держащийся тифон: зажал — гудит, отпустил — затихает */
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
    }
    function hornStop() {
        if (!horn || !AC) return;
        const now = AC.currentTime;
        horn.g.gain.setTargetAtTime(0.0001, now, 0.07);
        const h = horn; horn = null;
        setTimeout(function () {
            h.oscs.forEach(function (o) { try { o.stop(); } catch (e) { } });
        }, 500);
    }

    window.SimAudio = {
        ensure: ensureAudio,
        click: click,
        clack: clack,
        puff: puff,
        hiss: hiss,
        humOn: humOn, humOff: humOff, humSet: humSet,
        rollOn: rollOn, rollSet: rollSet, rollOff: rollOff,
        hornStart: hornStart, hornStop: hornStop,
        ready: function () { return !!(AC && AC.state === "running"); }
    };
})();
