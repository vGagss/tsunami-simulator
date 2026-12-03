// Match the triangular surface of the central (800x800) and streamed (96x96) terrain meshes.
export function roadSurface(config,terrain,x,z){
 const {width,length,centerX=0,centerZ=0}=config.world;
 const ox=centerX-width/2,oz=centerZ-length/2;
 const central=x>=ox&&x<=ox+width&&z>=oz&&z<=oz+length;
 const dx=central?width/800:width/384,dz=central?length/800:length/384;
 const ix=Math.floor((x-ox)/dx),iz=Math.floor((z-oz)/dz);
 const ax=ox+ix*dx,az=oz+iz*dz,u=(x-ax)/dx,v=(z-az)/dz;
 const h=(a,b)=>terrain.renderElevation(a,b);
 // Three PlaneGeometry uses the diagonal between upper right and lower left.
 const b=h(ax,az+dz),c=h(ax+dx,az);
 return u+v<=1?h(ax,az)*(1-u-v)+c*u+b*v:b*(1-u)+c*(1-v)+h(ax+dx,az+dz)*(u+v-1);
}
// Subdivide across both width and length so the ribbon follows terrain rather than bridging slopes.
export function appendRoadStrip(out,config,terrain,a,b,offset,width,lift){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(!len)return;
 const nx=-dz/len,nz=dx/len,rows=Math.max(1,Math.ceil(len/.12)),cols=Math.max(1,Math.ceil(width/.12));
 const vertex=(t,s)=>{const x=a.x+dx*t+nx*(offset+(s-.5)*width),z=a.z+dz*t+nz*(offset+(s-.5)*width);return [x,roadSurface(config,terrain,x,z)+lift,z];};
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const v=[vertex(i/rows,j/cols),vertex(i/rows,(j+1)/cols),vertex((i+1)/rows,j/cols),vertex((i+1)/rows,(j+1)/cols)];for(const k of [0,2,1,1,2,3])out.push(...v[k]);}
}
