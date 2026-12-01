import * as THREE from 'three';
// World units are exaggerated kilometers, matching the existing house instances.
export function createHouseInteriors(scene,getWorld){
 const group=new THREE.Group();scene.add(group);const geometry=new THREE.BoxGeometry(1,1,1),materials=new Map();let current=null, nearby=[], furniture=[];
 function box(w,h,d,x,y,z,color,solid=false){let mat=materials.get(color);if(!mat){mat=new THREE.MeshStandardMaterial({color,roughness:.8,emissive:color===0xffedb0?0xffdd88:0,emissiveIntensity:color===0xffedb0?.8:0});materials.set(color,mat);}const m=new THREE.Mesh(geometry,mat);m.scale.set(w,h,d);m.position.set(x,y,z);group.add(m);if(solid)furniture.push({x,z,w,d,y,h});return m;}
 function clear(){group.clear();current=null;furniture=[];}
 function furnish(r){clear();current=r;group.position.set(r.x,getWorld().terrain.renderElevation(r.x,r.z),r.z);
 box(.54,.012,.45,0,.006,0,0xb18c64);
 // Dining table and four chairs, with clear central walking aisle.
 box(.13,.065,.09,-.15,.065,.075,0x87583b,true);
 for(const x of [-.20,-.10])for(const z of [.005,.145]){box(.045,.04,.045,x,.025,z,0x654936,true);box(.045,.065,.012,x,.065,z+(z>.07?.02:-.02),0x654936);}
 // Kitchen against the rear wall.
 box(.24,.095,.065,-.10,.05,-.175,0xddd1b7,true);box(.24,.012,.07,-.10,.103,-.175,0x55595c);
 box(.065,.17,.075,.09,.085,-.17,0xc9d2d7,true);box(.065,.095,.07,.17,.05,-.17,0x33383d,true);
 for(const x of [.15,.19])for(const z of [-.19,-.15])box(.018,.003,.018,x,.10,z,0x151515);
 box(.095,.045,.06,.19,.023,.09,0x77523c,true);box(.095,.06,.012,.19,.075,.09,0x171c24);
 box(.055,.012,.055,0,.325,0,0xffedb0);const light=new THREE.PointLight(0xffe1b0,1.5,.65,1);light.position.set(0,.30,0);group.add(light);
 }
 function refresh(x,z){const w=getWorld();const regions=[{urban:w.buildings,living:w.living},...w.streaming.group.children.map(g=>g.userData)];nearby=[];let nearest=null,best=1.1;
 for(const {urban,living} of regions){for(const b of urban?.buildingData??[]){if(!b.destroyed&&Math.abs(b.x-x)<b.width*7.5+2&&Math.abs(b.z-z)<b.depth*7.5+2)nearby.push({x:b.x,z:b.z,w:b.width*15,d:b.depth*15});}for(const r of living?.records??[]){if(r.type!=='house'||r.state==='destroyed')continue;const dist=Math.hypot(r.x-x,r.z-z);if(dist<2){const wall=.035;for(const side of [-1,1]){nearby.push({x:r.x+side*.27,z:r.z,w:wall,d:.48});nearby.push({x:r.x+side*.177,z:r.z+.225,w:.186,d:wall});}nearby.push({x:r.x,z:r.z-.225,w:.576,d:wall});if(dist<best){nearest=r;best=dist;}}}}
 if(nearest!==current){if(nearest)furnish(nearest);else clear();}if(current){group.position.y=w.terrain.renderElevation(current.x,current.z);for(const f of furniture)nearby.push({...f,x:f.x+current.x,z:f.z+current.z});}}
 function blocked(x,z){return nearby.some(b=>Math.abs(x-b.x)<b.w/2+.018&&Math.abs(z-b.z)<b.d/2+.018);}
 function move(pos,dx,dz){refresh(pos.x,pos.z);const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.012));for(let i=0;i<n;i++){const x=pos.x+dx/n,z=pos.z+dz/n;if(!blocked(x,pos.z))pos.x=x;if(!blocked(pos.x,z))pos.z=z;}refresh(pos.x,pos.z);}
 return {move,refresh,clear};
}
