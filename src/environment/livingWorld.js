import {appendRoadStrip} from './roadSurface.js';
import * as THREE from 'three';
import {seededRandom} from './terrain.js';
// Deterministic local settlements and lightweight animated agents.
export function createLivingWorld(config,terrain,x,z,size=100, settlements=[]){
 const group=new THREE.Group(), records=[], roads=[], random=seededRandom((config.world.seed+Math.imul(Math.floor(x),73856093)+Math.imul(Math.floor(z),19349663))>>>0);
 const dummy=new THREE.Object3D();
 // Only houses are instantiated; no ambient agents or vegetation.
 const specs={house:[0xd5b69a,.12,.09,.12]};
 const batches={};
 const capacity=type=>type==='shrub'?Math.ceil(size*size*.35):type==='house'?4096:8192;
 // Combine walls, pitched roof, windows and door into one colored geometry.
 // Baked vertex-colored models keep each species in one instanced draw call.
 function model(type){
  const positions=[],colors=[];
  function part(geo,x,y,z,color,rz=0){geo.rotateZ(rz);geo.translate(x,y,z);const g=geo.index?geo.toNonIndexed():geo;const a=g.attributes.position,c=new THREE.Color(color);for(let i=0;i<a.count;i++){positions.push(a.getX(i),a.getY(i),a.getZ(i));colors.push(c.r,c.g,c.b);}g.dispose();if(g!==geo)geo.dispose();}
  const box=(w,h,d,x,y,z,c)=>part(new THREE.BoxGeometry(w,h,d),x,y,z,c);
  const ball=(r,x,y,z,c)=>part(new THREE.IcosahedronGeometry(r,0),x,y,z,c);
  if(type==='house'){
   // Hollow shell with a wide open front entrance for the playable avatar.
   box(.12,.075,.007,0,.0375,-.0465,0xe2d1b8);
   for(const side of [-1,1]){box(.007,.075,.10,side*.0565,.0375,0,0xe2d1b8);box(.039,.075,.007,side*.0405,.0375,.0465,0xe2d1b8);}
   box(.042,.025,.007,0,.0625,.0465,0xe2d1b8);
   // Explicit triangular gable: ridge above the walls, eaves at wall height.
   const shape=new THREE.Shape();shape.moveTo(-.069,0);shape.lineTo(.069,0);shape.lineTo(0,.047);shape.closePath();
   const roof=new THREE.ExtrudeGeometry(shape,{depth:.12,bevelEnabled:false});roof.translate(0,0,-.06);part(roof,0,.075,0,0x824735);
   for(const x of [-.036,.036])for(const z of [-.051,.051]){box(.029,.029,.004,x,.047,z,0xf8f1dc);box(.021,.021,.005,x,.047,z*1.02,0x426b80);}
   box(.018,.055,.018,.035,.115,-.025,0x85594b);box(.045,.008,.035,0,.004,.066,0xb7aaa0);
  }else if(type==='car'){
   box(.035,.009,.018,0,.007,0,0xffffff);box(.018,.009,.016,-.002,.015,0,0x344d60);box(.012,.003,.016,-.002,.020,0,0xffffff);
   for(const x of [-.011,.011])for(const z of [-.009,.009]){const wheel=new THREE.CylinderGeometry(.0045,.0045,.004,8);wheel.rotateX(Math.PI/2);part(wheel,x,.0045,z,0x202326);}
   for(const z of [-.006,.006]){box(.002,.003,.004,.018,.008,z,0xfff1c0);box(.002,.003,.004,-.018,.008,z,0xe52b27);}
  }else if(type==='person'){
   ball(.004,0,.024,0,0xe5b38b);box(.008,.010,.005,0,.016,0,0xffffff);
   for(const side of [-1,1]){box(.003,.011,.003,side*.0025,.0055,0,0x344456);part(new THREE.BoxGeometry(.0025,.009,.003),side*.005,.016,0,0xe5b38b,side*.2);}
  }else if(type==='wildlife'){
   box(.020,.009,.009,0,.012,0,0xa57849);box(.007,.012,.007,.009,.018,0,0xa57849);ball(.005,.013,.024,0,0x94683d);
   for(const x of [-.007,.007])for(const z of [-.003,.003])box(.002,.010,.002,x,.005,z,0x69452f);
   for(const z of [-.003,.003])part(new THREE.ConeGeometry(.002,.006,4),.012,.030,z,0x69452f);
  }else if(type==='tree'){
   part(new THREE.CylinderGeometry(.004,.009,.065,6),0,.0325,0,0x79543a);ball(.033,0,.087,0,0x34743e);ball(.025,.018,.071,0,0x508c43);ball(.024,-.017,.076,.009,0x285a32);
  }else{ball(.018,0,.014,0,0x588744);ball(.012,.014,.010,0,0x73994d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
 }
 // Separate rubble instances replace destroyed houses permanently.
 const houseRubble=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.045),new THREE.MeshStandardMaterial({color:0x847568,flatShading:true}),4096);
 houseRubble.count=0;houseRubble.frustumCulled=true;group.add(houseRubble);
 const centers=[];
 for(const [type,[color,w,h,d]] of Object.entries(specs)){const geometry=model(type),material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});const mesh=new THREE.InstancedMesh(geometry,material,capacity(type));mesh.count=0;mesh.frustumCulled=true;mesh.userData.ownedMaterial=true;group.add(mesh);batches[type]=mesh;}
 function add(type,px,pz,extra={}){if(!batches[type]||terrain.initialWaterDepth(px,pz)>0||batches[type].count>=capacity(type))return;const mesh=batches[type];const index=mesh.count++; const seed=Math.abs(Math.sin(px*123.4+pz*91.7)); records.push({type,x:px,z:pz,homeX:px,homeZ:pz,index,state:'unharmed',phase:seed,variation:.55+seed*1.65,...extra}); if(type==='car'||type==='person')mesh.setColorAt(index,new THREE.Color().setHSL(seed,.55,.65)); else mesh.setColorAt(index,new THREE.Color().setScalar(.8+seed*.2));}
 // Batch all street surfaces and markings into two draw calls per region.
 const asphalt=[], markings=[];
 function road(ax,az,bx,bz,width=.24){
  const length=Math.hypot(bx-ax,bz-az);if(length<.001)return null;
  const nx=-(bz-az)/length,nz=(bx-ax)/length,steps=Math.max(2,Math.ceil(length/.18));
  function strip(out,w,lift,dashed){for(let i=0;i<steps;i++){if(dashed&&i%2)continue;const point=t=>({x:ax+(bx-ax)*t,z:az+(bz-az)*t});appendRoadStrip(out,config,terrain,point(i/steps),point((i+1)/steps),0,w,lift);}}
  strip(asphalt,width,.002,false);strip(markings,.009,.003,true);const route={ax,az,bx,bz,width};roads.push(route);return route;
 }
 function connect(a,b,width=.24){if(terrain.initialWaterDepth(...a)>0||terrain.initialWaterDepth(...b)>0||terrain.initialWaterDepth((a[0]+b[0])/2,(a[1]+b[1])/2)>0)return;const route=road(...a,...b,width);if(!route)return;
  // No vehicles; consume the original random draws to preserve settlement layout.
  for(let k=0;k<2;k++)if(random()<.8)random();
  for(let k=0;k<3;k++)if(random()<.75)random(); // Preserve seeded house placement without pedestrians.
 }
 const sites=settlements;
 for(const site of sites){const px=site.x,pz=site.z;if(terrain.initialWaterDepth(px,pz)>0)continue;centers.push({x:px,z:pz});const angle=random()*6.28,ca=Math.cos(angle),sa=Math.sin(angle);const point=(u,v)=>[px+u*ca-v*sa,pz+u*sa+v*ca];
  const radius=site.type==='City'?13:7,step=1.25,grid=new Map();
  for(let r=-Math.floor(radius/step);r<=Math.floor(radius/step);r++)for(let c=-Math.floor(radius/step);c<=Math.floor(radius/step);c++){
   const u=c*step,v=r*step,theta=Math.atan2(v,u);if(Math.hypot(u,v)>radius*(1+.09*Math.sin(theta*3)))continue;
   const q=point(u+.23*Math.sin(v*.5),v+.23*Math.sin(u*.5));grid.set(`${r},${c}`,q);
   for(const key of [`${r},${c-1}`,`${r-1},${c}`]){const prev=grid.get(key);if(prev)connect(prev,q,r%4===0||c%4===0?.32:.24);}
   // Houses occupy the outer residential belt, not the downtown building grid.
   if(Math.hypot(u,v)>radius*.65&&random()<.65){
    const h=point(u+.55,v+.55);
    // Preserve the street grid but leave generous open lots between houses.
    const clearBuildings=!site.buildings?.some(b=>Math.abs(b.x-h[0])<b.width*15/2+.4+.65&&Math.abs(b.z-h[1])<b.depth*15/2+.4+.65);
    const clearHouses=!records.some(b=>b.type==='house'&&Math.hypot(b.x-h[0],b.z-h[1])<2.2);
    if(clearBuildings&&clearHouses)add('house',...h);
   }
  }
 }
 for(const [vertices,color] of [[asphalt,0x41454a],[markings,0xf3e8bd]]){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,side:THREE.FrontSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));mesh.userData.ownedMaterial=true;group.add(mesh);}
 // No vegetation or wildlife generation.
 // Static houses only: upload instance matrices when their damage state changes.
 function update(){let changed=false;for(const r of records){if(r.drawnState===r.state)continue;r.drawnState=r.state;dummy.position.set(r.x,terrain.renderElevation(r.x,r.z),r.z);dummy.rotation.set(0,0,0);dummy.scale.setScalar(r.state==='destroyed'?0:4.8);dummy.updateMatrix();batches.house.setMatrixAt(r.index,dummy.matrix);changed=true;}if(changed){batches.house.instanceMatrix.needsUpdate=true;batches.house.computeBoundingSphere();}}
 function damage(impact,sample){const counts={};for(const r of records){const d=Math.hypot(r.x-impact.x,r.z-impact.z)*1000,water=sample?.(r.x,r.z),depth=water?.maximumFloodDepth??0;const living=r.type==='person'||r.type==='wildlife';if(d<impact.craterRadius||(r.type==='house'?depth>=90:depth>5))r.state=living?'killed':'destroyed';else if(r.state==='unharmed'&&(d<impact.craterRadius*1.5||depth>1))r.state=living?'injured':'damaged';if(r.type==='house'&&r.state==='destroyed'&&!r.rubble){r.rubble=true;dummy.position.set(r.x,terrain.renderElevation(r.x,r.z)+.018,r.z);dummy.rotation.set(.2,.5,.3);dummy.scale.set(1.8,.55,1.4);dummy.updateMatrix();houseRubble.setMatrixAt(houseRubble.count++,dummy.matrix);houseRubble.instanceMatrix.needsUpdate=true;houseRubble.boundingSphere=null;dummy.rotation.set(0,0,0);}const key=r.type+' '+r.state;counts[key]=(counts[key]??0)+1;}return counts;}
 update(0);return {group,records,update,damage};
}
