
// ============================================
// WORLD MANAGER
// Build 0.3
// ============================================

import * as THREE from 'three';
import {createFreshwater} from './freshwater.js';

import {createLivingWorld} from './livingWorld.js';
import { createChunkStreaming } from './chunkStreaming.js';

import { createTerrain } from './terrain.js';

import { createOcean } from './ocean.js';

import { createBuildings } from './buildings.js';

export function createWorld(config) {

    // Enforce the original map before creating any world geometry.
    Object.assign(config.world, {width:400, length:400, centerX:0, centerZ:0});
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
    const freshwater = createFreshwater(terrain,config.world.centerX??0,config.world.centerZ??0,config.world.width,config.world.length,400);
    group.add(freshwater);

    group.add(buildings.group);
    const living=createLivingWorld(config,terrain,config.world.centerX??0,config.world.centerZ??0,config.world.width,buildings.settlements);
    group.add(living.group);

    const streaming = createChunkStreaming(config, terrain, ocean);
    group.add(streaming.group);

    // Release GPU resources during regeneration.

    function dispose() {

        streaming.dispose();
        group.remove(streaming.group);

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
        freshwater,

        buildings,

        streaming,
        living,

        dispose
    };
}
