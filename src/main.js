
import * as THREE from 'three';
import { OrbitControls } from
    'three/addons/controls/OrbitControls.js';

import './style.css';

// ============================================
// 1. CREATE THE THREE.JS SCENE
// ============================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x91b9d2);
scene.fog = new THREE.FogExp2(0x91b9d2, 0.00035);

// Create the perspective camera.

const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    20000
);

camera.position.set(-350, 180, 350);

// Create the WebGL rendering engine.

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(
    window.innerWidth,
    window.innerHeight
);

renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
);

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

document
    .getElementById('scene-container')
    .appendChild(renderer.domElement);

// ============================================
// 2. LIGHTING
// ============================================

// Ambient sky and ground illumination.

const hemisphereLight = new THREE.HemisphereLight(
    0xc9e6ff,
    0x596344,
    2
);

scene.add(hemisphereLight);

// Directional sunlight.

const sunlight = new THREE.DirectionalLight(
    0xffe5c1,
    3
);

sunlight.position.set(-300, 500, 200);
sunlight.castShadow = true;

sunlight.shadow.mapSize.set(2048, 2048);

sunlight.shadow.camera.left = -600;
sunlight.shadow.camera.right = 600;
sunlight.shadow.camera.top = 600;
sunlight.shadow.camera.bottom = -600;

sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 1500;

scene.add(sunlight);

// ============================================
// 3. CREATE THE OCEAN
// ============================================

const oceanGeometry = new THREE.PlaneGeometry(
    6000,
    6000,
    180,
    180
);

oceanGeometry.rotateX(-Math.PI / 2);

const oceanMaterial = new THREE.MeshStandardMaterial({
    color: 0x167b9d,
    roughness: 0.25,
    metalness: 0.15,
    side: THREE.DoubleSide
});

const ocean = new THREE.Mesh(
    oceanGeometry,
    oceanMaterial
);

ocean.receiveShadow = true;

scene.add(ocean);

const oceanPositions =
    oceanGeometry.attributes.position;

// ============================================
// 4. CREATE THE COASTAL TERRAIN
// ============================================

// Terrain elevation increases inland.
// The coastline is located near x = 0.

function terrainHeight(x, z) {

    const inland = Math.max(0, x);

    const slope = inland * 0.045;

    const hills =
        Math.sin(x * 0.008) *
        Math.cos(z * 0.009) *
        Math.min(inland * 0.04, 45);

    const mountains =
        Math.max(0, inland - 500) *
        0.12 *
        (0.6 + 0.4 * Math.sin(z * 0.008));

    return slope + hills + mountains;
}

const terrainGeometry = new THREE.PlaneGeometry(
    2000,
    3000,
    150,
    150
);

terrainGeometry.rotateX(-Math.PI / 2);
terrainGeometry.translate(1000, 0, 0);

const terrainPositions =
    terrainGeometry.attributes.position;

const terrainColors = [];

for (let i = 0; i < terrainPositions.count; i++) {

    const x = terrainPositions.getX(i);
    const z = terrainPositions.getZ(i);

    const height = terrainHeight(x, z);

    terrainPositions.setY(i, height);

    const color = new THREE.Color();

    // Sandy beach near the coastline.

    if (x < 45) {
        color.set(0xc9b88c);
    }

    // Green terrain farther inland.

    else if (height < 70) {
        color.set(0x527b43);
    }

    // Rocky mountainous terrain.

    else {
        color.set(0x747b70);
    }

    terrainColors.push(color.r, color.g, color.b);
}

terrainGeometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
        terrainColors,
        3
    )
);

terrainGeometry.computeVertexNormals();

const terrainMaterial =
    new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        side: THREE.DoubleSide
    });

const terrain = new THREE.Mesh(
    terrainGeometry,
    terrainMaterial
);

terrain.receiveShadow = true;

scene.add(terrain);

// ============================================
// 5. CREATE COASTAL BUILDINGS
// ============================================

const buildings = new THREE.Group();

const buildingColors = [
    0xd5d4cc,
    0xaab8c0,
    0xc5b4a3,
    0x879da8,
    0xe0dfd8
];

