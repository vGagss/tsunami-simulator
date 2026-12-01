
// ============================================
// PROCEDURAL TERRAIN GENERATOR
// Build 0.3
// ============================================

import * as THREE from 'three';

// Visual elevation exaggeration.
// Scientific elevations remain unchanged.

export const VERTICAL_SCALE = 3;

// Deterministic random number generator.

export function seededRandom(seed) {

    let state = seed >>> 0;

    return function () {

        state = (
            Math.imul(1664525, state) + 1013904223
        ) >>> 0;

        return state / 4294967296;
    };
}

// Smooth interpolation.

function smoothstep(min, max, value) {

    const t = THREE.MathUtils.clamp(
        (value - min) / (max - min),
        0,
        1
    );

    return t * t * (3 - 2 * t);
}

export function createTerrain(config) {

    const settings = config.world;

    const width = settings.width;
    const length = settings.length;

    const random = seededRandom(settings.seed);

    const phase1 = random() * Math.PI * 2;
    const phase2 = random() * Math.PI * 2;
    const phase3 = random() * Math.PI * 2;

    // ========================================
    // COASTLINE GENERATION
    // ========================================

    const coastCenter =
        width * (0.5 - settings.landCoverage);

    const irregularity =
        settings.coastlineIrregularity;

    function coastline(z) {

        return coastCenter + irregularity * (

            Math.sin(z * 0.035 + phase1) * 15 +

            Math.sin(z * 0.075 + phase2) * 7 +

            Math.cos(z * 0.015 + phase3) * 12 +

            Math.sin(z * 0.15 + phase1) * 2

        );
    }

    // ========================================
    // LAYERED PROCEDURAL NOISE
    // ========================================

    function noise(x, z) {

        let value = 0;
        let amplitude = 1;
        let frequency = 0.025;
        let totalAmplitude = 0;

        for (let i = 0; i < 6; i++) {

            value += (

                Math.sin(
                    x * frequency + phase1 + i
                ) *

                Math.cos(
                    z * frequency + phase2 + i
                )

            ) * amplitude;

            totalAmplitude += amplitude;

            amplitude *= 0.5;
            frequency *= 2.1;
        }

        return value / totalAmplitude;
    }

    // ========================================
    // SCIENTIFIC TERRAIN ELEVATION
    // Returned in actual meters.
    // ========================================

    function elevation(x, z) {

        const inland = x - coastline(z);

        // Underwater terrain.

        if (inland < 0) {

            const offshore = Math.abs(inland);

            // Gradually deepening continental shelf.

            if (offshore < 30) {

                return -config.terrain.shelfDepth *
                    (offshore / 30);
            }

            // Continental slope.

            const depthBlend = smoothstep(
                30,
                90,
                offshore
            );

            return -THREE.MathUtils.lerp(

                config.terrain.shelfDepth,

                config.ocean.depth,

                depthBlend
            );
        }

        // Low-lying coastal plains.

        const coastalPlain = inland * 5;

        // Rolling hills.

        const hills = (
            noise(x, z) + 1
        ) * 160;

        // Mountain ranges.

        const mountainBlend = smoothstep(
            18,
            100,
            inland
        );

        const ridge = 1 - Math.abs(
            noise(x * 0.65, z * 0.65)
        );

        const mountains =

            Math.pow(ridge, 4) *

            settings.mountainHeight *

            mountainBlend;

        // Smaller terrain details.

        const detail =

            noise(x * 4, z * 4) *

            90;

        const landBlend = smoothstep(
            0,
            12,
            inland
        );

        const height =

            coastalPlain +

            landBlend *

            settings.terrainRoughness *

            (hills + mountains + detail);

        return THREE.MathUtils.clamp(
            height,
            0,
            settings.mountainHeight
        );
    }

    // Convert scientific elevation into
    // visually exaggerated rendering coordinates.

    function renderElevation(x, z) {

        const height = elevation(x, z);

        if (height < 0) {
            return height / 1000;
        }

        return height / 1000 * VERTICAL_SCALE;
    }

    // ========================================
    // DISTANCE TO NEAREST COASTLINE
    // ========================================

    function distanceToCoast(x, z) {

        let nearest = Infinity;

        for (
            let sampleZ = -length / 2;
            sampleZ <= length / 2;
            sampleZ += 0.25
        ) {

            const sampleX = coastline(sampleZ);

            const distance = Math.hypot(
                x - sampleX,
                z - sampleZ
            );

            nearest = Math.min(
                nearest,
                distance
            );
        }

        return nearest * 1000;
    }

    // ========================================
    // HIGH-RESOLUTION TERRAIN MESH
    // ========================================

    const geometry = new THREE.PlaneGeometry(
        width,
        length,
        400,
        400
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    const colors = [];

    const sand = new THREE.Color(0xd8c79a);
    const grass = new THREE.Color(0x718b43);
    const forest = new THREE.Color(0x345b32);
    const rock = new THREE.Color(0x777970);
    const snow = new THREE.Color(0xe1e6e8);

    for (let i = 0; i < positions.count; i++) {

        const x = positions.getX(i);
        const z = positions.getZ(i);

        const height = elevation(x, z);

        const inland = x - coastline(z);

        positions.setY(
            i,
            renderElevation(x, z)
        );

        const color = new THREE.Color();

        if (height < 0) {

            color.set(0x214e58);
        }

        else if (inland < 1.5) {

            color.copy(sand);
        }

        else if (height < 300) {

            color.copy(grass).lerp(

                forest,

                smoothstep(
                    0,
                    300,
                    height
                )
            );
        }

        else if (height < 1600) {

            color.copy(forest).lerp(

                rock,

                smoothstep(
                    700,
                    1600,
                    height
                )
            );
        }

        else {

            color.copy(rock).lerp(

                snow,

                smoothstep(
                    1900,
                    2900,
                    height
                )
            );
        }

        // Procedural surface color variation.

        const variation =
            0.9 + noise(x * 8, z * 8) * 0.2;

        color.multiplyScalar(variation);

        colors.push(
            color.r,
            color.g,
            color.b
        );
    }

    geometry.setAttribute(

        'color',

        new THREE.Float32BufferAttribute(
            colors,
            3
        )
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({

        vertexColors: true,

        roughness: 1,

        metalness: 0

    });

    const mesh = new THREE.Mesh(
        geometry,
        material
    );

    mesh.receiveShadow = true;

    return {

        mesh,

        elevation,

        renderElevation,

        coastline,

        distanceToCoast,

        // Share coastline parameters with water shader.

        coastParameters: {

            center: coastCenter,

            irregularity,

            phase1,

            phase2,

            phase3
        }
    };
}
