import * as T from 'three';

// Arch halves are true circular arcs. Uniform angular spacing keeps the
// first course tangent to the jamb and preserves the pointed apex.
export function archPath(centre,r,base,top,rise=1.3*r,steps=r>1.5?48:r>.6?32:22){
  const shift=(rise*rise-r*r)/(2*r),R=r+shift,angle=Math.atan2(rise,shift);
  const rows=[];
  for(const s of [-1,1]){
    const foot={x:centre+s*r,y:base,nx:s,ny:0};
    if(s<0)rows.push(foot);
    for(let i=0;i<=steps;i++){
      const n=s<0?i:steps-i,t=angle*n/steps,nx=s*Math.cos(t),ny=Math.sin(t);
      rows.push({x:n===steps?centre:centre+R*nx-s*shift,y:n===steps?top:top-rise+R*ny,nx,ny,tip:n===steps});
    }
    if(s>0)rows.push(foot);
  }
  return rows;
}

// The compressed asset groups multiple buildings by material and splits
// vertices at every UV seam. Reconnect equal *positions* without welding
// normals, then retire only complete pieces with matching site bounds.
export function filterParts(mesh,remove){
  const g=mesh.geometry,v=g.attributes.position,index=g.index.array;
  const root=new Int32Array(v.count),byPosition=new Map(),p=new T.Vector3();
  for(let i=0;i<v.count;i++){
    // The packed coordinates have 16 bits per component.
    const key=(Math.round(v.getX(i)*32767)*65536+Math.round(v.getY(i)*32767))*65536+Math.round(v.getZ(i)*32767);
    if(!byPosition.has(key))byPosition.set(key,i);
    root[i]=byPosition.get(key);
  }
  function find(i){
    while(root[i]!==i){root[i]=root[root[i]];i=root[i];}
    return i;
  }
  for(let i=0;i<index.length;i+=3){
    const a=find(index[i]);
    root[find(index[i+1])]=a;root[find(index[i+2])]=a;
  }
  const bounds=new Map();
  for(const i of byPosition.values()){
    const k=find(i);
    if(!bounds.has(k))bounds.set(k,new T.Box3());
    bounds.get(k).expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(mesh.matrixWorld));
  }
  const skip=new Set();
  for(const [k,b] of bounds)if(remove(b.min,b.max,b.getSize(new T.Vector3()),b.getCenter(new T.Vector3())))skip.add(k);
  let length=0;
  for(let i=0;i<index.length;i+=3){
    if(skip.has(find(index[i])))continue;
    for(let j=0;j<3;j++)index[length++]=index[i+j];
  }
  g.setIndex(new T.BufferAttribute(index.slice(0,length),1));
}

const close=(x,y)=>Math.abs(x-y)<.003;
function retired(lo,hi,size,c){
  // Nave, choir, sacristy and porch, including the three independent
  // sections of the southern entrance below the new bell gable.
  if(close(lo.y,0)&&hi.y>=4.39&&(close(size.x,.65)||close(size.z,.65)||close(size.x,.85)))return true;
  if(close(c.z,12)&&close(size.z,.65)&&close(hi.y,6.6))return true;
  // The old 36 cm continuous south plinth ran straight across the passage.
  if(close(c.z,6.28)&&close(hi.y,.36)&&size.x>8.2)return true;
  // West blind arches and the returns behind them.
  if(hi.x<-10.08&&lo.x>-10.33&&lo.y>7.90&&hi.y<13.0&&size.z<1.1)return true;
  // Contoured profiles on both sides, paired lights and circular tracery.
  if(lo.y>5.2||size.y<.44)return false;
  const faces=[['x',-10],['x',8],['x',16],['x',21],['x',-4],['x',2],
               ['z',6],['z',-6],['z',3],['z',-3],['z',12]];
  for(const [axis,plane] of faces){
    const offset=Math.abs(c[axis]-plane);
    if(size[axis]<.15&&offset>.235&&offset<.46&&size[axis==='x'?'z':'x']>.19)return true;
  }
  return false;
}

// Indexed strips share normals only along a curve. The flat wall, reveal,
// chamfers, and two sides of the Gothic point each get their own normals.
export class Surface {
  constructor(){this.xyz=[];this.n=[];this.uv=[];this.faces=[];}
  vertex(x,y,z,nx,ny,nz,u,v){
    this.xyz.push(x,y,z);this.n.push(nx,ny,nz);this.uv.push(u,v);
    return this.xyz.length/3-1;
  }
  quad(a,b,c,d,flip=false){
    if(flip)this.faces.push(a,c,b,a,d,c);
    else this.faces.push(a,b,c,a,c,d);
  }
  finish(parent,name,material,shadow=true){
    if(!this.faces.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.faces);
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=shadow;
    parent.add(mesh);return mesh;
  }
}

