
// ============================================
// ASTEROID TRAJECTORY PLAYBACK
// Build 0.5
// ============================================

import * as THREE from 'three';

import { createAsteroid } from './asteroid.js';

import {

    simulateAtmosphericEntry

} from '../physics/atmosphericEntry.js';

export function createEntryPlayback(

    scene,

    camera,

    controls,

    config,

    getWorld
) {

    let asteroid = null;

    let result = null;

    let runConfig = null;

    let elapsed = 0;

    let running = false;

    let paused = false;

    let finished = false;

    let playbackSpeed = 0.5;

    let cameraMode = 'tracking';

    let fragmentationShown = false;

    let currentState = null;

    let sampleIndex = 0;

    const impactPosition = new THREE.Vector3();

    const asteroidPosition = new THREE.Vector3();

    // ========================================
    // 1. PRELIMINARY IMPACT EFFECT
    // ========================================

    const impactGroup = new THREE.Group();

    const flashGeometry = new THREE.SphereGeometry(

        1, 32, 32
    );

    const flashMaterial = new THREE.MeshBasicMaterial({

        color: 0xffc366,

        transparent: true,

        opacity: 0,

        depthWrite: false,

        blending: THREE.AdditiveBlending
    });

    const flash = new THREE.Mesh(

        flashGeometry,

        flashMaterial
    );

    impactGroup.add(flash);

    const ringGeometry = new THREE.RingGeometry(

        0.92, 1, 128
    );

    const ringMaterial = new THREE.MeshBasicMaterial({

        color: 0xffbb66,

        transparent: true,

        opacity: 0,

        depthWrite: false,

        side: THREE.DoubleSide
    });

    const ring = new THREE.Mesh(

        ringGeometry,

        ringMaterial
    );

    ring.rotation.x = -Math.PI / 2;

    ring.position.y = 0.05;

    impactGroup.add(ring);

    impactGroup.visible = false;

    scene.add(impactGroup);

    let impactVisualRadius = 1; // World units (km), supplied by the impact solver.
    function setImpactRadius(radiusMeters) {
        impactVisualRadius = Math.max(0.001, (Number.isFinite(radiusMeters) ? radiusMeters : 1000) / 1000);
        flash.scale.setScalar(impactVisualRadius * 0.2);
        ring.scale.setScalar(impactVisualRadius * 0.5);
    }
    let impactEffectTime = 0;

    let impactEffectActive = false;

    // ========================================
    // 2. INTERPOLATE THE SCIENTIFIC TRAJECTORY
    // ========================================

    function interpolateState(time) {

        const history = result.history;

        while (

            sampleIndex < history.length - 2 &&

            history[sampleIndex + 1].time < time
        ) {

            sampleIndex++;
        }

        const a = history[sampleIndex];

        const b = history[

            Math.min(

                sampleIndex + 1,

                history.length - 1
            )
        ];

        const interval = b.time - a.time;

        const t = interval > 0

            ? THREE.MathUtils.clamp(

                (time - a.time) / interval,

                0,

                1
            )

            : 0;

        const state = {};

        for (const key of [

            'time',

            'altitude',

            'horizontalDistance',

            'velocity',

            'mass',

            'energy',

            'atmosphericDensity',

            'dynamicPressure'
        ]) {

            state[key] = THREE.MathUtils.lerp(

                a[key],

                b[key],

                t
            );
        }

        return state;
    }

    // ========================================
    // 3. CONVERT PHYSICS INTO WORLD COORDINATES
    // ========================================

    function calculatePosition(state) {

        // The selected map location represents
        // the projected trajectory endpoint.

        const remainingDistance =

            result.horizontalDistance -

            state.horizontalDistance;

        const x =

            impactPosition.x -

            remainingDistance / 1000;

        const y =

            impactPosition.y +

            state.altitude / 1000 +
            // Altitude is modeled as clearance above the surface.
            // Offset the center so the nominal asteroid surface meets the ground.
            Math.cbrt(3 * state.mass / (4 * Math.PI * runConfig.asteroid.density)) / 1000;

        return new THREE.Vector3(

            x,

            y,

            impactPosition.z
        );
    }

    // ========================================
    // 4. START SIMULATION
    // ========================================

    function start() {

        stop();

        // Snapshot the settings for this run.
        // Editing settings cannot alter a running trajectory.

        runConfig = structuredClone(config);

        result = simulateAtmosphericEntry(runConfig);

        const world = getWorld();

        const x = runConfig.impactLocation.x;

        const z = runConfig.impactLocation.z;

        const elevation =

            world.terrain.elevation(x, z);

        const visualElevation =

            Math.max(world.terrain.renderElevation(x, z), (world.terrain.waterLevel(x,z) ?? -Infinity)*3/1000);

        impactPosition.set(

            x,

            Math.max(0, visualElevation),

            z
        );

        asteroid = createAsteroid(

            scene,

            runConfig
        );

        elapsed = 0;

        sampleIndex = 0;

        paused = false;

        finished = false;

        running = true;

        fragmentationShown = false;

        impactEffectActive = false;

        impactGroup.visible = false;

        currentState = result.history[0];

        asteroidPosition.copy(

            calculatePosition(currentState)
        );

        asteroid.update(

            currentState,

            asteroidPosition,

            0,

            0
        );

        cameraMode = 'tracking';

        controls.enabled = false;

        camera.position.copy(

            asteroidPosition
        ).add(

            trackingOffset(-6, 3, 8)
        );

        camera.lookAt(asteroidPosition);

        return result;
    }

    // ========================================
    // 5. CAMERA MODES
    // ========================================

    function setCameraMode(mode) {

        cameraMode = mode;

        controls.enabled = mode === 'free';

        if (mode === 'free') {

            controls.target.copy(

                asteroidPosition
            );

            controls.update();
        }
    }

    // Frame the physical rock using the narrower camera field of view.
    function trackingOffset(x, y, z) {
        const radius = Math.cbrt(3 * Math.max(0, currentState?.mass ?? 0) /
            (4 * Math.PI * runConfig.asteroid.density)) / 1000;
        const vertical = THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2;
        const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
        const distance = Math.max(radius * 1.2 + camera.near,
            radius * 1.65 / Math.sin(Math.min(vertical, horizontal)), camera.near * 3);
        return new THREE.Vector3(x, y, z).normalize().multiplyScalar(distance);
    }

    function updateCamera(dt) {

        if (cameraMode === 'free') return;

        const targetPosition = new THREE.Vector3();

        const targetLook = new THREE.Vector3();

        if (finished) {

            const center = result.reachedSurface

                ? impactPosition

                : asteroidPosition;

            targetPosition.copy(center).add(

                new THREE.Vector3(-18, 10, 18)
            );

            targetLook.copy(center);
        }

        else if (cameraMode === 'tracking') {

            targetPosition.copy(

                asteroidPosition

            ).add(

                trackingOffset(-6, 3, 8)
            );

            targetLook.copy(asteroidPosition);
        }

        else {

            // Cinematic view looking toward
            // the approaching asteroid.

            targetPosition.copy(

                asteroidPosition

            ).add(

                trackingOffset(12, 6, 15)
            );

            targetLook.copy(

                asteroidPosition
            );
        }

        const blend = 1 - Math.exp(-dt * 5);

        camera.position.lerp(

            targetPosition,

            blend
        );

        // Smoothing must never leave the camera inside a fast-moving rock.
        if (!finished) {
            const offset = targetPosition.clone().sub(targetLook);
            if (camera.position.distanceTo(targetLook) < offset.length() * 0.95) {
                camera.position.copy(targetPosition);
            }
        }
        camera.lookAt(targetLook);
    }

    // ========================================
    // 6. END OF ATMOSPHERIC ENTRY
    // ========================================

    function finish() {

        finished = true;

        running = false;

        asteroid.group.visible = false;

        // Only show an impact if the solver
        // confirms the asteroid reached the surface.

        if (result.reachedSurface) {

            impactGroup.position.copy(

                impactPosition
            );

            impactGroup.visible = true;

            impactEffectTime = 0;

            impactEffectActive = true;

            flashMaterial.opacity = 0.9;

            ringMaterial.opacity = 0.8;
        }

        else if (result.burnedUp) {

            // Visual atmospheric breakup.

            asteroid.fragment(

                asteroidPosition,

                0.2
            );
        }
    }

    // ========================================
    // 7. UPDATE THE SIMULATION
    // ========================================

    function update(realDt) {

        if (!result || paused) return;

        const dt = Math.min(realDt, 0.1);

        if (running) {

            elapsed = Math.min(

                result.duration,

                elapsed + dt * playbackSpeed
            );

            currentState = interpolateState(

                elapsed
            );

            asteroidPosition.copy(

                calculatePosition(currentState)
            );

            // Visual heating intensity.
            // This is not a temperature calculation.

            const heat = THREE.MathUtils.clamp(

                Math.log10(

                    1 +

                    currentState.dynamicPressure

                ) / 7,

                0,

                1
            );

            const radius = asteroid.update(

                currentState,

                asteroidPosition,

                dt,

                heat
            );

            if (

                result.fragmented &&

                !fragmentationShown &&

                currentState.altitude <=

                    result.fragmentationAltitude
            ) {

                fragmentationShown = true;

                asteroid.fragment(

                    asteroidPosition,

                    radius
                );
            }

            if (elapsed >= result.duration) {

                finish();
            }
        }

        asteroid?.updateEffects(dt);

        updateImpactEffect(dt);

        updateCamera(dt);
    }

    // Advance the visual impact independently of entry playback.
    function updateImpactEffect(realDt) {
        const dt = Math.min(realDt, 0.1);
        // Decorative impact flash and ring.
        // Not a physical blast or tsunami calculation.

        if (impactEffectActive) {

            impactEffectTime += dt;

            const t = impactEffectTime;

            flash.scale.setScalar(

                impactVisualRadius * (0.2 + t * 2)
            );

            flashMaterial.opacity = Math.max(

                0,

                0.9 - t * 0.8
            );

            ring.scale.setScalar(

                impactVisualRadius * (0.5 + t * 4)
            );

            ringMaterial.opacity = Math.max(

                0,

                0.8 - t * 0.2
            );

            if (t >= 4) {

                impactEffectActive = false;

                impactGroup.visible = false;
            }
        }

    }

    // ========================================
    // 8. PLAYBACK CONTROLS
    // ========================================

    function stop(preserveImpactEffect = false) {

        asteroid?.dispose();

        asteroid = null;

        result = null;

        currentState = null;

        running = false;

        finished = false;

        paused = false;

        if (!preserveImpactEffect) {
            impactEffectActive = false;
            impactGroup.visible = false;
        }

        controls.enabled = true;
    }

    function togglePause() {

        if (running) {

            paused = !paused;
        }

        return paused;
    }

    function setSpeed(speed) {

        playbackSpeed = Math.max(

            0.1,

            Math.min(10, speed)
        );
    }

    function getStatus() {

        return {

            result,

            currentState,
            // Current trajectory position in world kilometres for navigation HUD.
            worldPosition: result && currentState ? calculatePosition(currentState) : null,

            running,

            paused,

            finished,

            elapsed,

            playbackSpeed,

            cameraMode,

            active: result !== null
        };
    }

    return {

        start,

        stop,

        update,

        updateImpactEffect,
        setImpactRadius,

        togglePause,

        setSpeed,

        setCameraMode,

        getStatus
    };
}
