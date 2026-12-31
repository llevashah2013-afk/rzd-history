"use strict";

/* =====================================================
   Страница «История»: временная шкала + эпохи из JSON
   ===================================================== */

(function initHistoryPage() {
    const timeline = document.getElementById("timeline");
    const erasList = document.getElementById("erasList");
    if (!timeline || !erasList) return;

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function eraCard(p) {
        const highlights = (p.highlights || []).map(h =>
            `<div class="hi"><b>${escapeHtml(h.value)}</b><span>${escapeHtml(h.label)}</span></div>`).join("");
        const facts = (p.facts || []).map(f => `<li>${escapeHtml(f)}</li>`).join("");
        return `
            <details class="era-card glass" id="${p.id}">
                <summary>
                    <span class="era-year">${escapeHtml(p.year)}</span>
                    <span class="era-title">${escapeHtml(p.title)}<small>${escapeHtml(p.subtitle)}</small></span>
                </summary>
                <div class="era-body">
                    <div class="era-highlights">${highlights}</div>
                    <p class="era-text">${escapeHtml(p.text)}</p>
                    <ul class="era-facts">${facts}</ul>
                </div>
            </details>`;
    }

    function markActiveTimeline() {
        const items = timeline.querySelectorAll("a");
        const scrolled = erasList.querySelectorAll(".era-card");
        let current = items[0];
        scrolled.forEach(card => {
            if (card.getBoundingClientRect().top <= 120) {
                const link = timeline.querySelector(`a[href="#${card.id}"]`);
                if (link) current = link;
            }
        });
        items.forEach(a => a.classList.toggle("active", a === current));
    }

    async function load() {
        try {
            const res = await fetch("../data/history.json");
            if (!res.ok) throw new Error("HTTP " + res.status);
            const data = await res.json();
            const periods = data.periods || [];

            timeline.innerHTML = periods.map(p =>
                `<a href="#${p.id}">${escapeHtml(p.year)}</a>`).join("");
            erasList.innerHTML = periods.map(eraCard).join("");

            /* Открыть эпоху по ссылке вида history.html#era-1851 */
            if (location.hash) {
                const card = document.getElementById(location.hash.slice(1));
                if (card && card.classList.contains("era-card")) {
                    card.open = true;
                    card.scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }

            window.addEventListener("scroll", markActiveTimeline, { passive: true });
            markActiveTimeline();
        } catch (err) {
            erasList.innerHTML = `<p class="section-lead">Не удалось загрузить данные эпох (${err.message}). Если открыл файл напрямую, запусти сайт через GitHub Pages или локальный сервер — смотри README.</p>`;
        }
    }

    load();
})();
