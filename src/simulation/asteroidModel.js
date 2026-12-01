
// ============================================
// SHARED PROCEDURAL ASTEROID MODEL
// Build 0.6A
//
// Used by both the customization preview
// and the atmospheric entry simulation.
// ============================================

import * as THREE from 'three';

// Seeded random number generator.
// The same seed produces the same asteroid.

function createRandom(seed) {

    let value = seed >>> 0;

    return function () {

        value = (
            Math.imul(1664525, value) + 1013904223
        ) >>> 0;

        return value / 4294967296;
    };
}

// Determine the asteroid's visual composition.

export function getComposition(asteroid) {

    if (asteroid.composition) {

        return asteroid.composition;
    }

    if (asteroid.density >= 6000) {

        return 'metallic';
    }

    if (asteroid.density <= 1500) {

        return 'icy';
    }

    return 'rocky';
}

// ============================================
// GENERATE PROCEDURAL GEOMETRY
// ============================================

export function createAsteroidGeometry(seed = 12345) {

    const random = createRandom(seed);

    const offsets = Array.from(
        { length: 12 },
        () => random() * Math.PI * 2
    );

    const geometry = new THREE.IcosahedronGeometry(
        1, 16
    );

    const positions = geometry.attributes.position;

    const colors = [];

    for (let i = 0; i < positions.count; i++) {

        const x = positions.getX(i);
        const y = positions.getY(i);
        const z = positions.getZ(i);

        // Large irregular features.

        const largeNoise =

            Math.sin(x * 3 + offsets[0]) *
            Math.cos(y * 4 + offsets[1]) *
            Math.sin(z * 3 + offsets[2]);

        // Medium-sized rocky features.

        const mediumNoise =

            Math.sin(x * 9 + offsets[3]) *
            Math.cos(z * 8 + offsets[4]);

        // Small surface details.

        const smallNoise =

            Math.sin(y * 21 + offsets[5]) *
            Math.cos(x * 19 + offsets[6]);

        const distortion =

            1 +

            largeNoise * 0.19 +

            mediumNoise * 0.07 +

            smallNoise * 0.025;

        positions.setXYZ(

            i,

            x * distortion,

            y * distortion * 0.87,

            z * distortion * 1.08
        );

        // Grayscale vertex shading.
        // Material color is applied separately.

        const shade = THREE.MathUtils.clamp(

            0.65 +

            mediumNoise * 0.15 +

            smallNoise * 0.08,

            0.25,

            1
        );

        colors.push(shade, shade, shade);
    }

    geometry.setAttribute(

        'color',

        new THREE.Float32BufferAttribute(
            colors, 3
        )
    );

    geometry.computeVertexNormals();

    geometry.computeBoundingSphere();

    // Normalize the maximum radius.

    geometry.scale(

        1 / geometry.boundingSphere.radius,

        1 / geometry.boundingSphere.radius,

        1 / geometry.boundingSphere.radius
    );

    geometry.computeBoundingSphere();

    return geometry;
}

// ============================================
// GENERATE MATERIAL
// ============================================

export function createAsteroidMaterial(asteroid) {

    const composition = getComposition(asteroid);

    const properties = {

        rocky: {

            color: 0x99816b,

            roughness: 0.95,

            metalness: 0.05
        },

        metallic: {

            color: 0xb7bdc7,

            roughness: 0.3,

            metalness: 0.85
        },

        icy: {

            color: 0xb8e4f5,

            roughness: 0.2,

            metalness: 0.1
        },

        custom: {

            color: 0x8c9299,

            roughness: 0.65,

            metalness: 0.25
        }
    };

    return new THREE.MeshStandardMaterial({

        ...(
            properties[composition] ||
            properties.rocky
        ),

        vertexColors: true,

        flatShading: true,

        emissive: 0xff4400,

        emissiveIntensity: 0
    });
}

// ============================================
// CREATE COMPLETE ASTEROID MESH
// ============================================

export function createAsteroidModel(asteroid) {

    const geometry = createAsteroidGeometry(

        asteroid.shapeSeed ?? 12345
    );

    const material = createAsteroidMaterial(

        asteroid
    );

    return new THREE.Mesh(

        geometry,

        material
    );
}
