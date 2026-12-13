import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,PerspectiveCamera,Scene,Vector4} from 'three';
import {flightRoute} from '../src/flight.js';
import {prepareEntrance} from '../src/flight-preparation.js';
import {interiorDetail} from '../src/interior-detail.js';
import {buildPortals} from '../src/portals.js';

for(const gpu of [false,true])for(const error of [false,true]){
  test('west entrance preparation restores the scene and viewport · '+(gpu?'WebGPU':'WebGL')+(error?' after interruption':''),async()=>{
    const scene=new Scene(),camera=new PerspectiveCamera(58,16/9,.09,1800);
    camera.position.set(-26,11.4,26);camera.lookAt(0,3,0);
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
    assert(!volume.visible&&Math.abs(door.rotation.y)<1e-6);
    assert.deepEqual(viewport,start);
    assert.equal(current,null);
  });
}
