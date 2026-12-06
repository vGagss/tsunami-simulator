import { settlementRadius, fitsRegion, separatedFrom } from './settlementSpacing.js';

// ============================================
// PROCEDURAL CITIES AND INLAND TOWNS
// Build 0.3
// ============================================

import * as THREE from 'three';
import {createHighways} from './highways.js';

import { seededRandom } from './terrain.js';

// Building dimensions are exaggerated visually.
// Actual physical dimensions are stored separately.

const BUILDING_WIDTH_SCALE = 15;
const BUILDING_HEIGHT_SCALE = 27;

export function createBuildings(config, terrain, plannedSettlements = null) {

    const group = new THREE.Group();

    const random = seededRandom(

        config.world.seed + 100
    );

    const settlements = [];
    // Separate visual footprints, not just physical building centers.
    const minimumBuildingGap = 0.65; // world km, visual clearance
    const buildingData = [];

    // Independent seeded naming does not change settlement placement.
    function settlementName(x, z, city) {
        const rng = seededRandom((config.world.seed ^ Math.imul(Math.round(x * 1000), 73856093) ^ Math.imul(Math.round(z * 1000), 19349663)) >>> 0);
        const prefixes = ['Ash','Oak','Maple','Cedar','Silver','West','East','North','South','Clear','Rose','Pine','Stone','Willow','Fair','Green','Raven','Birch','Elm','Fox','Brook','Red','White','Blue','Gold','Lake','Spring','Hawthorn','Alder','Briar','Mill','Wind'];
        const suffixes = city ? ['port','haven','bridge','borough','field','ford','chester','mont','view','ton','wick','mouth','gate','dale','crest','mere'] : ['wood','brook','ridge','vale','hill','bend','grove','stead','ford','field','wick','ton','dale','cross','hollow','meadow'];
        return prefixes[Math.floor(rng()*prefixes.length)] + suffixes[Math.floor(rng()*suffixes.length)];
    }

    // ========================================
    // SETTLEMENT GENERATION
    // ========================================

    function generateSettlement(name, x, z, city) {

        // Reserve the full irregular footprint plus a separation buffer.
        const radius = settlementRadius(city);
        // Keep every settlement within its owning region, including suburbs.
        if (!fitsRegion(x,z,radius,config.world.centerX??0,config.world.centerZ??0,config.world.width,config.world.length)) return;
        if (!separatedFrom(x,z,radius,settlements)) return;
        if (terrain.initialWaterDepth(x,z)>0) return;
        name = settlementName(x, z, city);
        // Fewer lots within the same reserved footprint increase spacing without expanding settlements.
        const count = city ? 225 : 49; // 15×15 city lots; 7×7 town lots.

        const spread = city ? 28 : 12;

        const columns = Math.ceil(
            Math.sqrt(count)
        );

        const settlement = {

            name,

            x,

            z,

            type: city ? 'City' : 'Town',

            population: 0,
            radius,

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

            // Uneven radial footprint and lower density at the outskirts.
            const dx=bx-x,dz=bz-z,theta=Math.atan2(dz,dx);
            const boundary=spread*.48*(1+.18*Math.sin(theta*3+x)+.13*Math.cos(theta*5+z));
            if(Math.hypot(dx,dz)>boundary || (Math.hypot(dx,dz)>boundary*.7 && random()<.25))continue;
            const elevation = terrain.elevation(
                bx,
                bz
            );

            if (elevation <= 0 || terrain.initialWaterDepth(bx,bz)>0) continue;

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

            // Reject lots that would leave insufficient space between rendered walls.
            if (settlement.buildings.some(b =>
                Math.abs(b.x-bx) < (b.width+width)*BUILDING_WIDTH_SCALE/2+minimumBuildingGap &&
                Math.abs(b.z-bz) < (b.depth+depth)*BUILDING_WIDTH_SCALE/2+minimumBuildingGap)) continue;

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
            radius,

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

    if (plannedSettlements) {
        for (const site of plannedSettlements) generateSettlement(site.name, site.x, site.z, site.city);
    } else {
    for (

        let i = 0;

        i < config.world.coastalCities;

        i++
    ) {

        const z =

            (config.world.centerZ??0) - config.world.length / 2 +

            (i + 1) *

            config.world.length /

            (config.world.coastalCities + 1);

        const x = terrain.coastline(z) + 9;

        if (Math.abs(x-(config.world.centerX??0)) > config.world.width/2-8) continue;
        generateSettlement(

            null,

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

        i < config.world.inlandTowns * 12 && settlements.filter(s=>s.type === "Town").length < config.world.inlandTowns;

        i++
    ) {

        const z =

            (config.world.centerZ??0) + (random() - 0.5) *

            config.world.length * 0.8;

        const x = Math.min(

            (config.world.centerX??0) + config.world.width / 2 - 10,

            terrain.coastline(z) +

            25 + random() * 110
        );

        if (Math.abs(x-(config.world.centerX??0)) > config.world.width/2-8) continue;
        generateSettlement(

            null,

            x,

            z,

            false
        );
    }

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

    // Procedural facade atlas: windows and masonry without external assets.
    const facade = document.createElement('canvas'); facade.width=128;facade.height=256;
    const ctx=facade.getContext('2d');ctx.fillStyle='#c5c5bd';ctx.fillRect(0,0,128,256);
    for(let y=8;y<256;y+=32)for(let x=8;x<128;x+=32){ctx.fillStyle='#e3e1d8';ctx.fillRect(x-2,y-2,24,24);ctx.fillStyle=((x+y)%3===0)?'#d9c28a':'#36566b';ctx.fillRect(x,y,20,20);ctx.fillStyle='#7897a5';ctx.fillRect(x+2,y+2,3,16);}
    const facadeTexture=new THREE.CanvasTexture(facade);facadeTexture.colorSpace=THREE.SRGBColorSpace;
    const material = new THREE.MeshStandardMaterial({
        map:facadeTexture,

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

        canvas.width = 1024;
        canvas.height = 256;

        const ctx = canvas.getContext('2d');

        ctx.fillStyle = 'rgba(5, 15, 25, 0.65)';

        ctx.fillRect(
            0, 0, 1024, 256
        );

        ctx.fillStyle = '#ffffff';

        ctx.font = 'bold 80px Arial';

        ctx.textAlign = 'center';

        ctx.fillText(

            settlement.name,

            512,

            100, 960
        );

        ctx.font = '52px Arial';

        ctx.fillStyle = '#b8d4e3';

        ctx.fillText(

            settlement.population.toLocaleString() +

            ' residents',

            512,

            190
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

        // Enlarged overhead map settlement labels.

sprite.scale.set(12, 3, 1);
        sprite.userData.settlementLabel = true;
        sprite.userData.isCity = settlement.type === 'City';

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

    // Highway ribbons, lane paint, guardrails and destination signs.
    group.add(createHighways(terrain,settlements,config));

    // Keep a permanent low rubble model for every destroyed structure.
    const rubble = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5), new THREE.MeshStandardMaterial({color:0x81776c, flatShading:true}), buildingData.length * 3);
    rubble.count = 0;
    rubble.frustumCulled = true;
    group.add(rubble);
    function destroyBuilding(b, i) {
        if (b.destroyed) return false;
        b.destroyed = true;
        b.damage = 1;
        const ground = terrain.renderElevation(b.x,b.z);
        const matrix = new THREE.Matrix4().makeScale(0,0,0);
        matrix.setPosition(b.x,ground,b.z);
        mesh.setMatrixAt(i,matrix);
        for (let k=0;k<3;k++) {
            dummy.position.set(b.x+(k-1)*b.width*BUILDING_WIDTH_SCALE*.28,ground+b.height*.35,b.z);
            dummy.rotation.set(.2*k,k*1.7,.3*k);
            dummy.scale.set(b.width*BUILDING_WIDTH_SCALE*.55,b.height*.7,b.depth*BUILDING_WIDTH_SCALE*.7);
            dummy.updateMatrix();
            rubble.setMatrixAt(rubble.count++,dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate=true;
        rubble.instanceMatrix.needsUpdate=true;
        rubble.boundingSphere=null;
        return true;
    }
    function applyCrater(impact) {
        let count=0;
        buildingData.forEach((b,i)=>{if(Math.hypot(b.x-impact.x,b.z-impact.z)*1000<=impact.craterRadius && destroyBuilding(b,i)) count++;});
        return count;
    }
    // Compare physical flood depth in meters against physical roof height.
    function applyFlood(sample) {
        let count=0;
        buildingData.forEach((b,i)=>{
            if(b.destroyed) return;
            const water=sample(b.x,b.z);
            if(water && water.maximumFloodDepth>=b.height*1000 && destroyBuilding(b,i)) count++;
        });
        return count;
    }

    return {

        group,

        mesh,

        settlements,

        buildingData,
        applyCrater,
        applyFlood,

        labels
    };
}
