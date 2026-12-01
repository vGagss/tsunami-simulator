
// ============================================
// 3D TSUNAMI PLAYBACK AND WATER RENDERING
// Build 0.6B
// ============================================

import * as THREE from 'three';

import {

    createTsunamiSolver

} from '../physics/tsunamiSolver.js';

export function createTsunamiPlayback(

    scene,

    camera,

    controls,

    config,

    getWorld
) {

    let solver = null;
    let mesh = null;
    let active = false;
    let paused = false;

    let playbackSpeed = 60;

    let verticalExaggeration = 25;

    let accumulator = 0;

    let previousOceanVisibility = true;

    const deepColor = new THREE.Color(0x17658c);
    const crestColor = new THREE.Color(0xc7f2ff);
    const troughColor = new THREE.Color(0x092e50);

    const color = new THREE.Color();

    // ========================================
    // 1. CREATE WATER GEOMETRY
    // ========================================

    function createWaterMesh() {

        const geometry = new THREE.PlaneGeometry(

            solver.width / 1000,

            solver.length / 1000,

            solver.nx - 1,

            solver.nz - 1
        );

        geometry.rotateX(-Math.PI / 2);

        const indices = [];

        // Only create triangles over water.
        // Prevents ocean geometry covering dry land.

        for (let z = 0; z < solver.nz - 1; z++) {

            for (let x = 0; x < solver.nx - 1; x++) {

                const a = z * solver.nx + x;
                const b = a + 1;
                const c = a + solver.nx;
                const d = c + 1;

                if (

                    solver.wet[a] &&

                    solver.wet[c] &&

                    solver.wet[b]
                ) {

                    indices.push(a, c, b);
                }

                if (

                    solver.wet[b] &&

                    solver.wet[c] &&

                    solver.wet[d]
                ) {

                    indices.push(b, c, d);
                }
            }
        }

        geometry.setIndex(indices);

        const colors = new Float32Array(

            solver.nx * solver.nz * 3
        );

        geometry.setAttribute(

            'color',

            new THREE.BufferAttribute(colors, 3)
        );

        const material = new THREE.MeshStandardMaterial({

            vertexColors: true,

            roughness: 0.35,

            metalness: 0.15,

            side: THREE.DoubleSide,

            // Reduce depth-buffer conflicts.

            polygonOffset: true,

            polygonOffsetFactor: -1,

            polygonOffsetUnits: -1
        });

        mesh = new THREE.Mesh(

            geometry,

            material
        );

        mesh.frustumCulled = false;

        scene.add(mesh);
    }

    // ========================================
    // 2. UPDATE WATER SURFACE
    // ========================================

    function updateMesh() {

        if (!mesh || !solver) return;

        const positions =

            mesh.geometry.attributes.position;

        const colors =

            mesh.geometry.attributes.color;

        const stats = solver.getStats();

        const colorScale = Math.max(

            1,

            stats.amplitude * 0.25
        );

        for (let i = 0; i < positions.count; i++) {

            const displacement = solver.surface[i];

            // Convert meters into world kilometers.
            // Exaggeration affects rendering only.

            let y =

                displacement *

                verticalExaggeration / 1000;

            // Prevent exaggerated troughs from
            // visually cutting through the seabed.

            y = Math.max(

                y,

                -solver.depth[i] / 1000 + 0.003
            );

            positions.setY(i, y + 0.003);

            const strength = Math.min(

                1,

                Math.abs(displacement) / colorScale
            );

            color.copy(deepColor);

            if (displacement >= 0) {

                color.lerp(

                    crestColor,

                    strength
                );
            }

            else {

                color.lerp(

                    troughColor,

                    strength
                );
            }

            colors.setXYZ(

                i,

                color.r,

                color.g,

                color.b
            );
        }

        positions.needsUpdate = true;
        colors.needsUpdate = true;

        mesh.geometry.computeVertexNormals();
    }

    // ========================================
    // 3. START TSUNAMI SIMULATION
    // ========================================

    function start(impactResult) {

        stop();

        const world = getWorld();

        const elevation = world.terrain.elevation(

            config.impactLocation.x,

            config.impactLocation.z
        );

        // Only generate a direct-impact tsunami
        // when the asteroid reaches the ocean.

        if (

            !impactResult?.reachedSurface ||

            elevation >= 0 ||

            !Number.isFinite(impactResult.impactEnergy) ||

            impactResult.impactEnergy <= 0
        ) {

            return false;
        }

        solver = createTsunamiSolver(

            structuredClone(config),

            world.terrain,

            impactResult
        );

        if (solver.getStats().initialWaveEnergy <= 0) {

            solver = null;

            return false;
        }

        // Hide the decorative ocean to prevent
        // two overlapping water surfaces.

        previousOceanVisibility =

            world.ocean.mesh.visible;

        world.ocean.mesh.visible = false;

        createWaterMesh();

        updateMesh();

        active = true;
        paused = false;

        accumulator = 0;

        // Position the camera above the impact.

        const x = config.impactLocation.x;
        const z = config.impactLocation.z;

        camera.position.set(

            x - 35,

            35,

            z + 45
        );

        controls.enabled = true;

        controls.target.set(x, 0, z);

        controls.update();

        return true;
    }

    // ========================================
    // 4. SIMULATION PLAYBACK
    // ========================================

    function update(realDt) {

        if (!active || paused || !solver) return;

        accumulator +=

            realDt * playbackSpeed;

        // Limit work per rendered frame to avoid
        // freezing slower computers.

        let steps = 0;

        while (

            accumulator >= solver.dt &&

            steps < 8
        ) {

            solver.step();

            accumulator -= solver.dt;

            steps++;
        }

        if (steps === 8) {

            accumulator = Math.min(

                accumulator,

                solver.dt * 8
            );
        }

        if (steps > 0) {

            updateMesh();
        }
    }

    // ========================================
    // 5. CAMERA MODES
    // ========================================

    function overheadView() {

        camera.position.set(

            0,

            Math.max(

                config.world.width,

                config.world.length

            ) * 1.2,

            0.01
        );

        controls.target.set(0, 0, 0);

        controls.update();
    }

    function impactView() {

        const x = config.impactLocation.x;
        const z = config.impactLocation.z;

        camera.position.set(

            x - 25,

            12,

            z + 25
        );

        controls.target.set(x, 0, z);

        controls.update();
    }

    // ========================================
    // 6. PLAYBACK SETTINGS
    // ========================================

    function togglePause() {

        paused = !paused;

        return paused;
    }

    function setSpeed(value) {

        playbackSpeed = Math.max(

            1,

            Math.min(600, value)
        );
    }

    function setExaggeration(value) {

        verticalExaggeration = Math.max(

            1,

            Math.min(100, value)
        );

        updateMesh();
    }

    // ========================================
    // 7. CLEAN UP SIMULATION
    // ========================================

    function stop() {

        if (mesh) {

            scene.remove(mesh);

            mesh.geometry.dispose();

            mesh.material.dispose();

            mesh = null;
        }

        if (active) {

            getWorld().ocean.mesh.visible =

                previousOceanVisibility;
        }

        solver = null;

        active = false;
        paused = false;

        accumulator = 0;
    }

    function getStatus() {

        return {

            active,

            paused,

            playbackSpeed,

            verticalExaggeration,

            stats: solver?.getStats() ?? null
        };
    }

    return {

        start,

        stop,

        update,

        togglePause,

        setSpeed,

        setExaggeration,

        overheadView,

        impactView,

        getStatus
    };
}
