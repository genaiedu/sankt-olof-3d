import {Data3DTexture,LinearFilter,RedFormat,Vector3,Color} from 'three';

// Bake the diffuse sky once, from the inner edges of the actual openings.
// The 50 cm grid stores the first angular moment (RGB) and total flux (A).
// Direct sun and moonlight still go through the tracery and the shadow map.
const nx=65,ny=17,nz=39;
const origin=new Vector3(-10.5,0,-6.5);
export const skyField={
  map:{value:null},
  bounce:{value:null},
  reflected:{value:new Color(0,0,0)},
  scale:{value:new Vector3(2/nx,2/ny,2/nz)},
  offset:{value:new Vector3(0,0,0)},
  tint:{value:new Color(0,0,0)}
};
skyField.offset.value.copy(origin).multiplyScalar(-2).addScalar(.5)
  .divide(new Vector3(nx,ny,nz));

function room(x,z){
  if(z>6)return 'porch';
  if(x>16)return 'sacristy';
  return x>8?'choir':'nave';
}

// Both fields share the lattice, the arch and the closed partitions.
function transmission(from,to,z){
  if(from===to)return 1;
  return (from==='nave'||from==='choir')&&(to==='nave'||to==='choir')&&Math.abs(z)<2.4?.28:0;
}

// Approximate one diffuse reflection off the lime vault above each
// chandelier. A broad patch emits downwards, with a softened inverse
// square falloff. Store a single byte per sample, independent of the sky.
export function bakeVault(fixtures){
  const patches=fixtures.map(({position:{x,z},userData})=>({
    x,z,y:x>8?5.98:7.68,power:userData.strength*.78,room:room(x,z)
  }));
  const data=new Uint8Array(nx*ny*nz);
  let index=0;
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=origin.x+i/2,y=origin.y+j/2,z=origin.z+k/2;
    const here=room(x,z);
    let sum=0;
    for(const s of patches){
      const h=s.y-y,share=transmission(s.room,here,z);
      if(h<=0||!share)continue;
      const d2=(s.x-x)**2+(s.z-z)**2+h*h+15;
      sum+=share*s.power*h/(d2*Math.sqrt(d2));
    }
    data[index++]=Math.min(255,Math.round(sum*255));
  }
  const map=new Data3DTexture(data,nx,ny,nz);
  map.format=RedFormat;
  map.minFilter=map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function bakeWindows(windows){
  const sources=windows.map(({centre:[x,y,z],normal:[u,,v],r,height})=>({
    x,y:y+height*.43,z,u,v,area:r*height,room:room(x,z)
  }));
  const bytes=new Uint8Array(4*nx*ny*nz);
  let index=0;
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=origin.x+i/2,y=origin.y+j/2,z=origin.z+k/2;
    const here=room(x,z);
    let dx=0,dy=0,dz=0,sum=0;
    for(const s of sources){
      // Sky entering the porch or sacristy cannot pass through a partition.
      // Only a little light is shared across the open chancel arch.
      const share=transmission(s.room,here,z);
      if(!share)continue;
      const a=s.x-x,b=s.y-y,c=s.z-z;
      const d2=a*a+b*b+c*c;
      const inv=1/Math.sqrt(d2+.25);
      const facing=Math.max(0,(a*s.u+c*s.v)*inv);
      const flux=share*3.35*s.area*(.12+.88*facing)/(d2+.72*s.area);
      dx+=flux*a*inv;dy+=flux*b*inv;dz+=flux*c*inv;sum+=flux;
    }
    const factor=127/Math.max(.0001,sum);
    bytes[index++]=Math.round(128+dx*factor);
    bytes[index++]=Math.round(128+dy*factor);
    bytes[index++]=Math.round(128+dz*factor);
    bytes[index++]=Math.min(255,Math.round(sum*51));
  }
  const map=new Data3DTexture(bytes,nx,ny,nz);
  map.minFilter=map.magFilter=LinearFilter;
  map.needsUpdate=true;
  return map;
}