function createBuilding(x, z, width, height, depth) {

    const geometry = new THREE.BoxGeometry(
        width,
        height,
        depth
    );

    const material = new THREE.MeshStandardMaterial({
        color: buildingColors[
            Math.floor(Math.random() *
            buildingColors.length)
        ],
        roughness: 0.8
    });

    const building = new THREE.Mesh(
        geometry,
        material
    );

    building.position.set(
        x,
        terrainHeight(x, z) + height / 2,
        z
    );

    building.castShadow = true;
    building.receiveShadow = true;

    buildings.add(building);
}

// Generate a coastal town in a grid.

for (let x = 90; x < 400; x += 30) {

    for (let z = -240; z < 240; z += 30) {

        // Leave some empty plots.

        if (Math.random() < 0.2) continue;

        const height = 8 + Math.random() * 35;

        createBuilding(
            x,
            z,
            12 + Math.random() * 7,
            height,
            12 + Math.random() * 7
        );
    }
}

scene.add(buildings);

// ============================================
// 6. CAMERA CONTROLS
// ============================================

const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

controls.target.set(150, 20, 0);

controls.minDistance = 30;
controls.maxDistance = 2500;

controls.maxPolarAngle = Math.PI / 2.05;

// Disable manual controls on the main menu.

controls.enabled = false;

let menuActive = true;

// ============================================
// 7. MAIN MENU BUTTONS
// ============================================

const mainMenu =
    document.getElementById('main-menu');

const simulationUI =
    document.getElementById('simulation-ui');

document
    .getElementById('start-button')
    .addEventListener('click', () => {

        menuActive = false;

        mainMenu.classList.add('hidden');
        simulationUI.classList.remove('hidden');

        controls.enabled = true;

        camera.position.set(-350, 220, 350);
        controls.target.set(150, 20, 0);

        controls.update();
    });

document
    .getElementById('back-button')
    .addEventListener('click', () => {

        menuActive = true;

        mainMenu.classList.remove('hidden');
        simulationUI.classList.add('hidden');

        controls.enabled = false;
    });

// Temporary placeholders for future pages.

document
    .getElementById('science-button')
    .addEventListener('click', () => {
        alert('Scientific equations coming soon.');
    });

document
    .getElementById('settings-button')
    .addEventListener('click', () => {
        alert('Simulation settings coming soon.');
    });

document
    .getElementById('about-button')
    .addEventListener('click', () => {
        alert(
            'Tsunami Simulator: An interactive ' +
            'astronomy and planetary physics project.'
        );
    });

// ============================================
// 8. ANIMATE THE OCEAN AND CAMERA
// ============================================

const startTime = performance.now();

function animate() {

    requestAnimationFrame(animate);

    const time =
        (performance.now() - startTime) / 1000;

    // Decorative periodic ocean waves.
    // Scientific tsunami physics will be added later.

    for (let i = 0; i < oceanPositions.count; i++) {

        const x = oceanPositions.getX(i);
        const z = oceanPositions.getZ(i);

        const wave1 =
            Math.sin(x * 0.035 + time * 1.5) * 1.8;

        const wave2 =
            Math.cos(z * 0.045 + time * 1.1) * 0.9;

        const wave3 =
            Math.sin(
                (x + z) * 0.02 - time
            ) * 0.6;

        oceanPositions.setY(
            i,
            wave1 + wave2 + wave3
        );
    }

    oceanPositions.needsUpdate = true;
    oceanGeometry.computeVertexNormals();

    // Cinematic camera movement on the main menu.

    if (menuActive) {

        camera.position.x =
            -350 + Math.sin(time * 0.08) * 100;

        camera.position.y =
            180 + Math.sin(time * 0.05) * 25;

        camera.position.z =
            350 + Math.sin(time * 0.06) * 200;

        camera.lookAt(150, 20, 0);
    }

    else {
        controls.update();
    }

    renderer.render(scene, camera);
}

animate();

// ============================================
// 9. HANDLE WINDOW RESIZING
// ============================================

window.addEventListener('resize', () => {

    camera.aspect =
        window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});
