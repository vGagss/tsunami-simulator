
// ============================================
// NONLINEAR SHALLOW-WATER TSUNAMI SOLVER
// Development Build 0.7
//
// Finite-volume water flow with:
// - Wetting and drying
// - Hydrostatic reconstruction
// - Rusanov numerical flux
// - Adaptive CFL time step
// - Coastal inundation measurements
//
// All physical calculations use SI units.
// ============================================

export function createTsunamiSolver(
    config,
    terrain,
    impactResult
) {

    // ========================================
    // 1. NUMERICAL GRID
    // ========================================

    const nx = config.world.solverCells ?? 401;
    const nz = nx;
    const count = nx * nz;

    const width = config.world.width * 1000;
    const length = config.world.length * 1000;

    const centerX=(config.world.centerX??0)*1000, centerZ=(config.world.centerZ??0)*1000;
    const dx = width / nx;
    const dz = length / nz;

    const cellArea = dx * dz;

    const gravity = config.planet.gravity;
    const density = config.ocean.density;

    const dryTolerance = 0.001;
    const floodThreshold = 0.1;

    // Bed elevation and conserved quantities.

    const bed = new Float64Array(count);

    const H = new Float64Array(count);
    const HU = new Float64Array(count);
    const HV = new Float64Array(count);

    // Time derivatives.

    const dH = new Float64Array(count);
    const dHU = new Float64Array(count);
    const dHV = new Float64Array(count);

    // Rendering and measurement arrays.

    const surface = new Float64Array(count);
    const initialSurface = new Float64Array(count);
    const depth = new Float64Array(count);

    const wet = new Uint8Array(count);
    const land = new Uint8Array(count);

    const maximumHeight = new Float64Array(count);
    const maximumFloodDepth = new Float64Array(count);
    const inlandDistance = new Float64Array(count);

    const damping = new Float64Array(count);

    const impactX = config.impactLocation.x * 1000;
    const impactZ = config.impactLocation.z * 1000;

    let time = 0;
    let dt = 1;

    let maximumDepth = 0;
    let maximumSpeed = 0;
    let peakHeight = 0;
    let maximumDistance = 0;

    let floodedArea = 0;
    let currentFloodedArea = 0;
    let peakFloodDepth = 0;
    let maximumRunup = 0;
    let maximumInlandDistance = 0;

    function index(x, z) {
        return z * nx + x;
    }

    function worldX(x) {
        return centerX - width / 2 + (x + 0.5) * dx;
    }

    function worldZ(z) {
        return centerZ - length / 2 + (z + 0.5) * dz;
    }

    // ========================================
    // 2. INITIAL TERRAIN AND STILL WATER
    // ========================================

    for (let z = 0; z < nz; z++) {

        for (let x = 0; x < nx; x++) {

            const i = index(x, z);

            const wx = worldX(x) / 1000;
            const wz = worldZ(z) / 1000;

            bed[i] = terrain.elevation(wx, wz);

            // Preserve pre-excavation ocean water volume. Dry crater cells
            // receive water only through flux from neighboring wet cells.
            depth[i] = terrain.initialWaterDepth(wx, wz);

            H[i] = depth[i];
            initialSurface[i] = terrain.waterLevel?.(wx,wz) ?? (bed[i]+depth[i]);

            land[i] = depth[i] <= dryTolerance ? 1 : 0;

            wet[i] = H[i] > dryTolerance ? 1 : 0;

            maximumDepth = Math.max(
                maximumDepth,
                depth[i]
            );

            // Approximate inland distance measured
            // horizontally from the local coastline.

            inlandDistance[i] = Math.max(
                0,
                (wx - terrain.coastline(wz)) * 1000
            );

            // Boundary damping reduces reflections
            // from the artificial world edges.

            const edge = Math.min(
                x,
                z,
                nx - 1 - x,
                nz - 1 - z
            );

            damping[i] = edge < 15
                ? 0.005 * (1 - edge / 15) ** 2
                : 0;
        }
    }

    maximumSpeed = Math.sqrt(
        gravity * maximumDepth
    );

    // ========================================
    // 3. IMPACT ENERGY AND SOURCE PROFILE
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
        terrain.initialWaterDepth(
            impactX / 1000,
            impactZ / 1000
        )
    );

    // Use the calculated impact disturbance radius.
