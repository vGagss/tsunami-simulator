import { settlementRadius, fitsRegion, separatedFrom } from './settlementSpacing.js';
import {summarizeDamage, combineDamage} from '../simulation/damageDashboard.js';
// Build 0.8E.2: deterministic visual terrain streaming beyond the physics domain.
import * as THREE from 'three';
import {createFreshwater} from './freshwater.js';
import {createBuildings} from './buildings.js';
import {seededRandom} from './terrain.js';
import {createLivingWorld} from './livingWorld.js';

export function createChunkStreaming(config, terrain, ocean) {
    const group = new THREE.Group();
    const chunks = new Map();
    // Limit additional streamed regions, not the permanent central map.
    const MAX_STREAMED_CHUNKS = 32;
    const width = config.world.width, length = config.world.length;
    const sx = width / 4, sz = length / 4;
    const ox = (config.world.centerX ?? 0)-width/2, oz = (config.world.centerZ ?? 0)-length/2;
    const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:1});
    const color = new THREE.Color();
    let domain = null;
    const impacts=[];
    // World-lifetime ledger: one entry per absolute chunk key, never per frame.
    const ledger=new Map();
    let activeImpact=null, activeSample=null;
    const placementTerrain={...terrain,elevation:terrain.originalElevation??terrain.elevation};
    function capture(key,g){
        const {urban,living}=g.userData;
        if(activeImpact){
            if(activeSample)urban?.applyFlood(activeSample);
            living?.damage(activeImpact,activeSample);
        }
        const old=ledger.get(key);
        const summary=activeImpact?summarizeDamage(urban,living,activeImpact,activeSample,config.population.evacuationRate):old?.summary;
        ledger.set(key,{summary,buildings:(urban?.buildingData??[]).map(b=>({damage:b.damage||0,destroyed:!!b.destroyed})),living:(living?.records??[]).map(r=>({state:r.state,x:r.x,z:r.z}))});
    }
    function restore(key,g){
        const saved=ledger.get(key);if(!saved)return;
        const {urban,living}=g.userData;
        const destroyed=new Set();
        urban?.buildingData.forEach((b,i)=>{const old=saved.buildings[i];if(!old)return;b.damage=Math.max(b.damage||0,old.damage);if(old.destroyed)destroyed.add(`${b.x},${b.z}`);});
        urban?.applyFlood((x,z)=>destroyed.has(`${x},${z}`)?{maximumFloodDepth:Infinity}:null);
        living?.records.forEach((r,i)=>{const old=saved.living[i];if(!old||old.state==='unharmed')return;r.state=old.state;r.x=old.x;r.z=old.z;});
        // Rebuild rubble and refresh instance transforms without new exposure.
        living?.damage({x:Infinity,z:Infinity,craterRadius:0});
        living?.update(performance.now()/1000);
    }
    function finishDamage(){for(const [key,g] of chunks)capture(key,g);activeImpact=null;activeSample=null;}

    const exposed=new THREE.Color(0x80664d);
    // Refresh existing terrain without replacing the chunk or changing its seed.
    function deformChunk(g,impact) {
        const {x,z}=g.userData.center;
        if(Math.hypot(Math.max(0,Math.abs(x-impact.x)-sx/2),Math.max(0,Math.abs(z-impact.z)-sz/2))>impact.craterRadius/1000*1.25)return;
        const geo=g.userData.ground.geometry, p=geo.attributes.position,c=geo.attributes.color;
        for(let i=0;i<p.count;i++){const wx=p.getX(i),wz=p.getZ(i);p.setY(i,terrain.renderElevation(wx,wz));const a=terrain.craterInfluence(wx,wz);if(a>0)c.setXYZ(i,THREE.MathUtils.lerp(c.getX(i),exposed.r,a),THREE.MathUtils.lerp(c.getY(i),exposed.g,a),THREE.MathUtils.lerp(c.getZ(i),exposed.b,a));}
        p.needsUpdate=true;c.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
        g.userData.urban?.applyCrater(impact);g.userData.living?.damage(impact);
    }
    function applyCrater(impact){activeImpact=impact;activeSample=null;impacts.push(impact);for(const g of chunks.values())deformChunk(g,impact); }
    function setWaterDomain(value) { domain=value; for(const g of chunks.values()) syncWater(g); }
    function syncWater(g) {
        const {x,z}=g.userData.center;
        const covered=domain && Math.abs(x-domain.centerX/1000)<domain.width/2000 && Math.abs(z-domain.centerZ/1000)<domain.length/2000;
        for(const o of g.children) if(o.userData.water) o.visible=!covered;
    }
    
    // Align the grid to the original terrain edges. Absolute coordinates keep
    // procedural elevations and the existing ocean shader continuous.
    function makeChunk(ix, iz) {
        const g = new THREE.Group();
        const x = ox + (ix+.5)*sx, z = oz + (iz+.5)*sz;
        g.userData.center={x,z};
        const geometry = new THREE.PlaneGeometry(sx,sz,96,96);
        geometry.rotateX(-Math.PI/2);
        geometry.translate(x,0,z);
        const p = geometry.attributes.position;
        const colors = new Float32Array(p.count*3);
        let hasOcean = false;
        for(let i=0;i<p.count;i++) {
            const wx=p.getX(i), wz=p.getZ(i), h=terrain.elevation(wx,wz);
            p.setY(i,terrain.renderElevation(wx,wz));
            if(terrain.initialWaterDepth(wx,wz)>0) hasOcean=true;
            if(h<0) color.set(0x214e58);
            else if(wx-terrain.coastline(wz)<1.5) color.set(0xd8c79a);
            else if(h<300) color.set(0x718b43).lerp(new THREE.Color(0x345b32),h/300);
            else if(h<1600) color.set(0x345b32).lerp(new THREE.Color(0x777970),THREE.MathUtils.clamp((h-700)/900,0,1));
            else color.set(0x777970).lerp(new THREE.Color(0xe1e6e8),THREE.MathUtils.clamp((h-1900)/1000,0,1));
            color.lerp(exposed,terrain.craterInfluence(wx,wz));
            color.toArray(colors,i*3);
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
        geometry.computeVertexNormals();
        const mesh=new THREE.Mesh(geometry,material); mesh.receiveShadow=true; g.add(mesh);g.userData.ground=mesh;
        if(hasOcean) {
            const water=new THREE.PlaneGeometry(sx,sz,48,48);
            water.rotateX(-Math.PI/2); water.translate(x,0,z);
            // Share the original animated ocean material; never dispose it here.
            const waterMesh=new THREE.Mesh(water,ocean.mesh.material);
            waterMesh.renderOrder=ocean.mesh.renderOrder; waterMesh.userData.water=true; g.add(waterMesh);
        }
        g.add(createFreshwater(terrain,x,z,sx,sz,48));
        // Generate full urban settlements, not just the residential agent batches.
        // Stable absolute-coordinate seeds keep a chunk repeatable on reload.
        const seed=(config.world.seed+Math.imul(Math.floor(x),73856093)+Math.imul(Math.floor(z),19349663))>>>0;
        const rng=seededRandom(seed);
        const sites=[];
        function chooseSite(city) {
            const radius=settlementRadius(city), margin=radius+5;
            let best=null;
            for(let i=0;i<24;i++) {
                const px=x+(rng()-.5)*Math.max(0,sx-2*margin);
                const pz=z+(rng()-.5)*Math.max(0,sz-2*margin);
                const h=placementTerrain.elevation(px,pz);
                if(h<=0||terrain.initialWaterDepth(px,pz)>0)continue;
                if(sx<2*margin||sz<2*margin)continue;
                if(!fitsRegion(px,pz,radius,x,z,sx,sz)||!separatedFrom(px,pz,radius,sites))continue;
                // Prefer low, dry terrain with room for the urban footprint.
                const dryRadius=city?12:5;
                if([[dryRadius,0],[-dryRadius,0],[0,dryRadius],[0,-dryRadius]].some(([dx,dz])=>terrain.initialWaterDepth(px+dx,pz+dz)>0))continue;
                const score=h+Math.abs(px-terrain.coastline(pz))*2;
                if(!best||score<best.score)best={x:px,z:pz,score};
            }
            if(best)sites.push({...best,city,radius,name:`${city?'City':'Town'} ${Math.floor(x)}:${Math.floor(z)}`});
        }
        if(rng()<.42)chooseSite(true);
        if(rng()<.8)chooseSite(false);
        if(sites.length){
            const local={...config,world:{...config.world,seed,centerX:x,centerZ:z,width:sx,length:sz},population:{...config.population,totalPopulation:sites.reduce((n,s)=>n+(s.city?40000:5000),0)}};
            const urban=createBuildings(local,placementTerrain,sites);
            g.add(urban.group);g.userData.urban=urban;
        }
        const living=createLivingWorld(config,placementTerrain,x,z,Math.min(sx,sz),g.userData.urban?.settlements??[]);g.add(living.group);g.userData.living=living;group.add(g); restore(`${ix},${iz}`,g); for(const impact of impacts){g.userData.urban?.applyCrater(impact);g.userData.living?.damage(impact);} syncWater(g); return g;
    }
    function remove(key) {
        const g=chunks.get(key); if(!g)return;
        capture(key,g);
        g.userData.urban?.group.traverse(o=>{if(o.material){o.material.map?.dispose();o.material.dispose();}});
        g.traverse(o=>{o.geometry?.dispose(); if(o.isInstancedMesh)o.dispose(); if(o.userData.ownedMaterial)o.material.dispose();}); group.remove(g); chunks.delete(key);
    }
    function update(camera,target,enabled=true) {
        // Exactly 32 streamed chunks at most, prioritized around the view focus.
        group.visible=enabled;
        if(!enabled)return;
        for(const g of chunks.values())g.userData.living?.update(performance.now()/1000);
        const cx=Math.floor((target.x-ox)/sx), cz=Math.floor((target.z-oz)/sz);
        const candidates=[];
        for(let dz=-8;dz<=8;dz++) for(let dx=-8;dx<=8;dx++) {
            const ix=cx+dx, iz=cz+dz;
            if(ix>=0&&ix<4&&iz>=0&&iz<4)continue;
            const x=ox+(ix+.5)*sx,z=oz+(iz+.5)*sz;
            candidates.push({key:`${ix},${iz}`,ix,iz,d:Math.hypot(x-target.x,z-target.z)});
        }
        candidates.sort((a,b)=>a.d-b.d);
        const wanted=candidates.slice(0,MAX_STREAMED_CHUNKS), keys=new Set(wanted.map(c=>c.key));
        for(const k of chunks.keys())if(!keys.has(k))remove(k);
        // Build at most four chunks per frame, after removing distant chunks.
        let built=0;
        for(const c of wanted)if(!chunks.has(c.key)){chunks.set(c.key,makeChunk(c.ix,c.iz));if(++built>=4)break;}
    }
    // Only count currently loaded regions; no duplicate counts on repeated scans.
    function damageSummary(impact,sample){
        activeImpact=impact;activeSample=sample??activeSample;
        for(const [key,g] of chunks)capture(key,g);
        return combineDamage(...Array.from(ledger.values(),r=>r.summary));
    }
    function dispose(){activeImpact=null;activeSample=null;for(const k of chunks.keys())remove(k);ledger.clear();material.dispose();}

    return {group,update,dispose,setWaterDomain,applyCrater,damageSummary,finishDamage,get labels(){return Array.from(chunks.values()).flatMap(g=>g.userData.urban?.labels??[]);},get count(){return chunks.size;}};
}
