import {createUnderwaterEffect} from './ui/underwaterEffect.js';
import {createCharacterMode} from './ui/characterMode.js';
import { createGraphicsSettings } from './ui/graphicsSettings.js';
import { createSimulationAudio } from './audio/simulationAudio.js';
import { createLiveGraphs } from './ui/liveGraphs.js';
import { createLivePhysics } from './ui/livePhysics.js';

// ============================================
// TSUNAMI SIMULATOR
// MAIN RENDERING ENGINE
// Release Candidate 1.0A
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

    3000,

    12000
);

const camera = new THREE.PerspectiveCamera(

    60,

    window.innerWidth / window.innerHeight,

    0.2,

    30000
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

controls.maxDistance = 650;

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

        Physics region: ${config.world.width} ×

        ${config.world.length} km<br>

        Exploration: streamed terrain<br>
        Impact selection: physics region only<br>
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

    () => { ensureImpactRegion(); return world; }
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

// Start the surface simulation on the contact frame.

let impactHandled = false;

// ============================================
// 10. REGENERATE WORLD
// ============================================

// Rebuild the finite numerical region around a distant selected impact.
function ensureImpactRegion() {
    const x=config.impactLocation.x,z=config.impactLocation.z;
    if(Math.abs(x-(config.world.centerX??0))<config.world.width/4 && Math.abs(z-(config.world.centerZ??0))<config.world.length/4)return;
    tsunami.stop();
    scene.remove(world.group); world.dispose();
    config.world.centerX=x; config.world.centerZ=z;
    world=createWorld(config); scene.add(world.group);
    controls.target.set(x,0,z); camera.position.set(x-25,18,z+25); controls.update();
    impactMap.select(x,z); updateWorldInfo();
}

function regenerateWorld(seed) {

    tsunami.stop();

    tsunamiUI.hide();

    playback.stop();

    scene.remove(world.group);

    world.dispose();

    config.world.seed = seed >>> 0;
    config.world.centerX=0; config.world.centerZ=0;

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
        ensureImpactRegion();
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

        graphics.open();
    });

document.getElementById('about-button')

    .addEventListener('click', () => {

        alert(

            'Tsunami Simulator\n' +

            'Interactive Astronomy Project\n' +

            'Release Candidate 1.0A'
        );
    });

const version = document.querySelector('.version');

if (version) {

    version.textContent =

        'TSUNAMI SIMULATOR | RELEASE CANDIDATE 1.0A';
}

// ============================================
// 14. ANIMATION LOOP
// ============================================

const startTime = performance.now();

let previousTime = startTime;

const simulationAudio = createSimulationAudio(config);
const graphics = createGraphicsSettings(renderer, hemisphere, sunlight, scene);
const livePhysics = createLivePhysics(config, playback, tsunami);
const liveGraphs = createLiveGraphs(playback, tsunami, config);

const characterMode = createCharacterMode({scene,camera,controls,canvas:renderer.domElement,getWorld:()=>world,getTsunami:()=>tsunami,getEntry:()=>playback});
document.getElementById('explore-character').addEventListener('click',()=>{
    document.getElementById('start-button').click();
    characterMode.open();
});

const underwaterEffect = createUnderwaterEffect(renderer.domElement);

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

    // Streamed ocean meshes share this material even when the central mesh is hidden.
    world.ocean.update(time);

    // Enlarged overhead impact marker.

    impactMap.updateMarker();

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

        // Continue the decorative flash without moving the entry camera.
        playback.updateImpactEffect(dt);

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

            impactHandled = false;
        }

        // Start damage and water on the same frame as surface contact.

        if (

            status.finished &&

            status.result?.reachedSurface &&

            !impactHandled
        ) {

            impactHandled = true;

            const started = tsunami.start(status.result, characterMode.active);

            if (started) {
                // Release the entry camera and asteroid, but keep the flash.
                playback.setImpactRadius(tsunami.getStatus().impact?.craterRadius);
                playback.stop(true);
                tsunamiUI.show();
            }
        }
    }

    // ========================================
    // NORMAL WORLD EXPLORATION
    // ========================================

    else {

        if (impactHandled) playback.stop();
        impactHandled = false;

        controls.update();
    }

    // Keep the same camera-following chunk budget in every playback mode.
    // The numerical water domain stays fixed; only visual terrain streams.
    characterMode.update(dt,!menuActive,impactMap.isActive());
    world.streaming.update(camera, controls.target, true);
    world.living.update(time);
    // Apply identical label visibility and screen sizing to all settlements.
    camera.updateMatrixWorld();
    const labels = [...(world.buildings.labels ?? []), ...world.streaming.labels];
    const projected = new THREE.Vector3();
    const cameraSpace = new THREE.Vector3();
    const occupied = [];
    const viewHeight = renderer.domElement.clientHeight || window.innerHeight;
    const viewWidth = renderer.domElement.clientWidth || window.innerWidth;
    labels.sort((a,b)=> Number(b.userData.isCity)-Number(a.userData.isCity) || a.position.distanceToSquared(camera.position)-b.position.distanceToSquared(camera.position));
    for (const label of labels) {
        label.visible = false;
        if (menuActive) continue;
        cameraSpace.copy(label.position).applyMatrix4(camera.matrixWorldInverse);
        const depth = -cameraSpace.z;
        if (depth <= 0) continue;
        projected.copy(label.position).project(camera);
        if (Math.abs(projected.x)>1 || Math.abs(projected.y)>1 || Math.abs(projected.z)>1) continue;
        const px = (projected.x+1)*viewWidth/2, py=(1-projected.y)*viewHeight/2;
        const w=label.userData.isCity?116:96, h=w/4;
        if (occupied.some(r=>Math.abs(r.x-px)<(r.w+w)/2+8 && Math.abs(r.y-py)<(r.h+h)/2+6)) continue;
        const unitsPerPixel=2*depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/(viewHeight*camera.zoom);
        label.scale.set(w*unitsPerPixel,h*unitsPerPixel,1);
        label.visible=true;
        occupied.push({x:px,y:py,w,h});
    }
    livePhysics.update(!menuActive);
    liveGraphs.update(!menuActive);
    simulationAudio.update(menuActive, playback.getStatus(), tsunami.getStatus(), camera);
    underwaterEffect.update(camera, world.terrain, tsunami, dt, !menuActive && !impactMap.isActive());
    simulationAudio.render(renderer, scene, camera);
    graphics.update(now);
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
