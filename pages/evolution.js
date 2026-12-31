"use strict";

/* =====================================================
   «От старых к новым»: хронологический список 19 серий.
   Данные берём из общего каталога (data/locomotives/*.json).
   ===================================================== */

(function initEvolutionPage() {
    const list = document.getElementById("evoList");
    if (!list) return;

    let all = [];
    let filter = "all";

    function startYear(years) {
        const m = String(years || "").match(/\d{4}/);
        return m ? parseInt(m[0], 10) : null;
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function card(loc) {
        const year = startYear(loc.years);
        const photo = loc.photo
            ? `<figure class="loco-photo"><img src="${escapeHtml(loc.photo.url)}" alt="${escapeHtml(loc.name)}" loading="lazy"></figure>`
            : `<figure class="loco-photo loco-photo-empty"><span>Фото серии пока не найдено</span></figure>`;
        return `
            <a class="loco-card glass evo-item" href="locomotives.html#loco-${escapeHtml(loc.id)}">
                <span class="evo-year">${year === null ? "?" : year}</span>
                ${photo}
                <span class="evo-text">
                    <span class="loco-chip chip-${escapeHtml(loc.category)}">${escapeHtml(window.CATEGORY_TITLES[loc.category] || "")}</span>
                    <h3>${escapeHtml(loc.name)}</h3>
                    <p class="loco-years">${escapeHtml(loc.years)} · ${escapeHtml(loc.factory)}</p>
                    <p class="evo-line">${escapeHtml(loc.oneLine)}</p>
                    <span class="evo-go">Открыть в каталоге →</span>
                </span>
            </a>`;
    }

    function render() {
        const shown = all
            .filter(l => filter === "all" || l.category === filter)
            .slice()
            .sort((a, b) => (startYear(a.years) || 9999) - (startYear(b.years) || 9999));
        if (!shown.length) {
            list.innerHTML = `<p class="section-lead">Для этого фильтра серий нет.</p>`;
            return;
        }
        list.innerHTML = `<div class="evo-list">` + shown.map(card).join("") + `</div>`;
    }

    document.getElementById("evoFilters").addEventListener("click", (e) => {
        const chip = e.target.closest(".filter-chip");
        if (!chip) return;
        filter = chip.dataset.filter;
        document.querySelectorAll("#evoFilters .filter-chip").forEach(c => c.classList.toggle("active", c === chip));
        render();
    });

    window.fetchLocos().then(data => {
        all = data;
        render();
    }).catch(err => {
        list.innerHTML = `<p class="section-lead">Не удалось загрузить данные (${escapeHtml(err.message)}). Открой сайт через GitHub Pages или локальный сервер — смотри README.</p>`;
    });
})();
