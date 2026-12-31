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

    /* сыпучий песок под колёса: пшшш из щебня */
    function sand() {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const fl = ac.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = 2600; fl.Q.value = 0.6;
        const fl2 = ac.createBiquadFilter(); fl2.type = "highpass"; fl2.frequency.value = 1500;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.09, t0 + 0.06);
        g.gain.setTargetAtTime(0.06, t0 + 0.08, 0.5);
        g.gain.setTargetAtTime(0.0001, t0 + 1.7, 0.25);
        const lfo = ac.createOscillator(); lfo.type = "sine"; lfo.frequency.value = 9;
        const lg = ac.createGain(); lg.gain.value = 0.03;
        lfo.connect(lg).connect(g.gain);
        src.connect(fl).connect(fl2).connect(g).connect(master);
        src.start(t0); lfo.start(t0);
        src.stop(t0 + 2.4); lfo.stop(t0 + 2.4);
        /* отдельные «плевки» щебня */
        for (let i = 0; i < 7; i++) {
            noiseBurst(0.03 + Math.random() * 0.03, "highpass", 3800, 1, 0.02 + Math.random() * 0.03, 0.1 + Math.random() * 1.3);
        }
    }

    /* глухой стук главного выключателя (блоки под пружиной) */
    function gvThump(low) {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(low ? 55 : 80, t0);
        o.frequency.exponentialRampToValueAtTime(30, t0 + 0.12);
        g.gain.setValueAtTime(0.3, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        o.connect(g).connect(master);
        o.start(t0); o.stop(t0 + 0.18);
        noiseBurst(0.05, "lowpass", 250, 1, 0.14);
    }
    function gvOn() { gvThump(false); }
    function gvOff() { gvThump(true); }

    /* свисток автостопа ЭПК: три резких писка + сброс воздуха */
    function epkAlarm() {
        const ac = ensureAudio();
        if (!ac) return;
        const t0 = ac.currentTime;
        for (let i = 0; i < 3; i++) {
            const s = t0 + i * 0.22;
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = "square"; o.frequency.value = 1350;
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(0.16, s + 0.015);
            g.gain.setValueAtTime(0.16, s + 0.12);
            g.gain.exponentialRampToValueAtTime(0.0001, s + 0.17);
            o.connect(g).connect(master);
            o.start(s); o.stop(s + 0.2);
        }
        noiseBurst(0.8, "highpass", 1200, 0.7, 0.1, 0.7);
    }

    /* прерывистая сирена пожарной сигнализации: зажми — звучит, потуши — тишина */
    let fireSiren = null;
    function fireAlarmOn() {
        const ac = ensureAudio();
        if (!ac || fireSiren) return;
        const t0 = ac.currentTime;
        const g = ac.createGain(); g.gain.value = 0.13;
        const o1 = ac.createOscillator(); o1.type = "square"; o1.frequency.value = 620;
        const o2 = ac.createOscillator(); o2.type = "square"; o2.frequency.value = 930;
        const g2 = ac.createGain(); g2.gain.value = 0.5;
        /* LFO-«вой»: gain раскачивается от 0 до максимума */
        const lfo = ac.createOscillator(); lfo.type = "sine"; lfo.frequency.value = 1.6;
        const lg = ac.createGain(); lg.gain.value = 0.065;
        lfo.connect(lg).connect(g.gain);
        o1.connect(g); o2.connect(g2).connect(g);
        g.connect(master);
        o1.start(t0); o2.start(t0); lfo.start(t0);
        fireSiren = { o1: o1, o2: o2, lfo: lfo, g: g, g2: g2 };
    }
    function fireAlarmOff() {
        if (!fireSiren || !AC) return;
        const now = AC.currentTime;
        fireSiren.g.gain.setTargetAtTime(0.0001, now, 0.06);
        const f = fireSiren; fireSiren = null;
        setTimeout(function () {
            [f.o1, f.o2, f.lfo].forEach(function (o) { try { o.stop(); } catch (e) { } });
        }, 400);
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
        sand: sand,
        gvOn: gvOn, gvOff: gvOff,
        epkAlarm: epkAlarm,
        fireAlarmOn: fireAlarmOn, fireAlarmOff: fireAlarmOff,
        ready: function () { return !!(AC && AC.state === "running"); }
    };
})();
