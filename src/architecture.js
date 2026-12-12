import * as THREE from 'three';
import {finish} from './surfaces.js';

// The wall builder samples a pointed arch at the middle of each strip.
// Join its two bottom corners to the exact arc at the strip boundaries.
// Matching only the bearing faces preserves tracery, mouldings and glazing.
export function smoothReveals(model){
  const arches=[];
  function opening(axis,plane,centre,r,top,extra=0){
    const cuts=[];
    for(const radius of [r,extra])if(radius)for(let i=-12;i<=12;i++)cuts.push(radius*i/12);
    const sorted=[...new Set(cuts)].sort((a,b)=>a-b);
    const a=.345*r, spring=top-1.3*r;
    const rise=u=>Math.sqrt(Math.max(0,(r+a)**2-(Math.abs(u)+a)**2));
    const edges=sorted.map((u,i)=>({
      u, y:spring+rise(u),
      adjacent:sorted.slice(Math.max(0,i-1),i+2).map(v=>spring+rise((v+u)/2))
    }));
    arches.push({axis,plane,centre,r,top,spring,a,edges});
  }
  opening('x',-10,0,.9,3.15);
  for(const z of [-3,3])opening('x',-10,z,.65,6.8);
  for(const z of [-6,6])for(const x of [-7,-1,5]){
    if(x===-1&&z===6)opening('z',z,x,1,3.2);
    else opening('z',z,x,.9,5.9);
  }
  for(const z of [-3,3])for(const x of [10.1,14])opening('z',z,x,.775,4.8);
  opening('x',16,-2.1,.6,2.3);opening('z',3,18.5,.55,2.3);
  opening('x',21,0,.55,3.5);opening('x',-4,10.3,.775,5.5);
  opening('x',2,8,.675,5.1);opening('z',12,-1,1.05,3.5,.9);

  const p=new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh||o.userData.category!=='architecture'||!o.material.name.includes('Kalkputz · CC0'))return;
    const {position,normal}=o.geometry.attributes;
    const inverse=o.matrixWorld.clone().invert();
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      if(p.y<1.38||p.y>6.81)continue;
      for(const {axis,plane,centre,r,top,spring,a,edges} of arches){
        if(p.y<spring-.002||p.y>top+.002||Math.abs(Math.abs(p[axis]-plane)-.325)>.002)continue;
        const u=(axis==='x'?p.z:p.x)-centre;
        if(Math.abs(u)>r+.002)continue;
        const edge=edges.find(e=>Math.abs(u-e.u)<.002&&e.adjacent.some(h=>Math.abs(p.y-h)<.002));
        if(!edge)continue;
        p.y=edge.y;p.applyMatrix4(inverse);position.setXYZ(i,p.x,p.y,p.z);
        if(normal.getY(i)<-.99){
          const slope=-Math.sign(edge.u)*(Math.abs(edge.u)+a)/(r+a);
          normal.setXYZ(i,axis==='z'?slope:0,-(edge.y-spring)/(r+a),axis==='x'?slope:0);
        }
        break;
      }
    }
    position.needsUpdate=normal.needsUpdate=true;
  });
}

// The relief on the bell gable was taller than its backing steps. Shorten
// each little blind arch and its rim together, leaving the central louvres,
// coping and wall mesh untouched. GLB positions are quantized in mesh space.
export function seatBlindArches(model){
  const point=new THREE.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh||o.userData.category!=='architecture'||!o.material.name.includes('Kalkputz'))return;
    const pos=o.geometry.attributes.position, inverse=o.matrixWorld.clone().invert();
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      const u=Math.abs(point.x+1);
      if(point.y<7.95||point.z<12.228||point.z>12.345||u<1.293||u>2.73)continue;
      const bay=Math.round((u-1.52)/.49);
      if(bay<0||bay>2||Math.abs(u-1.52-bay*.49)>.221)continue;
      // Each relief sits wholly inside the narrowest step that it touches.
      const ceiling=[10.96,9.86,8.75][bay];
      point.y=8+(point.y-8)*(ceiling-8)/(12.65-bay*.98-8);
      point.applyMatrix4(inverse);
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    pos.needsUpdate=true;
  });
}

