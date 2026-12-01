
// Default scientific configuration.
// All physical calculations will use SI units.

export const defaultConfig = {

    world: {
    seed: 42,
    width: 400,               // kilometers
    length: 400,              // kilometers
    landCoverage: 0.5,
    mountainHeight: 3000,     // meters
    terrainRoughness: 1,
    coastlineIrregularity: 1,
    coastalCities: 3,
    inlandTowns: 8
},

impactLocation: {
    x: -100,                  // kilometers
    z: 0,                     // kilometers
    distanceFromCoast: 100000 // meters
},
    planet: {
        gravity: 9.81,               // m/s²
        radius: 6371000,             // meters
        atmosphereDensity: 1.225,    // kg/m³
        scaleHeight: 8500,           // meters
        entryAltitude: 100000,       // meters
        atmosphereEnabled: true
    },

    asteroid: {
        diameter: 100,               // meters
        velocity: 20000,             // m/s
        entryAngle: 45,              // degrees
        density: 3000,               // kg/m³
        dragCoefficient: 1.0,
        heatTransferCoefficient: 0.1,
        ablationEnergy: 6000000,     // J/kg
        materialStrength: 1000000,   // pascals
        ablationEnabled: true,
        fragmentationEnabled: true
    },

    ocean: {
        depth: 4000,                 // meters
        density: 1025,               // kg/m³
        temperature: 15,             // Celsius
        waveEnergyEfficiency: 0.01
    },

    terrain: {
        distanceToCoast: 100000,     // meters
        coastalElevation: 10,        // meters
        shelfDepth: 200,             // meters
        beachSlope: 5                // degrees
    },

    population: {
        totalPopulation: 150000,
        evacuationRate: 0.75
    },

    simulation: {
        timeMultiplier: 1,
        soundEnabled: true,
        masterVolume: 0.8,
        graphicsQuality: 'high'
    }
};

// Create an independent, editable configuration.

export const config = structuredClone(defaultConfig);

// Restore all variables to their default values.

export function resetConfig() {
    Object.assign(config, structuredClone(defaultConfig));
}
