import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Scene,Texture,Vector3,Matrix4} from 'three';
import {Batch} from '../src/architecture.js';
import {buildCommunion} from '../src/communion.js';
import {furnishingParts} from '../src/furnishings.js';
import {seasonParts} from '../src/season-parts.js';
import {churchYear,festival} from '../src/church-year.js';
import {seasonalDisplay} from '../src/festive.js';
import {Vegetation} from '../src/vegetation.js';
import {porchTree} from '../src/porch-tree.js';

const asset=name=>readFile(new URL('../public/assets/'+name,import.meta.url));
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()}));
const parse=async bytes=>(await loader.parseAsync(Uint8Array.from(bytes).buffer,'')).scene;
const bytes=await asset('seasons.glb');
const kit=seasonParts(await parse(bytes));

test('the 20 coloured seasonal Blender meshes load together in under 100 kB',()=>{
  assert.equal(Object.keys(kit).length,20);
  assert(bytes.length<100000);
  for(const {geometry,material} of Object.values(kit)){
    const {position,normal,color}=geometry.attributes;
    assert.equal(position.count,normal.count);
    assert.equal(position.count,color.count);
    assert(normal.array.every(Number.isFinite)&&position.array.every(Number.isFinite));
    assert(material.vertexColors);
  }
});

test('both seven-light stands stay in place through all feasts, distance changes and overlaps',async()=>{
  const scene=new Scene(),batch=new Batch(scene),show=seasonalDisplay(scene,kit);
  const {Seven}=furnishingParts(await parse(await asset('furnishings.glb')));
  buildCommunion(scene,batch,Seven);
  batch.build();
  const used=new Set(),m=new Matrix4();
  for(const year of [2026,2028,2038])for(const {start} of churchYear(year)){
    assert.equal(show(start),festival(start).label);
    const group=scene.getObjectByName('Festschmuck · '+festival(start).label);
    assert(group.children.some(o=>o.userData.seasonPart));
    const wax=scene.getObjectByName('Chor · Seitenkerzen');
    assert.equal(scene.getObjectByName('Chor · Messingleuchter').count,2);
    assert.equal(wax.count,14);
    for(const z of [-1.76,1.76]){
      const positions=new Set();
      for(let i=0;i<wax.count;i++){
        wax.getMatrixAt(i,m);
        const p=new Vector3().setFromMatrixPosition(m);
        if(Math.abs(p.z-z)<.34)positions.add(p.z);
      }
      assert.equal(positions.size,7);
    }
    show.detail(new Vector3(-12,3,2),false);
    for(const mesh of group.children){
      if(mesh.userData.seasonPart)used.add(mesh.name.split(' · ').at(-1));
      assert(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name);
      if(mesh.userData.coarse)assert.equal(mesh.geometry,mesh.userData.coarse);
      assert.equal(mesh.count,mesh.instanceMatrix.count);
    }
    show.detail(new Vector3(13.45,1.66,1.72),false);
    for(const mesh of group.children)if(mesh.userData.full)assert.equal(mesh.geometry,mesh.userData.full);
    show.detail(new Vector3(0,55,0),true);
    assert(!group.visible);
  }
  assert(!used.has('Fir')&&!used.has('Bauble'));
  assert.equal(used.size,10);
  assert.equal(show('2026-02-02'),'');
  assert(!scene.children.some(o=>o.name.startsWith('Festschmuck')));
  assert.equal(scene.getObjectByName('Chor · Seitenkerzen').count,14);
});

test('real tree branches carry buds, flowers, berries and falling leaves only in the right seasons and views',async()=>{
  const model=await parse(await asset('sankt-olof.glb'));
  model.updateMatrixWorld(true);
  const data=JSON.parse(await asset('landscape.json'));
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData(){return {data:[]}}},{get:(target,k)=>target[k]??(()=>{})});
  let v;
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    v=new Vegetation(new Scene(),data,model,false,kit);
  }finally{delete globalThis.document;}
  const porch=v.group.getObjectByName('Jahreslauf · '+porchTree.seed);
  const close=new Vector3(2.4,7.38,22.4);
  const part=(name,root=porch)=>root.getObjectByName('Jahreslauf · '+name);
  const count=name=>part(name).count;
  v.setDate('2026-01-19',650);v.detail(close,false);
  assert(porch.visible&&count('Bud')>0&&count('Whitebeam')===0&&count('Fall')===0);
  v.setDate('2026-04-28',650);
  assert(part('Catkin',v.group).count>0&&part('Ash',v.group).count===0);
  v.setDate('2026-06-05',650);
  assert(part('Ash',v.group).count>0&&count('Whitebeam')>0&&count('Corymb')>0&&count('Fruit')===0);
  v.setDate('2026-10-24',650);
  assert(count('Fall')>0&&count('Fruit')>0&&count('Corymb')===0);
  const full=count('Fruit');
  v.setQuality(true);
  assert(count('Fruit')>0&&count('Fruit')<full);
  v.detail(close,true);assert(!porch.visible);
  v.detail(new Vector3(2,70,20),false);assert(!porch.visible);
  v.detail(close,false);assert(porch.visible);
  v.group.traverse(o=>{
    if(o.isInstancedMesh&&o.name.startsWith('Jahreslauf')){
      assert(o.instanceMatrix.array.every(Number.isFinite));
      assert(Number.isFinite(o.boundingSphere.radius));
    }
  });
  assert.equal(v.group.getObjectByName('Mehlbeerblüten').geometry.attributes.position.count/3,40);
});
