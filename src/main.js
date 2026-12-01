
// ============================================
// TSUNAMI SIMULATOR
// MAIN RENDERING ENGINE
// Development Build 0.3
// ============================================

import * as THREE from 'three';

import { OrbitControls } from

    'three/addons/controls/OrbitControls.js';

import { config } from './config.js';

import { createWorld } from

    './environment/world.js';

import { createImpactMap } from

    './ui/impactMap.js';

import './style.css';

// ============================================
// 1. SCENE
// ============================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(
    0x91b9d2
);

scene.fog = new THREE.Fog(

    0x91b9d2,

    180,

    750
);

// ============================================
// 2. CAMERA
// ============================================

// Improved near and far clipping distances
// reduce depth-buffer precision problems.

const camera = new THREE.PerspectiveCamera(

    60,

    window.innerWidth / window.innerHeight,

    0.02,

    1500
);

camera.position.set(

    -25,

    8,

    20
);

// ============================================
// 3. RENDERER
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

    Math.min(
        window.devicePixelRatio,
        1.5
    )
);

renderer.toneMapping =

    THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.15;

renderer.outputColorSpace =

    THREE.SRGBColorSpace;

document.getElementById('scene-container')
    .appendChild(renderer.domElement);

// ============================================
// 4. LIGHTING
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

sunlight.position.set(

    -100,

    200,

    100
);

scene.add(sunlight);

// ============================================
// 5. CAMERA CONTROLS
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
// 6. WORLD GENERATION
// ============================================

let world = createWorld(config);

scene.add(world.group);

function updateWorldInfo() {

    const info = document.getElementById(
        'world-info'
    );

    const cities =

        world.buildings.settlements.filter(

            settlement => settlement.type === 'City'

        ).length;

    const towns =

        world.buildings.settlements.filter(

            settlement => settlement.type === 'Town'

        ).length;

    info.innerHTML = `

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
// 7. IMPACT LOCATION SELECTOR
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
// 8. REGENERATE WORLD
// ============================================

function regenerateWorld(seed) {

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

        const seed = Math.floor(

            Math.random() * 1000000000
        );

        regenerateWorld(seed);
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
// 9. MAIN MENU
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

        const city = world.buildings.settlements.find(

            settlement => settlement.type === 'City'
        );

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

        impactMap.close();

        menuActive = true;

        mainMenu.classList.remove('hidden');

        simulationUI.classList.add('hidden');

        controls.enabled = false;

        impactMap.marker.visible = false;
    });

// ============================================
// 10. IMPACT MAP BUTTONS
// ============================================

document.getElementById('map-button')
    .addEventListener('click', () => {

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
// 11. TEMPORARY MENU PAGES
// ============================================

document.getElementById('science-button')
    .addEventListener('click', () => {

        alert(

            'The scientific mathematics viewer ' +

            'will be implemented with the physics engine.'
        );
    });

document.getElementById('settings-button')
    .addEventListener('click', () => {

        alert(

            'Advanced settings coming soon.'
        );
    });

document.getElementById('about-button')
    .addEventListener('click', () => {

        alert(

            'Tsunami Simulator\n' +

            'Interactive Astronomy Project\n' +

            'Development Build 0.3'
        );
    });

// ============================================
// 12. ANIMATION LOOP
// ============================================

const startTime = performance.now();

function animate() {

    requestAnimationFrame(animate);

    const time =

        (performance.now() - startTime) / 1000;

    // GPU ocean animation.

    world.ocean.update(time);

    // Show settlement labels in the impact map.
    // Hide them during cinematic views.

    world.buildings.labels.forEach(label => {

        label.visible =

            !menuActive && impactMap.isActive();
    });

    // Cinematic coastal city camera.

    if (menuActive) {

        const city = world.buildings.settlements.find(

            settlement => settlement.type === 'City'
        );

        if (city) {

            const angle = time * 0.035;

            const distance = 16;

            camera.position.set(

                city.x - distance +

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

    else {

        controls.update();
    }

    renderer.render(

        scene,

        camera
    );
}

animate();

// ============================================
// 13. WINDOW RESIZING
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

// ============================================
// BUILD 0.4 - SCIENTIFIC INTERFACE
// ============================================

import { createScienceControls } from
    './ui/scienceControls.js';

const scienceControls =
    createScienceControls(config);

// Enlarge the impact marker on the overhead map.
// Keep it smaller during close-up exploration.

function updateImpactMarker() {

    const scale = impactMap.isActive()
        ? 5
        : 1;

    impactMap.marker.scale.setScalar(scale);

    requestAnimationFrame(updateImpactMarker);
}

updateImpactMarker();

// Close scientific settings when returning to menu.

document.getElementById('back-button')
    .addEventListener('click', () => {

        scienceControls.close();
    });
