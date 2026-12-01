import * as THREE from 'three';

// Cosmetic effects only: no additional physical damage or energy transfer.
export function createImpactEffects(scene) {
    const group = new THREE.Group();
    scene.add(group);
    let bursts = [], rubble = null, age = 0, ring = null, fire = null;
    const dummy = new THREE.Object3D();
    function clear() {
        for (const object of [...group.children]) {
            group.remove(object);
            object.geometry?.dispose();
            object.material?.dispose();
        }
        bursts = []; rubble = ring = fire = null; age = 0;
    }
    function start(impact, world, destroyed) {
        clear();
        const x = impact.x, z = impact.z;
        const y = Math.max(0, impact.elevation / 1000 * 3);
        const scale = THREE.MathUtils.clamp(impact.craterRadius / 1000, 0.08, 20);
        // Bounded particle counts keep the effect affordable on laptops.
        function burst(count, color, size, speed, lifetime, gravity, spread) {
            const positions = new Float32Array(count * 3);
            const velocities = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) {
                const a = Math.random() * Math.PI * 2;
                const r = Math.random() * scale * spread;
                positions.set([x + Math.cos(a)*r, y + 0.02, z + Math.sin(a)*r], i*3);
                const v = speed * (0.25 + Math.random()*0.75);
                velocities.set([Math.cos(a)*v, v*(0.5+Math.random()), Math.sin(a)*v], i*3);
            }
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const material = new THREE.PointsMaterial({color, size, transparent:true, opacity:0.85, depthWrite:false, sizeAttenuation:true});
            const points = new THREE.Points(geometry, material);
            points.frustumCulled = false;
            group.add(points);
            bursts.push({points, velocities, lifetime, gravity});
        }
        if (impact.landFraction > 0) {
            burst(900, 0x9a8062, scale*0.055, scale*0.65, 5, scale*0.5, 0.25);
            burst(700, 0xc5b29a, scale*0.12, scale*0.24, 9, scale*0.025, 0.4);
        }
        if (impact.waterFraction > 0) burst(1200, 0xb9e8fa, scale*0.045, scale*0.85, 6, scale*0.55, 0.2);
        fire = new THREE.Mesh(new THREE.SphereGeometry(1,24,16), new THREE.MeshBasicMaterial({color:0xffb34d, transparent:true, depthWrite:false}));
        fire.position.set(x,y,z); fire.scale.setScalar(scale*0.15); group.add(fire);
        ring = new THREE.Mesh(new THREE.RingGeometry(0.94,1,96), new THREE.MeshBasicMaterial({color:0xffe2b4, transparent:true, opacity:0.6, side:THREE.DoubleSide, depthWrite:false}));
        ring.rotation.x = -Math.PI/2; ring.position.set(x,y+0.04,z); ring.scale.setScalar(scale*0.2); group.add(ring);
        // Retain simplified rubble at destroyed building sites until reset.
        if (destroyed.length) {
            const sites = destroyed.slice(0, 2000);
            rubble = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshStandardMaterial({color:0x8d857c, roughness:1}), sites.length*3);
            let i=0;
            for (const b of sites) for(let j=0;j<3;j++) {
                const px=b.x+(Math.random()-0.5)*b.width*3, pz=b.z+(Math.random()-0.5)*b.depth*3;
                const ground=world.terrain.renderElevation(px,pz);
                dummy.position.set(px,ground+0.012,pz);
                dummy.rotation.set(Math.random(),Math.random()*6,Math.random());
                dummy.scale.set(b.width*1.2,0.025,b.depth*1.2); dummy.updateMatrix(); rubble.setMatrixAt(i++,dummy.matrix);
            }
            rubble.instanceMatrix.needsUpdate=true; group.add(rubble);
        }
    }
    function update(dt) {
        age += dt;
        for (const b of bursts) {
            const p=b.points.geometry.attributes.position;
            b.points.visible=age<b.lifetime;
            if (!b.points.visible) continue;
            for(let i=0;i<p.count;i++) {
                const k=i*3; b.velocities[k+1]-=b.gravity*dt;
                p.array[k]+=b.velocities[k]*dt; p.array[k+1]+=b.velocities[k+1]*dt; p.array[k+2]+=b.velocities[k+2]*dt;
            }
            p.needsUpdate=true; b.points.material.opacity=0.85*Math.max(0,1-age/b.lifetime);
        }
        if(fire) {fire.scale.multiplyScalar(1+dt*2); fire.material.opacity=Math.max(0,1-age/1.2); fire.visible=age<1.2;}
        if(ring) {ring.scale.multiplyScalar(1+dt*1.5); ring.material.opacity=Math.max(0,0.6*(1-age/3)); ring.visible=age<3;}
    }
    return {start,update,clear};
}
