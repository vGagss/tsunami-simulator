import * as THREE from 'three';
import {VERTICAL_SCALE} from './terrain.js';
// Static initial water surface; the finite-volume solver replaces it during playback.
export function createFreshwater(terrain,x,z,width,length,resolution=100) {
 const vertices=[]; const dx=width/resolution,dz=length/resolution;
 function point(i,j){const a=x-width/2+i*dx,b=z-length/2+j*dz;const f=terrain.freshwater(a,b);return [a,f?.level??0,b,!!f?.wet];}
 function triangle(a,b,c){if(!a[3]||!b[3]||!c[3])return;for(const p of [a,b,c])vertices.push(p[0],p[1]*VERTICAL_SCALE/1000+.001,p[2]);}
 for(let j=0;j<resolution;j++)for(let i=0;i<resolution;i++){const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);triangle(a,c,b);triangle(b,c,d);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({color:0x397f86,roughness:.19,metalness:.12,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
 const mesh=new THREE.Mesh(geometry,material);mesh.userData.water=true;mesh.userData.ownedMaterial=true;return mesh;
}
