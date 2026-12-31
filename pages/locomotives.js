"use strict";

/* =====================================================
   Каталог локомотивов: фильтры, карточки, модальное окно
   Данные берутся из data/locomotives/*.json через общий fetchLocos()
   ===================================================== */

(function initCatalog() {
    const grid = document.getElementById("locoGrid");
    const filterBar = document.getElementById("filterBar");
    const overlay = document.getElementById("locoDetail");
    const modalCard = document.getElementById("modalCard");
    if (!grid) return;

    let ALL = [];

    function escapeHtml(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function card(loc) {
        const title = window.CATEGORY_TITLES[loc.category] || "Локомотив";
        return `
            <button class="loco-card glass" type="button" data-id="${loc.id}">
                ${loc.photo
                    ? `<span class="loco-photo"><img src="${loc.photo.url}" alt="${escapeHtml(loc.name)}" loading="lazy"></span>`
                    : `<span class="loco-photo loco-photo-empty"><span>Фото серии пока не найдено</span></span>`}
                <span class="loco-chip chip-${loc.category}">${title}</span>
                <h3>${escapeHtml(loc.name)}</h3>
                <p class="loco-years">${escapeHtml(loc.years)} · ${escapeHtml(loc.factory)}</p>
                <p>${escapeHtml(loc.oneLine)}</p>
            </button>`;
    }

    function specTable(specs) {
        if (!specs || !Object.keys(specs).length) return "";
        const rows = Object.entries(specs).map(([k, v]) =>
            `<tr><th>${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join("");
        return `<div class="modal-block"><h4>Технические характеристики</h4><table class="spec-table">${rows}</table></div>`;
    }

    function factsList(facts) {
        if (!facts || !facts.length) return "";
        return `<div class="modal-block"><h4>Интересные факты</h4><ul class="era-facts">${facts.map(f => `<li>${escapeHtml(f)}</li>`).join("")}</ul></div>`;
    }

    function openModal(loc) {
        const title = window.CATEGORY_TITLES[loc.category] || "Локомотив";
        modalCard.innerHTML = `
            <button class="modal-close" id="modalClose" aria-label="Закрыть">×</button>
            <span class="loco-chip chip-${loc.category}">${title}</span>
            <h3>${escapeHtml(loc.name)}</h3>
            <p class="modal-meta">${escapeHtml(loc.years)} · ${escapeHtml(loc.factory)}${loc.country ? " · " + escapeHtml(loc.country) : ""}</p>
            ${loc.photo ? `<figure class="modal-photo"><img src="${loc.photo.url}" alt="${escapeHtml(loc.name)}"><figcaption>Фото: ${escapeHtml(loc.photo.author)} · ${escapeHtml(loc.photo.license)} · <a href="${loc.photo.pageUrl}" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>` : ""}
            <div class="modal-block"><p><strong>${escapeHtml(loc.oneLine)}</strong></p><p>${escapeHtml(loc.description)}</p></div>
            <div class="modal-block"><h4>История серии</h4><p>${escapeHtml(loc.history)}</p></div>
            <div class="modal-block"><h4>Где работает</h4><p>${escapeHtml(loc.usage)}</p></div>
            ${specTable(loc.specs)}
            ${factsList(loc.facts)}
            <div class="notice-3d">
                <svg viewBox="0 0 24 24" style="width:20px;height:20px;flex:none;fill:none;stroke:var(--accent);stroke-width:2;stroke-linecap:round"><rect x='3' y='4' width='18' height='16' rx='2'/><path d='M3 9h18M9 20V9'/></svg>
                <span>${loc.threeD ? "3D-модель подключается к каталогу." : "Настоящей 3D-модели этой серии пока нет — и мы не подменяем её макетом. Схематичные сцены и загрузку своих GLB/GLTF смотри в <a href=\"models3d.html\">3D-витрине</a>."}</span>
            </div>`;
        overlay.hidden = false;
        document.body.style.overflow = "hidden";
        document.getElementById("modalClose").addEventListener("click", closeModal);
        overlay.onclick = e => { if (e.target === overlay) closeModal(); };
    }

    function closeModal() {
        overlay.hidden = true;
        document.body.style.overflow = "";
        if (location.hash.startsWith("#loco-")) {
            history.replaceState(null, "", location.pathname);
        }
    }

    function applyFilter(cat) {
        const shown = cat === "all" ? ALL : ALL.filter(l => l.category === cat);
        grid.innerHTML = shown.map(card).join("") || '<p class="section-lead">В этой категории пока нет записей.</p>';
        grid.querySelectorAll(".loco-card").forEach(b =>
            b.addEventListener("click", () => {
                const loc = ALL.find(l => l.id === b.dataset.id);
                if (loc) { history.replaceState(null, "", "#loco-" + loc.id); openModal(loc); }
            }));
    }

    filterBar.addEventListener("click", e => {
        const chip = e.target.closest(".filter-chip");
        if (!chip) return;
        filterBar.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        applyFilter(chip.dataset.filter);
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !overlay.hidden) closeModal();
    });

    (async function load() {
        try {
            ALL = await window.fetchLocos();
            applyFilter("all");
            /* Прямая ссылка вида locomotives.html#loco-tep70 открывает карточку */
            if (location.hash.startsWith("#loco-")) {
                const loc = ALL.find(l => l.id === location.hash.slice(6));
                if (loc) { applyFilter(loc.category); openModal(loc); }
            }
        } catch (err) {
            grid.innerHTML = `<p class="section-lead">Не удалось загрузить базу локомотивов (${err.message}). Если открыл файл напрямую, запусти сайт через GitHub Pages или локальный сервер — смотри README.</p>`;
        }
    })();
})();

