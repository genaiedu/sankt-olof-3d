import {glassInlays} from './glas.js';
import {stonePattern,leadLines} from './tracery.js';
import * as T from 'three';
import {windowGlass} from './glazing.js';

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
// These are the individual mullions and iron bars in the packed Blender
// base. Remove only parts within a window, never the metalwork on the doors.
const apertures=[
  ...[-6,6].flatMap(z=>[-7,-1,5].filter(x=>x!==-1||z<0).map(x=>['z',z,x,.9,2.1,5.9])),
  ...[-3,3].flatMap(z=>[10.1,14].map(x=>['z',z,x,.775,1.7,4.8])),
  ...[-3,3].map(z=>['x',-10,z,.65,4.2,6.8]),
  ['x',-4,10.3,.775,1.9,5.5],['x',2,8,.675,2.2,5.1],['x',21,0,.55,1.6,3.5]
];
function oldWindowPart(lo,hi,size,c,iron){
  return apertures.some(([axis,plane,x,r,base,top])=>{
    const u=axis==='x'?'z':'x',offset=Math.abs(c[axis]-plane);
    return lo.y>base-.05&&hi.y<top+.03&&Math.abs(c[u]-x)<r&&
      (iron?offset<.02&&size[axis]<.04&&Math.min(size[u],size.y)<.04:
        offset>.27&&offset<.33&&size[u]<.11&&size[axis]<.11&&size.y>1);
  });
}
function retired(lo,hi,size,c){
  // Nave, choir, sacristy and porch, including the three independent
  // sections of the southern entrance below the new bell gable.
  if(close(lo.y,0)&&hi.y>=4.39&&(close(size.x,.65)||close(size.z,.65)||close(size.x,.85)))return true;
  if(close(c.z,12)&&close(size.z,.65)&&close(hi.y,6.6))return true;
  // The old 36 cm continuous south plinth ran straight across the passage.
  if(close(c.z,6.28)&&close(hi.y,.36)&&size.x>6.2)return true;
  // The new west end replaces the old triangular core, five courses,
  // applied blind arches and the front of the south-west corner building.
  if(close(lo.y,7.8)&&lo.x>-10.08&&hi.x<-9.69&&hi.y<=13.503&&
      (close(size.x,.35)||close(size.x,.34)))return true;
  if(close(c.x,-10.10)&&close(c.z,6.02)&&close(size.y,10.9)&&close(size.z,1.18))return true;
  if(hi.x<-10.08&&lo.x>-10.33&&lo.y>7.90&&hi.y<13.0&&size.z<1.1)return true;
  if(close(c.x,-10)&&close(lo.y,7.89)&&close(c.z,-6))return true;
  if(close(c.x,-10)&&close(lo.y,7.935)&&close(Math.abs(c.z+6),.72))return true;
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
      filterParts(o,(...p)=>retired(...p)||oldWindowPart(...p,false));
    }else if(name==='Naturstein'){
      // Rebuild only the 14 straight slabs under the old, narrower openings.
      materials.sill=o.material;
      filterParts(o,(lo,hi,size,c)=>close(size.y,.15)&&apertures.some(([axis,plane,x,r,base])=>{
        const u=axis==='x'?'z':'x';
        return close(c[axis],plane)&&close(c[u],x)&&close(c.y,base-.06)&&
          close(size[axis],.98)&&close(size[u],2*r+.28);
      }));
    }else if(name==='Fensterglas'){
      o.visible=false;
    }else if(name.includes('Vertiefungen')){
      filterParts(o,(lo,hi)=>hi.x<-10);
    }else if(name.startsWith('Rote Dachziegel')){
      filterParts(o,(lo,hi,size,c)=>
        (close(c.x,-10)&&close(size.z,1.3)&&close(size.x,.72)&&lo.y>8.9)||
        (lo.x>-10.65&&hi.x<-9.35&&hi.z<-5.25&&lo.y>8.11&&hi.y<8.65));
    }else if(name==='Schmiedeeisen'){
      filterParts(o,(lo,hi,size,c)=>
        oldWindowPart(lo,hi,size,c,true)||
        (close(c.x,-10.115)&&close(c.z,0)&&close(c.y,9.25))||
        (close(c.x,-10.662)&&close(Math.abs(c.z-6.02),.37)&&close(size.z,.095))||
        (close(c.x,-10.488)&&close(Math.abs(c.z+6),.27)&&close(size.y,.10))||
        (close(c.x,-10)&&close(c.y,8.05)&&close(Math.abs(c.z+6),.73)));
    }
  });
  if(!materials.plaster)return;
  // End the exterior plinth inside each side wall of the porch.
  for(const s of [-1,1])batch.add('Außensockel','box',materials.plaster,-1+s*6.15,.18,6.28,6.30,.36,.10);
  const wall=new Surface(),trim=new Surface(),glass=new Surface(),stone=new Surface(),lead=new Surface(),windows=[];
  const colorGlass=glassInlays();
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
    // Set the north choir pier back within the wall thickness. The relief
    // and its corbel must clear the passage behind the communion rail.
    if(!cross&&plane===-3&&l<11.5&&r>12.5&&base===0&&top===6){
      panel(wall,l,base,r,top,-half,-1);
      panel(wall,l,base,11.46,top,half,1);
      panel(wall,12.54,base,r,top,half,1);
      panel(wall,11.46,base,12.54,3.55,.02,1);
      panel(wall,11.46,3.55,12.54,top,half,1);
      for(const s of [-1,1]){
        const v=(y,d)=>vertex(wall,12+s*.54,y,d,-s,0,0,d,y);
        wall.quad(v(0,.02),v(3.55,.02),v(3.55,half),v(0,half),s>0);
      }
      const soffit=(x,d)=>vertex(wall,x,3.55,d,0,-1,0,x,d);
      wall.quad(soffit(11.46,.02),soffit(12.54,.02),soffit(12.54,half),soffit(11.46,half));
      return;
    }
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
  // The inside is a continuous splayed reveal. The external moulding
  // steps back towards a single tracery screen in the middle of the wall.
  function windowOpening(x,r,base,top,simple,ceiling){
    const outward=cross?(plane===2||plane===21?-1:1):Math.sign(plane);
    const path=archPath(x,r,base,top,1.3*r,32);
    const {stone:frame,holes,apex,R}=stonePattern(x,r,base,top,simple,archPath);
    if(!cross&&!simple)colorGlass.window(x,plane,base,R,apex,holes);
    const section=(ratio,depth)=>{
      const radius=r*ratio,head=top-(1-ratio)*r*1.3;
      return {points:archPath(x,radius,base,head,1.3*radius,32),d:outward*depth};
    };
    // At the west end the reveals take up more of the outer arch.
    const inset=R/r-.01,step=(1-inset)/3;
    const bands=[section(1,-half),section(inset,-.075),section(inset,.103),
      section(inset+step,.112),section(inset+step,.187),section(1-step,.20),
      section(1-step,.276),section(1,half)];
    for(let k=1;k<bands.length;k++){
      const [a,b]=outward>0?[bands[k-1],bands[k]]:[bands[k],bands[k-1]];
      let prev;
      for(let j=0;j<a.points.length;j++){
        const p=a.points[j],q=b.points[j];
        const nz=(p.nx*(q.x-p.x)+p.ny*(q.y-p.y))/(b.d-a.d);
        const scale=1/Math.hypot(1,nz);
        const v=(t,d)=>vertex(wall,t.x,t.y,d,-p.nx*scale,-p.ny*scale,nz*scale,d,t.y);
        const l=v(p,a.d),h=v(q,b.d);
        if(prev&&!(p.tip&&prev.tip))wall.quad(prev.l,l,h,prev.h);
        prev={l,h,tip:p.tip};
      }
    }
    pier(x-r,x+r,0,base);cap(x-r,x+r,base);
    // Flat inside sill and a projecting stone drip. The side windows have
    // two further courses, visible against the white wall on photos 02/05.
    function sill(y,depth,width,height,thickness){
      const pos=cross?[plane-outward*depth,y,x]:[x,y,plane+outward*depth];
      batch.add('Fensterbänke','box',materials.sill??materials.plaster,...pos,
        cross?thickness:width,height,cross?width:thickness);
    }
    sill(base-.023,.026,2*r+.07,.078,2*half+.15);
    if(!simple){
      sill(base-.108,half+.051,2*r+.16,.092,.146);
      sill(base-.194,half+.074,2*r+.25,.08,.173);
    }
    for(const side of [-1,1])span(wall,path,ceiling,side*half,side,true);
    if(!simple){
      // A thin projecting hood stops at the springing, with two short returns.
      const overhang=.19*r,hood=archPath(x,r+overhang,base,top+1.3*overhang).slice(1,-1);
      bead(hood,outward*half,.031,outward);
      for(const s of [-1,1]){
        const u=x+s*(r+overhang),h=hood[0].y;
        const pos=cross?[plane-outward*(half+.023),h,u+s*.061]:[u+s*.061,h,plane+outward*(half+.023)];
        batch.add('Tropfkanten der Seitenfenster','box',materials.plaster,...pos,cross?.082:.174,.064,cross?.174:.082);
      }
    }
    const position=frame.attributes.position,normal=frame.attributes.normal;
    for(let i=0;i<position.count;i++){
      const u=position.getX(i),v=position.getY(i);
      const n=vertex(stone,u,v,position.getZ(i)-.0625,normal.getX(i),normal.getY(i),normal.getZ(i));
      stone.faces.push(n);
    }
    frame.dispose();
    // The lead is embedded just outside the clear glass. Both faces of a
    // strip share a material and all fourteen frames share a single batch.
    leadLines(holes,simple,(ax,ay,bx,by)=>{
      const k=.006/Math.hypot(bx-ax,by-ay),dx=(by-ay)*k,dy=(ax-bx)*k;
      const v=(a,b)=>vertex(lead,a,b,outward*.006,0,0,outward);
      lead.quad(v(ax+dx,ay+dy),v(bx+dx,by+dy),v(bx-dx,by-dy),v(ax-dx,ay-dy),outward<0);
    });
    span(glass,archPath(x,R,base,apex),base,0,outward,false);
    const centre=cross?[plane+outward*half,base,x]:[x,base,plane-outward*half];
    windows.push({centre,normal:cross?[-outward,0,0]:[0,0,outward],r,height:top-base,
      profile:simple?'west':'tracery',lights:holes.length});
  }
  function opening([x,r,base,top,kind],ceiling){
    if(base>0)return windowOpening(x,r,base,top,kind==='simple',ceiling);
    const path=archPath(x,r,base,top);
    const profiles=kind==='portal'?[[0,.068],[.105,.060],[.21,.052],[.315,.045],[.415,.034]]:
      [[0,.066],[.10,.043],[.18,.026]];
    reveal(path,-half,half);
    for(const side of [-1,1]){
      span(wall,path,ceiling,side*half,side,true);
      for(const [offset,rad] of profiles){
        const p=offset===0?path:archPath(x,r+offset,base,top+offset*1.3);
        bead(p,side*half,rad,side);
      }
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
  // The lateral panes on 02 and 05 are wider in proportion to their
  // height than the high west windows in 04. Keep the existing sill levels.
  const nave=x=>[x,1.21,2.1,5.9],west=z=>[z,.73,4.2,6.8,'simple'];
  section('z',-6,-10,8,7.8,[nave(-7),nave(-1),nave(5)]);
  section('z',6,-10,8,7.8,[nave(-7),[-1,1,0,3.2],nave(5)]);
  section('x',-10,-6,6,7.8,[west(-3),[0,.9,0,3.15,'portal'],west(3)]);
  section('x',8,-6,6,7.8,[[0,2.4,0,4.7]],.85);
  for(const z of [-3,3]){
    section('z',z,8,16,6,[[10.1,.94,1.7,4.8],[14,.94,1.7,4.8]]);
    section('z',z,16,21,4.4,z>0?[[18.5,.55,0,2.3,'portal']]:[]);
  }
  section('x',16,-3,3,6,[[-2.1,.60,0,2.3]]);
  section('x',21,-3,3,4.4,[[0,.55,1.6,3.5]]);
  section('x',-4,6,12,7.8,[[10.3,1.06,1.9,5.5]]);
  section('x',2,6,12,7.8,[[8,.86,2.2,5.1]]);
  section('z',12,-4,2,4.42,[[-1,1.05,0,3.5,'portal']]);
  wall.finish(group,'Mauerwerk und Bogenlaibungen',materials.plaster);
  trim.finish(group,'Bogenprofile und Maßwerk',materials.plaster);
  stone.finish(group,'Fenster · Steinmaßwerk',materials.plaster);
  const metal=new T.MeshStandardMaterial({color:'#3c3835',metalness:.37,roughness:.65,side:T.DoubleSide});
  lead.finish(group,'Fenster · Bleiruten',metal);
  const panes=glass.finish(group,'Gewölbte Fensteröffnungen',windowGlass(),false);
  panes.userData.windows=windows;
  colorGlass.finish(group);
  panes.receiveShadow=false;panes.userData.noOcclusion=true;panes.renderOrder=1;
}
