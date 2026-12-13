import * as T from 'three';
import {finish} from './surfaces.js';
import {organBay} from './instruments.js';
import {endShift} from './fittings.js';

// Expand meshopt's normalized attributes before applying the Blender transforms.
export function unpackParts(scene,names){
  scene.updateMatrixWorld(true);
  const parts={};
  for(const name of names){
    const source=scene.getObjectByName(name);
    if(!source?.geometry?.attributes.color)throw new Error('Fehlendes Modellteil: '+name);
    const geometry=source.geometry.clone();
    // In particular, do not write metres back into normalized int16 attributes.
    for(const key of ['position','normal']){
      const a=geometry.getAttribute(key);
      const expanded=new T.BufferAttribute(new Float32Array(3*a.count),3);
      for(let i=0;i<a.count;i++)expanded.setXYZ(i,a.getX(i),a.getY(i),a.getZ(i));
      geometry.setAttribute(key,expanded);
    }
    geometry.applyMatrix4(source.matrixWorld);
    const piece=new T.Mesh(geometry,source.material);
    piece.name=name;
    piece.castShadow=piece.receiveShadow=true;
    parts[name]=piece;
  }
  return parts;
}

const names=['Basin','Seven','Chain','Chandelier','Console','Cup','Escutcheon','Fleuron','PageEdges',
  'Pendant','PewEnd','PipeCollar','Piping','RailPanel','Spiral','Stop','StopPlate'];
export function furnishingParts(model){
  const parts=unpackParts(model,names);
  for(const [key,p] of Object.entries(parts)){
    const kind=key==='Basin'?'rock':key==='Piping'?'cloth':key==='PipeCollar'?'organMetal':
      ['PewEnd','RailPanel','Console'].includes(key)?'timber':p.material.metalness>.38?'gilding':'';
    finish(p.material,kind);
  }
  return parts;
}

