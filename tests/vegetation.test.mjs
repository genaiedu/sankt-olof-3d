import test from 'node:test';
import assert from 'node:assert/strict';
import {phenology} from '../src/phenology.js';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Scene,Texture,ShaderLib} from 'three';
import {Vegetation} from '../src/vegetation.js';
import {AlphaAwareSSAOPass} from '../src/AlphaAwareSSAOPass.js';

test('seasonal windows follow the Swedish calendar without jumps at midnight',()=>{
  const april=phenology('2026-04-28'),may=phenology('2026-05-10'),june=phenology('2026-06-05');
  assert.equal(april.ash.flowers,1);
  assert.equal(april.ash.leaves,0);
  assert(may.whitebeam.leaves>.8&&may.ash.leaves===0);
  assert(june.whitebeam.flowers===1&&june.ash.flowers===0);
  const october=phenology('2026-10-15');
  assert(october.whitebeam.fruit===1&&october.whitebeam.leaves>.6);
  assert(october.whitebeam.tint[0]>2&&october.ash.leaves===0);
  for(const date of ['2028-02-29','2026-04-30','2026-09-30','2026-12-31']){
    const tomorrow=new Date(Date.parse(date)+86400000).toISOString().slice(0,10);
    for(const kind of ['ash','whitebeam','woodland']){
      const a=phenology(date,1439)[kind],b=phenology(tomorrow)[kind];
      assert(Math.abs(a.leaves-b.leaves)<.001);
      assert(Math.abs((a.fruit??0)-(b.fruit??0))<.001);
      assert(a.tint.every((v,i)=>Math.abs(v-b.tint[i])<.001));
    }
  }
});

test('the exported churchyard regrows leaves after winter, also in low quality and the depth pass',async()=>{
  // Exercise the real mesh and instance buffers. Only skip texture decoding and painting in Node.
  const asset=name=>readFileSync(new URL('../public/assets/'+name,import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()}));
  const {scene:model}=await loader.parseAsync(Uint8Array.from(asset('sankt-olof.glb')).buffer,'');
  model.updateMatrixWorld(true);
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData(){return {data:[]}}},{get:(target,k)=>target[k]??(()=>{})});
  const data=JSON.parse(asset('landscape.json','utf8'));
  let v;
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    v=new Vegetation(new Scene(),data,model,false);
  }finally{delete globalThis.document;}
  const objects=v.group.children.filter(m=>m.isInstancedMesh);
  for(const mesh of objects)assert(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name);
  const named=name=>v.group.getObjectByName(name);
  const wood=named('Feine Winterzweige'),ash=named('Eschenlaub'),white=named('Mehlbeerlaub');
  const woods=objects.find(o=>o.material.customProgramCacheKey()==='olof:woodland');
  const normal=AlphaAwareSSAOPass.prototype.normalFor.call({cutoutMaterials:new Map()},woods.material);
  const shader={...ShaderLib.normal,uniforms:{}};
  normal.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('texture2D(uWood'));
  v.setDate('2026-12-13',720);
  assert(wood.visible&&wood.count>data.trees.length*100);
  assert(named('Immergrüne Sträucher').visible&&named('Immergrüne Einfassungen und Bodendecker').visible);
  assert(!ash.visible&&!white.visible&&!named('Beetblüten').visible);
  assert.equal(shader.uniforms.uCover.value,0);
  const winterGrass=named('Gräser am Weg').count;
  v.setQuality(true);
  assert.equal(ash.count+white.count,0);
  v.setDate('2026-04-28',720);
  assert(named('Eschenblüten').visible&&!ash.visible&&!named('Mehlbeerblüten').visible);
  v.setDate('2026-06-05',720);
  assert(named('Mehlbeerblüten').visible&&!named('Mehlbeerfrüchte').visible);
  const sparse=white.count;
  assert(sparse>0&&!white.castShadow);
  v.setQuality(false);
  assert(white.count>sparse&&white.castShadow&&ash.visible&&white.boundingSphere.radius>20);
  assert(named('Beetblüten').visible&&named('Gräser am Weg').count>winterGrass);
  assert.equal(shader.uniforms.uCover.value,1);
  v.setDate('2026-10-15',720);
  assert(!named('Mehlbeerblüten').visible&&named('Mehlbeerfrüchte').visible);
  assert(!ash.visible&&white.visible);
});
