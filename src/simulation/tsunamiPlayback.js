
// ============================================
// TSUNAMI AND FLOOD PLAYBACK
// Development Build 0.7
// ============================================

import {
    createTsunamiSolver
} from '../physics/tsunamiSolver.js';

import {
    createFloodWater
} from './floodWater.js';

export function createTsunamiPlayback(
    scene,
    camera,
    controls,
    config,
    getWorld
) {

    let solver = null;
    let water = null;

    let active = false;
    let paused = false;

    let playbackSpeed = 60;
    let verticalExaggeration = 10;

    let quality = 'medium';

    let accumulator = 0;
    let visualTime = 0;

    let simulationWorld = null;
    let previousOceanVisibility = true;

    let effectiveSpeed = 0;

    // ========================================
    // 1. CREATE WATER RENDERER
    // ========================================

    function rebuildWater() {

        if (!solver || !simulationWorld) return;

        if (water) {

            scene.remove(water.mesh);

            water.dispose();
        }

        water = createFloodWater(
            solver,
            simulationWorld.terrain,
            quality
        );

        water.setExaggeration(
            verticalExaggeration
        );

        scene.add(water.mesh);
    }

    // ========================================
    // 2. START SIMULATION
    // ========================================

    function start(impactResult) {

        stop();

        const world = getWorld();

        const elevation = world.terrain.elevation(
            config.impactLocation.x,
            config.impactLocation.z
        );

        if (
            !impactResult?.reachedSurface ||
            elevation >= 0 ||
            !Number.isFinite(
                impactResult.impactEnergy
            ) ||
            impactResult.impactEnergy <= 0
        ) {

            return false;
        }

        simulationWorld = world;

        solver = createTsunamiSolver(
            structuredClone(config),
            world.terrain,
            impactResult
        );

        if (
            solver.getStats().initialWaveEnergy <= 0
        ) {

            solver = null;
            simulationWorld = null;

            return false;
        }

        previousOceanVisibility =
            world.ocean.mesh.visible;

        rebuildWater();

        // Only one ocean surface is visible.

        world.ocean.mesh.visible = false;

        active = true;
        paused = false;

        accumulator = 0;
        visualTime = 0;

        impactView();

        return true;
    }

    // ========================================
    // 3. ADVANCE SIMULATION
    // ========================================

    function update(realDt) {

        if (!active || !solver || !water) return;

        if (paused) return;

        visualTime += realDt;

        water.updateTime(visualTime);

        accumulator += realDt * playbackSpeed;

        const frameStart = performance.now();

        let steps = 0;
        let simulatedTime = 0;

        // Restrict numerical work per frame.
        // This helps prevent browser freezing.

        while (
            accumulator >= solver.dt &&
            steps < 8 &&
            performance.now() - frameStart < 18
        ) {

            const advanced = solver.step();

            accumulator = Math.max(
                0,
                accumulator - advanced
            );

            simulatedTime += advanced;

            steps++;
        }

        accumulator = Math.min(
            accumulator,
            solver.dt * 8
        );

        if (steps > 0) {

            water.updateData();
        }

        const measuredSpeed =
            simulatedTime / Math.max(realDt, 0.001);

        effectiveSpeed =
            effectiveSpeed * 0.95 +
            measuredSpeed * 0.05;
    }

    // ========================================
    // 4. CAMERA MODES
    // ========================================

    function overheadView() {

        camera.position.set(
            0,
            Math.max(
                config.world.width,
                config.world.length
            ) * 1.35,
            0.01
        );

        controls.enabled = true;

        controls.target.set(0, 0, 0);

        controls.update();
    }

    function impactView() {

        const x = config.impactLocation.x;
        const z = config.impactLocation.z;

        camera.position.set(
            x - 30,
            20,
            z + 35
        );

        controls.enabled = true;

        controls.target.set(x, 0, z);

        controls.update();
    }

    function coastalView() {

        const world = getWorld();

        const cities =
            world.buildings.settlements.filter(
                s => s.type === 'City'
            );

        const impact = config.impactLocation;

        cities.sort((a, b) => {

            const da = Math.hypot(
                a.x - impact.x,
                a.z - impact.z
            );

            const db = Math.hypot(
                b.x - impact.x,
                b.z - impact.z
            );

            return da - db;
        });

        const city = cities[0];

        const z = city?.z ?? impact.z;

        const coast = world.terrain.coastline(z);

        camera.position.set(
            coast - 12,
            6,
            z + 10
        );

        controls.target.set(
            city?.x ?? coast,
            0.5,
            z
        );

        controls.enabled = true;

        controls.update();
    }

    // ========================================
    // 5. PLAYBACK SETTINGS
    // ========================================

    function togglePause() {

        paused = !paused;

        return paused;
    }

    function setSpeed(value) {

        if (!Number.isFinite(value)) return;

        playbackSpeed = Math.max(
            1,
            Math.min(600, value)
        );
    }

    function setExaggeration(value) {

        if (!Number.isFinite(value)) return;

        verticalExaggeration = Math.max(
            1,
            Math.min(50, value)
        );

        water?.setExaggeration(
            verticalExaggeration
        );
    }

    function setQuality(value) {

        if (
            !['low', 'medium', 'high']
                .includes(value)
        ) return;

        if (quality === value) return;

        quality = value;

        if (active) {

            rebuildWater();
        }
    }

    // ========================================
    // 6. CLEANUP
    // ========================================

    function stop() {

        if (water) {

            scene.remove(water.mesh);

            water.dispose();

            water = null;
        }

        if (simulationWorld) {

            simulationWorld.ocean.mesh.visible =
                previousOceanVisibility;
        }

        solver = null;
        simulationWorld = null;

        active = false;
        paused = false;

        accumulator = 0;
        effectiveSpeed = 0;
    }

    // ========================================
    // 7. LIVE STATUS
    // ========================================

    function getStatus() {

        return {
            active,
            paused,
            playbackSpeed,
            effectiveSpeed,
            verticalExaggeration,
            quality,
            stats: solver?.getStats() ?? null
        };
    }

    // Used by future building damage calculations.

    function sampleWater(x, z) {

        return solver?.sampleWater(
            x * 1000,
            z * 1000
        ) ?? null;
    }

    return {
        start,
        stop,
        update,
        togglePause,
        setSpeed,
        setExaggeration,
        setQuality,
        overheadView,
        impactView,
        coastalView,
        sampleWater,
        getStatus
    };
}