// Maintain a minimum size for numerical resolution.

const sourceRadius = Math.max(

    dx * 3,

    dz * 3,

    config.impactSource?.radius ??
        config.asteroid.diameter * 5,

    impactDepth * 0.5
);

    const shape = new Float64Array(count);

    let shapeSum = 0;
    let weightSum = 0;

    // Localized radial disturbance.
    // No initial displacement is assigned
    // directly to dry land.

    for (let z = 0; z < nz; z++) {

        for (let x = 0; x < nx; x++) {

            const i = index(x, z);

            if (land[i]) continue;

            const r = Math.hypot(
                worldX(x) - impactX,
                worldZ(z) - impactZ
            );

            const q = r / sourceRadius;

            if (q > 4) continue;

            const weight = Math.exp(
                -(q ** 2) / 2
            );

            shape[i] =
                (1 - q ** 2 / 2) * weight;

            shapeSum += shape[i];
            weightSum += weight;
        }
    }

    // Balance positive displacement against depth-weighted troughs.
    // Shallow cells cannot suppress the entire disturbance.
    let positive = 0, negative = 0;
    for (let i = 0; i < count; i++) {
        if (shape[i] < 0) shape[i] *= depth[i] / Math.max(1, maximumDepth);
        if (shape[i] > 0) positive += shape[i];
        else negative -= shape[i];
    }
    // A very narrow coastal source may have no sampled positive lobe.
    if (positive === 0 && requestedWaveEnergy > 0) {
        for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
            const i = index(x,z);
            if (land[i]) continue;
            const q = Math.hypot(worldX(x)-impactX,worldZ(z)-impactZ)/sourceRadius;
            if (q < 2) { shape[i] = Math.exp(-(q*q)/2); positive += shape[i]; }
        }
    }
    if (negative > 0) {
        for (let i = 0; i < count; i++) if (shape[i] < 0) shape[i] *= positive / negative;
    }
    let shapeEnergy = 0;
    for (let i = 0; i < count; i++) shapeEnergy += 0.5*density*gravity*shape[i]**2*cellArea;
    const requestedAmplitude = shapeEnergy > 0 ? Math.sqrt(requestedWaveEnergy/shapeEnergy) : 0;
    const amplitude = requestedAmplitude;

    // Rebalance the clipped trough volume without amplifying it.
    let added = 0, removed = 0;
    for (let i = 0; i < count; i++) {
        const d = Math.max(-0.9*depth[i], shape[i]*amplitude);
        if (d > 0) added += d; else removed -= d;
    }
    const crestScale = added > 0 ? Math.min(1, removed / added) : 0;
    let initialWaveEnergy = 0;

    for (let i = 0; i < count; i++) {

        const displacement = shape[i] > 0 ? shape[i]*amplitude*crestScale : Math.max(-0.9 * depth[i], shape[i]*amplitude);

        H[i] = Math.max(
            0,
            depth[i] + displacement
        );

        initialWaveEnergy +=
            0.5 *
            density *
            gravity *
            displacement ** 2 *
            cellArea;
    }

    // ========================================
    // 4. ADAPTIVE NUMERICAL TIME STEP
    // ========================================

    function calculateTimeStep() {

        let maxX = 0;
        let maxZ = 0;

        for (let i = 0; i < count; i++) {

            if (H[i] <= dryTolerance) continue;

            const u = HU[i] / H[i];
            const v = HV[i] / H[i];

            const c = Math.sqrt(
                gravity * H[i]
            );

            maxX = Math.max(
                maxX,
                Math.abs(u) + c
            );

            maxZ = Math.max(
                maxZ,
                Math.abs(v) + c
            );
        }

        const rate =
            maxX / dx + maxZ / dz;

        return Math.min(
            5,
            0.35 / Math.max(rate, 1e-8)
        );
    }

    // ========================================
    // 5. HYDROSTATIC RECONSTRUCTION
    // ========================================

    function processFace(a, b, axis) {

        const hA = H[a];
        const hB = H[b];

        if (
            hA <= dryTolerance &&
            hB <= dryTolerance
        ) return;

        const uA = hA > dryTolerance
            ? HU[a] / hA : 0;

        const vA = hA > dryTolerance
            ? HV[a] / hA : 0;

        const uB = hB > dryTolerance
            ? HU[b] / hB : 0;

        const vB = hB > dryTolerance
            ? HV[b] / hB : 0;

        const faceBed = Math.max(
            bed[a],
            bed[b]
        );

        // Reconstruct the water depth above
        // the higher side of the terrain step.

        const left = Math.max(
            0,
            hA + bed[a] - faceBed
        );

        const right = Math.max(
            0,
            hB + bed[b] - faceBed
        );

        const leftU = left * uA;
        const leftV = left * vA;

        const rightU = right * uB;
        const rightV = right * vB;

        const normalA = axis === 0 ? uA : vA;
        const normalB = axis === 0 ? uB : vB;

        const speed = Math.max(
            Math.abs(normalA) +
                Math.sqrt(gravity * left),

            Math.abs(normalB) +
                Math.sqrt(gravity * right)
        );

        // Rusanov flux for water mass.

        const fluxH = 0.5 * (
            left * normalA +
            right * normalB -
            speed * (right - left)
        );

        const pressureA =
            0.5 * gravity * left ** 2;

        const pressureB =
            0.5 * gravity * right ** 2;

        const fluxU = 0.5 * (
            leftU * normalA +
            rightU * normalB +
            (axis === 0
                ? pressureA + pressureB
                : 0) -
            speed * (rightU - leftU)
        );

        const fluxV = 0.5 * (
            leftV * normalA +
            rightV * normalB +
            (axis === 1
                ? pressureA + pressureB
                : 0) -
            speed * (rightV - leftV)
        );

        // Bed-slope pressure correction.
        // Helps preserve stationary water
        // over uneven terrain.

        const correctionA =
            0.5 * gravity *
            (hA ** 2 - left ** 2);

        const correctionB =
            0.5 * gravity *
            (hB ** 2 - right ** 2);

        const spacing = axis === 0 ? dx : dz;

        dH[a] -= fluxH / spacing;
        dH[b] += fluxH / spacing;

        dHU[a] -= (
            fluxU +
            (axis === 0 ? correctionA : 0)
        ) / spacing;

        dHU[b] += (
            fluxU +
            (axis === 0 ? correctionB : 0)
        ) / spacing;

        dHV[a] -= (
            fluxV +
            (axis === 1 ? correctionA : 0)
        ) / spacing;

        dHV[b] += (
            fluxV +
            (axis === 1 ? correctionB : 0)
        ) / spacing;
    }

    // ========================================
    // 6. REFLECTING OUTER BOUNDARIES
    // ========================================

    function applyBoundaryPressure() {

        for (let z = 0; z < nz; z++) {

            const left = index(0, z);
            const right = index(nx - 1, z);

            dHU[left] +=
                0.5 * gravity * H[left] ** 2 / dx;

            dHU[right] -=
                0.5 * gravity * H[right] ** 2 / dx;
        }

        for (let x = 0; x < nx; x++) {

            const top = index(x, 0);
            const bottom = index(x, nz - 1);

            dHV[top] +=
                0.5 * gravity * H[top] ** 2 / dz;

            dHV[bottom] -=
                0.5 * gravity * H[bottom] ** 2 / dz;
        }
    }

    // ========================================
    // 7. SCIENTIFIC MEASUREMENTS
    // ========================================

    function recordMeasurements() {

        currentFloodedArea = 0;

        for (let z = 0; z < nz; z++) {

            for (let x = 0; x < nx; x++) {

                const i = index(x, z);

                wet[i] =
                    H[i] > dryTolerance ? 1 : 0;

                surface[i] = bed[i] + H[i];

                if (!wet[i]) continue;

                const rise = land[i] ? H[i] : surface[i] - initialSurface[i];

                maximumHeight[i] = Math.max(
                    maximumHeight[i],
                    rise
                );

                peakHeight = Math.max(
                    peakHeight,
                    rise
                );

                if (
                    !land[i] &&
                    Math.abs(rise) >= 0.1
                ) {

                    maximumDistance = Math.max(
                        maximumDistance,
                        Math.hypot(
                            worldX(x) - impactX,
                            worldZ(z) - impactZ
                        )
                    );
                }

                // Measure inundation only on
                // terrain originally above sea level.

                if (
                    land[i] &&
                    H[i] >= floodThreshold
                ) {

                    currentFloodedArea += cellArea;

                    if (
                        maximumFloodDepth[i] <
                        floodThreshold
                    ) {

                        floodedArea += cellArea;
                    }

                    maximumFloodDepth[i] = Math.max(
                        maximumFloodDepth[i],
                        H[i]
                    );

                    peakFloodDepth = Math.max(
                        peakFloodDepth,
                        H[i]
                    );

                    maximumRunup = Math.max(
                        maximumRunup,
                        bed[i]
                    );

                    maximumInlandDistance = Math.max(
                        maximumInlandDistance,
                        inlandDistance[i]
                    );
                }
            }
        }
    }

    // ========================================
    // 8. ADVANCE WATER SIMULATION
    // ========================================

    function step() {

        dt = calculateTimeStep();

        dH.fill(0);
        dHU.fill(0);
        dHV.fill(0);

        // Calculate flux between neighboring cells.

        for (let z = 0; z < nz; z++) {

            for (let x = 0; x < nx; x++) {

                const i = index(x, z);

                if (x < nx - 1) {

                    processFace(i, i + 1, 0);
                }

                if (z < nz - 1) {

                    processFace(i, i + nx, 1);
                }
            }
        }

        applyBoundaryPressure();

        // Update the conserved quantities.

        for (let i = 0; i < count; i++) {

            H[i] = Math.max(
                0,
                H[i] + dt * dH[i]
            );

            HU[i] += dt * dHU[i];
            HV[i] += dt * dHV[i];

            if (H[i] <= dryTolerance) {

                HU[i] = 0;
                HV[i] = 0;

                continue;
            }

            // Simplified bottom friction.
            // Greater resistance over land.

            const friction = land[i]
                ? 0.015
                : 0.0002;

            const attenuation = Math.exp(
                -(friction + damping[i]) * dt
            );

            HU[i] *= attenuation;
            HV[i] *= attenuation;

            // Relax boundary cells toward
            // their original still-water depth.

            if (damping[i] > 0) {

                H[i] = depth[i] +
                    (H[i] - depth[i]) *
                    Math.exp(-damping[i] * dt);
            }
        }

        time += dt;

        recordMeasurements();

        return dt;
    }

    // ========================================
    // 9. INTERPOLATED WATER SAMPLING
    // ========================================

    function sampleArray(array, x, z) {

        const gx = Math.max(
            0,
            Math.min(
                nx - 1,
                (x - centerX + width / 2) / dx - 0.5
            )
        );

        const gz = Math.max(
            0,
            Math.min(
                nz - 1,
                (z - centerZ + length / 2) / dz - 0.5
            )
        );

        const x0 = Math.floor(gx);
        const z0 = Math.floor(gz);

        const x1 = Math.min(nx - 1, x0 + 1);
        const z1 = Math.min(nz - 1, z0 + 1);

        const tx = gx - x0;
        const tz = gz - z0;

        const a = array[index(x0, z0)];
        const b = array[index(x1, z0)];
        const c = array[index(x0, z1)];
        const d = array[index(x1, z1)];

        return (
            a * (1 - tx) * (1 - tz) +
            b * tx * (1 - tz) +
            c * (1 - tx) * tz +
            d * tx * tz
        );
    }

    function sampleWater(x, z) {

        return {
            depth: sampleArray(H, x, z),
            surface: sampleArray(surface, x, z),
            maximumFloodDepth: sampleArray(
                maximumFloodDepth,
                x,
                z
            )
        };
    }

    // ========================================
    // 10. LIVE STATISTICS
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
                initialWaveEnergy < requestedWaveEnergy * 0.999,

            floodedArea,
            currentFloodedArea,
            peakFloodDepth,
            maximumRunup,
            maximumInlandDistance,

            dt,
            dx,
            dz,
            gridCells: count
        };
    }

    recordMeasurements();

    dt = calculateTimeStep();

    return {
        nx,
        nz,
        width,
        length,
        centerX, centerZ,
        dx,
        dz,

        get dt() {
            return dt;
        },

        bed,
        H,
        HU,
        HV,
        depth,
        surface,
        wet,
        land,
        maximumHeight,
        maximumFloodDepth,

        sampleWater,
        step,
        getStats
    };
}
