
// ============================================
// PROCEDURAL CITIES AND INLAND TOWNS
// Build 0.3
// ============================================

import * as THREE from 'three';

import { seededRandom } from './terrain.js';

// Building dimensions are exaggerated visually.
// Actual physical dimensions are stored separately.

const BUILDING_WIDTH_SCALE = 3;
const BUILDING_HEIGHT_SCALE = 5;

export function createBuildings(config, terrain) {

    const group = new THREE.Group();

    const random = seededRandom(

        config.world.seed + 100
    );

    const settlements = [];
    const buildingData = [];

    const cityNames = [

        'Harbor City',

        'Bayview',

        'Southport'
    ];

    const townNames = [

        'Pine Valley',

        'Highland',

        'Westbrook',

        'Riverdale',

        'Oakridge',

        'Greenfield',

        'Maplewood',

        'Stonehaven'
    ];

    // ========================================
    // SETTLEMENT GENERATION
    // ========================================

    function generateSettlement(name, x, z, city) {

        const count = city ? 1600 : 400;

        const spread = city ? 14 : 6;

        const columns = Math.ceil(
            Math.sqrt(count)
        );

        const settlement = {

            name,

            x,

            z,

            type: city ? 'City' : 'Town',

            population: 0,

            buildings: []
        };

        for (let i = 0; i < count; i++) {

            const column = i % columns;

            const row = Math.floor(i / columns);

            // Leave space for city blocks and roads.

            if (
                column % 8 === 0 ||
                row % 8 === 0
            ) {
                continue;
            }

            const bx = x +

                (column / columns - 0.5) *

                spread +

                (random() - 0.5) * 0.08;

            const bz = z +

                (row / columns - 0.5) *

                spread +

                (random() - 0.5) * 0.08;

            const elevation = terrain.elevation(
                bx,
                bz
            );

            if (elevation <= 0) continue;

            const distanceFromCenter = Math.hypot(

                bx - x,

                bz - z
            );

            const downtown = Math.max(

                0,

                1 - distanceFromCenter /
                (spread / 2)
            );

            // Actual building dimensions in km.

            const width =

                0.025 + random() * 0.055;

            const depth =

                0.025 + random() * 0.055;

            const height = city

                ? 0.015 +

                  random() * 0.06 +

                  downtown * random() * 0.22

                : 0.008 + random() * 0.025;

            const building = {

                x: bx,

                z: bz,

                elevation,

                width,

                depth,

                height,

                settlement: name,

                construction: city

                    ? 'Concrete'

                    : 'Residential',

                population: 0,

                damage: 0
            };

            buildingData.push(building);

            settlement.buildings.push(building);
        }

        settlements.push(settlement);
    }

    // ========================================
    // COASTAL CITIES
    // ========================================

    for (

        let i = 0;

        i < config.world.coastalCities;

        i++
    ) {

        const z =

            -config.world.length / 2 +

            (i + 1) *

            config.world.length /

            (config.world.coastalCities + 1);

        const x = terrain.coastline(z) + 9;

        generateSettlement(

            cityNames[i] ||
            `Coastal City ${i + 1}`,

            x,

            z,

            true
        );
    }

    // ========================================
    // INLAND TOWNS
    // ========================================

    for (

        let i = 0;

        i < config.world.inlandTowns;

        i++
    ) {

        const z =

            (random() - 0.5) *

            config.world.length * 0.8;

        const x = Math.min(

            config.world.width / 2 - 10,

            terrain.coastline(z) +

            25 + random() * 110
        );

        generateSettlement(

            townNames[i] ||
            `Inland Town ${i + 1}`,

            x,

            z,

            false
        );
    }

    // ========================================
    // POPULATION DISTRIBUTION
    // ========================================

    const population = Math.max(

        0,

        Math.round(
            config.population.totalPopulation
        )
    );

    const total = buildingData.length;

    const residents = total

        ? Math.floor(population / total)

        : 0;

    const remainder = total

        ? population % total

        : 0;

    buildingData.forEach((building, i) => {

        building.population =

            residents +

            (i < remainder ? 1 : 0);
    });

    settlements.forEach(settlement => {

        settlement.population =

            settlement.buildings.reduce(

                (sum, building) =>

                    sum + building.population,

                0
            );
    });

    // ========================================
    // INSTANCED BUILDING RENDERING
    // ========================================

    const geometry = new THREE.BoxGeometry(
        1, 1, 1
    );

    const material = new THREE.MeshStandardMaterial({

        color: 0xffffff,

        roughness: 0.7,

        metalness: 0.05
    });

    const mesh = new THREE.InstancedMesh(

        geometry,

        material,

        buildingData.length
    );

    const dummy = new THREE.Object3D();

    const palette = [

        0xc7c9ca,

        0xb5c5d1,

        0x929da6,

        0xd5d0c5,

        0xa4aeb8,

        0xe1ded5,

        0x9bafbd
    ];

    buildingData.forEach((building, i) => {

        const visualHeight =

            building.height *

            BUILDING_HEIGHT_SCALE;

        dummy.position.set(

            building.x,

            terrain.renderElevation(

                building.x,

                building.z

            ) + visualHeight / 2,

            building.z
        );

        dummy.scale.set(

            building.width *

            BUILDING_WIDTH_SCALE,

            visualHeight,

            building.depth *

            BUILDING_WIDTH_SCALE
        );

        dummy.updateMatrix();

        mesh.setMatrixAt(
            i,
            dummy.matrix
        );

        const color = new THREE.Color(

            palette[

                Math.floor(
                    random() * palette.length
                )
            ]
        );

        mesh.setColorAt(i, color);
    });

    mesh.instanceMatrix.needsUpdate = true;

    if (mesh.instanceColor) {

        mesh.instanceColor.needsUpdate = true;
    }

    group.add(mesh);

    // ========================================
    // CITY LABELS
    // ========================================

    function createLabel(settlement) {

        const canvas = document.createElement(
            'canvas'
        );

        canvas.width = 512;
        canvas.height = 128;

        const ctx = canvas.getContext('2d');

        ctx.fillStyle = 'rgba(5, 15, 25, 0.8)';

        ctx.fillRect(
            0, 0, 512, 128
        );

        ctx.fillStyle = '#ffffff';

        ctx.font = 'bold 40px Arial';

        ctx.textAlign = 'center';

        ctx.fillText(

            settlement.name,

            256,

            52
        );

        ctx.font = '26px Arial';

        ctx.fillStyle = '#b8d4e3';

        ctx.fillText(

            settlement.population.toLocaleString() +

            ' residents',

            256,

            96
        );

        const texture = new THREE.CanvasTexture(
            canvas
        );

        texture.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.SpriteMaterial({

            map: texture,

            transparent: true,

            depthTest: false
        });

        const sprite = new THREE.Sprite(
            material
        );

        sprite.position.set(

            settlement.x,

            terrain.renderElevation(

                settlement.x,

                settlement.z

            ) + 2,

            settlement.z
        );

        sprite.scale.set(
            10, 2.5, 1
        );

        sprite.renderOrder = 200;

        group.add(sprite);

        return sprite;
    }

    const labels = settlements.map(
        createLabel
    );

    // ========================================
    // ROADS BETWEEN SETTLEMENTS
    // ========================================

    for (let i = 1; i < settlements.length; i++) {

        const a = settlements[i - 1];

        const b = settlements[i];

        const points = [];

        for (let j = 0; j <= 200; j++) {

            const t = j / 200;

            const z = THREE.MathUtils.lerp(

                a.z,

                b.z,

                t
            );

            let x = THREE.MathUtils.lerp(

                a.x,

                b.x,

                t
            );

            // Keep roads inland.

            x = Math.max(

                x,

                terrain.coastline(z) + 2
            );

            const y = terrain.renderElevation(
                x,
                z
            );

            points.push(

                new THREE.Vector3(

                    x,

                    y + 0.035,

                    z
                )
            );
        }

        const roadGeometry =

            new THREE.BufferGeometry()
                .setFromPoints(points);

        const roadMaterial =

            new THREE.LineBasicMaterial({

                color: 0xaaa79d
            });

        group.add(

            new THREE.Line(

                roadGeometry,

                roadMaterial
            )
        );
    }

    return {

        group,

        mesh,

        settlements,

        buildingData,

        labels
    };
}