// Share geometry and materials across all repeated mouldings and fittings.
export class Batch {
  constructor(parent){this.parent=parent;this.items=new Map();this.temp=new THREE.Object3D();}
  add(name,shape,mat,x,y,z,w,h,d,yaw=0,tilt=0,roll=0,tint=0xffffff){
    const key=shape+mat.uuid;
    if(!this.items.has(key))this.items.set(key,{name,shape,mat,parts:[]});
    const o=this.temp;
    o.position.set(x,y,z);o.rotation.set(tilt,yaw,roll,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
    this.items.get(key).parts.push([o.matrix.clone(),new THREE.Color(tint)]);
  }
  build(shadow=true){
    for(const {name,shape,mat,parts} of this.items.values()){
      const geo=shape==='box'?new THREE.BoxGeometry():shape==='ball'?new THREE.SphereGeometry(.5,8,6):new THREE.CylinderGeometry(.5,.5,1,shape==='oct'?8:12);
      const mesh=new THREE.InstancedMesh(geo,mat,parts.length);
      mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=shadow;
      parts.forEach(([matrix,col],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col);});
      this.parent.add(mesh);
    }
    this.items.clear();
  }
}

// Both older north downpipes partly protruded through the plaster. Remove
// just their tubes from the combined ironwork before fitting the new runs.
function removeOldDrains(model){
  const point=new THREE.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||o.userData.category!=='architecture'||o.material.name!=='Schmiedeeisen')return;
    const g=o.geometry,idx=g.index.array,kept=[];
    const drain=i=>{
      point.fromBufferAttribute(g.attributes.position,i).applyMatrix4(o.matrixWorld);
      const {x,y,z}=point;
      return (Math.abs(x+9.4)<.05||Math.abs(x-7.5)<.05)&&(y<.24||y>6.89)&&y<7.68&&y>.17&&Math.abs(z+6.31)<.112;
    };
    for(let i=0;i<idx.length;i+=3){
      if(!drain(idx[i])||!drain(idx[i+1])||!drain(idx[i+2]))kept.push(idx[i],idx[i+1],idx[i+2]);
    }
    g.setIndex(kept);
  });
}

