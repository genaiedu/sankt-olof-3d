import assert from 'node:assert/strict';
import test from 'node:test';
import {Frustum,Group,Matrix4,PerspectiveCamera,Scene,Texture,Vector4} from 'three';
import {flightRoute} from '../src/flight.js';
import {prepareEntrance} from '../src/flight-preparation.js';
import {interiorDetail} from '../src/interior-detail.js';
import {buildPortals} from '../src/portals.js';

for(const gpu of [false,true])for(const error of [false,true]){
  test('west entrance preparation restores the scene and viewport · '+(gpu?'WebGPU':'WebGL')+(error?' after interruption':''),async()=>{
    const scene=new Scene(),camera=new PerspectiveCamera(58,16/9,.09,1800);
    camera.position.set(-26,11.4,26);camera.lookAt(0,3,0);
    const lens=camera.projectionMatrix.clone();
    const pos=camera.position.clone(),rotation=camera.quaternion.clone();
    const volume=new Group();volume.name='Fensterlicht im Kirchenraum';volume.visible=false;scene.add(volume);
    const wall=new Group();wall.name='Mauerwerk und Bogenlaibungen';wall.material={};scene.add(wall);
    const portals=buildPortals(scene),door=scene.getObjectByName('Westportal').getObjectByName('Linker Flügel');
    const updateDetail=interiorDetail(scene);
    const viewport=new Vector4(0,0,1440,810),start=viewport.clone();
    const target=gpu?undefined:{viewport};
    const views=[];let current=null,compiles=0;
    const renderer={
      getViewport:v=>v.copy(viewport),setViewport:(...args)=>viewport.set(...args),
      getRenderTarget:()=>current,setRenderTarget:t=>{current=t;},
      compileAsync:async()=>{compiles++;},
      render(){
        assert(volume.visible);
        assert.equal(viewport.z,160);
        assert.equal(current,target??null);
        views.push({p:camera.position.clone(),angle:door.rotation.y});
        if(error&&views.length===2)throw new Error('test interruption');
      }
    };
    const prepare=()=>prepareEntrance({renderer,scene,camera,target,portals,route:flightRoute(),frameReady:async()=>{},
      updateDetail,display:{detail(){}},vegetation:{detail(){}}});
    if(error)await assert.rejects(prepare,/test interruption/);
    else{
      await prepare();
      assert(views.some(({p})=>p.y<11.8&&p.x<-19));
      assert(views.some(({p,angle})=>p.x<-10&&Math.abs(angle)>.1));
      assert(views.some(({p,angle})=>p.x>-10&&Math.abs(angle)>1));
      assert(views.some(({p})=>p.x>10));
      assert.equal(compiles,gpu?views.length:1);
    }
    assert(camera.position.equals(pos)&&camera.quaternion.equals(rotation));
    assert(camera.projectionMatrix.equals(lens));
    assert(!volume.visible&&Math.abs(door.rotation.y)<1e-6);
    assert.deepEqual(viewport,start);
    assert.equal(current,null);
  });
}

test('the first descent, swinging leaves and nave use prepared geometry at both screen orientations',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
  const {detailChurch}=await import('../src/architecture.js');
  const {installFurnishings,furnishingParts}=await import('../src/furnishings.js');
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .register(()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()}));
  async function load(name){
    const bytes=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url));
    return (await loader.parseAsync(Uint8Array.from(bytes).buffer,'')).scene;
  }
  const model=await load('sankt-olof'),kit=furnishingParts(await load('furnishings'));
  const details=detailChurch(model,Array.from({length:10},()=>new Texture({width:1280,height:1920})),kit.Seven);
  const updateDetail=interiorDetail(model),portals=buildPortals(details);
  installFurnishings(details,kit);
  const scene=new Scene(),volume=new Group(),route=flightRoute();
  volume.name='Fensterlicht im Kirchenraum';scene.add(model,volume);
  const frustum=new Frustum(),matrix=new Matrix4();
  for(const aspect of [16/9,.46]){
    const camera=new PerspectiveCamera(58,aspect,.09,1800);
    camera.position.set(-26,18,26);
    const prepared=new Set(),encountered=new Set();
    function visit(record){
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      scene.traverseVisible(o=>{
        if(o.isLOD)o.update(camera);
        if(!o.isMesh||o.frustumCulled&&!frustum.intersectsObject(o))return;
        if(record){
          prepared.add(o.geometry);
          if(o.isInstancedMesh)prepared.add(o.instanceMatrix);
        }else if(o.userData.fitting||o.userData.category==='interior'||o.userData.reliefGrid){
          if(o.userData.fitting)encountered.add(o.userData.fitting);
          assert(prepared.has(o.geometry)&&(!o.isInstancedMesh||prepared.has(o.instanceMatrix)),o.name);
        }
      });
    }
    const renderer={getRenderTarget:()=>null,setRenderTarget(){},compileAsync:async()=>{},render:()=>visit(true)};
    await prepareEntrance({renderer,scene,camera,route,portals,updateDetail,target:{viewport:new Vector4(0,0,800,600)},
      display:{detail(){}},vegetation:{detail(){}},frameReady:async()=>{}});
    for(let i=590;i<=880;i++){
      const frame=route(i/10,aspect);
      camera.position.copy(frame.position);camera.lookAt(frame.look);
      portals.flight(i/10);updateDetail(camera.position);visit(false);
    }
    for(const key of ['Escutcheon','Chandelier','PewEnd'])assert(encountered.has(key),key);
    portals.flight(0);
  }
});
