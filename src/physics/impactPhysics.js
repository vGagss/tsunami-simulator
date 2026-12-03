
// ============================================
// UNIVERSAL ASTEROID IMPACT PHYSICS
// Development Build 0.8A
//
// Supports:
// - Ocean impacts
// - Coastal impacts
// - Inland impacts
// - Atmospheric disintegration
// - Approximate crater dimensions
// - Water overlap calculations
// - Tsunami energy allocation
//
// Scientific calculations use SI units.
// World coordinates use kilometers.
// ============================================

export function calculateImpact(
    config,
    terrain,
    impactResult
) {

    // ========================================
    // 1. IMPACT PARAMETERS
    // ========================================

    const x = config.impactLocation.x;
    const z = config.impactLocation.z;

    const gravity = config.planet.gravity;

    const diameter = config.asteroid.diameter;

    const density = config.asteroid.density;

    const targetDensity = 2700;

    const elevation = Math.max(terrain.elevation(x,z), terrain.waterLevel?.(x,z) ?? -Infinity);

    const energy = Math.max(
        0,
        Number(impactResult?.impactEnergy) || 0
    );

    const reachedSurface =
        Boolean(impactResult?.reachedSurface);

    // ========================================
    // 2. ATMOSPHERIC DISINTEGRATION
    // ========================================

    if (!reachedSurface || energy <= 0) {

        return {

            type: 'Atmospheric disintegration',

            reachedSurface: false,

            impactEnergy: 0,

            craterDiameter: 0,
            craterRadius: 0,
            craterDepth: 0,

            disturbanceRadius: 0,

            waterFraction: 0,
            landFraction: 0,

            waveEnergy: 0,

            generatesTsunami: false,

            x,
            z,
            elevation
        };
    }

    // ========================================
    // 3. ASTEROID MASS AND VELOCITY
    // ========================================

    // Original spherical asteroid mass.

    const originalMass =
        density *
        (Math.PI / 6) *
        diameter ** 3;

    // Use remaining mass when available.

    const mass = Math.max(
        0.001,
        impactResult.finalMass ??
        impactResult.remainingMass ??
        originalMass
    );

    // Calculate velocity from kinetic energy.
    //
    // E = 1/2 mv²
    // v = sqrt(2E/m)

    const velocity = Math.sqrt(
        2 * energy / mass
    );

    const remainingDiameter = Math.cbrt(
        6 * mass / (Math.PI * density)
    );

    const angle =
        config.asteroid.entryAngle *
        Math.PI / 180;

    // ========================================
    // 4. APPROXIMATE CRATER SCALING
    // ========================================

    // Gravity-regime educational approximation.
    // Not a validated impact hydrocode.

    const craterDiameter =

        1.161 *

        (density / targetDensity) ** (1 / 3) *

        remainingDiameter ** 0.78 *

        velocity ** 0.44 *

        gravity ** (-0.22) *

        Math.max(
            0.01,
            Math.sin(angle)
        ) ** (1 / 3);

    const craterRadius =
        craterDiameter / 2;

    // Simplified crater depth approximation.

    const craterDepth =
        craterDiameter * 0.20;

    // ========================================
    // 5. WATER DISTURBANCE REGION
    // ========================================

    // The disturbance region extends beyond
    // the estimated crater itself.
    //
    // This multiplier is an educational
    // modeling assumption.

    const disturbanceRadius = Math.max(

        craterRadius * 2,

        remainingDiameter / 2
    );

    const radiusKm =
        disturbanceRadius / 1000;

    // ========================================
    // 6. SAMPLE LAND AND WATER OVERLAP
    // ========================================

    const samples = 8192;

    const goldenAngle =
        Math.PI * (3 - Math.sqrt(5));

    let waterSamples = 0;
    let landSamples = 0;

    let totalWaterDepth = 0;

    let waterCenterX = 0;
    let waterCenterZ = 0;

    // Uniform-area sampling of a circular
    // impact disturbance region.

    for (let i = 0; i < samples; i++) {

        const radius = radiusKm *
            Math.sqrt((i + 0.5) / samples);

        const theta = i * goldenAngle;

        const sampleX =
            x + Math.cos(theta) * radius;

        const sampleZ =
            z + Math.sin(theta) * radius;

        const ground = terrain.elevation(
            sampleX,
            sampleZ
        );

        const waterDepth = terrain.initialWaterDepth(sampleX, sampleZ);
        if (waterDepth > 0) {

            waterSamples++;

            totalWaterDepth += waterDepth;

            waterCenterX += sampleX;
            waterCenterZ += sampleZ;

        } else {

            landSamples++;
        }
    }

    const waterFraction =
        waterSamples / samples;

    const landFraction =
        landSamples / samples;

    const averageWaterDepth =
        waterSamples > 0
            ? totalWaterDepth / waterSamples
            : 0;

    // ========================================
    // 7. CLASSIFY THE IMPACT
    // ========================================

    let type;

    if (waterFraction === 0) {

        type = 'Inland impact';

    } else if (landFraction === 0) {

        type = terrain.freshwater?.(x,z)?.wet ? 'Lake impact' : 'Ocean impact';

    } else {

        type = terrain.freshwater?.(x,z)?.wet || terrain.freshwater?.(waterCenterX/waterSamples,waterCenterZ/waterSamples)?.wet ? 'Lakeshore impact' : 'Coastal impact';
    }

    // ========================================
    // 8. ENERGY TRANSFER INTO WATER
    // ========================================

    const efficiency = Math.max(
        0,
        Math.min(
            1,
            config.ocean.waveEnergyEfficiency
        )
    );

    // Approximate water coupling based on
    // the fraction of the affected region
    // overlapping the ocean.

    const waveEnergy =
        energy *
        efficiency *
        waterFraction;

    // Remaining energy includes all other
    // processes, not just crater excavation.

    const otherEnergy =
        energy - waveEnergy;

    // ========================================
    // 9. RETURN SCIENTIFIC RESULTS
    // ========================================

    return {

        type,

        reachedSurface: true,

        x,
        z,
        elevation,

        impactEnergy: energy,
        initialEnergy: impactResult.initialEnergy,

        mass,
        velocity,
        remainingDiameter,

        craterDiameter,
        craterRadius,
        craterDepth,

        disturbanceRadius,

        waterFraction,
        landFraction,

        averageWaterDepth,

        waveSourceX:
            waterSamples > 0
                ? waterCenterX / waterSamples
                : x,

        waveSourceZ:
            waterSamples > 0
                ? waterCenterZ / waterSamples
                : z,

        waveEnergy,
        otherEnergy,

        generatesTsunami:
            waterSamples > 0 &&
            waveEnergy > 0
    };
}