export function detailChurch(model){
  smoothReveals(model);
  seatBlindArches(model);
  removeOldDrains(model);
  const group=new THREE.Group();group.name='Maueranschlüsse, Portale und Innenausbau';
  const batch=new Batch(group);
  const mat=(color,kind,roughness=.86,metalness=0)=>finish(new THREE.MeshStandardMaterial({color,roughness,metalness}),kind);
  const pipe=mat('#4b4943','',.46,.48),oak=mat('#67402b','timber'),lime=mat('#e2dbca','lime'),
    stone=mat('#a39988','rock'),dark=mat('#403b32','timber'),paint=mat('#37504c','timber'),
    gold=mat('#bd9354','',.38,.67),ivory=mat('#bfb395','timber'),bronze=mat('#56402d','',.57,.52);
  const box=(m,...p)=>batch.add('Profile und Beschläge','box',m,...p);
  const rod=(m,...p)=>batch.add('Metallarbeiten','rod',m,...p);

  // Local span along X, with +Z pointing out of the building.
  function eaves(x,z,dir,span,h,drains){
    const side=(u,y,v)=>[x+Math.cos(dir)*u+Math.sin(dir)*v,y,z-Math.sin(dir)*u+Math.cos(dir)*v];
    box(lime,...side(0,h-.154,.012),span,.21,.115,dir);
    box(lime,...side(0,h-.045,.062),span,.092,.19,dir);
    rod(pipe,...side(0,h-.067,.161),.123,span,.123,dir,0,Math.PI/2);
    const count=Math.floor(span/.88);
    for(let i=1;i<=count;i++)rod(pipe,...side((i/(count+1)-.5)*span,h-.067,.161),.14,.033,.14,dir,0,Math.PI/2);
    for(const u of drains){
      rod(pipe,...side(u,h/2,.095),.084,h-.32,.084);
      rod(pipe,...side(u,h-.165,.13),.105,.18,.105,dir,.42);
      rod(pipe,...side(u,.156,.149),.093,.165,.093,dir,-.83);
      for(let y=.4;y<h-.36;y+=1.67){
        rod(pipe,...side(u,y,.095),.105,.055,.105);
        box(pipe,...side(u,y,.039),.04,.066,.094,dir);
      }
    }
  }
  eaves(-1,-6.325,Math.PI,17.1,7.8,[-8.23,8.23]);
  eaves(-6.935,6.325,0,5.22,7.8,[-2.35]);
  eaves(4.94,6.325,0,5.22,7.8,[2.32]);
  eaves(-4.325,9.1,-Math.PI/2,5.77,7.8,[2.57]);
  eaves(2.325,9.1,Math.PI/2,5.77,7.8,[-2.57]);
  for(const s of [-1,1]){
    eaves(12.2,3.325*s,s>0?0:Math.PI,7.7,6,[3.49*s]);
    eaves(18.64,3.325*s,s>0?0:Math.PI,4.99,4.4,[2.15*s]);
    // Close the west gable reveal below the stepped wall.
    box(lime,-10.193,7.785,3*s,.32,.115,6);
    box(lime,-10.198,7.693,3*s,.284,.064,6);
  }
  // The shed's exported roof was open at both ends.
  for(const x of [29,35]){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([x,2.485,-10.7,x,2.485,-7.3,x,3.65,-9],3));
    g.computeVertexNormals();
    const m=lime.clone();m.side=THREE.DoubleSide;finish(m,'lime',true);
    const face=new THREE.Mesh(g,m);face.castShadow=face.receiveShadow=true;group.add(face);
  }

  // Stone thresholds, open leaves recessed along the jambs and strap hinges.
  function portal(x,z,dir,width){
    const at=(u,y,v)=>[x+Math.cos(dir)*u+Math.sin(dir)*v,y,z-Math.sin(dir)*u+Math.cos(dir)*v];
    for(let j=0;j<3;j++){
      box(stone,...at((j-1)*width*.36,.003,.55),width*.36-.008,.034,.53,dir);
    }
    for(const s of [-1,1]){
      const u=s*(width/2-.078);
      for(let i=0;i<7;i++)box(oak,...at(u,1.022,.262-i*.133),.081,2,.131,dir,0,0,i%3===0?0xeee4d5:0xffffff);
      for(const h of [.26,1.13,1.81]){
        box(bronze,...at(u-s*.05,h,-.127),.024,.059,.84,dir);
        for(let i=0;i<4;i++)batch.add('Türnägel','ball',bronze,...at(u-s*.067,h,.18-i*.19),.032,.032,.032);
      }
      box(oak,...at(u,2.043,-.139),.114,.078,.953,dir);
      box(stone,...at(s*(width/2+.24),.135,.31),.44,.27,.25,dir);
    }
  }
  portal(-10,0,-Math.PI/2,1.8);
  portal(-1,12,0,2.1);
  // A timber lining below the porch roof closes the view into the attic.
  box(oak,-1,6.27,9,5.56,.105,5.6);
  for(let i=-2;i<=2;i++)box(dark,-1,6.14,9+i*1.03,5.62,.175,.13);
  for(const sign of [-1,1])box(oak,-1+sign*2.59,6,9,.195,.22,5.48);

  // The canopy, organ and retable need visible load paths to the floor or wall.
  for(const dx of [-.54,.54]){
    box(paint,6.7+dx,3.44,5.54,.105,1.83,.146);
    box(oak,6.7+dx,4.03,5.37,.11,.105,.67,0,-.52);
    box(paint,-9.21,.22,-3+dx*2.8,.51,.44,.28);
  }
  for(const [h,r,m] of [[1.32,.81,oak],[1.41,.94,gold],[1.52,.93,ivory],[2.44,.93,ivory],[4.155,1.06,gold],[4.46,1.03,oak]]){
    batch.add('Kanzelgesimse','oct',m,6.7,h,4.9,2*r,.075,2*r);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    rod(gold,6.7+.9*Math.cos(a),1.99,4.9+.9*Math.sin(a),.045,.93,.045);
  }
  box(dark,15.14,1.89,0,.37,1.23,2.64);
  box(oak,15.12,2.38,0,.36,.15,4.98);
  box(gold,14.921,2.414,0,.057,.044,4.99);
  box(oak,15.12,4.2,0,.38,.119,5.02);
  for(const z of [-1.12,-.56,0,.56,1.12]){
    box(paint,14.922,1.90,z,.052,.79,.47);
    for(const y of [1.50,2.30])box(gold,14.888,y,z,.022,.035,.49);
    for(const side of [-1,1])box(gold,14.888,1.9,z+.243*side,.022,.8,.026);
  }
  // Turned rails and panel frames follow the exported pew spacing.
  for(const side of [-1,1]){
    box(oak,10,1.025,1.35*side,.21,.07,1.64);
    for(let i=0;i<8;i++)rod(gold,9.905,.56,side*(.66+i*.197),.027,.69,.027);
  }
  for(let row=0;row<10;row++){
    const x=-8.6+row*1.32;if(x>-2.2&&x<-.2)continue;
    for(const nave of [-3,3])for(const s of [-1,1]){
      const z=nave+s*.56;
      for(const y of [.123,.934])box(ivory,x,y,z,.651,.036,.034);
      for(const dx of [-.318,.318])box(ivory,x+dx,.53,z,.034,.842,.034);
      box(dark,x,.066,z+s*.068,.771,.113,.156);
      box(ivory,x-.27,1.101,nave+1.65*s,.134,.061,2.16);
    }
  }
  batch.build();model.add(group);return group;
}
