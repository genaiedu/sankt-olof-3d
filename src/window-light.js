import {Data3DTexture,LinearFilter,Vector3,Color} from 'three';

// Bake the diffuse sky once, from the inner edges of the actual openings.
// The 50 cm grid stores the first angular moment (RGB) and total flux (A).
// Direct sun and moonlight still go through the tracery and the shadow map.
const nx=65,ny=17,nz=39;
const origin=new Vector3(-10.5,0,-6.5);
export const skyField={
  map:{value:null},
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
      const share=s.room===here?1:
        (here==='nave'||here==='choir')&&(s.room==='nave'||s.room==='choir')&&Math.abs(z)<2.4?.28:0;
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
