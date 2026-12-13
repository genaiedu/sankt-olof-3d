import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,FogExp2,Vector3,PerspectiveCamera} from 'three';
import {Atmosphere} from '../src/atmosphere.js';
import {localInstant} from '../src/daylight.js';
import {precipitation} from '../src/precipitation.js';
import {windowGlass} from '../src/glazing.js';
import {FrameMeter,comparisonUrl} from '../src/gpu/comparison.js';
import {installSky} from '../src/gpu/sky.js';
import {rainMaterial,glazing} from '../src/gpu/weather.js';

test('a comparison repeats the selected take in Swedish time and can return to WebGPU',()=>{
  const entry='https://genaiedu.github.io/sankt-olof-3d/webgpu.html?kino=1&t=104&titel=0';
  const options={start:localInstant('2026-06-05',75),weather:'sonne',photos:true};
  const link=comparisonUrl(entry,'WebGPU',options);
  assert.deepEqual(Object.fromEntries(link.searchParams),{
    kino:'1',t:'104',titel:'0',grafik:'webgl',datum:'2026-06-05',zeit:'01:15',wetter:'sonne',fotos:'1'
  });
  const back=comparisonUrl(link.href,'WebGL 2',{...options,photos:false});
  assert.equal(back.pathname,new URL(entry).pathname);
  assert(!back.searchParams.has('grafik'));
  assert(!back.searchParams.has('fotos'));
});

test('frame rate and worst interval exclude loading, paused frames and hidden tabs',()=>{
  const meter=new FrameMeter();
  meter.measure(0,true);
  meter.measure(5000);
  for(let i=1;i<75;i++)assert.equal(meter.measure(5000+20*i),undefined);
  assert.deepEqual(meter.measure(6500),{fps:50,longest:20});
  meter.measure(6600);
  for(let i=1;i<70;i++)meter.measure(6600+20*i);
  assert.deepEqual(meter.measure(8000),{fps:47,longest:100});
  meter.measure(8500,true);
  meter.measure(9100,true);
  assert.equal(meter.measure(10150),undefined);
  assert.equal(meter.measure(11000),undefined);
});

test('WebGPU retains every catalogue position, constellation edge and sky rotation',()=>{
  const scene=new Scene();scene.fog=new FogExp2();
  const sky=new Atmosphere(scene,{getPixelRatio:()=>1.25});
  const stars=sky.stars,old=stars.points.geometry;
  const lines=stars.lines.geometry.index;
  const sunPosition=sky.sky.material.uniforms.sunPosition;
  const start=localInstant('2026-12-13',10);
  sky.setTime(start);
  const direction=stars.quaternion.clone();
  installSky(sky);
  assert(stars.points.geometry.isInstancedBufferGeometry);
  assert.equal(stars.points.geometry.instanceCount,5047);
  for(const key of ['position','color','node','magnitude']){
    assert.equal(stars.points.geometry.attributes['star_'+key].array,old.attributes[key].array);
  }
  assert.equal(stars.lines.geometry.index,lines);
  assert.equal(sky.sky.material.uniforms.sunPosition,sunPosition);
  for(const mesh of [sky.sky,sky.moon,stars.points,stars.lines])assert(mesh.material.isNodeMaterial);
  const clear={windX:0,windZ:0,fog:0,rain:0,snow:0,cloud:0};
  sky.applyWeather(clear,.1);
  assert(stars.visible&&stars.lines.visible);
  sky.applyWeather({...clear,cloud:1},.1);
  assert(!stars.visible&&!stars.lines.visible);
  sky.setTime(localInstant('2026-12-13',720));
  sky.applyWeather(clear,.1);
  assert(!stars.visible&&!stars.lines.visible);
  assert(direction.angleTo(stars.quaternion)>3);
  const camera=new PerspectiveCamera();
  camera.position.copy(new Vector3(3,10,-7));sky.tick(.02,camera);
  assert(stars.position.equals(camera.position));
  assert.equal(stars.uniforms.pixelRatio.value,1.25);
});

test('rain, snow and glass accept live simulation changes without replacing their materials',()=>{
  const pane=windowGlass(),port=glazing(pane);
  assert(port.isNodeMaterial&&port.transparent&&!port.depthWrite);
  assert.equal(port.uniforms,pane.uniforms);
  const scene=new Scene(),tick=precipitation(scene,rainMaterial);
  const dry={rain:0,snow:0,windX:3,windZ:1};
  tick(.02,dry,1,false);assert.equal(scene.children.length,0);
  tick(.02,{...dry,rain:1},1,false);
  const mesh=scene.children[0];
  assert(mesh.material.isNodeMaterial&&mesh.material.vertexNode&&mesh.material.fragmentNode);
  assert.equal(mesh.geometry.instanceCount,46000);
  tick(.02,{...dry,snow:1},0,true);
  assert.equal(scene.children.length,1);assert.equal(mesh.geometry.instanceCount,24000);
  tick(.02,dry,0,true);assert(!mesh.visible);
});
