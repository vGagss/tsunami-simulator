
// ============================================
// ATMOSPHERIC ENTRY PHYSICS
// Build 0.4
//
// All scientific calculations use SI units:
// meters, kilograms, seconds and joules.
// ============================================

// Calculate the volume of a spherical asteroid.

export function calculateVolume(diameter) {

    const radius = diameter / 2;

    return (4 / 3) * Math.PI * radius ** 3;
}

// Calculate asteroid mass from its density.

export function calculateMass(diameter, density) {

    return calculateVolume(diameter) * density;
}

// Calculate kinetic energy in joules.

export function kineticEnergy(mass, velocity) {

    return 0.5 * mass * velocity ** 2;
}

// Calculate atmospheric density at an altitude.

export function atmosphericDensity(
    altitude,
    surfaceDensity,
    scaleHeight
) {

    return surfaceDensity *
        Math.exp(-Math.max(0, altitude) / scaleHeight);
}

// Calculate gravity at an altitude.

export function gravityAtAltitude(
    gravity,
    radius,
    altitude
) {

    return gravity *
        (radius / (radius + altitude)) ** 2;
}

// Calculate the asteroid's cross-sectional area.

export function crossSection(mass, density) {

    const radius = Math.cbrt(
        (3 * mass) / (4 * Math.PI * density)
    );

    return Math.PI * radius ** 2;
}

// ============================================
// NUMERICAL ATMOSPHERIC ENTRY SIMULATION
// ============================================

export function simulateAtmosphericEntry(config) {

    const asteroid = config.asteroid;
    const planet = config.planet;

    const initialMass = calculateMass(
        asteroid.diameter,
        asteroid.density
    );

    const initialEnergy = kineticEnergy(
        initialMass,
        asteroid.velocity
    );

    // Convert the entry angle to radians.
    // Zero degrees is horizontal.
    // Ninety degrees is vertical.

    const angle =
        asteroid.entryAngle * Math.PI / 180;

    let vx = asteroid.velocity * Math.cos(angle);
    let vy = -asteroid.velocity * Math.sin(angle);

    let altitude = planet.entryAltitude;
    let horizontalDistance = 0;

    let mass = initialMass;
    let time = 0;

    let peakTemperatureProxy = 0;
    let peakDynamicPressure = 0;

    let fragmented = false;
    let fragmentationAltitude = null;

    let burnedUp = false;
    let burnupAltitude = null;

    let reachedSurface = false;

    const history = [];

    // Stop extremely long simulations.

    const maxTime = 1800;
    const maxSteps = 300000;

    // Record the initial state.

    history.push({
        time: 0,
        altitude,
        horizontalDistance,
        velocity: asteroid.velocity,
        mass,
        energy: initialEnergy,
        atmosphericDensity: 0,
        dynamicPressure: 0
    });

    let nextSample = 0.1;

    for (
        let step = 0;
        step < maxSteps && time < maxTime;
        step++
    ) {

        const speed = Math.hypot(vx, vy);

        const rho = planet.atmosphereEnabled
            ? atmosphericDensity(
                altitude,
                planet.atmosphereDensity,
                planet.scaleHeight
            )
            : 0;

        const gravity = gravityAtAltitude(
            planet.gravity,
            planet.radius,
            altitude
        );

        let area = crossSection(
            mass,
            asteroid.density
        );

        // Dynamic pressure in pascals.

        const dynamicPressure =
            0.5 * rho * speed ** 2;

        peakDynamicPressure = Math.max(
            peakDynamicPressure,
            dynamicPressure
        );

        // Simplified fragmentation threshold.
        // Fragmentation increases effective area.

        if (
            asteroid.fragmentationEnabled &&
            !fragmented &&
            dynamicPressure > asteroid.materialStrength
        ) {

            fragmented = true;
            fragmentationAltitude = altitude;
        }

        if (fragmented) {
            area *= 4;
        }

        // Atmospheric drag force.

        const dragForce =
            0.5 *
            asteroid.dragCoefficient *
            rho *
            area *
            speed ** 2;

        const dragAcceleration =
            dragForce / mass;

        // Ablation power transferred to the asteroid.

        const heatingPower =
            0.5 *
            asteroid.heatTransferCoefficient *
            rho *
            area *
            speed ** 3;

        peakTemperatureProxy = Math.max(
            peakTemperatureProxy,
            heatingPower
        );

        // Mass loss rate in kilograms per second.

        const massLossRate =
            asteroid.ablationEnabled
                ? heatingPower / asteroid.ablationEnergy
                : 0;

        // Adaptive time step reduces numerical instability
        // when drag or mass loss becomes very large.

        const dragStep =
            0.05 * Math.max(speed, 1) /
            Math.max(dragAcceleration, 0.000001);

        const massStep =
            0.05 * mass /
            Math.max(massLossRate, 0.000001);

        let dt = Math.min(
            0.05,
            dragStep,
            massStep,
            maxTime - time
        );

        // Numerical termination threshold.

        if (
            mass <= initialMass * 0.000001 ||
            dt < 0.0000001
        ) {

            burnedUp =
                mass <= initialMass * 0.000001;

            if (burnedUp) {
                burnupAltitude = altitude;
                mass = 0;
            }

            break;
        }

        // Acceleration components.

        const ax = speed > 0
            ? -dragAcceleration * vx / speed
            : 0;

        const ay = speed > 0
            ? -dragAcceleration * vy / speed - gravity
            : -gravity;

        // Shorten the final step if the asteroid
        // is about to cross the surface.

        if (vy < 0 && altitude + vy * dt < 0) {

            dt = altitude / -vy;
        }

        // Integrate velocity and position.

        vx += ax * dt;
        vy += ay * dt;

        horizontalDistance += vx * dt;
        altitude += vy * dt;

        mass = Math.max(
            0,
            mass - massLossRate * dt
        );

        time += dt;

        const currentSpeed = Math.hypot(vx, vy);

        if (mass <= initialMass * 0.000001) {

            burnedUp = true;
            burnupAltitude = Math.max(0, altitude);
            mass = 0;
        }

        if (altitude <= 0 && !burnedUp) {

            altitude = 0;
            reachedSurface = true;
        }

        // Store trajectory samples for future animation
        // and scientific graphs.

        if (
            time >= nextSample ||
            burnedUp ||
            reachedSurface
        ) {

            history.push({

                time,
                altitude: Math.max(0, altitude),
                horizontalDistance,
                velocity: currentSpeed,
                mass,

                energy: kineticEnergy(
                    mass,
                    currentSpeed
                ),

                atmosphericDensity: rho,
                dynamicPressure
            });

            nextSample = time + 0.1;
        }

        if (burnedUp || reachedSurface) {
            break;
        }
    }

    const finalVelocity = Math.hypot(vx, vy);

    const impactEnergy = reachedSurface
        ? kineticEnergy(mass, finalVelocity)
        : 0;

    const finalEnergy = kineticEnergy(
        mass,
        finalVelocity
    );

    return {

        initialMass,
        initialEnergy,

        finalMass: mass,
        finalVelocity,
        finalEnergy,

        massLost: initialMass - mass,

        massLostPercent:
            (1 - mass / initialMass) * 100,

        impactEnergy,

        impactEnergyMegatons:
            impactEnergy / 4.184e15,

        peakDynamicPressure,

        peakHeatingPower: peakTemperatureProxy,

        fragmented,
        fragmentationAltitude,

        burnedUp,
        burnupAltitude,

        reachedSurface,

        incomplete:
            !burnedUp && !reachedSurface,

        duration: time,

        horizontalDistance,

        history
    };
}
