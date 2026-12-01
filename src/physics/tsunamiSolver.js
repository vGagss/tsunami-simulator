
// ============================================
// NUMERICAL TSUNAMI PHYSICS SOLVER
// Build 0.6B
//
// Linearized shallow-water equations.
// All scientific calculations use SI units.
// ============================================

export function createTsunamiSolver(
    config,
    terrain,
    impactResult
) {

    // ========================================
    // 1. SIMULATION GRID
    // ========================================

    const nx = 201;
    const nz = 201;

    const count = nx * nz;

    const width = config.world.width * 1000;
    const length = config.world.length * 1000;

    const dx = width / (nx - 1);
    const dz = length / (nz - 1);

    const cellArea = dx * dz;

    const gravity = config.planet.gravity;
    const density = config.ocean.density;

    // Seabed depth and surface displacement.

    const depth = new Float64Array(count);
    const surface = new Float64Array(count);
    const nextSurface = new Float64Array(count);

    // Horizontal water velocities at cell faces.

    const velocityX = new Float64Array(count);
    const velocityZ = new Float64Array(count);

    const maximumHeight = new Float64Array(count);

    const wet = new Uint8Array(count);

    const damping = new Float64Array(count);

    let maximumDepth = 0;
    let time = 0;
    let peakHeight = 0;
    let maximumDistance = 0;

    const impactX = config.impactLocation.x * 1000;
    const impactZ = config.impactLocation.z * 1000;

    function index(x, z) {

        return z * nx + x;
    }

    function worldX(x) {

        return -width / 2 + x * dx;
    }

    function worldZ(z) {

        return -length / 2 + z * dz;
    }

    // ========================================
    // 2. SAMPLE PROCEDURAL BATHYMETRY
    // ========================================

    for (let z = 0; z < nz; z++) {

        for (let x = 0; x < nx; x++) {

            const i = index(x, z);

            const elevation = terrain.elevation(

                worldX(x) / 1000,

                worldZ(z) / 1000
            );

            depth[i] = Math.max(0, -elevation);

            wet[i] = depth[i] > 1 ? 1 : 0;

            maximumDepth = Math.max(

                maximumDepth,

                depth[i]
            );

            // Absorbing boundary approximation.
            // Reduces artificial reflections at map edges.

            const edge = Math.min(

                x,

                z,

                nx - 1 - x,

                nz - 1 - z
            );

            damping[i] = edge < 12

                ? 0.02 * (1 - edge / 12) ** 2

                : 0;
        }
    }

    // ========================================
    // 3. NUMERICAL STABILITY
    // ========================================

    const maximumSpeed = Math.sqrt(

        gravity * maximumDepth
    );

    // Courant-Friedrichs-Lewy stability limit.

    const dt = Math.min(

        5,

        0.4 / (

            Math.max(maximumSpeed, 1) *

            Math.sqrt(

                1 / dx ** 2 +

                1 / dz ** 2
            )
        )
    );

    // ========================================
    // 4. IMPACT ENERGY
    // ========================================

    const impactEnergy = Math.max(

        0,

        impactResult.impactEnergy
    );

    const efficiency = Math.max(

        0,

        Math.min(

            1,

            config.ocean.waveEnergyEfficiency
        )
    );

    const requestedWaveEnergy =

        impactEnergy * efficiency;

    const impactDepth = Math.max(

        0,

        -terrain.elevation(

            impactX / 1000,

            impactZ / 1000
        )
    );

    // Approximate source width.
    // This is an educational source model,
    // not a validated impact crater equation.

    const sourceRadius = Math.max(

        dx * 2,

        dz * 2,

        config.asteroid.diameter * 5,

        impactDepth * 0.5
    );

    // ========================================
    // 5. INITIAL WATER DISTURBANCE
    // ========================================

    let shapeSum = 0;
    let wetCount = 0;

    for (let z = 0; z < nz; z++) {

        for (let x = 0; x < nx; x++) {

            const i = index(x, z);

            if (!wet[i]) continue;

            const r = Math.hypot(

                worldX(x) - impactX,

                worldZ(z) - impactZ
            );

            const q = r / sourceRadius;

            // Central displacement surrounded
            // by an opposite-sign disturbance.

            surface[i] =

                (1 - q ** 2 / 2) *

                Math.exp(-(q ** 2) / 2);

            shapeSum += surface[i];

            wetCount++;
        }
    }

    // Remove net water-volume change.

    const mean = wetCount > 0

        ? shapeSum / wetCount

        : 0;

    let shapeEnergy = 0;

    for (let i = 0; i < count; i++) {

        if (!wet[i]) continue;

        surface[i] -= mean;

        shapeEnergy +=

            0.5 *

            density *

            gravity *

            surface[i] ** 2 *

            cellArea;
    }

    // Scale the disturbance to its energy budget.

    const requestedAmplitude = shapeEnergy > 0

        ? Math.sqrt(

            requestedWaveEnergy / shapeEnergy
        )

        : 0;

    let amplitude = requestedAmplitude;

    // Limit the initial displacement to 10%
    // of local water depth for the linear model.

    for (let i = 0; i < count; i++) {

        if (!wet[i]) continue;

        const magnitude = Math.abs(surface[i]);

        if (magnitude > 1e-8) {

            amplitude = Math.min(

                amplitude,

                depth[i] * 0.1 / magnitude
            );
        }
    }

    let initialWaveEnergy = 0;

    for (let i = 0; i < count; i++) {

        surface[i] *= amplitude;

        maximumHeight[i] = Math.max(

            0,

            surface[i]
        );

        peakHeight = Math.max(

            peakHeight,

            surface[i]
        );

        initialWaveEnergy +=

            0.5 *

            density *

            gravity *

            surface[i] ** 2 *

            cellArea;
    }

    // ========================================
    // 6. UPDATE WATER VELOCITY
    // ========================================

    function updateVelocity() {

        for (let z = 0; z < nz; z++) {

            for (let x = 0; x < nx; x++) {

                const i = index(x, z);

                if (

                    x < nx - 1 &&

                    wet[i] &&

                    wet[index(x + 1, z)]
                ) {

                    velocityX[i] -=

                        gravity * dt *

                        (

                            surface[index(x + 1, z)] -

                            surface[i]

                        ) / dx;

                    velocityX[i] *=

                        Math.exp(-damping[i] * dt);
                }

                else {

                    velocityX[i] = 0;
                }

                if (

                    z < nz - 1 &&

                    wet[i] &&

                    wet[index(x, z + 1)]
                ) {

                    velocityZ[i] -=

                        gravity * dt *

                        (

                            surface[index(x, z + 1)] -

                            surface[i]

                        ) / dz;

                    velocityZ[i] *=

                        Math.exp(-damping[i] * dt);
                }

                else {

                    velocityZ[i] = 0;
                }
            }
        }
    }

    // ========================================
    // 7. CALCULATE WATER FLUX
    // ========================================

    function fluxX(x, z) {

        if (x < 0 || x >= nx - 1) {

            return 0;
        }

        const i = index(x, z);
        const j = index(x + 1, z);

        if (!wet[i] || !wet[j]) return 0;

        const faceDepth =

            (depth[i] + depth[j]) / 2;

        return faceDepth * velocityX[i];
    }

    function fluxZ(x, z) {

        if (z < 0 || z >= nz - 1) {

            return 0;
        }

        const i = index(x, z);
        const j = index(x, z + 1);

        if (!wet[i] || !wet[j]) return 0;

        const faceDepth =

            (depth[i] + depth[j]) / 2;

        return faceDepth * velocityZ[i];
    }

    // ========================================
    // 8. UPDATE WATER SURFACE
    // ========================================

    function updateSurface() {

        for (let z = 0; z < nz; z++) {

            for (let x = 0; x < nx; x++) {

                const i = index(x, z);

                if (!wet[i]) {

                    nextSurface[i] = 0;

                    continue;
                }

                const divergence =

                    (

                        fluxX(x, z) -

                        fluxX(x - 1, z)

                    ) / dx +

                    (

                        fluxZ(x, z) -

                        fluxZ(x, z - 1)

                    ) / dz;

                nextSurface[i] =

                    (

                        surface[i] -

                        dt * divergence

                    ) *

                    Math.exp(-damping[i] * dt);
            }
        }

        surface.set(nextSurface);
    }

    // ========================================
    // 9. RECORD SCIENTIFIC MEASUREMENTS
    // ========================================

    function recordMeasurements() {

        for (let z = 0; z < nz; z++) {

            for (let x = 0; x < nx; x++) {

                const i = index(x, z);

                if (!wet[i]) continue;

                maximumHeight[i] = Math.max(

                    maximumHeight[i],

                    surface[i]
                );

                peakHeight = Math.max(

                    peakHeight,

                    surface[i]
                );

                // Detect measurable disturbances.
                // Threshold: 10 centimeters.

                if (Math.abs(surface[i]) >= 0.1) {

                    const distance = Math.hypot(

                        worldX(x) - impactX,

                        worldZ(z) - impactZ
                    );

                    maximumDistance = Math.max(

                        maximumDistance,

                        distance
                    );
                }
            }
        }
    }

    // ========================================
    // 10. ADVANCE THE NUMERICAL SOLVER
    // ========================================

    function step() {

        updateVelocity();

        updateSurface();

        time += dt;

        recordMeasurements();
    }

    // ========================================
    // 11. RETURN LIVE STATISTICS
    // ========================================

    function getStats() {

        return {

            time,

            peakHeight,

            maximumDistance,

            maximumSpeed,

            impactDepth,

            sourceRadius,

            impactEnergy,

            efficiency,

            requestedWaveEnergy,

            initialWaveEnergy,

            requestedAmplitude,

            amplitude,

            energyLimited:

                amplitude < requestedAmplitude,

            dt,

            dx,

            dz,

            gridCells: count
        };
    }

    return {

        nx,

        nz,

        width,

        length,

        dx,

        dz,

        dt,

        depth,

        surface,

        wet,

        maximumHeight,

        step,

        getStats
    };
}
