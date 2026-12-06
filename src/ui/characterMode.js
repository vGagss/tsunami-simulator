import {createHouseInteriors} from './houseInteriors.js';
import {createCharacterCompass} from './characterCompass.js';
import * as THREE from 'three';

// Stylized avatar uses the same exaggerated scale as existing pedestrians.
export function createCharacterMode({scene,camera,controls,canvas,getWorld,getTsunami,getEntry}) {
    const compass=createCharacterCompass();
    const interiors=createHouseInteriors(scene,getWorld);
    // Survival is a gameplay approximation, not a medical or blast model.
    const deathScreen=document.createElement('div');
    deathScreen.hidden=true;
    deathScreen.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(10,13,20,.88);display:none;place-items:center;color:white;font:16px system-ui';
    deathScreen.innerHTML=`<section style="width:min(440px,90vw);text-align:center;padding:32px;background:#171d28;border:1px solid #48505c;border-radius:14px;box-sizing:border-box"><h1 style="color:#ff7777;font-size:30px">YOU DID NOT SURVIVE</h1><p data-cause></p><p data-detail></p><button data-respawn style="padding:12px;margin:8px">Respawn Character</button><button data-watch style="padding:12px;margin:8px">Continue Watching Simulation</button></section>`;
    document.body.append(deathScreen);
    let dead=false,seenImpact=null;
    function hideDeath(){dead=false;deathScreen.hidden=true;deathScreen.style.display='none';}
    function perish(cause,detail){
        if(dead)return;dead=true;keys.clear();avatar.visible=false;compass.hide();
        if(document.pointerLockElement===canvas)document.exitPointerLock();
        deathScreen.querySelector('[data-cause]').textContent=cause;
        deathScreen.querySelector('[data-detail]').textContent=detail;
        deathScreen.hidden=false;deathScreen.style.display='grid';
        status.textContent='Character did not survive';
    }
    deathScreen.querySelector('[data-respawn]').onclick=()=>spawn();
    deathScreen.querySelector('[data-watch]').onclick=()=>exit();
    const avatar=new THREE.Group(); scene.add(avatar); avatar.visible=false;
    const materials=new Map();
    function block(w,h,d,x,y,z,color,parent=avatar){
        if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color}));
        const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials.get(color));m.position.set(x,y,z);parent.add(m);return m;
    }
    block(.027,.032,.016,0,.046,0,0x327ac5);
    block(.022,.022,.022,0,.073,0,0xe6b58d);
    block(.023,.006,.023,0,.085,0,0x493225);
    for(const x of [-.005,.005])block(.003,.003,.001,x,.075,.0115,0x242424);
    const limbs=[];
    for(const side of [-1,1]){
        const leg=new THREE.Group();leg.position.set(side*.007,.03,0);avatar.add(leg);block(.012,.029,.014,0,-.014,0,0x28354a,leg);block(.013,.006,.021,0,-.027,.003,0x252525,leg);
        const arm=new THREE.Group();arm.position.set(side*.019,.06,0);avatar.add(arm);block(.010,.030,.011,0,-.014,0,0xe6b58d,arm);limbs.push({leg,arm,side});
    }
    const panel=document.createElement('div');panel.className='character-mode';panel.innerHTML=`<details><summary>Character mode</summary><label>Spawn settlement <select></select></label><button data-spawn>Spawn character</button><button data-exit>Exit character mode</button><p>Arrow keys / WASD · Shift sprint · Space jump · Mouse look · Scroll zoom · Esc unlock</p><div data-status></div></details>`;document.body.append(panel);
    const select=panel.querySelector('select'),status=panel.querySelector('[data-status]');
    let active=false,yaw=0,pitch=.25,distance=.24,jump=0,vy=0,walk=0,worldRef=null,oldNear=camera.near,oldMin=controls.minDistance,settlements=[],signature='';
    const keys=new Set(), movement=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space']);
    const ground=(x,z)=>getWorld().terrain.renderElevation(x,z);
    function refresh(){
        const w=getWorld(); const all=[...w.buildings.settlements,...w.streaming.group.children.flatMap(g=>g.userData.urban?.settlements??[])];
        const unique=[...new Map(all.map(s=>[`${s.x},${s.z}`,s])).values()].sort((a,b)=>a.name.localeCompare(b.name));
        const next=unique.map(s=>`${s.name}:${s.x},${s.z}`).join('|');if(next===signature)return;signature=next;
        const previous=select.value;settlements=unique;select.replaceChildren();for(const s of unique){const o=document.createElement('option');o.value=`${s.x},${s.z}`;o.textContent=`${s.name} (${s.type})`;select.append(o);}if(unique.some(s=>`${s.x},${s.z}`===previous))select.value=previous;
    }
    function exit(){if(!active)return;hideDeath();active=false;interiors.clear();compass.hide();avatar.visible=false;keys.clear();if(document.pointerLockElement===canvas)document.exitPointerLock();camera.near=oldNear;camera.updateProjectionMatrix();controls.minDistance=oldMin;controls.enabled=true;status.textContent='Character mode inactive';}
    function spawn(){refresh();const s=settlements.find(s=>`${s.x},${s.z}`===select.value);if(!s)return;hideDeath();seenImpact=getTsunami().getStatus().impact;const w=getWorld();let x=s.x,z=s.z;
        // Search for a dry spawn point outside building footprints.
        for(let i=0;i<100;i++){const a=i*2.39996,r=.12*Math.sqrt(i),px=s.x+Math.cos(a)*r,pz=s.z+Math.sin(a)*r;if(w.terrain.initialWaterDepth(px,pz)>0)continue;if(s.buildings?.some(b=>Math.abs(px-b.x)<b.width/2+.04&&Math.abs(pz-b.z)<b.depth/2+.04))continue;x=px;z=pz;break;}
        if(!active){oldNear=camera.near;oldMin=controls.minDistance;}worldRef=w;active=true;avatar.visible=true;avatar.position.set(x,ground(x,z),z);jump=vy=0;keys.clear();camera.near=.002;camera.updateProjectionMatrix();controls.enabled=false;status.textContent='Click or drag the world to look.';
    }
    panel.querySelector('[data-spawn]').onclick=spawn;panel.querySelector('[data-exit]').onclick=exit;panel.querySelector('details').addEventListener('toggle',refresh);
    window.addEventListener('keydown',e=>{if(!active||dead||!movement.has(e.code)||e.target.closest?.('input,select,textarea,button'))return;e.preventDefault();keys.add(e.code);});
    window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
    canvas.addEventListener('click',e=>{if(e.pointerType==='touch'||matchMedia('(pointer: coarse)').matches)return;if(active&&!dead&&document.pointerLockElement!==canvas){const p=canvas.requestPointerLock?.();p?.catch?.(()=>{});}});
    document.addEventListener('mousemove',e=>{if(active&&!dead&&document.pointerLockElement===canvas){yaw-=e.movementX*.003;pitch=THREE.MathUtils.clamp(pitch+e.movementY*.003,-Math.PI/2,Math.PI/2);}});
    canvas.addEventListener('wheel',e=>{if(active&&!dead){e.preventDefault();distance=THREE.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),.13,1.2);}},{passive:false});
    document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)keys.clear();});
    // Touch movement uses the same key state and collision system as desktop.
    const touchPad=document.createElement('div');touchPad.className='character-touch';touchPad.hidden=true;
    for(const [label,key] of [['↑','ArrowUp'],['←','ArrowLeft'],['↓','ArrowDown'],['→','ArrowRight'],['Sprint','ShiftLeft'],['Jump','Space']]){
        const b=document.createElement('button');b.textContent=label;b.type='button';b.setAttribute('aria-label',key);
        b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);});
        for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(key));touchPad.append(b);
    }
    document.body.append(touchPad);
    let lookTouch=null;
    canvas.addEventListener('pointerdown',e=>{if(active&&!dead&&e.pointerType==='touch'&&lookTouch===null){lookTouch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}});
    canvas.addEventListener('pointermove',e=>{if(!active||dead||lookTouch?.id!==e.pointerId)return;yaw-=(e.clientX-lookTouch.x)*.006;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-lookTouch.y)*.006,-Math.PI/2,Math.PI/2);lookTouch.x=e.clientX;lookTouch.y=e.clientY;});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(lookTouch?.id===e.pointerId)lookTouch=null;});
    function update(dt,visible,mapOpen){panel.hidden=!visible;if(!visible||worldRef&&worldRef!==getWorld()){exit();}touchPad.hidden=!active||dead||mapOpen;if(mapOpen){keys.clear();compass.hide();return;}if(!active){if(visible&&panel.querySelector('details').open)refresh();return;}
        controls.enabled=false;
        if(dead)return;
        // Evaluate each impact once, before movement can escape the impact radius.
        const tsunamiStatus=getTsunami().getStatus(), impact=tsunamiStatus.impact;
        if(impact!==seenImpact){
            seenImpact=impact;
            if(impact?.reachedSurface){
                const radius=impact.disturbanceRadius/1000;
                const range=Math.hypot(avatar.position.x-impact.x,avatar.position.z-impact.z);
                if(range<=radius){perish('You did not survive the asteroid impact.',`Distance from impact: ${range.toFixed(2)} km · Estimated hazard radius: ${radius.toFixed(2)} km`);return;}
            }
        }
        const forward=Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS'));const side=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
        const dx=-Math.sin(yaw)*forward+Math.cos(yaw)*side,dz=-Math.cos(yaw)*forward-Math.sin(yaw)*side,len=Math.hypot(dx,dz);
        if(len){const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?.48:.22;interiors.move(avatar.position,dx/len*speed*dt,dz/len*speed*dt);avatar.rotation.y=Math.atan2(dx,dz);walk+=dt*24;}
        // Keep the playable character inside the original map.
        avatar.position.x=THREE.MathUtils.clamp(avatar.position.x,-199.95,199.95);
        avatar.position.z=THREE.MathUtils.clamp(avatar.position.z,-199.95,199.95);
        if(!len)interiors.refresh(avatar.position.x,avatar.position.z);
        if(keys.has('Space')&&jump===0)vy=.12*Math.sqrt(3);vy-=dt*.38;jump=Math.max(0,jump+vy*dt);if(!jump)vy=0;
        avatar.position.y=ground(avatar.position.x,avatar.position.z)+jump;
        for(const l of limbs){l.leg.rotation.x=len?Math.sin(walk)*.65*l.side:0;l.arm.rotation.x=-l.leg.rotation.x;}
        const target=avatar.position.clone().add(new THREE.Vector3(0,.065,0));camera.position.set(target.x+Math.sin(yaw)*Math.cos(pitch)*distance,target.y+Math.sin(pitch)*distance,target.z+Math.cos(yaw)*Math.cos(pitch)*distance);camera.position.y=Math.max(camera.position.y,ground(camera.position.x,camera.position.z)+.015);// Explicit yaw and pitch avoid lookAt singularities at the poles and preserve look direction when ground clearance moves the camera.
        camera.rotation.set(-pitch,yaw,0,'YXZ');controls.target.copy(target);
        compass.update(camera,avatar.position,getEntry().getStatus(),getTsunami().getStatus(),yaw);
        const t=getTsunami(),terrain=getWorld().terrain;
        const x=avatar.position.x,z=avatar.position.z;
        const water=tsunamiStatus.active?t.sampleWater(x,z):null;
        // Compare physical water depth with the rendered avatar's head height.
        // Positive land elevations and inland water use a 3x vertical scale.
        const elevation=terrain.elevation(x,z);
        const scale=elevation>=0?3:1;
        const depth=water?water.depth:terrain.initialWaterDepth(x,z);
        const headHeight=(.088+jump)*1000/scale;
        if(depth>=headHeight){perish('You did not survive the flooding.','Your character was completely submerged. Water depth: '+depth.toFixed(1)+' m.');return;}
        status.textContent=`${avatar.position.x.toFixed(2)}, ${avatar.position.z.toFixed(2)} km · ${water?`Water depth ${water.depth.toFixed(1)} m`:'Exploring'} · ${document.pointerLockElement===canvas?'Mouse locked':'Click world to look'}`;
    }
    return {update,exit,open(){panel.hidden=false;panel.querySelector("details").open=true;refresh();},get active(){return active;}};
}