// Each group shares one draw call per repeated part. The original form and
// silhouette remain at a distance. Group origins are local to the object.
export function installFurnishings(details,parts){
  const old=details.getObjectByName('Taufstein · ausgehöhlte Kuppa');
  const bowl=parts.Basin.clone();
  bowl.name='Taufstein · behauener Stein';
  old.parent.add(bowl);
  const local=new T.LOD();
  local.name='Taufstein · Becken';
  local.position.y=.54;
  old.parent.add(local);
  for(const [o,d] of [[bowl,0],[old,5.4]]){
    o.position.y=-.54;
    local.addLevel(o,d,.13);
  }
  old.visible=false;
  const root=new T.Group();
  root.name='Innenausstattung · Blender';
  details.add(root);
  const turn=Math.PI/2, step=Math.PI/4;
  function location(label,x,y,z,range=7,parent=root){
    const lod=new T.LOD(),near=new T.Group(),far=new T.Group();
    lod.name='Detail · '+label;
    lod.position.set(x,y,z);
    lod.addLevel(near,0);
    lod.addLevel(far,range,.13);
    far.visible=false;
    parent.add(lod);
    const batches=new Map(),tmp=new T.Object3D();
    function place(key,px,py,pz,yaw=0,w=1,h=w,d=w,pitch=0){
      tmp.position.set(px-x,py-y,pz-z);
      tmp.rotation.set(pitch,yaw,0,'YXZ');
      tmp.scale.set(w,h,d);
      tmp.updateMatrix();
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(tmp.matrix.clone());
    }
    function build(){
      for(const [key,transforms] of batches){
        const {geometry,material}=parts[key];
        const mesh=new T.InstancedMesh(geometry,material,transforms.length);
        mesh.name=label+' · '+key;
        transforms.forEach((v,i)=>mesh.setMatrixAt(i,v));
        mesh.receiveShadow=true;
        mesh.castShadow=false;
        mesh.userData.fitting=key;
        near.add(mesh);
      }
    }
    return {place,build};
  }
  for(const nave of [-3,3]){
    for(const half of [-1,1]){
      const {place,build}=location('Gestühl',half<0?-5.7:1.55,.65,nave,7.6);
      for(let row=0;row<10;row++){
        const x=-8.6+row*1.32;
        if((x<0?-1:1)!==half||(x>-2.2&&x<-.2)||organBay(x,nave))continue;
        for(const s of [-1,1]){
          if(row===7&&nave*s<0)continue;
          const trim=nave*s<0?endShift(x):0;
          place('PewEnd',x,.535,nave+s*.551,s<0?0:Math.PI);
          place('Piping',x+.006,.55,nave+s*(1.65-trim/2),0,1,1,1-trim/1.9);
        }
      }
      build();
    }
  }
  {
    const {place,build}=location('Orgel',-8.28,1.98,-3,6.6);
    for(let i=-6;i<=6;i++){
      const t=Math.abs(i)/6, r=.046+.009*t;
      place('PipeCollar',-8.537-.062*t*t,3.636+.102*t*t,-3-i*.115,0,r);
    }
    for(let i=0;i<19;i++)place('PipeCollar',-8.609,1.793,-3-(i-9)*.061,0,.025);
    for(const s of [-1,1]){
      place('StopPlate',-8.269,1.162,-3-s*.749,turn);
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)
        place('Stop',-8.179,1.037+j*.125,-3-s*(.642+i*.102),0,1,1,1,turn);
    }
    build();
  }
  {
    const {place,build}=location('Taufleuchter',6.91,.85,-3,5);
    place('Cup',6.91,1.021,-3,0,1.225);
    place('Pendant',6.91,.871,-3,0,.45);
    build();
  }
  for(const [x,y,z] of [[-4.25,4.96,-3],[-6,4.4,3],[0,4.4,-3],[0,4.4,3],[5,4.4,-3],[5,4.4,3],[12,4.39,0]]){
    const {place,build}=location('Kronleuchter',x,y,z,7.25);
    place('Chandelier',x,y,z);
    place('Pendant',x,y-.849,z,0,.77);
    const span=(7-y-.52)/2;
    for(let i=0;i<2;i++)place('Chain',x,y+.52+span*i,z,0,1,span,1);
    for(const [r,h] of [[.8,.12],[.51,.67]])for(let i=0;i<8;i++){
      place('Cup',x+r*Math.cos(i*step),y+h,z+r*Math.sin(i*step));
    }
    build();
  }
  {
    const {place,build}=location('Kanzel',6.76,2.63,4.6,7.2);
    function at(key,a,u,y,d,s){
      place(key,6.76+Math.cos(a)*u+Math.sin(a)*d,y,4.6-Math.sin(a)*u+Math.cos(a)*d,a,s);
    }
    for(let i=-1;i<=3;i++){
      const a=-turn+(i-.5)*step;
      for(const s of [-1,1])at('Spiral',a,s*.063,2.071,.932,.908);
      at('Fleuron',a,0,2.445,.954,.82);
    }
    for(let i=-2;i<=3;i++)at('Fleuron',-turn+i*step,0,4.299,.906,1.18);
    for(const s of [-1,1])at('Cup',-turn-step/2+s*.54,0,2.888,.811,.42);
    place('Pendant',6.76,.545,4.6,0,.87);
    build();
  }
  {
    const {place,build}=location('Altarschranke',11.9,.8,0,7);
    for(const s of [-1,1]){
      for(let i=-1;i<=1;i++)place('RailPanel',11.81-s*.087,.57,i*3.32/3,-s*turn);
      for(const side of [-1,1])place('RailPanel',12.445,.57,side*1.66+s*.087,s<0?Math.PI:0,1.175,1,1);
      place('Cup',14.325,1.627,.812*s,0,.72);
      place('Pendant',14.325,1.441,.812*s,0,.323);
    }
    build();
  }
  {
    const {place,build}=location('Trinitätsaltar',.6,2.45,0,6.6);
    for(const s of [-1,1]){
      place('Cup',.161,1.203,s*.594,0,.51);
      for(const y of [2.216,3.314,3.568])place('Pendant',.606,y,s*.503,0,.245);
    }
    for(let i=-3;i<=3;i++)place('Fleuron',.488,3.908,i*.149,-turn,.78);
    build();
  }
  {
    const {place,build}=location('Marienaltar',-7.42,1.42,-5.45,5);
    for(const s of [-1,1]){
      place('Cup',-7.42+s*.64,.995,-4.975,0,.386);
      for(const y of [1.052,1.837])place('Pendant',-7.42+s*.277,y,-5.435,0,.102);
    }
    for(let i=-2;i<=2;i++)place('Fleuron',-7.42+i*.112,2.035,-5.308,0,.48);
    build();
  }
  {
    const {place,build}=location('Annenaltar',-2.5,1.45,5.32,5);
    for(const s of [-1,1])place('Cup',-2.5+s*.315,1.074,5.019,0,.39);
    for(let i=-2;i<=2;i++)place('Fleuron',-2.5+i*.118,2.116,5.259,Math.PI,.68);
    place('PageEdges',-2.5-Math.sin(.21)*.14,.957,5.029-Math.cos(.21)*.14,Math.PI+.21);
    build();
  }
  {
    const {place,build}=location('Olafskonsole',12,1.61,-2.72,6);
    for(const s of [-1,1])place('Console',12+s*.225,1.067,-2.863);
    build();
  }
  // The door fittings are children of the hinges. They follow seeking,
  // reverse walking and the scripted opening without another animation.
  for(const name of ['Westportal','Vorhalle','Südportal']){
    const portal=details.getObjectByName(name);
    if(!portal)continue;
    for(const leaf of portal.children.filter(o=>o.isGroup)){
      const u=Math.sign(leaf.position.x)*.091-leaf.position.x;
      const {place,build}=location('Türbeschlag',u,1.084,0,4,leaf);
      for(const s of [-1,1])place('Escutcheon',u,1.084,s>0?.012:-.09,s>0?0:Math.PI);
      build();
    }
  }
  return root;
}
