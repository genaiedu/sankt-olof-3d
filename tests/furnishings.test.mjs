import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Group,Box3,Texture,Vector3,Matrix4,PerspectiveCamera,Raycaster} from 'three';
import {installFurnishings,furnishingParts} from '../src/furnishings.js';
import {Batch,detailChurch} from '../src/architecture.js';
import {buildPortals} from '../src/portals.js';
import {buildCommunion} from '../src/communion.js';
import {pointBlocked} from '../src/navigation.js';
import {fittedCollisions} from '../src/fittings.js';

const bytes=await readFile(new URL('../public/assets/furnishings.glb',import.meta.url));
const file=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const kit=furnishingParts(file.scene);
const position=(o,i)=>{
  const m=new Matrix4();
  o.getMatrixAt(i,m);
  return new Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld));
};
test('all seventeen Blender parts retain metric geometry, normals, patina and a small transfer size',()=>{
  assert.equal(Object.keys(kit).length,17);
  assert(bytes.length<300000);
  for(const part of Object.values(kit)){
    const {position,normal,color}=part.geometry.attributes;
    assert.equal(position.count,normal.count);
    assert.equal(position.count,color.count);
    assert(normal.array.every(Number.isFinite));
    assert(position.array.every(Number.isFinite));
    assert(part.material.vertexColors,part.name);
  }
  const b=new Box3().setFromObject(kit.Basin);
  assert(b.max.y>1.02&&b.max.y<1.04&&b.min.y>=0&&b.max.x<.36);
});
for(const seven of [kit.Seven,null]){
  test('two sets of seven candles sit on their own sockets and have matching wicks and flames · '+(seven?'Blender':'fallback'),()=>{
    const scene=new Group(),batch=new Batch(scene);
    buildCommunion(scene,batch,seven);batch.build();scene.updateMatrixWorld(true);
    const lights=scene.getObjectByName('Chor · Kerzenschein'),wax=scene.getObjectByName('Chor · Seitenkerzen'),
      wicks=scene.getObjectByName('Chor · Dochte'),stands=scene.getObjectByName('Chor · Messingleuchter');
    assert.equal(lights.count,16);
    assert.equal(wax.count,14);
    assert.equal(wicks.count,14);
    if(seven)assert.equal(stands.count,2);
    for(let i=0;i<14;i++){
      const c=position(wax,i),w=position(wicks,i),l=position(lights,i);
      const n=i%7-3,side=i<7?-1:1;
      assert(Math.abs(c.x-14.49)<.00001);
      assert(Math.abs(c.z-(side*1.76+n*.104))<.00001);
      assert(Math.abs(c.y-(1.8-Math.abs(n)*.027))<.00001);
      assert.equal(c.x,w.x);assert.equal(c.z,w.z);
      assert.equal(c.x,l.x);assert.equal(c.z,l.z);
      assert(w.y>c.y&&l.y>w.y);
      // A vertical ray through the lip must hit a real brass cup at every wick.
      const ray=new Raycaster(new Vector3(c.x+.03,c.y,c.z),new Vector3(0,-1,0),0,.146);
      const target=seven?stands:scene.getObjectByName('Chor · Leuchterfuß');
      const hit=ray.intersectObject(target,false)[0];
      assert(hit&&Math.abs(hit.distance-.135)<.012,'socket '+i);
    }
    for(const i of [14,15])assert(Math.abs(Math.abs(position(lights,i).z)-.812)<.00001);
  });
}
test('furnishings follow the hinges, share geometry and disappear at distance',async()=>{
  const base=await readFile(new URL('../public/assets/sankt-olof.glb',import.meta.url));
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}});
  let shell;
  try{
    shell=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(base.buffer.slice(base.byteOffset,base.byteOffset+base.byteLength),'')).scene;
  }finally{delete globalThis.self;delete globalThis.createImageBitmap;}
  const added=detailChurch(shell,Array.from({length:10},()=>new Texture({width:1280,height:1920})),kit.Seven);
  assert.equal(added.getObjectByName('Chor · Messingleuchter').count,2);
  assert.equal(added.getObjectByName('Chor · Seitenkerzen').count,14);
  const doors=buildPortals(added);
  const root=installFurnishings(added,kit);
  shell.updateMatrixWorld(true);
  const counts={};
  added.traverseVisible(o=>{if(o.userData.fitting)counts[o.userData.fitting]=(counts[o.userData.fitting]||0)+o.count;});
  assert.equal(counts.PewEnd,added.getObjectByName('Sitzpolster').count);assert.equal(counts.Piping,26);
  assert.equal(counts.Stop,18);assert.equal(counts.PipeCollar,32);
  assert.equal(counts.Escutcheon,12);assert.equal(counts.Chandelier,7);
  assert.equal(counts.RailPanel,10);assert.equal(counts.Console,2);
  const door=added.getObjectByName('Westportal').getObjectByName('Türbeschlag · Escutcheon');
  const first=position(door,0);
  doors.flight(80.25);shell.updateMatrixWorld(true);
  assert(first.distanceTo(position(door,0))>.5);
  doors.flight(0);shell.updateMatrixWorld(true);
  assert(first.distanceTo(position(door,0))<.001);
  const c=new PerspectiveCamera();
  c.position.set(-20,11,30);c.updateMatrixWorld();
  root.traverse(o=>{if(o.isLOD)o.update(c);});
  let drawn=0;root.traverseVisible(o=>{if(o.isMesh)drawn++;});
  assert.equal(drawn,0);
});
test('both sides of the choir remain walkable at the new camera position',async()=>{
  const rows=JSON.parse(await readFile(new URL('../public/assets/collisions.json',import.meta.url)));
  const boxes=fittedCollisions(rows).map(b=>new Box3(new Vector3(b.min[0],b.min[2],-b.max[1]),new Vector3(b.max[0],b.max[2],-b.min[1])));
  for(const s of [-1,1])for(let i=0;i<=36;i++)assert(!pointBlocked(13.45,s*i*2.35/36,boxes));
});
