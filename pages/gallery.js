"use strict";

/* =====================================================
   Галерея: сетка снимков из photos.json + лайтбокс.
   Каждая подпись показывает автора и лицензию — честно.
   ===================================================== */

(function initGalleryPage() {
    const grid = document.getElementById("galGrid");
    const lightbox = document.getElementById("galLightbox");
    if (!grid || !lightbox) return;

    let items = [];
    let filter = "all";

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function fig(loc) {
        const p = loc.photo;
        return `
            <figure class="gal-item glass" data-id="${escapeHtml(loc.id)}" tabindex="0" role="button" aria-label="Открыть фото: ${escapeHtml(loc.name)}">
                <img src="${escapeHtml(p.url)}" alt="${escapeHtml(loc.name)}" loading="lazy">
                <figcaption>
                    <b>${escapeHtml(loc.name)}</b>
                    <span>Фото: ${escapeHtml(p.author)} · ${escapeHtml(p.license)}</span>
                </figcaption>
            </figure>`;
    }

    function render() {
        const shown = items.filter(l => filter === "all" || l.category === filter);
        grid.innerHTML = shown.length
            ? `<div class="gal-grid">` + shown.map(fig).join("") + `</div>`
            : `<p class="section-lead">Для этого фильтра фото нет.</p>`;
    }

    function openBox(loc) {
        const p = loc.photo;
        const img = lightbox.querySelector("img");
        img.src = p.url;
        img.alt = loc.name;
        lightbox.querySelector(".lightbox-cap").innerHTML =
            `<b>${escapeHtml(loc.name)}</b><span>Фото: ${escapeHtml(p.author)} · ${escapeHtml(p.license)} · ` +
            `<a href="${escapeHtml(p.pageUrl)}" target="_blank" rel="noopener">источник на Викискладе</a></span>`;
        lightbox.hidden = false;
    }

    function closeBox() {
        lightbox.hidden = true;
        lightbox.querySelector("img").src = "";
    }

    grid.addEventListener("click", (e) => {
        const f = e.target.closest(".gal-item");
        if (!f) return;
        const loc = items.find(l => l.id === f.dataset.id);
        if (loc && loc.photo) openBox(loc);
    });
    grid.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const f = e.target.closest(".gal-item");
        if (!f) return;
        e.preventDefault();
        const loc = items.find(l => l.id === f.dataset.id);
        if (loc && loc.photo) openBox(loc);
    });
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeBox(); });
    lightbox.querySelector(".lightbox-close").addEventListener("click", closeBox);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lightbox.hidden) closeBox(); });

    document.getElementById("galFilters").addEventListener("click", (e) => {
        const chip = e.target.closest(".filter-chip");
        if (!chip) return;
        filter = chip.dataset.filter;
        document.querySelectorAll("#galFilters .filter-chip").forEach(c => c.classList.toggle("active", c === chip));
        render();
    });

    window.fetchLocos().then(data => {
        items = data.filter(l => l.photo);
        render();
    }).catch(err => {
        grid.innerHTML = `<p class="section-lead">Не удалось загрузить фото (${escapeHtml(err.message)}). Открой сайт через GitHub Pages — смотри README.</p>`;
    });
})();
