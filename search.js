"use strict";

/* =====================================================
   Поиск по сайту: разделы + локомотивы из JSON-базы
   Подключается со script.js автоматически.
   ===================================================== */

(function initSearch() {
    const overlay = document.getElementById("searchOverlay");
    const openBtn = document.getElementById("searchBtn");
    const closeBtn = document.getElementById("searchClose");
    const input = document.getElementById("searchInput");
    const results = document.getElementById("searchResults");
    if (!overlay || !openBtn) return;

    const index = window.SECTIONS.map(s => ({
        title: s.title, href: s.href, kind: "Раздел", text: s.text
    }));

    fetchLocos().then(all => {
        all.forEach(l => index.push({
            title: l.name,
            href: "pages/locomotives.html#loco-" + l.id,
            kind: window.CATEGORY_TITLES[l.category] || "Локомотив",
            text: l.oneLine
        }));
    }).catch(() => { /* на file:// JSON не читается — останутся разделы */ });

    function render(q) {
        const query = q.trim().toLowerCase();
        let hits = index;
        if (query) hits = index.filter(item =>
            item.title.toLowerCase().includes(query) ||
            item.text.toLowerCase().includes(query)
        ).slice(0, 12);
        if (!hits.length) {
            results.innerHTML = '<li class="sr-hint">Ничего не найдено. Попробуй другое слово — например «ТЭП70» или «Ласточка».</li>';
            return;
        }
        results.innerHTML = hits.map(item =>
            `<li><a href="${item.href}"><span class="sr-tag">${item.kind}</span>${item.title} — ${item.text}</a></li>`
        ).join("");
        results.querySelectorAll("a").forEach(a => a.addEventListener("click", close));
    }

    function open() { overlay.hidden = false; input.value = ""; render(""); input.focus(); }
    function close() { overlay.hidden = true; }

    openBtn.addEventListener("click", open);
    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    input.addEventListener("input", () => render(input.value));
})();
