
// ============================================
// TSUNAMI SIMULATOR
// MAIN RENDERING ENGINE
// Development Build 0.5
// ============================================

import * as THREE from 'three';

import { OrbitControls } from

    'three/addons/controls/OrbitControls.js';

import { config } from './config.js';

import { createWorld } from

    './environment/world.js';

import { createImpactMap } from

    './ui/impactMap.js';

import { createScienceControls } from

    './ui/scienceControls.js';

import { createEntryPlayback } from

    './simulation/entryPlayback.js';

import { createPlaybackControls } from

    './ui/playbackControls.js';

import './style.css';

// ============================================
// 1. SCENE AND CAMERA
// ============================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x91b9d2);

scene.fog = new THREE.Fog(

    0x91b9d2,

    180,

    750
);

const camera = new THREE.PerspectiveCamera(

    60,

    window.innerWidth / window.innerHeight,

    0.02,

    1500
);

camera.position.set(-25, 8, 20);

// ============================================
// 2. RENDERER
// ============================================

const renderer = new THREE.WebGLRenderer({

    antialias: true,

    logarithmicDepthBuffer: false,

    powerPreference: 'high-performance'
});

renderer.setSize(

    window.innerWidth,

    window.innerHeight
);

renderer.setPixelRatio(

    Math.min(window.devicePixelRatio, 1.5)
);

renderer.toneMapping =

    THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.15;

renderer.outputColorSpace = THREE.SRGBColorSpace;

document.getElementById('scene-container')

    .appendChild(renderer.domElement);

// ============================================
// 3. LIGHTING
// ============================================

const hemisphere = new THREE.HemisphereLight(

    0xd1e8ff,

    0x65744b,

    2
);

scene.add(hemisphere);

const sunlight = new THREE.DirectionalLight(

    0xffe5c1,

    3
);

sunlight.position.set(-100, 200, 100);

scene.add(sunlight);

// ============================================
// 4. CAMERA CONTROLS
// ============================================

const controls = new OrbitControls(

    camera,

    renderer.domElement
);

controls.enableDamping = true;

controls.dampingFactor = 0.05;

controls.minDistance = 0.3;

controls.maxDistance = 850;

controls.maxPolarAngle = Math.PI / 2.01;

controls.target.set(0, 0, 0);

controls.enabled = false;

let menuActive = true;

// ============================================
// 5. PROCEDURAL WORLD
// ============================================

let world = createWorld(config);

scene.add(world.group);

function updateWorldInfo() {

    const cities = world.buildings.settlements

        .filter(s => s.type === 'City').length;

    const towns = world.buildings.settlements

        .filter(s => s.type === 'Town').length;

    document.getElementById('world-info')

        .innerHTML = `

        World: ${config.world.width} ×

        ${config.world.length} km<br>

        Seed: ${config.world.seed}<br>

        Coastal cities: ${cities}<br>

        Inland towns: ${towns}<br>

        Buildings:

        ${world.buildings.buildingData.length

            .toLocaleString()}<br>

        Population:

        ${config.population.totalPopulation

            .toLocaleString()}
    `;
}

updateWorldInfo();

// ============================================
// 6. IMPACT LOCATION MAP
// ============================================

const impactMap = createImpactMap(

    scene,

    renderer,

    camera,

    controls,

    config,

    () => world
);

impactMap.setOffshoreDistance(100);

impactMap.marker.visible = false;

// ============================================
// 7. SCIENTIFIC CONFIGURATION
// ============================================

const scienceControls = createScienceControls(

    config
);

// ============================================
// 8. ASTEROID PLAYBACK
// ============================================

const playback = createEntryPlayback(

    scene,

    camera,

    controls,

    config,

    () => world
);

const playbackUI = createPlaybackControls(

    playback,

    impactMap,

    scienceControls
);

// ============================================
// 9. REGENERATE WORLD
// ============================================

function regenerateWorld(seed) {

    playback.stop();

    scene.remove(world.group);

    world.dispose();

    config.world.seed = seed >>> 0;

    world = createWorld(config);

    scene.add(world.group);

    document.getElementById('world-seed')

        .value = config.world.seed;

    impactMap.select(

        config.impactLocation.x,

        config.impactLocation.z
    );

    updateWorldInfo();
}