// Site X and Z are east and south. In a wall section, u runs east or south,
// h is elevation, d points out along +Z or -X (right-handed local frame).
export function rebuildOpenings(model,group,batch){
  const materials={};
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh||o.userData.category!=='architecture')return;
    const name=o.material.name;
    if(name.includes('Kalkputz · CC0')){
      materials.plaster=o.material;
      filterParts(o,retired);
    }else if(name==='Fensterglas'){
      materials.glass=o.material;o.visible=false;
    }else if(name.includes('Vertiefungen')){
      materials.recess=o.material;
      filterParts(o,(lo,hi)=>hi.x<-10);
    }
  });
  if(!materials.plaster)return;
  // Outside the porch the original plinth continues up to the returns.
  for(const s of [-1,1])batch.add('Sockel neben dem Durchgang','box',materials.plaster,-1+s*5.15,.18,6.28,8.30,.36,.10);
  const wall=new Surface(),trim=new Surface(),glass=new Surface(),blind=new Surface();
  let cross,plane,half;
  function vertex(surface,u,h,d,nu,nh,nd,x=u,y=h){
    return cross?surface.vertex(plane-d,h,u,-nd,nh,nu,x*.5,1-y*.5):
      surface.vertex(u,h,plane+d,nu,nh,nd,x*.5,1-y*.5);
  }
  function panel(surface,l,b,r,t,d,side){
    const v=(u,h)=>vertex(surface,u,h,d,0,0,side,cross?-u:u,h);
    surface.quad(v(l,b),v(r,b),v(r,t),v(l,t),side<0);
  }
  function pier(l,r,base,top){
    if(r-l<.0001||top<=base)return;
    for(const s of [-1,1])panel(wall,l,base,r,top,s*half,s);
  }
  function end(u,base,top,s){
    const v=(y,d)=>vertex(wall,u,y,d,s,0,0,d,y);
    wall.quad(v(base,-half),v(top,-half),v(top,half),v(base,half),s<0);
  }
  function cap(l,r,y){
    const v=(u,d)=>vertex(wall,u,y,d,0,1,0,u,d);
    wall.quad(v(l,-half),v(l,half),v(r,half),v(r,-half));
  }
  function reveal(path,back,front){
    let prev,travel=0;
    for(const row of path){
      const {x,y,nx,ny}=row;
      if(prev)travel+=Math.hypot(x-prev.x,y-prev.y);
      const a=vertex(wall,x,y,back,-nx,-ny,0,back,travel);
      const b=vertex(wall,x,y,front,-nx,-ny,0,front,travel);
      if(prev&&!(prev.tip&&row.tip))wall.quad(prev.a,a,b,prev.b);
      prev={...row,a,b};
    }
  }
  function span(surface,path,limit,d,side,above){
    const v=(u,h)=>vertex(surface,u,h,d,0,0,side,cross?-u:u,h);
    let prev;
    for(const {x,y} of path){
      const a=v(x,y),b=v(x,limit);
      if(prev&&x>prev.x+1e-8)surface.quad(prev.a,a,b,prev.b,above?side<0:side>0);
      prev={x,a,b};
    }
  }
  // Sweep a circular section. At the apex each half ends in the same
  // vertical miter plane, so the two beads meet without a hole or a spike.
  function bead(path,d,r,side,full=false){
    const n=full?12:8;
    let prev,travel=0;
    for(const row of path){
      const {x,y,nx,ny,tip}=row;
      if(prev)travel+=Math.hypot(x-prev.x,y-prev.y);
      const begin=trim.xyz.length/3;
      for(let j=0;j<=n;j++){
        const a=full?j*2*Math.PI/n:(j/n-.5)*Math.PI*1.12;
        const u=Math.sin(a),w=Math.cos(a)*side;
        const k=tip?0:nx,h=tip?1/ny:ny;
        vertex(trim,x+k*r*u,y+h*r*u,d+r*w,nx*u,ny*u,w,travel,a*r);
        if(prev&&j&&!(tip&&prev.tip)){
          const a0=prev.begin+j-1,b0=begin+j-1;
          trim.quad(a0,b0,b0+1,a0+1,side<0);
        }
      }
      prev={...row,begin};
    }
  }
  function round(x,y,r){
    return Array.from({length:65},(_,i)=>{
      const t=Math.PI*(1-i/32),nx=Math.cos(t),ny=Math.sin(t);
      return {x:x+nx*r,y:y+ny*r,nx,ny};
    });
  }
  function opening([x,r,base,top,kind],ceiling){
    const path=archPath(x,r,base,top);
    const window=base>0;
    const profiles=kind==='portal'?[[0,.068],[.105,.060],[.21,.052],[.315,.045],[.415,.034]]:
      [[0,.066],[.10,.043],[.18,.026]];
    reveal(path,-half,half);
    if(window){
      pier(x-r,x+r,0,base);cap(x-r,x+r,base);
      span(glass,path,base,0,1,false);
    }
    for(const side of [-1,1]){
      span(wall,path,ceiling,side*half,side,true);
      for(const [offset,rad] of profiles){
        const p=offset===0?path:archPath(x,r+offset,base,top+offset*1.3);
        bead(p,side*half,rad,side);
      }
      if(!window)continue;
      const simple=kind==='simple',d=side*(half-(simple?.015:.025));
      const cy=top-r*.91,cr=r*.34,peak=simple?top-.22:cy-cr*.74;
      // The centre stone mullion is retained from the base mesh.
      for(const s of [-1,1])bead(archPath(x+s*r*.46,r*(simple?.40:.41),base+.032,peak),d,simple?.028:.046,side,true);
      if(!simple)bead(round(x,cy,cr),d,.047,side,true);
    }
  }
  function section(axis,at,lo,hi,ceiling,holes,depth=.65){
    cross=axis==='x';plane=at;half=depth/2;
    let start=lo;
    for(const hole of holes){
      const [x,r]=hole;
      pier(start,x-r,0,ceiling);opening(hole,ceiling);start=x+r;
    }
    pier(start,hi,0,ceiling);
    end(lo,0,ceiling,-1);end(hi,0,ceiling,1);cap(lo,hi,ceiling);
  }
  const nave=x=>[x,.9,2.1,5.9],west=z=>[z,.65,4.2,6.8,'simple'];
  section('z',-6,-10,8,7.8,[nave(-7),nave(-1),nave(5)]);
  section('z',6,-10,8,7.8,[nave(-7),[-1,1,0,3.2],nave(5)]);
  section('x',-10,-6,6,7.8,[west(-3),[0,.9,0,3.15,'portal'],west(3)]);
  section('x',8,-6,6,7.8,[[0,2.4,0,4.7]],.85);
  for(const z of [-3,3]){
    section('z',z,8,16,6,[[10.1,.775,1.7,4.8],[14,.775,1.7,4.8]]);
    section('z',z,16,21,4.4,z>0?[[18.5,.55,0,2.3,'portal']]:[]);
  }
  section('x',16,-3,3,6,[[-2.1,.60,0,2.3]]);
  section('x',21,-3,3,4.4,[[0,.55,1.6,3.5]]);
  section('x',-4,6,12,7.8,[[10.3,.775,1.9,5.5]]);
  section('x',2,6,12,7.8,[[8,.675,2.2,5.1]]);
  section('z',12,-4,2,4.42,[[-1,1.05,0,3.5,'portal']]);
  cross=true;plane=-10;
  for(let i=-3;i<=3;i++){
    const path=archPath(i*1.28,.43,7.92,11.75-Math.abs(i)*.64);
    reveal(path,.085,.23);bead(path,.23,.085,1,true);
    span(blind,path,7.92,.086,1,false);
    if(i===0||Math.abs(i)===2){
      const circle=round(i*1.28,i===0?12.5:10.8,i===0?.36:.26);
      bead(circle,.23,.052,1,true);
      const centre=vertex(blind,i*1.28,i===0?12.5:10.8,.087,0,0,1);
      const rim=circle.map(({x,y})=>vertex(blind,x,y,.087,0,0,1));
      for(let j=1;j<rim.length;j++)blind.faces.push(centre,rim[j],rim[j-1]);
    }
  }
  wall.finish(group,'Mauerwerk und Bogenlaibungen',materials.plaster);
  trim.finish(group,'Bogenprofile und Maßwerk',materials.plaster);
  glass.finish(group,'Gewölbte Fensteröffnungen',materials.glass,false);
  blind.finish(group,'Blendnischen am Westgiebel',materials.recess);
}
