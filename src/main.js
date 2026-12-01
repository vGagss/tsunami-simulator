
// ============================================
// TSUNAMI SIMULATOR
// MAIN RENDERING ENGINE
// Development Build 0.6B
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

import { createTsunamiPlayback } from

    './simulation/tsunamiPlayback.js';

import { createTsunamiControls } from

    './ui/tsunamiControls.js';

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

    2000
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

controls.maxDistance = 1000;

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
// 9. TSUNAMI PLAYBACK
// ============================================

const tsunami = createTsunamiPlayback(

    scene,

    camera,

    controls,

    config,

    () => world
);

const tsunamiUI = createTsunamiControls(

    tsunami,

    playbackUI,

    impactMap
);

// Delay transition so the impact flash
// can be seen before the tsunami begins.

let impactTransitionTime = 0;

let impactHandled = false;

// ============================================
// 10. REGENERATE WORLD
// ============================================

function regenerateWorld(seed) {

    tsunami.stop();

    tsunamiUI.hide();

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
// 11. MAIN MENU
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

        tsunami.stop();

        tsunamiUI.hide();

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
// 12. IMPACT MAP BUTTONS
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
// 13. MAIN MENU INFORMATION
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

            'Development Build 0.6B'
        );
    });

const version = document.querySelector('.version');

if (version) {

    version.textContent =

        'TSUNAMI SIMULATOR | DEVELOPMENT BUILD 0.6B';
}

// ============================================
// 14. ANIMATION LOOP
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

    const entryStatus = playback.getStatus();

    const tsunamiStatus = tsunami.getStatus();

    // Only update decorative water when
    // the numerical tsunami mesh is inactive.

    if (!tsunamiStatus.active) {

        world.ocean.update(time);
    }

    // Enlarged overhead impact marker.

    impactMap.marker.scale.setScalar(

        impactMap.isActive() ? 5 : 1
    );

    // Display settlement labels on map.

    world.buildings.labels?.forEach(label => {

        label.visible =

            !menuActive && impactMap.isActive();
    });

    // Remove heavy distance fog in overhead views.

    scene.fog =

        impactMap.isActive() ||

        tsunamiStatus.active

            ? null

            : normalFog;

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
    // ACTIVE TSUNAMI SIMULATION
    // ========================================

    else if (tsunamiStatus.active) {

        tsunami.update(dt);

        tsunamiUI.update();

        controls.update();
    }

    // ========================================
    // ACTIVE ASTEROID SIMULATION
    // ========================================

    else if (entryStatus.active) {

        playback.update(dt);

        playbackUI.update();

        const status = playback.getStatus();

        if (status.cameraMode === 'free') {

            controls.update();
        }

        if (!status.finished) {

            impactTransitionTime = 0;

            impactHandled = false;
        }

        // Automatically start tsunami following
        // a successful ocean impact.

        if (

            status.finished &&

            status.result?.reachedSurface &&

            !impactHandled
        ) {

            impactTransitionTime += dt;

            if (impactTransitionTime >= 2) {

                impactHandled = true;

                const started = tsunami.start(

                    status.result
                );

                if (started) {

                    playback.stop();

                    tsunamiUI.show();
                }
            }
        }
    }

    // ========================================
    // NORMAL WORLD EXPLORATION
    // ========================================

    else {

        impactTransitionTime = 0;

        impactHandled = false;

        controls.update();
    }

    renderer.render(scene, camera);
}

const normalFog = scene.fog;

animate();

// ============================================
// 15. WINDOW RESIZING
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
