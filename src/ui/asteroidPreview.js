
// ============================================
// INTERACTIVE ASTEROID CUSTOMIZATION PREVIEW
// Build 0.6A
// ============================================

import * as THREE from 'three';

import { OrbitControls } from

    'three/addons/controls/OrbitControls.js';

import { RoomEnvironment } from

    'three/addons/environments/RoomEnvironment.js';

import {

    createAsteroidModel,

    getComposition

} from '../simulation/asteroidModel.js';

import './asteroidPreview.css';

export function createAsteroidPreview(

    parent,

    config
) {

    // ========================================
    // 1. INITIAL CONFIGURATION
    // ========================================

    config.asteroid.shapeSeed ??= 12345;

    const container = document.createElement('div');

    container.className = 'asteroid-preview';

    container.innerHTML = `

        <div class="preview-heading">

            <span>ASTEROID CUSTOMIZATION</span>

            <strong>3D Object Preview</strong>

        </div>

        <div class="preview-viewport"></div>

        <div class="preview-instructions">

            Drag to rotate • Scroll to zoom

        </div>

        <div class="preview-buttons">

            <button class="randomize-asteroid">
                Randomize Shape
            </button>

            <button class="reset-preview">
                Reset Camera
            </button>

        </div>

        <label class="preview-rotation">

            <input type="checkbox" checked>

            Automatic Rotation

        </label>

        <div class="preview-dimensions"></div>

        <div class="preview-comparison"></div>

        <div class="preview-statistics"></div>

        <div class="preview-angle"></div>

    `;

    parent.prepend(container);

    const viewport = container.querySelector(

        '.preview-viewport'
    );

    const dimensions = container.querySelector(

        '.preview-dimensions'
    );

    const comparison = container.querySelector(

        '.preview-comparison'
    );

    const statistics = container.querySelector(

        '.preview-statistics'
    );

    const anglePreview = container.querySelector(

        '.preview-angle'
    );

    const autoRotate = container.querySelector(

        '.preview-rotation input'
    );

    // ========================================
    // 2. INDEPENDENT THREE.JS SCENE
    // ========================================

    const scene = new THREE.Scene();

    scene.background = new THREE.Color(

        0x080f19
    );

    const camera = new THREE.PerspectiveCamera(

        40,

        1,

        0.01,

        100
    );

    camera.position.set(3.5, 2, 4.5);

    const renderer = new THREE.WebGLRenderer({

        antialias: true,

        alpha: false
    });

    renderer.setPixelRatio(

        Math.min(window.devicePixelRatio, 1.5)
    );

    renderer.outputColorSpace =

        THREE.SRGBColorSpace;

    renderer.toneMapping =

        THREE.ACESFilmicToneMapping;

    renderer.toneMappingExposure = 1.2;

    viewport.appendChild(renderer.domElement);

    // Environment reflections for metallic objects.

    const pmrem = new THREE.PMREMGenerator(

        renderer
    );

    const room = new RoomEnvironment();

    const environment = pmrem.fromScene(

        room,

        0.04
    );

    scene.environment = environment.texture;

    room.dispose();

    pmrem.dispose();

    // ========================================
    // 3. PREVIEW LIGHTING
    // ========================================

    scene.add(

        new THREE.HemisphereLight(

            0xe4efff,

            0x343434,

            1.5
        )
    );

    const keyLight = new THREE.DirectionalLight(

        0xffead4,

        3
    );

    keyLight.position.set(-3, 4, 5);

    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(

        0x7bbcff,

        2
    );

    rimLight.position.set(4, 1, -4);

    scene.add(rimLight);

    // ========================================
    // 4. CAMERA CONTROLS
    // ========================================

    const controls = new OrbitControls(

        camera,

        renderer.domElement
    );

    controls.enableDamping = true;

    controls.enablePan = false;

    controls.minDistance = 2.2;

    controls.maxDistance = 12;

    controls.target.set(0, 0, 0);

    controls.autoRotate = true;

    controls.autoRotateSpeed = 1.5;

    controls.update();

    // ========================================
    // 5. ASTEROID MODEL
    // ========================================

    let asteroid = null;

    let previousModelKey = '';

    function updateModel() {

        const a = config.asteroid;

        const modelKey = [

            a.shapeSeed,

            getComposition(a)

        ].join(':');

        // Only rebuild when geometry or material changes.

        if (modelKey === previousModelKey) {

            return;
        }

        previousModelKey = modelKey;

        if (asteroid) {

            scene.remove(asteroid);

            asteroid.geometry.dispose();

            asteroid.material.dispose();
        }

        asteroid = createAsteroidModel(a);

        scene.add(asteroid);
    }

    // ========================================
    // 6. REAL-WORLD SIZE COMPARISON
    // ========================================

    function getReference(diameter) {

        if (diameter <= 3) {

            return {

                name: 'Human',

                height: 1.8
            };
        }

        if (diameter <= 10) {

            return {

                name: 'Car',

                height: 4.5
            };
        }

        if (diameter <= 40) {

            return {

                name: 'House',

                height: 10
            };
        }

        if (diameter <= 200) {

            return {

                name: 'Statue of Liberty',

                height: 93
            };
        }

        if (diameter <= 1500) {

            return {

                name: 'Empire State Building',

                height: 381
            };
        }

        return {

            name: 'Mount Everest',

            height: 8848.86
        };
    }

    function updateComparison(diameter) {

        const reference = getReference(diameter);

        // Both objects use the same scale.

        const scale = 95 / Math.max(

            diameter,

            reference.height
        );

        const asteroidSize = diameter * scale;

        const referenceSize =

            reference.height * scale;

        comparison.innerHTML = `

            <div class="comparison-title">

                Real-World Size Comparison

            </div>

            <svg viewBox="0 0 320 145">

                <line

                    x1="10" y1="110"

                    x2="310" y2="110"

                    stroke="#ffffff40"

                />

                <circle

                    cx="80"

                    cy="${110 - asteroidSize / 2}"

                    r="${asteroidSize / 2}"

                    fill="#99816b"

                    stroke="#c7b39d"

                />

                <rect

                    x="225"

                    y="${110 - referenceSize}"

                    width="18"

                    height="${referenceSize}"

                    fill="#91b5cc"

                />

                <g

                    fill="#d9e6ef"

                    font-size="10"

                    text-anchor="middle"

                >

                    <text x="80" y="124">

                        Asteroid

                    </text>

                    <text x="80" y="137">

                        ${diameter.toLocaleString()} m

                    </text>

                    <text x="234" y="124">

                        ${reference.name}

                    </text>

                    <text x="234" y="137">

                        ${reference.height.toLocaleString()} m

                    </text>

                </g>

            </svg>

            <small>

                Same-scale dimension comparison.

                Reference object shown as a simplified bar.

            </small>

        `;
    }

    // ========================================
    // 7. ENTRY ANGLE DIAGRAM
    // ========================================

    function updateAngle(angle) {

        const radians = angle * Math.PI / 180;

        const x = 190 - Math.cos(radians) * 85;

        const y = 100 - Math.sin(radians) * 85;

        anglePreview.innerHTML = `

            <div class="comparison-title">

                Atmospheric Entry Angle

            </div>

            <svg viewBox="0 0 320 125">

                <rect

                    y="100"

                    width="320"

                    height="25"

                    fill="#174d70"

                />

                <line

                    x1="0" y1="100"

                    x2="320" y2="100"

                    stroke="#8ac9ed"

                />

                <line

                    x1="${x}" y1="${y}"

                    x2="190" y2="100"

                    stroke="#ffab60"

                    stroke-width="2"

                    stroke-dasharray="5 4"

                />

                <circle

                    cx="${x}"

                    cy="${y}"

                    r="8"

                    fill="#99816b"

                    stroke="#ffab60"

                />

                <line

                    x1="105" y1="100"

                    x2="190" y2="100"

                    stroke="#ffffff70"

                    stroke-dasharray="3 3"

                />

                <text

                    x="15" y="20"

                    fill="#ffffff"

                    font-size="12"

                >

                    Entry angle: ${angle}°

                </text>

                <text

                    x="250" y="116"

                    fill="#c6e4f5"

                    font-size="10"

                >

                    Surface

                </text>

            </svg>

        `;
    }

    // ========================================
    // 8. LIVE SCIENTIFIC CALCULATIONS
    // ========================================

    function updateStatistics() {

        const a = config.asteroid;

        const radius = a.diameter / 2;

        const volume =

            (4 / 3) * Math.PI * radius ** 3;

        const area = Math.PI * radius ** 2;

        const mass = volume * a.density;

        const energy =

            0.5 * mass * a.velocity ** 2;

        dimensions.innerHTML = `

            <strong>

                ${a.diameter.toLocaleString()} m

            </strong>

            <span>Asteroid Diameter</span>

            <small>

                Model normalized for close-up viewing

            </small>

        `;

        statistics.innerHTML = `

            <div>

                <span>Radius</span>

                <strong>

                    ${radius.toLocaleString()} m

                </strong>

            </div>

            <div>

                <span>Volume</span>

                <strong>

                    ${volume.toExponential(3)} m³

                </strong>

            </div>

            <div>

                <span>Cross-sectional Area</span>

                <strong>

                    ${area.toExponential(3)} m²

                </strong>

            </div>

            <div>

                <span>Initial Mass</span>

                <strong>

                    ${mass.toExponential(3)} kg

                </strong>

            </div>

            <div>

                <span>Initial Kinetic Energy</span>

                <strong>

                    ${energy.toExponential(3)} J

                </strong>

            </div>

            <div>

                <span>TNT Equivalent</span>

                <strong>

                    ${(energy / 4.184e15).toPrecision(4)} Mt

                </strong>

            </div>

        `;

        updateComparison(a.diameter);

        updateAngle(a.entryAngle);
    }

    // ========================================
    // 9. RESIZE PREVIEW
    // ========================================

    function resize() {

        const width = viewport.clientWidth;

        const height = viewport.clientHeight;

        if (width === 0 || height === 0) {

            return;
        }

        renderer.setSize(width, height, false);

        camera.aspect = width / height;

        camera.updateProjectionMatrix();
    }

    const resizeObserver = new ResizeObserver(

        resize
    );

    resizeObserver.observe(viewport);

    // ========================================
    // 10. USER INTERACTION
    // ========================================

    container.querySelector('.randomize-asteroid')

        .addEventListener('click', () => {

            config.asteroid.shapeSeed =

                Math.floor(

                    Math.random() * 4294967296
                );

            updateModel();
        });

    container.querySelector('.reset-preview')

        .addEventListener('click', () => {

            camera.position.set(3.5, 2, 4.5);

            controls.target.set(0, 0, 0);

            controls.update();
        });

    // ========================================
    // 11. PREVIEW ANIMATION
    // ========================================

    let previousSettings = '';

    let animationFrame;

    function animate() {

        animationFrame = requestAnimationFrame(

            animate
        );

        // Avoid rendering when the settings
        // panel is closed.

        if (container.offsetWidth === 0) {

            return;
        }

        const currentSettings = JSON.stringify(

            config.asteroid
        );

        if (currentSettings !== previousSettings) {

            previousSettings = currentSettings;

            updateModel();

            updateStatistics();
        }

        controls.autoRotate = autoRotate.checked;

        controls.update();

        renderer.render(scene, camera);
    }

    updateModel();

    updateStatistics();

    resize();

    animate();

    // Clean up resources if the preview is removed.

    function dispose() {

        cancelAnimationFrame(animationFrame);

        resizeObserver.disconnect();

        controls.dispose();

        asteroid?.geometry.dispose();

        asteroid?.material.dispose();

        environment.dispose();

        renderer.dispose();

        container.remove();
    }

    return {

        updateModel,

        updateStatistics,

        dispose
    };
}
