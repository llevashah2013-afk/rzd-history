"use strict";

/* =====================================================
   3D-витрина на Three.js
   Кнопки категорий сначала пытаются загрузить настоящую GLB-модель
   из интернета (источник: vinish.dev, лицензия CC BY 4.0 — указание
   авторства обязательно и выводится в статусе). Если модель не
   подгрузилась (нет сети или внешний запрос заблокирован), витрина
   честно об этом сообщает и показывает схематичную сцену.
   Свои файлы .glb/.gltf тоже можно загрузить кнопкой на странице.
   ===================================================== */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const wrap = document.getElementById("threeWrap");
const canvas = document.getElementById("threeCanvas");
const statusEl = document.getElementById("threeStatus");
if (wrap && canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1226);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
    const HOME_POS = new THREE.Vector3(11, 7, 15);
    const HOME_TGT = new THREE.Vector3(0, 2, 0);
    camera.position.copy(HOME_POS);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.copy(HOME_TGT);
    controls.minDistance = 4;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.52;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2a4a, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 1.25);
    dir.position.set(9, 16, 7);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0x88aaff, 0.45);
    dir2.position.set(-8, 6, -6);
    scene.add(dir2);

    const ground = new THREE.Mesh(
        new THREE.BoxGeometry(70, 0.4, 10),
        new THREE.MeshStandardMaterial({ color: 0x0d1b36, roughness: 0.95 })
    );
    ground.position.y = -0.2;
    scene.add(ground);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa7bd, metalness: 0.8, roughness: 0.35 });
    [-1.7, 1.7].forEach(z => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(70, 0.22, 0.3), railMat);
        rail.position.set(0, 0.11, z);
        scene.add(rail);
    });

    const COLORS = { blue: 0x2a3c66, red: 0xd8232a, steel: 0xd9d9d9, glass: 0x8fd0ff, dark: 0x14161c };
    let modelGroup = new THREE.Group();
    scene.add(modelGroup);

    function mat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 }); }
    function box(w, h, d, color, x, y, z) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
        m.position.set(x, y, z);
        modelGroup.add(m);
        return m;
    }
    function wheel(x, z) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 22), new THREE.MeshStandardMaterial({ color: COLORS.dark, roughness: 0.6, metalness: 0.5 }));
        m.rotation.x = Math.PI / 2;
        m.position.set(x, 0.55, z);
        modelGroup.add(m);
    }
    function windows(from, count, y, zFront, zBack) {
        for (let i = 0; i < count; i++) {
            if (zFront !== null) box(1.0, 0.95, 0.06, COLORS.glass, from + i * 1.2, y, zFront);
            if (zBack !== null) box(1.0, 0.95, 0.06, COLORS.glass, from + i * 1.2, y, zBack);
        }
    }

    function clearModel() {
        while (modelGroup.children.length) {
            const c = modelGroup.children[0];
            modelGroup.remove(c);
            if (c.geometry) c.geometry.dispose();
            if (c.material && c.material.dispose) c.material.dispose();
        }
        /* После показа загруженной GLB-модели у группы остаются
           масштаб/поворот/сдвиг — перед следующей сценой сбрасываем. */
        modelGroup.position.set(0, 0, 0);
        modelGroup.scale.setScalar(1);
        modelGroup.rotation.set(0, 0, 0);
    }

    function buildElectric() {
        clearModel();
        box(3.2, 3.2, 2.9, COLORS.blue, -7.2, 2.0, 0);
        box(8.2, 3.4, 2.9, COLORS.blue, -1.5, 2.1, 0);
        box(4.4, 3.5, 2.9, COLORS.red, 4.4, 2.2, 0);
        [-9.0, -7.2, -5.4, -3.6, -1.8, 0.2, 2.2, 4.6].forEach(x => { wheel(x, -1.55); wheel(x, 1.55); });
        box(0.2, 0.2, 1.7, COLORS.steel, 2.4, 4.5, 0);
        box(1.4, 0.14, 0.18, COLORS.steel, 2.4, 4.85, 0);
        box(0.2, 0.2, 1.7, COLORS.steel, 5.0, 4.5, 0);
        box(1.4, 0.14, 0.18, COLORS.steel, 5.0, 4.85, 0);
        windows(-7.4, 3, 2.5, 1.48, null);
        windows(3.2, 3, 2.6, 1.48, null);
        return "Схематичный электровоз: секции кузова, пантографы на крыше, окна кабины.";
    }

    function buildDiesel() {
        clearModel();
        box(12.5, 3.6, 2.9, COLORS.red, -0.6, 2.4, 0);
        box(2.6, 4.1, 3.0, COLORS.blue, -6.4, 2.6, 0);
        box(2.4, 1.2, 3.0, COLORS.blue, 5.6, 3.4, 0);
        box(2.2, 1.1, 2.6, COLORS.steel, -3.2, 4.6, 0);
        [-8.6, -6.0, -3.0, 1.4, 4.4, 7.0].forEach(x => { wheel(x, -1.55); wheel(x, 1.55); });
        windows(-6.5, 2, 3.2, 1.52, -1.52);
        return "Схематичный тепловоз: длинный кузов, кабина и одиночная секция. Сцепка двух секций — как у 2ТЭ116 — в упрощённом виде.";
    }

    function buildEmu() {
        clearModel();
        [-9, 0, 9].forEach((x, i) => {
            box(8.4, 3.6, 2.9, i === 1 ? COLORS.blue : COLORS.steel, x, 2.4, 0);
            box(0.5, 3.4, 2.9, COLORS.red, x - 4.2, 2.3, 0);
            box(0.5, 3.4, 2.9, COLORS.red, x + 4.2, 2.3, 0);
            for (let k = 0; k < 5; k++) {
                box(1.0, 1.1, 0.06, COLORS.glass, x - 3.0 + k * 1.5, 2.9, 1.48);
                box(1.0, 1.1, 0.06, COLORS.glass, x - 3.0 + k * 1.5, 2.9, -1.48);
            }
            [-2.6, 2.6].forEach(w => { wheel(x + w, -1.55); wheel(x + w, 1.55); });
        });
        box(0.2, 0.2, 1.7, COLORS.steel, 9.0, 4.5, 0);
        box(1.4, 0.14, 0.18, COLORS.steel, 9.0, 4.85, 0);
        return "Схематичный электропоезд: три вагона, окна вдоль салона и пантограф на головном вагоне.";
    }

    function resetCamera() {
        camera.position.copy(HOME_POS);
        controls.target.copy(HOME_TGT);
    }

    function fitLoaded(object3d) {
        clearModel();
        modelGroup.add(object3d);
        /* GLB-модели vinish.dev стоят вдоль оси Z; у витрины «вперёд» — ось X,
           поэтому поворачиваем на 90°, чтобы модель встала вдоль рельсов. */
        modelGroup.rotation.set(0, Math.PI / 2, 0);
        const b = new THREE.Box3().setFromObject(modelGroup);
        const size = b.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        modelGroup.scale.setScalar(14 / maxDim);
        const nb = new THREE.Box3().setFromObject(modelGroup);
        const nCenter = nb.getCenter(new THREE.Vector3());
        modelGroup.position.sub(nCenter);
        /* Ставим модель точно на пол (низ границы — на уровень рельсов),
           а не «на глазок», как раньше. */
        const bb = new THREE.Box3().setFromObject(modelGroup);
        modelGroup.position.y -= bb.min.y + 0.02;
        resetCamera();
    }

    const loader = new GLTFLoader();

    /* ---------- Настоящие GLB-модели из интернета ---------- */
    const REMOTE = {
        btnElectric: {
            url: "https://vinish-models.pages.dev/trains/electric-locomotive.glb",
            credit: "Модель «Electric Locomotive» by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Это общий облик класса — не конкретная серия РЖД. Пантографы, колёса и двери — отдельные узлы модели."
        },
        btnDiesel: {
            url: "https://vinish-models.pages.dev/trains/diesel-locomotive.glb",
            credit: "Модель «Diesel Locomotive» by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Это общий облик класса — не конкретная серия РЖД. Вентиляторы на крыше крутятся, колёса — отдельные узлы."
        },
        btnEmu: {
            url: "https://vinish-models.pages.dev/trains/commuter-train.glb",
            credit: "Модель «Commuter Train» by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0. Это общий облик класса — не конкретная серия РЖД. Пантограф и двойные двери — отдельные узлы модели."
        }
    };
    const remoteCache = new Map();
    let loadingRemote = false;

    function showCategory(id) {
        const info = REMOTE[id];
        const build = map[id];
        if (!info) {
            const msg = build();
            resetCamera();
            if (statusEl) statusEl.textContent = msg;
            return;
        }
        const cached = remoteCache.get(info.url);
        if (cached) {
            fitLoaded(cached.clone(true));
            if (statusEl) statusEl.textContent = info.credit;
            return;
        }
        if (loadingRemote) return;
        loadingRemote = true;
        if (statusEl) statusEl.textContent = "Загружаю настоящую GLB-модель из интернета… (первые модели весят 3–5 МБ, подожди несколько секунд)";
        loader.load(info.url,
            gltf => {
                remoteCache.set(info.url, gltf.scene);
                loadingRemote = false;
                fitLoaded(gltf.scene.clone(true));
                if (statusEl) statusEl.textContent = info.credit;
            },
            undefined,
            () => {
                loadingRemote = false;
                const msg = build();
                resetCamera();
                if (statusEl) statusEl.textContent = "Модель из интернета сейчас не подгрузилась (сеть, блокировка внешних файлов или трафика) — показана схематичная сцена. " + msg;
            });
    }

    const fileInput = document.getElementById("fileGltf");
    if (fileInput) {
        fileInput.addEventListener("change", () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            const url = URL.createObjectURL(file);
            loader.load(url, gltf => {
                fitLoaded(gltf.scene);
                statusEl.textContent = "Загружена модель «" + file.name + "». Она показана прямо из файла в браузере и никуда не отправляется.";
                URL.revokeObjectURL(url);
            }, undefined, err => {
                statusEl.textContent = "Не удалось прочитать модель: " + (err && err.message ? err.message : "проверь формат (.glb или .gltf)");
                URL.revokeObjectURL(url);
            });
        });
    }

    const map = { btnElectric: buildElectric, btnDiesel: buildDiesel, btnEmu: buildEmu };
    Object.keys(map).forEach(id => {
        const b = document.getElementById(id);
        if (b) b.addEventListener("click", () => showCategory(id));
    });
    document.getElementById("btnReset").addEventListener("click", resetCamera);
    document.getElementById("btnRotate").addEventListener("click", e => {
        autoRotate = !autoRotate;
        e.target.textContent = "Вращение: " + (autoRotate ? "вкл" : "выкл");
    });
    document.getElementById("btnFull").addEventListener("click", () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else wrap.requestFullscreen();
    });

    function resize() {
        const w = wrap.clientWidth;
        const h = canvas.clientHeight || wrap.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    window.addEventListener("resize", resize);
    document.addEventListener("fullscreenchange", resize);
    resize();

    let autoRotate = true;
    if (statusEl) statusEl.textContent = "Схематичный электровоз. Нажми «Электровоз», «Тепловоз» или «Электропоезд» — вместо схемы загрузится настоящая GLB-модель из интернета (источник: vinish.dev, CC BY 4.0). Свой файл .glb/.gltf тоже можно загрузить кнопкой на панели.";

    renderer.setAnimationLoop(() => {
        controls.autoRotate = autoRotate;
        controls.autoRotateSpeed = 1.2;
        controls.update();
        renderer.render(scene, camera);
    });
}
