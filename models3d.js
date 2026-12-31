"use strict";

/* =====================================================
   3D-витрина на Three.js: схематичные сцены + свои GLB/GLTF
   Схемы — упрощённые и честно подписаны; настоящие модели
   конкретных серий пока не добавлены.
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

    function clearModel() {
        while (modelGroup.children.length) {
            const c = modelGroup.children[0];
            modelGroup.remove(c);
            if (c.geometry) c.geometry.dispose();
            if (c.material && c.material.dispose) c.material.dispose();
        }
        /* ВАЖНО: сбрасываем трансформации группы. После загрузки своей GLB
           fitLoaded ставит модели масштаб и смещение — без сброса следующая
           схема «уезжала» бы с чужой трансформацией. */
        modelGroup.position.set(0, 0, 0);
        modelGroup.rotation.set(0, 0, 0);
        modelGroup.scale.set(1, 1, 1);
    }

    function matGlow(color) {
        return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.4 });
    }
    function boxGlow(w, h, d, color, x, y, z) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matGlow(color));
        m.position.set(x, y, z);
        modelGroup.add(m);
        return m;
    }
    /* Тележка: по две оси с каждой стороны */
    function bogie(cx) {
        [-0.9, 0.9].forEach(dx => { wheel(cx + dx, -1.55); wheel(cx + dx, 1.55); });
    }
    /* Полоса вдоль бортов (узнаваемая окраска) */
    function stripe(from, to, y, color) {
        box(to - from, 0.34, 0.06, color, (from + to) / 2, y, 1.48);
        box(to - from, 0.34, 0.06, color, (from + to) / 2, y, -1.48);
    }
    /* Мягкий скат крыши */
    function roof(from, to, y, color) {
        box(to - from, 0.45, 2.5, color, (from + to) / 2, y, 0);
    }
    /* Фары */
    function lights(x, y, z) {
        boxGlow(0.24, 0.24, 0.12, 0xfff2c4, x, y + 0.55, z);
        boxGlow(0.24, 0.24, 0.12, 0xfff2c4, x, y - 0.55, z);
    }
    /* Отбойник на лобовой стенке */
    function plow(x) {
        box(0.35, 0.95, 2.2, COLORS.red, x, 0.9, 0);
    }

    function buildElectric() {
        clearModel();
        /* Секция А (слева) и секция Б (справа) — двухсекционный грузовой электровоз */
        box(7.6, 3.4, 2.9, COLORS.blue, -4.4, 2.2, 0);
        roof(-8.0, -0.8, 4.15, COLORS.blue);
        box(7.6, 3.4, 2.9, COLORS.blue, 3.6, 2.2, 0);
        roof(0.0, 7.2, 4.15, COLORS.blue);
        /* Кабины: скошенные торцы с обеих сторон */
        box(1.7, 2.7, 2.7, COLORS.blue, -8.9, 1.85, 0);
        box(1.7, 2.7, 2.7, COLORS.blue, 8.5, 1.85, 0);
        /* Лобовые стёкла */
        box(0.1, 1.0, 1.4, COLORS.glass, -9.72, 2.4, 0);
        box(0.1, 1.0, 1.4, COLORS.glass, 9.32, 2.4, 0);
        /* Отбойники и фары */
        plow(-9.95);
        plow(9.55);
        lights(-9.78, 3.4, 0);
        lights(9.38, 3.4, 0);
        /* Пантографы на крыше */
        [-2.6, 1.0, 5.6].forEach(px => {
            box(0.18, 1.2, 1.6, COLORS.steel, px, 4.75, 0);
            box(1.7, 0.12, 0.22, COLORS.steel, px, 5.4, 0);
        });
        /* Красная полоса вдоль бортов */
        stripe(-8.2, 7.4, 1.35, COLORS.red);
        /* Тележки */
        [-6.4, -2.4, 1.6, 5.6].forEach(bogie);
        return "Схематичный электровоз: две секции, скошенные кабины, пантографы и фары. Настоящие модели серий появятся позже — честно это помечаем.";
    }

    function buildDiesel() {
        clearModel();
        /* Высокая кабина спереди, за ней длинный капот, в конце — радиаторная секция */
        box(3.2, 4.0, 3.0, COLORS.blue, -5.6, 2.5, 0);
        roof(-7.2, -4.2, 4.7, COLORS.blue);
        box(9.6, 3.2, 2.8, COLORS.red, 1.2, 2.1, 0);
        roof(2.8, 6.2, 3.85, COLORS.red);
        box(2.6, 2.9, 2.8, COLORS.dark, 7.7, 2.0, 0);
        /* Выхлоп над капотом */
        box(0.8, 0.5, 0.8, COLORS.dark, 3.6, 4.35, 0);
        /* Окна кабины */
        box(0.1, 1.1, 1.5, COLORS.glass, -7.15, 3.1, 0);
        box(0.1, 1.1, 0.8, COLORS.glass, -5.6, 3.1, 1.52);
        box(0.1, 1.1, 0.8, COLORS.glass, -5.6, 3.1, -1.52);
        /* Отбойники и фары */
        plow(-7.6);
        plow(9.2);
        lights(-7.42, 3.6, 0);
        lights(9.4, 2.9, 0);
        /* Полоса вдоль бортов */
        stripe(-7.0, 8.6, 1.3, COLORS.blue);
        /* Тележки */
        [-5.4, -2.6, 4.2, 7.0].forEach(bogie);
        return "Схематичный тепловоз: кабина спереди, длинный капот и радиаторная секция сзади. Похож на ТЭП70 в упрощении.";
    }

    function buildEmu() {
        clearModel();
        /* Три вагона с узкими промежутками и сцепками */
        [-9, 0, 9].forEach((x, i) => {
            box(8.4, 3.5, 2.9, COLORS.steel, x, 2.3, 0);
            roof(x - 4.2, x + 4.2, 4.2, COLORS.steel);
            /* Окна вдоль салона */
            for (let k = 0; k < 5; k++) {
                box(1.0, 1.1, 0.06, COLORS.glass, x - 3.0 + k * 1.5, 2.9, 1.48);
                box(1.0, 1.1, 0.06, COLORS.glass, x - 3.0 + k * 1.5, 2.9, -1.48);
            }
            /* Лобовые стёкла и отбойники на крайних вагонах */
            if (i === 0 || i === 2) {
                const sx = i === 0 ? x - 4.28 : x + 4.28;
                box(0.1, 1.2, 1.5, COLORS.glass, sx, 2.9, 0);
                plow(i === 0 ? x - 4.55 : x + 4.55);
            }
            /* Красная полоса вдоль борта */
            stripe(x - 4.1, x + 4.1, 1.25, COLORS.red);
            /* Две тележки на вагон */
            bogie(x - 3.2);
            bogie(x + 3.2);
        });
        /* Сцепки между вагонами */
        [-4.7, 4.7].forEach(cx => box(0.6, 0.5, 0.5, COLORS.dark, cx, 1.4, 0));
        /* Пантограф на головном вагоне */
        box(0.18, 1.2, 1.6, COLORS.steel, 7.6, 4.75, 0);
        box(1.7, 0.12, 0.22, COLORS.steel, 7.6, 5.4, 0);
        return "Схематичный электропоезд: три вагона с окнами, полосой, тележками и пантографом на головном вагоне.";
    }

    function resetCamera() {
        camera.position.copy(HOME_POS);
        controls.target.copy(HOME_TGT);
    }

    function fitLoaded(object3d) {
        clearModel();
        modelGroup.add(object3d);
        const b = new THREE.Box3().setFromObject(modelGroup);
        const size = b.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        modelGroup.scale.setScalar(14 / maxDim);
        const nb = new THREE.Box3().setFromObject(modelGroup);
        const nCenter = nb.getCenter(new THREE.Vector3());
        modelGroup.position.sub(nCenter);
        modelGroup.position.y += 1.2;
        resetCamera();
    }

    const loader = new GLTFLoader();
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
        if (b) b.addEventListener("click", () => { const msg = map[id](); resetCamera(); if (statusEl) statusEl.textContent = msg; });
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
    if (statusEl) statusEl.textContent = buildElectric();

    renderer.setAnimationLoop(() => {
        controls.autoRotate = autoRotate;
        controls.autoRotateSpeed = 1.2;
        controls.update();
        renderer.render(scene, camera);
    });
}