document.getElementById('generate-button')

    .addEventListener('click', () => {

        regenerateWorld(

            Math.floor(

                Math.random() * 1000000000
            )
        );
    });

document.getElementById('apply-seed')

    .addEventListener('click', () => {

        const seed = Number(

            document.getElementById('world-seed')

                .value
        );

        if (Number.isFinite(seed)) {

            regenerateWorld(seed);
        }
    });

// ============================================
// 10. MAIN MENU
// ============================================

const mainMenu =

    document.getElementById('main-menu');

const simulationUI =

    document.getElementById('simulation-ui');

document.getElementById('start-button')

    .addEventListener('click', () => {

        menuActive = false;

        mainMenu.classList.add('hidden');

        simulationUI.classList.remove('hidden');

        controls.enabled = true;

        impactMap.marker.visible = true;

        const city = world.buildings.settlements

            .find(s => s.type === 'City');

        if (city) {

            camera.position.set(

                city.x - 16,

                9,

                city.z + 14
            );

            controls.target.set(

                city.x,

                1,

                city.z
            );
        }

        controls.update();
    });

document.getElementById('back-button')

    .addEventListener('click', () => {

        playback.stop();

        playbackUI.hide();

        scienceControls.close();

        impactMap.close();

        menuActive = true;

        mainMenu.classList.remove('hidden');

        simulationUI.classList.add('hidden');

        controls.enabled = false;

        impactMap.marker.visible = false;
    });

// ============================================
// 11. IMPACT MAP BUTTONS
// ============================================

document.getElementById('map-button')

    .addEventListener('click', () => {

        scienceControls.close();

        impactMap.open();
    });

document.getElementById('confirm-impact')

    .addEventListener('click', () => {

        impactMap.close();
    });

document.getElementById('apply-distance')

    .addEventListener('click', () => {

        const distance = Number(

            document.getElementById(

                'offshore-distance'

            ).value
        );

        impactMap.setOffshoreDistance(distance);
    });

// ============================================
// 12. MAIN MENU INFORMATION
// ============================================

document.getElementById('science-button')

    .addEventListener('click', () => {

        scienceControls.open();
    });

document.getElementById('settings-button')

    .addEventListener('click', () => {

        scienceControls.open();
    });

document.getElementById('about-button')

    .addEventListener('click', () => {

        alert(

            'Tsunami Simulator\n' +

            'Interactive Astronomy Project\n' +

            'Development Build 0.5'
        );
    });

// Update the displayed version number.

const version = document.querySelector('.version');

if (version) {

    version.textContent =

        'TSUNAMI SIMULATOR | DEVELOPMENT BUILD 0.5';
}

// ============================================
// 13. ANIMATION LOOP
// ============================================

const startTime = performance.now();

let previousTime = startTime;

function animate() {

    requestAnimationFrame(animate);

    const now = performance.now();

    const time = (now - startTime) / 1000;

    const dt = Math.min(

        (now - previousTime) / 1000,

        0.1
    );

    previousTime = now;

    // Animate procedural ocean.

    world.ocean.update(time);

    const status = playback.getStatus();

    // Large overhead impact marker.

    impactMap.marker.scale.setScalar(

        impactMap.isActive() ? 5 : 1
    );

    // Settlement labels only appear on the map.

    world.buildings.labels.forEach(label => {

        label.visible =

            !menuActive && impactMap.isActive();
    });

    // ========================================
    // CINEMATIC MAIN MENU
    // ========================================

    if (menuActive) {

        const city = world.buildings.settlements

            .find(s => s.type === 'City');

        if (city) {

            const angle = time * 0.035;

            camera.position.set(

                city.x - 16 +

                Math.sin(angle) * 5,

                5.5 +

                Math.sin(time * 0.05) * 1.5,

                city.z +

                Math.cos(angle) * 15
            );

            camera.lookAt(

                city.x + 2,

                0.8,

                city.z
            );
        }
    }

    // ========================================
    // ACTIVE ASTEROID SIMULATION
    // ========================================

    else if (status.active) {

        playback.update(dt);

        playbackUI.update();

        if (

            playback.getStatus().cameraMode

            === 'free'
        ) {

            controls.update();
        }
    }

    // ========================================
    // NORMAL WORLD EXPLORATION
    // ========================================

    else {

        controls.update();
    }

    renderer.render(scene, camera);
}

animate();

// ============================================
// 14. WINDOW RESIZING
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
