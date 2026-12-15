import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Scene,Texture,Vector3,Raycaster} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildPortals} from '../src/portals.js';
import {detailChurch} from '../src/architecture.js';
import {restoreMaterials} from '../src/surfaces.js';
import {seasonalDisplay} from '../src/festive.js';
import {seasonParts} from '../src/season-parts.js';
import {installFurnishings,furnishingParts} from '../src/furnishings.js';
import {bankwerk} from '../src/bankwerk.js';
import {raumkunst} from '../src/raumkunst.js';
import {interiorDetail} from '../src/interior-detail.js';
import {panoramaCollisions} from '../src/panorama.js';
import {fittedCollisions} from '../src/fittings.js';
import {pointBlocked} from '../src/navigation.js';
import {shrineViews} from '../src/side-altars.js';
import {organView,deskView,fontView} from '../src/instruments.js';
import {pulpitView} from '../src/pulpit.js';
import {sampleFlight,flightBlocked,FLIGHT_DURATION} from '../src/flight.js';

const asset=name=>readFile(new URL('../public/assets/'+name,import.meta.url));
const raw=JSON.parse(await asset('collisions.json'));
const boxes=panoramaCollisions(fittedCollisions(raw)).map(b=>({name:b.name,min:{x:b.min[0],y:b.min[2],z:-b.max[1]},max:{x:b.max[0],y:b.max[2],z:-b.min[1]}}));
test('Aisles and both sides of the rail connect to the nave and the new stops',()=>{
  const walls=boxes.filter(b=>b.min.y<1.78&&b.max.y>.25);
  const seen=new Set(),queue=[[-20,60]];
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i],key=300*x+z;
    if(x<-190||x>319||z<-114||z>114||seen.has(key))continue;
    seen.add(key);
    if(pointBlocked(x/20,z/20,walls))continue;
    queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
  }
  for(const [x,z] of [[-7,3],[-1.42,-.08],[6,0],[10.94,0],[12.64,0],[13.45,1.72],[12,2.35],[12,-2.35],
    ...Object.values({...shrineViews,organView,deskView,fontView,pulpitView}).map(({pos})=>[pos[0],pos[2]])]){
    const blocking=walls.filter(b=>pointBlocked(x,z,[b])).map(b=>b.name);
    assert.deepEqual(blocking,[],x+', '+z+' blocked by '+blocking);
    assert(seen.has(300*Math.round(x*20)+Math.round(z*20)),x+', '+z+' unreachable');
  }
  assert(pointBlocked(1,1,walls));assert(pointBlocked(8,-1.45,walls));
});
test('Flight clears the revised furniture',()=>{
  for(let t=0;t<FLIGHT_DURATION;t+=.1){
    const {position:p}=sampleFlight(t);
    assert(!flightBlocked(p,boxes),'At '+t+' s: '+boxes.filter(b=>flightBlocked(p,[b])).map(b=>b.name)+' '+p.toArray());
  }
});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()}));
const glb=async name=>(await loader.parseAsync(Uint8Array.from(await asset(name+'.glb')).buffer,'')).scene;
test('The walkable model uses the carved panels, coloured tracery, new pews and seven hanging fixtures',async()=>{
  const model=await glb('sankt-olof'),parts=furnishingParts(await glb('furnishings'));
  const photos=Array.from({length:18},()=>new Texture({width:1920,height:1920}));
  photos[2].userData.schnitzwerk=photos[10];
  photos[2].userData.reliefPixels={width:1024,height:1024,data:new Uint8Array(4*1024*1024).fill(133)};
  restoreMaterials(model,{getMaxAnisotropy:()=>1});
  const details=detailChurch(model,photos,parts.Seven,true);
  bankwerk(model,details,photos.slice(12));raumkunst(model,details,photos[11]);
  let baked;
  try{
    baked=JSON.parse(await readFile(new URL('../src/generated/retables-lod.json',import.meta.url),'utf8'));
  }catch(e){if(e.code!=='ENOENT')throw e;}
  const detail=interiorDetail(model,baked);
  detail(new Vector3(-7,1.66,3));
  for(let i=1;i<=16;i++){
    const name='Hochaltar · Figurengruppe '+i;
    const g=model.getObjectByName(name).geometry;
    assert(g.index.count>0&&g.index.count<1500);
    if(baked)assert.equal(g.index.count,baked[name].i.length);
    assert(g.attributes.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  }
  buildPortals(details);installFurnishings(details,parts);
  detail(new Vector3(0,20,0));detail(new Vector3(12.64,1.66,0));
  const targets=[],surfaces=[];
  model.updateMatrixWorld(true);
  model.traverseVisible(o=>{
    if(o.isMesh&&o.material.visible)surfaces.push(o);
    if(o.name.startsWith('Hochaltar · Figurengruppe '))targets.push(o);
  });
  const eye=new Vector3(10.94,1.66,0);
  for(const panel of targets){
    const centre=panel.geometry.boundingSphere.center.clone().applyMatrix4(panel.matrixWorld);
    const ray=new Raycaster(eye,centre.sub(eye).normalize());
    const first=ray.intersectObjects(surfaces,false)[0]?.object;
    assert.equal(first?.name,panel.name,'Unobstructed line of sight to '+panel.name+' from the choir');
  }
  const names=new Set();
  model.traverseVisible(o=>{
    names.add(o.name);
    if(o.name.startsWith('Hochaltar · Figurengruppe ')){
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
      assert(o.geometry.index.count>8000);
    }
    assert(!o.name.startsWith('Kronleuchter ·'));
  });
  assert.equal(model.userData.lightCentres.length,7);
  for(let i=1;i<=16;i++)assert(names.has('Hochaltar · Figurengruppe '+i));
  for(const n of ['Bänke im Schiff und Chor','Farbglas in den Maßwerkzwickeln','Lampen · light'])assert(names.has(n),n);
});
test('Seasonal close-ups can be entered and left repeatedly',async()=>{
  const scene=new Scene(),show=seasonalDisplay(scene,seasonParts(await glb('seasons')),true);
  for(const [date,name] of [['2026-04-05','Lilien und Narzissen'],['2026-10-11','Ähren, Eberesche und Erntegaben']]){
    show(date);show.detail(new Vector3(12.6,1.6,0),false);
    const mesh=scene.getObjectByName(name);
    assert(mesh?.parent.visible,name);
    assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
    show.detail(new Vector3(-2,1.6,0),false);
    assert(!mesh.parent.visible);
    show('2026-08-03');assert(!scene.getObjectByName(name));
  }
});
