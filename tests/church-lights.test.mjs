import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Scene,ShaderLib,Texture,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildPortals} from '../src/portals.js';
import {detailChurch} from '../src/architecture.js';
import {churchLights} from '../src/church-lights.js';
import {tapers} from '../src/taper-light.js';
import {skyField} from '../src/window-light.js';
import {interiorLightValues} from '../src/interior-lighting.js';
import {restoreMaterials} from '../src/surfaces.js';
import {seasonalDisplay} from '../src/festive.js';

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()}));
const bytes=await readFile(new URL('../public/assets/sankt-olof.glb',import.meta.url));
const model=(await loader.parseAsync(Uint8Array.from(bytes).buffer,'')).scene;
const scene=new Scene();
scene.add(model);
restoreMaterials(model,{getMaxAnisotropy:()=>1});
detailChurch(model,Array.from({length:10},()=>new Texture({width:1280,height:1920})));
model.updateMatrixWorld(true);
const rig=churchLights(scene,model),display=seasonalDisplay(scene);
const lamps=scene.children.filter(m=>m.isPointLight);
const named=name=>lamps.filter(l=>l.name===name&&l.intensity>0);
function set(date,day=0,dt=0){
  display(date);
  rig.update(dt,day,interiorLightValues(day,1).window,display.flames(),display.advent());
}

test('each chandelier lights the centre of its two tiers in the fitted Blender model',()=>{
  set('2026-02-02');
  const fixtures=named('Kronleuchter');
  assert.equal(fixtures.length,7);
  const boxes=fixtures.map(()=>new Box3());
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.material.emissive?.r)return;
    assert.equal(mesh.material.name,'Kerzenflamme','paint, plaster and metal must reflect light');
    const attr=mesh.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const point=new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
      const n=fixtures.findIndex(l=>l.position.distanceTo(point)<1);
      assert(n>=0,'a flame must have a light');
      boxes[n].expandByPoint(point);
    }
  });
  fixtures.forEach((lamp,i)=>{
    const box=boxes[i];
    assert(box.getSize(new Vector3()).y>.65);
    assert(box.getCenter(new Vector3()).distanceTo(lamp.position)<.002);
    assert(lamp.intensity<7&&lamp.decay===2&&lamp.distance<10);
  });
  rig.quality(true);
  assert.equal(lamps.filter(l=>l.castShadow&&!l.shadow.autoUpdate).length,3);
  rig.quality(false);
  assert(!lamps.some(l=>l.castShadow));
});

test('all 25 permanent candles burn day and night, including Advent',()=>{
  const choir=model.getObjectByName('Chor · Kerzenschein');
  const nave=model.getObjectByName('Langhaus · Kerzenschein');
  const glow=model.getObjectByName('Kerzen · Lichtschein');
  const sites=nave.parent.userData.tapers;
  assert.equal(choir.count,16);
  assert.equal(nave.count,9);
  assert.equal(glow.count,25);
  assert.equal(glow.geometry.attributes.normal.count,glow.geometry.attributes.position.count);
  // Exclude the unlit photographic duplicate behind the real right taper.
  const anna=model.getObjectByName('Anna selbdritt').geometry.attributes.uv;
  for(let i=0;i<anna.count;i++){
    if((1-anna.getY(i))*1920>=1074)assert(anna.getX(i)*1280<1018);
  }
  for(const name of ['Annenaltar','Marienaltar','Trinitätsaltar','Kanzel','Taufstein']){
    assert.equal(sites.filter(s=>s.name===name).length,name==='Taufstein'?1:2,name);
  }
  for(const date of ['2026-02-02','2026-04-05','2026-12-13','2023-12-24']){
    for(const day of [0,.45,1]){
      set(date,day);
      assert.equal(named('Siebenarmiger Leuchter').length,2);
      assert(choir.visible&&nave.visible&&choir.material.color.r>2&&nave.material.color.r>2);
      assert(tapers.tint.value.r>0&&glow.material.opacity>0);
    }
  }
  const {data,width}=tapers.map.value.image;
  const pos=(mesh,i)=>new Vector3().fromArray(mesh.instanceMatrix.array,16*i+12);
  for(let i=0;i<glow.count;i++){
    const p=i<16?pos(choir,i):pos(nave,i-16);
    assert(p.distanceTo(pos(glow,i))<.00001);
    if(i<14)continue;
    const cell=Math.floor((p.x+11)*2)+width*Math.floor((p.z+8)*2);
    assert([cell,cell+width/2].some(j=>{
      const [x,y,z,power]=data.subarray(4*j,4*j+4);
      return power>0&&p.distanceTo(new Vector3(x,y,z))<.00001;
    }),'individual taper must illuminate its own position');
  }
  for(const [x,z] of [[-2.815,5.019],[-2.185,5.019]]){
    assert(sites.some(s=>s.name==='Annenaltar'&&s.position.distanceTo(new Vector3(x,1.305,z))<.001));
  }
});

