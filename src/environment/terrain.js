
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
    const centerX=settings.centerX??0, centerZ=settings.centerZ??0;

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

    const craters = [];

    function baseElevation(x, z) {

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

    // Seeded inland lake basins and connected tributary channels. Each basin
    // has a fixed initial water level; excavation never creates water.
    // Sparse seeded basins: 180 km cells instead of 80 km cells.
    // Keep each basin and its channel inside its cell, with a dry buffer.
    const basins = new Map();
    const spacing = 180;
    function basin(ix, iz) {
        const key = `${ix},${iz}`;
        if (basins.has(key)) return basins.get(key);
        const rng = seededRandom((settings.seed ^ Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663)) >>> 0);
        const x = (ix + 0.5 + (rng()-.5)*.42)*spacing;
        const z = (iz + 0.5 + (rng()-.5)*.42)*spacing;
        const level = baseElevation(x,z)-35;
        const b = x-coastline(z)>65 && level>40 ? {
            x,z,level,rx:5+rng()*11,rz:4+rng()*9,depth:25+rng()*65,
            angle:rng()*Math.PI*2, phase:rng()*Math.PI*2,
            river:rng()<.55, direction:rng()*Math.PI*2,
            length:17+rng()*20, width:1.2+rng()*1.8, bend:1+rng()*4
        } : null;
        basins.set(key,b); return b;
    }
    function freshwater(x,z) {
        const b=basin(Math.floor(x/spacing),Math.floor(z/spacing));
        if(!b) return null;
        const dx=x-b.x,dz=z-b.z;
        if(Math.abs(dx)>50 || Math.abs(dz)>50) return null;
        const u=dx*Math.cos(b.angle)+dz*Math.sin(b.angle);
        const v=-dx*Math.sin(b.angle)+dz*Math.cos(b.angle);
        const theta=Math.atan2(v/b.rz,u/b.rx);
        const irregular=1+.19*Math.sin(3*theta+b.phase)+.12*Math.cos(5*theta-b.phase)+.06*Math.sin(9*theta+b.phase);
        const q=Math.hypot(u/b.rx,v/b.rz)/irregular;
        // Rotate and curve each optional channel independently.
        const along=dx*Math.cos(b.direction)+dz*Math.sin(b.direction);
        const across=-dx*Math.sin(b.direction)+dz*Math.cos(b.direction);
        const channel=b.river && along>=0 && along<b.length+4
            ? Math.max(Math.abs(across-b.bend*(Math.sin(along*.18)+.35*Math.sin(along*.43)))/b.width, Math.max(0,(along-b.length+3)/3)) : Infinity;
        const shape=Math.min(q,channel);
        if(shape>=1.25) return null;
        const blend=1-smoothstep(1,1.25,shape);
        const floor=b.level-b.depth*Math.max(0,1-shape*shape)+Math.max(0,shape-1)*120;
        return {bed:THREE.MathUtils.lerp(baseElevation(x,z),floor,blend),level:b.level,wet:shape<1};
    }
    function originalElevation(x,z) { return freshwater(x,z)?.bed ?? baseElevation(x,z); }
    function initialWaterDepth(x,z) {
        const f=freshwater(x,z);
        return f?.wet ? Math.max(0,f.level-f.bed) : Math.max(0,-baseElevation(x,z));
    }
    function waterLevel(x,z) { return initialWaterDepth(x,z)>0 ? originalElevation(x,z)+initialWaterDepth(x,z) : null; }

    // Persistent crater deformation in physical meters.
    function craterInfluence(x,z) {
        let influence=0;
        for(const c of craters) { const q=Math.hypot(x-c.x,z-c.z)/c.radius; influence=Math.max(influence,Math.max(0,Math.min(1,(1-q)*5))); }
        return influence;
    }
    function elevation(x, z) {
        let height = originalElevation(x, z);
        for (const c of craters) {
            const q = Math.hypot(x - c.x, z - c.z) / c.radius;
            if (q < 1) height -= c.depth * (1 - q*q) ** 2;
            else if (q < 1.25) height += c.depth * 0.08 * Math.sin(Math.PI * (q - 1) / 0.25) ** 2;
        }
        return height;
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
            let sampleZ = z - length / 2;
            sampleZ <= z + length / 2;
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
        800,
        800
    );

    geometry.rotateX(-Math.PI / 2);
    geometry.translate(centerX,0,centerZ);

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

        if (height >= 0 && inland < 3) color.lerp(sand, 1-smoothstep(0.5,3,inland));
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

    // Update the existing terrain mesh and scientific elevation together.
    function applyCrater(impact) {
        const c = { x: impact.x, z: impact.z,
            radius: impact.craterRadius / 1000, depth: impact.craterDepth };
        if (!(c.radius > 0 && c.depth > 0)) return;
        craters.push(c);
        const colors = geometry.attributes.color;
        const exposed = new THREE.Color(0x80664d);
        // Only visit grid vertices inside the crater's bounding rectangle.
        const n=800, dx=width/n, dz=length/n;
        const x0=centerX-width/2, z0=centerZ-length/2, r=c.radius*1.25;
        const loX=Math.max(0,Math.floor((c.x-r-x0)/dx)), hiX=Math.min(n,Math.ceil((c.x+r-x0)/dx));
        const loZ=Math.max(0,Math.floor((c.z-r-z0)/dz)), hiZ=Math.min(n,Math.ceil((c.z+r-z0)/dz));
        if(loX>hiX||loZ>hiZ)return;
        for(let row=loZ;row<=hiZ;row++)for(let col=loX;col<=hiX;col++){
            const i=row*(n+1)+col;
            const x=positions.getX(i),z=positions.getZ(i);
            const q=Math.hypot(x-c.x,z-c.z)/c.radius;
            if(q>1.25)continue;
            positions.setY(i,renderElevation(x,z));
            if(q<1){const a=craterInfluence(x,z);colors.setXYZ(i,THREE.MathUtils.lerp(colors.getX(i),exposed.r,a),THREE.MathUtils.lerp(colors.getY(i),exposed.g,a),THREE.MathUtils.lerp(colors.getZ(i),exposed.b,a));}
        }
        // Recalculate local normals, including one neighboring row for continuity.
        const normals=geometry.attributes.normal;
        for(let row=Math.max(0,loZ-1);row<=Math.min(n,hiZ+1);row++)for(let col=Math.max(0,loX-1);col<=Math.min(n,hiX+1);col++){
            const i=row*(n+1)+col, l=row*(n+1)+Math.max(0,col-1), rr=row*(n+1)+Math.min(n,col+1), u=Math.max(0,row-1)*(n+1)+col,d=Math.min(n,row+1)*(n+1)+col;
            const nx=-(positions.getY(rr)-positions.getY(l))/Math.max(dx,positions.getX(rr)-positions.getX(l));
            const nz=-(positions.getY(d)-positions.getY(u))/Math.max(dz,positions.getZ(d)-positions.getZ(u));
            const len=Math.hypot(nx,1,nz);normals.setXYZ(i,nx/len,1/len,nz/len);
        }
        positions.needsUpdate=true;colors.needsUpdate=true;normals.needsUpdate=true;
        geometry.computeBoundingBox();geometry.computeBoundingSphere();
    }

    return {

        mesh,
        applyCrater,
        craterInfluence,

        elevation,
        originalElevation,
        // Only the original ocean supplies still water; excavation creates no water.
        initialWaterDepth,
        waterLevel,
        freshwater,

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
