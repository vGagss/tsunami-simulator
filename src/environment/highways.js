import {appendRoadStrip,roadSurface} from './roadSurface.js';
import * as THREE from 'three';
// Batched terrain-following four-lane highways. Bridges maintain a dry deck.
export function createHighways(terrain,sites,config){
 const group=new THREE.Group(),layers=[[],[],[],[]],signs=[];
 const colors=[0x34383e,0xf1eee1,0xe8b841,0x929ca4];
 function strip(a,b,offset,width,layer,lift=0){appendRoadStrip(layers[layer],config,terrain,a,b,offset,width,.002+lift);}

 for(let i=1;i<sites.length;i++){const a=sites[i],b=sites.slice(0,i).reduce((best,p)=>Math.hypot(p.x-a.x,p.z-a.z)<Math.hypot(best.x-a.x,best.z-a.z)?p:best);const len=Math.hypot(b.x-a.x,b.z-a.z);const n=Math.max(2,Math.ceil(len/.18));let prev;
 for(let j=0;j<=n;j++){const t=j/n,bend=Math.sin(t*Math.PI)*Math.min(4,len*.08);const z=a.z+(b.z-a.z)*t+bend;const x=Math.max(a.x+(b.x-a.x)*t,terrain.coastline(z)+1);const p={x,z,y:roadSurface(config,terrain,x,z)+.002};if(prev){strip(prev,p,0,.64,0);for(const o of [-.29,.29]){strip(prev,p,o,.012,1,.001);strip(prev,p,o*1.16,.022,3,.035);}for(const o of [-.018,.018])strip(prev,p,o,.009,2,.001);if(j%3!==0)for(const o of [-.16,.16])strip(prev,p,o,.009,1,.001);}if(j===Math.min(12,n)||j%110===0)signs.push({p,name:b.name??'Town',number:i});prev=p;}}
 for(let i=0;i<layers.length;i++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(layers[i],3));g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:colors[i],side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));m.userData.ownedMaterial=true;group.add(m);}
 for(const {p,name,number} of signs){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;const ctx=canvas.getContext('2d');ctx.fillStyle='#17643b';ctx.fillRect(0,0,512,192);ctx.strokeStyle='white';ctx.lineWidth=8;ctx.strokeRect(8,8,496,176);ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 42px sans-serif';ctx.fillText(`HIGHWAY ${number}`,256,55);ctx.font='bold 48px sans-serif';ctx.fillText(name,256,115);ctx.font='40px sans-serif';ctx.fillText('↑  NEXT EXIT',256,165);const tex=new THREE.CanvasTexture(canvas);const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:tex}));sign.position.set(p.x+.42,p.y+.25,p.z);sign.scale.set(.55,.21,1);sign.userData.ownedMaterial=true;group.add(sign);const post=new THREE.Mesh(new THREE.BoxGeometry(.025,.26,.025),new THREE.MeshStandardMaterial({color:0x9ca4a7}));post.position.set(p.x+.42,p.y+.13,p.z);post.userData.ownedMaterial=true;group.add(post);}
 return group;
}