test('only burning candles light the altar, porch, trees and rail, even at overlapping feasts',()=>{
  const ids=lamps.map(l=>l.id);
  for(const [index,day] of ['11-29','12-06','12-13','12-20'].entries()){
    set('2026-'+day);
    const lights=named('Adventskerze');
    assert.equal(lights.length,index+1);
    lights.forEach((light,i)=>{
      const flame=new Vector3().fromArray(display.flames().instanceMatrix.array,16*i+12);
      assert(light.position.distanceTo(flame)<.0001);
    });
    assert.equal(named('Luciakrone').length,Number(index===2));
    if(index===2)assert(named('Luciakrone')[0].position.distanceTo(new Vector3(-1,3.162,9))<.005);
    assert.equal(named('Siebenarmiger Leuchter').length,2);
    assert(model.getObjectByName('Chor · Kerzenschein').visible);
  }
  set('2023-12-24');
  assert.equal(named('Weihnachtsbaum').length,0);
  assert.equal(named('Adventskerze').length,4);
  set('2026-12-24');
  assert.equal(named('Weihnachtsbaum').length,0);
  assert.equal(named('Siebenarmiger Leuchter').length,2);
  assert.equal(model.getObjectByName('Chor · Kerzenschein').count,16);
  set('2026-10-31');
  assert.equal(named('Gedenklichter').length,2);
  set('2026-04-05',1);
  assert.equal(named('Osterkerze').length,1);
  assert.equal(named('Siebenarmiger Leuchter').length,2);
  set('2026-02-02',1);
  assert.equal(lamps.filter(l=>l.intensity>0).length,9);
  assert.deepEqual(scene.children.filter(m=>m.isPointLight).map(l=>l.id),ids);
});

test('the diffuse sky faces the windows, disappears at night and never changes the exterior exposure',()=>{
  set('2026-02-02',1);
  const map=skyField.map.value;
  assert(map.isData3DTexture&&skyField.tint.value.b>0);
  const {data,width,height}=map.image;
  const sample=(x,y,z)=>{
    const index=4*((2*x+21)+width*(2*y+height*(2*z+13)));
    return data.slice(index,index+4);
  };
  const south=sample(5,3.5,4.5),north=sample(5,3.5,-4.5);
  assert(south[2]>128&&north[2]<128);
  assert(south[3]>sample(5,3.5,0)[3]);
  assert(sample(19,2,0)[0]>128,'the sacristy receives light from the east');
  set('2026-02-02');
  assert.equal(skyField.tint.value.getHex(),0);
  assert.equal(skyField.map.value,map);
  assert.equal(interiorLightValues(0,0).exposure,1.49);
  assert(interiorLightValues(0,1).environment<.03&&interiorLightValues(0,1).hemisphere<.12);
  const shader={...ShaderLib.standard,uniforms:{}};
  model.getObjectByName('Mauerwerk und Bogenlaibungen').material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uSkyMap.value,map);
  assert.equal(shader.uniforms.uTapers.value,tapers.map.value);
  assert(shader.fragmentShader.includes('taperFlux(texture(uTapers,'));
  assert(shader.fragmentShader.includes('texture(uSkyMap,'));
});

test('vault bounce follows the chandeliers and stops at closed partitions',()=>{
  set('2026-02-02');
  const map=skyField.bounce.value;
  const {data,width,height}=map.image;
  const sample=(x,y,z)=>data[(2*x+21)+width*(2*y+height*(2*z+13))]/255;
  assert(sample(0,0,0)>.1&&sample(0,0,0)<.25);
  assert(sample(15,1,1)>0);
  assert.equal(sample(-1,1,9),0);
  assert.equal(sample(19,1,0),0);
  assert.equal(sample(0,8,0),0);
  const ratio=()=>skyField.reflected.value.r/named('Kronleuchter').reduce((n,l)=>n+l.intensity,0);
  const night=ratio();
  set('2026-02-02',1,.4);
  assert.equal(skyField.bounce.value,map);
  assert(Math.abs(ratio()-night)<1e-8);
  assert(skyField.reflected.value.r>skyField.reflected.value.b);
});

test('twilight is continuous and pausing does not accumulate flicker',()=>{
  let prev;
  for(let i=0;i<=200;i++){
    set('2026-02-02',i/200);
    const levels=lamps.map(l=>l.intensity);
    if(prev)levels.forEach((n,j)=>assert(Math.abs(n-prev[j])<.05));
    prev=levels;
  }
  set('2026-12-13',0,.1);
  const frozen=lamps.map(l=>l.intensity);
  for(let i=0;i<100;i++)set('2026-12-13');
  assert.deepEqual(lamps.map(l=>l.intensity),frozen);
});

test('opening the west door refreshes only the nearby chandelier shadow',()=>{
  const portals=buildPortals(model,rig.refreshShadows);
  rig.quality(true);
  for(const light of lamps)light.shadow.needsUpdate=false;
  portals.flight(77);
  const updated=lamps.filter(l=>l.shadow.needsUpdate);
  assert.equal(updated.length,1);
  assert(updated[0].position.x<0);
  rig.quality(false);
});
