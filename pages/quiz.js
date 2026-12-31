"use strict";

/* =====================================================
   Викторина: раунд из 10 случайных вопросов по каталогу.
   Типы вопросов: фото, конструкционная скорость, год выпуска,
   завод-изготовитель, тип тяги. Варианты — только из базы.
   ===================================================== */

(function initQuizPage() {
    const intro = document.getElementById("quizIntro");
    const game = document.getElementById("quizGame");
    const result = document.getElementById("quizResult");
    if (!intro || !game || !result) return;

    const qEl = document.getElementById("quizQuestion");
    const optsEl = document.getElementById("quizOptions");
    const fbEl = document.getElementById("quizFeedback");
    const progEl = document.getElementById("quizProgress");
    const photoWrap = document.getElementById("quizPhotoWrap");
    const photoEl = document.getElementById("quizPhoto");
    const nextBtn = document.getElementById("quizNext");

    const TOTAL = 10;
    let pool = [];
    let questions = [];
    let idx = 0;
    let score = 0;
    let answered = false;

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    /* Вопрос: «Кто это на фото?» — берём только серии с фотографией */
    function qPhoto(data) {
        const withPhoto = data.filter(l => l.photo);
        const loc = shuffle(withPhoto.slice())[0];
        const others = shuffle(data.filter(l => l.id !== loc.id && l.name !== loc.name)).slice(0, 3);
        return {
            text: "Кто это на фотографии?",
            photo: loc.photo.url,
            correct: loc.name,
            options: shuffle([loc.name].concat(others.map(o => o.name)))
        };
    }

    /* Вопрос: скорость — ответ берём из specs (там, где она есть) */
    function qSpeed(data) {
        const withSpeed = data.filter(l => l.specs && l.specs["Конструкционная скорость"]);
        const loc = shuffle(withSpeed.slice())[0];
        const correct = String(loc.specs["Конструкционная скорость"]);
        const nums = withSpeed
            .filter(l => l.id !== loc.id)
            .map(l => String(l.specs["Конструкционная скорость"]))
            .filter(v => v !== correct);
        const uniq = [...new Set(nums)].slice(0, 3);
        if (uniq.length < 3) return null;
        return {
            text: `Какова конструкционная скорость «${loc.name}»?`,
            correct,
            options: shuffle([correct].concat(uniq))
        };
    }

    /* Вопрос: год выпуска из поля years */
    function qYear(data) {
        const loc = shuffle(data.slice())[0];
        const m = String(loc.years).match(/\d{4}/);
        if (!m) return null;
        const correct = m[0];
        const years = new Set([correct]);
        const base = parseInt(correct, 10);
        const deltas = shuffle([7, 11, 13, 19, 23, 31, 37]);
        deltas.forEach(d => { years.add(String(Math.max(1900, base - d))); years.add(String(base + d)); });
        const options = shuffle([correct].concat([...years].filter(y => y !== correct).slice(0, 3)));
        return { text: `В каком году начался выпуск «${loc.name}»?`, correct, options };
    }

    /* Вопрос: завод-изготовитель */
    function qFactory(data) {
        const factories = [...new Set(data.map(l => l.factory).filter(Boolean))];
        if (factories.length < 4) return null;
        const loc = shuffle(data.slice())[0];
        const others = shuffle(factories.filter(f => f !== loc.factory)).slice(0, 3);
        if (others.length < 3) return null;
        return {
            text: `На каком заводе построили «${loc.name}»?`,
            correct: loc.factory,
            options: shuffle([loc.factory].concat(others))
        };
    }

    /* Вопрос: тип тяги */
    function qCategory(data) {
        const catName = { electric: "электровоз", diesel: "тепловоз", emu: "электропоезд" };
        const loc = shuffle(data.slice())[0];
        const correct = catName[loc.category];
        const others = Object.entries(catName).filter(([k]) => k !== loc.category).map(([, v]) => v);
        return {
            text: `Какой тип тяги у «${loc.name}»?`,
            correct,
            options: shuffle([correct].concat(others))
        };
    }

    function buildQuestions(data) {
        /* Собираем смесь типов: гарантируем по одному фото, скорости и году,
           остальное — случайные типы, без повторов локомотивов в вопросе */
        const makers = [qPhoto, qSpeed, qYear, qFactory, qCategory];
        const list = [qPhoto(data), qSpeed(data), qYear(data)].filter(Boolean);
        while (list.length < TOTAL) {
            const q = makers[Math.floor(Math.random() * makers.length)](data);
            if (!q) continue;
            const dup = list.some(x => x.text === q.text);
            if (!dup) list.push(q);
        }
        return shuffle(list).slice(0, TOTAL);
    }

    function showQuestion() {
        answered = false;
        const q = questions[idx];
        progEl.textContent = `Вопрос ${idx + 1} из ${TOTAL} · Счёт: ${score}`;
        if (q.photo) {
            photoWrap.hidden = false;
            photoEl.src = q.photo;
            photoEl.alt = "Фотография локомотива — вопрос викторины";
        } else {
            photoWrap.hidden = true;
            photoEl.src = "";
        }
        qEl.textContent = q.text;
        fbEl.textContent = "";
        nextBtn.hidden = true;
        optsEl.innerHTML = "";
        q.options.forEach(opt => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "opt-btn";
            btn.textContent = opt;
            btn.addEventListener("click", () => choose(btn, opt, q));
            optsEl.appendChild(btn);
        });
    }

    function choose(btn, opt, q) {
        if (answered) return;
        answered = true;
        const ok = opt === q.correct;
        if (ok) score++;
        optsEl.querySelectorAll(".opt-btn").forEach(b => {
            b.disabled = true;
            if (b.textContent === q.correct) b.classList.add("correct");
        });
        if (!ok) btn.classList.add("wrong");
        fbEl.textContent = ok ? "Верно! 🎉" : `Не угадал. Правильный ответ: ${q.correct}`;
        progEl.textContent = `Вопрос ${idx + 1} из ${TOTAL} · Счёт: ${score}`;
        nextBtn.hidden = idx === TOTAL - 1;
        nextBtn.textContent = idx === TOTAL - 1 ? "Показать результат" : "Дальше →";
        if (idx === TOTAL - 1) showResult();
    }

    function showResult() {
        const verdict =
            score === TOTAL ? "Идеально! Ты знаешь локомотивы лучше заводских архивов."
            : score >= 7 ? "Отличный результат! Ты уверенно ориентируешься в каталоге."
            : score >= 4 ? "Неплохо! Загляни в «Локомотивы» — там много интересного."
            : "Не страшно: станция «Локомотивы» ждёт тебя для повторения.";
        document.getElementById("quizScore").textContent = `Результат: ${score} из ${TOTAL}`;
        document.getElementById("quizVerdict").textContent = verdict;
        game.hidden = true;
        result.hidden = false;
    }

    function start() {
        pool = window.getLocos ? window.getLocos() : [];
        if (!pool.length) return;
        questions = buildQuestions(pool);
        idx = 0;
        score = 0;
        intro.hidden = true;
        result.hidden = true;
        game.hidden = false;
        showQuestion();
    }

    document.getElementById("quizStart").addEventListener("click", start);
    document.getElementById("quizAgain").addEventListener("click", start);
    nextBtn.addEventListener("click", () => {
        idx++;
        if (idx >= TOTAL) showResult();
        else showQuestion();
    });
})();
