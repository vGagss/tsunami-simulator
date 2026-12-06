import {summarizeDamage, combineDamage} from './damageDashboard.js';
import { createImpactEffects } from './impactEffects.js';

// ============================================
// UNIVERSAL IMPACT AND TSUNAMI PLAYBACK
// Development Build 0.8A
// ============================================

import {
    createTsunamiSolver
} from '../physics/tsunamiSolver.js';

import {
    createFloodWater
} from './floodWater.js';

import {
    calculateImpact
} from '../physics/impactPhysics.js';

export function createTsunamiPlayback(
    scene,
    camera,
    controls,
    config,
    getWorld
) {

    const effects = createImpactEffects(scene);
    let solver = null;
    let preparation = null;
    let water = null;

    let impact = null;

    let active = false;
    let paused = false;

    let playbackSpeed = 60;
    let verticalExaggeration = 1;

    let quality = 'medium';

    let accumulator = 0;
    let visualTime = 0;

    let simulationWorld = null;

    let previousOceanVisibility = true;

    let effectiveSpeed = 0;
    let lastWaterUpload = 0;
    let waterDirty = false;

    // ========================================
    // CREATE WATER RENDERER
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
    // START UNIVERSAL IMPACT
    // ========================================

    function start(impactResult, keepCamera = false) {

        stop();

        // Reset visual wave scale for every new impact.
        verticalExaggeration = 1;

        const world = getWorld();

        // Classify the complete impact region
        // instead of checking only its center.

        impact = calculateImpact(
            config,
            world.terrain,
            impactResult
        );

        console.table(impact);

        if (!impact.reachedSurface) {

            return false;
        }

        simulationWorld = world;
        previousOceanVisibility = world.ocean.mesh.visible;
        active = true;
        paused = false;
        preparation = prepareImpact(world, impactResult, keepCamera);
        return true;
    }

    // Spread expensive initialization across rendered frames. Physics time stays at zero until ready.
    function* prepareImpact(world, impactResult, keepCamera) {
        // Apply damage before constructing the water solver.
        const previouslyDestroyed = new Set(world.buildings.buildingData.filter(b => b.destroyed));
        world.terrain.applyCrater(impact);
        yield;
        world.streaming.applyCrater(impact);
        yield;
        impact.destroyedBuildings = world.buildings.applyCrater(impact);
        impact.entityDamage=world.living.damage(impact);
        impact.destroyedBuildings += impact.entityDamage["house destroyed"] ?? 0;
        effects.start(impact, world, world.buildings.buildingData.filter(b => b.destroyed && !previouslyDestroyed.has(b)));
        simulationWorld = world;
        lastDamageScan = -Infinity;
        yield;
        refreshDamage();
        yield;

        // Inland impacts remain active even
        // when they do not generate tsunamis.
        //
        // Terrain deformation will be connected
        // to this branch in Build 0.8B.

        if (impact.waterFraction <= 0) {

            active = true;
            paused = false;

            if (!keepCamera) impactView();

            return true;
        }

        // Create a separate scientific
        // configuration for the tsunami source.

        const waveConfig =
            structuredClone(config);

        // Move the approximate source into
        // the affected portion of the ocean.

        waveConfig.impactLocation.x =
            impact.waveSourceX;

        waveConfig.impactLocation.z =
            impact.waveSourceZ;

        // Adjust energy coupling according
        // to the fraction overlapping water.

        waveConfig.ocean.waveEnergyEfficiency =

            impact.waveEnergy /
            impact.impactEnergy;

        // Provide the disturbance dimensions
        // to the numerical solver.

        waveConfig.impactSource = {

            radius: impact.disturbanceRadius,

            waterFraction:
                impact.waterFraction
        };

        // Fixed original world: never expand the numerical or rendered water domain.
        const span = 400;
        const sourceKm = impact.disturbanceRadius / 1000;
        const required = 2 * (4 * sourceKm + Math.max(Math.abs(impact.waveSourceX), Math.abs(impact.waveSourceZ)));
        waveConfig.world.width = span;
        waveConfig.world.length = span;
        waveConfig.world.centerX = 0;
        waveConfig.world.centerZ = 0;
        impact.domainLimited = required > span;
        impact.domainSpan = span;
        waveConfig.world.solverCells = 601;
        solver = createTsunamiSolver(

            waveConfig,

            world.terrain,

            impactResult
        );

        // Even without wave energy, gravity can move existing water
        // into an excavated coastal crater. Keep the solver running.

        yield;
        rebuildWater();

        world.ocean.mesh.visible = false;
        world.freshwater.visible = false;
        world.streaming.setWaterDomain(solver);

        active = true;
        paused = false;

        accumulator = 0;
        visualTime = 0;

        if (!keepCamera) impactView();

        return true;
    }

    // ========================================
    // ADVANCE NUMERICAL SIMULATION
    // ========================================

    let lastDamageScan = -Infinity;
    function refreshDamage(sample){
        if(!simulationWorld || !impact)return;
        const w=simulationWorld;
        if(sample)w.buildings.applyFlood(sample);
        impact.entityDamage=w.living.damage(impact,sample);
        impact.dashboard=combineDamage(summarizeDamage(w.buildings,w.living,impact,sample,config.population.evacuationRate),w.streaming.damageSummary(impact,sample));
        impact.destroyedBuildings=impact.dashboard.buildingsDestroyed+impact.dashboard.housesDestroyed;
    }
    function update(realDt) {

        if (!active) return;
        if (preparation) {
            if (preparation.next().done) preparation = null;
            effects.update(realDt);
            return;
        }
        if (paused) return;

        effects.update(realDt);
        visualTime += realDt;

        if (!solver || !water) {
            if(performance.now()-lastDamageScan>=500){lastDamageScan=performance.now();refreshDamage();}
            return;
        }

        // Accumulate requested simulated seconds, not rendered frames.
        // Bound backlog to avoid minutes of catch-up after a slow frame.
        accumulator = Math.min(accumulator + realDt * playbackSpeed,
            Math.max(solver.dt * 2, playbackSpeed * 2));
        // Higher playback speeds may spend more CPU time on physics.
        const stepLimit = Math.min(512, Math.max(8, Math.ceil(playbackSpeed * 2)));
        const budgetMs = Math.min(32, 5 + playbackSpeed * 0.045);

        const frameStart = performance.now();

        let steps = 0;
        let simulatedTime = 0;

        while (

            accumulator >= solver.dt &&

            steps < stepLimit &&

            (steps === 0 || performance.now() - frameStart < budgetMs)

        ) {

            const advanced = solver.step();

            accumulator = Math.max(
                0,
                accumulator - advanced
            );

            simulatedTime += advanced;

            steps++;
        }

        // Animate water using the actual numerical simulation clock.
        water.updateTime(solver.getStats().time);

        if (steps > 0) {

            waterDirty = true;
            // Do not extrapolate boundary water into unmodeled regions.
            const sample=(x,z)=>Math.abs(x*1000-solver.centerX)<=solver.width/2 && Math.abs(z*1000-solver.centerZ)<=solver.length/2 ? solver.sampleWater(x*1000,z*1000):null;
            if(performance.now()-lastDamageScan>=500){
                lastDamageScan=performance.now();
                refreshDamage(sample);
            }
        }

        // Coalesce expensive mesh uploads while preserving every physics step.
        if (waterDirty && performance.now() - lastWaterUpload >= 50) {
            water.updateData();
            lastWaterUpload = performance.now();
            waterDirty = false;
        }

        const measuredSpeed =

            simulatedTime /
            Math.max(realDt, 0.001);

        effectiveSpeed =

            effectiveSpeed * 0.95 +

            measuredSpeed * 0.05;
    }

    // ========================================
    // CAMERA MODES
    // ========================================

    function overheadView() {

        camera.position.set(

            config.impactLocation.x,

            Math.max(
                config.world.width,
                config.world.length
            ) * 1.35,

            config.impactLocation.z + 0.01
        );

        controls.enabled = true;

        controls.target.set(
            config.impactLocation.x,
            0,
            config.impactLocation.z
        );

        controls.update();
    }

    function impactView() {

        const x = config.impactLocation.x;
        const z = config.impactLocation.z;

        const world = getWorld();

        const ground = Math.max(
            0,
            world.terrain.renderElevation(x, z)
        );

        const radius =

            (impact?.craterRadius ?? 1000) /
            1000;

        const distance = Math.max(
            12,
            radius * 4
        );

        camera.position.set(

            x - distance,

            ground + distance * 0.65,

            z + distance
        );

        controls.enabled = true;

        controls.target.set(x, ground, z);

        controls.update();
    }

    function coastalView() {

        const world = getWorld();

        const cities =
            world.buildings.settlements.filter(
                s => s.type === 'City'
            );

        const location = config.impactLocation;

        cities.sort((a, b) => {

            const da = Math.hypot(
                a.x - location.x,
                a.z - location.z
            );

            const db = Math.hypot(
                b.x - location.x,
                b.z - location.z
            );

            return da - db;
        });

        const city = cities[0];

        const z = city?.z ?? location.z;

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
    // PLAYBACK SETTINGS
    // ========================================

    function togglePause() {

        paused = !paused;

        return paused;
    }

    function setSpeed(value) {

        if (!Number.isFinite(value)) return;

        playbackSpeed = Math.max(1, Math.min(600, value));
        // Do not carry queued fast-forward time into a slower setting.
        accumulator = 0;
        effectiveSpeed = 0;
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

        if (active && solver && !preparation) {

            rebuildWater();
        }
    }

    // ========================================
    // CLEANUP
    // ========================================

    function stop() {
        preparation = null;
        effects.clear();

        if (water) {

            scene.remove(water.mesh);

            water.dispose();

            water = null;
        }

        if (simulationWorld) {

            simulationWorld.streaming.finishDamage();
            simulationWorld.streaming.setWaterDomain(null);
            simulationWorld.freshwater.visible = true;
            simulationWorld.ocean.mesh.visible =
                previousOceanVisibility;
        }

        solver = null;
        simulationWorld = null;
        impact = null;

        active = false;
        paused = false;

        accumulator = 0;
        effectiveSpeed = 0;
    }

    // ========================================
    // STATUS AND SCIENTIFIC RESULTS
    // ========================================

    function getStatus() {

        // Keep the existing scientific UI
        // functional during inland impacts.

        const emptyStats = {

            time: 0,

            peakHeight: 0,
            maximumDistance: 0,
            maximumSpeed: 0,

            floodedArea: 0,
            currentFloodedArea: 0,
            peakFloodDepth: 0,
            maximumRunup: 0,
            maximumInlandDistance: 0,

            impactDepth: 0,

            impactEnergy:
                impact?.impactEnergy ?? 0,

            requestedWaveEnergy:
                impact?.waveEnergy ?? 0,

            initialWaveEnergy: 0,

            sourceRadius:
                impact?.disturbanceRadius ?? 0,

            energyLimited: false,

            dt: 0,
            gridCells: 0
        };

        return {

            active,
            paused,

            playbackSpeed,
            effectiveSpeed,

            verticalExaggeration,

            quality,

            impact,

            stats: solver?.getStats() ??

                (active ? emptyStats : null)
        };
    }

    // A bounded query for visual effects: never extrapolate edge water outside the solver.
    function sampleCameraWater(x, z) {
        if (!active || !solver || Math.abs(x*1000-solver.centerX)>solver.width/2 ||
            Math.abs(z*1000-solver.centerZ)>solver.length/2) return null;
        return solver.sampleWater(x*1000,z*1000);
    }

    function sampleWater(x, z) {

        return solver?.sampleWater(
            x * 1000,
            z * 1000
        ) ?? null;
    }

    function getImpact() {

        return impact;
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
        sampleCameraWater,
        getStatus,
        getImpact
    };
}
