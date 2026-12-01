
// ============================================
// WORLD MANAGER
// Build 0.3
// ============================================

import * as THREE from 'three';

import { createTerrain } from './terrain.js';

import { createOcean } from './ocean.js';

import { createBuildings } from './buildings.js';

export function createWorld(config) {

    const group = new THREE.Group();

    const terrain = createTerrain(config);

    // Ocean receives terrain information so both
    // systems use the exact same coastline.

    const ocean = createOcean(
        config,
        terrain
    );

    const buildings = createBuildings(
        config,
        terrain
    );

    group.add(terrain.mesh);

    group.add(ocean.mesh);

    group.add(buildings.group);

    // Release GPU resources during regeneration.

    function dispose() {

        const geometries = new Set();

        const materials = new Set();

        const textures = new Set();

        group.traverse(object => {

            if (object.geometry) {

                geometries.add(
                    object.geometry
                );
            }

            if (object.material) {

                const list = Array.isArray(
                    object.material
                )

                    ? object.material

                    : [object.material];

                list.forEach(material => {

                    materials.add(material);

                    if (material.map) {

                        textures.add(
                            material.map
                        );
                    }
                });
            }

            if (object.isInstancedMesh) {

                object.dispose();
            }
        });

        geometries.forEach(

            geometry => geometry.dispose()
        );

        materials.forEach(

            material => material.dispose()
        );

        textures.forEach(

            texture => texture.dispose()
        );
    }

    return {

        group,

        terrain,

        ocean,

        buildings,

        dispose
    };
}
