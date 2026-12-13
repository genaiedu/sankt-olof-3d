import test from 'node:test';
import assert from 'node:assert/strict';
import {clockText,nextDate,localInstant,solarEvents,celestial,celestialDirection,steeringStep,angleDifference} from '../src/daylight.js';

test('Swedish civil time includes summer time independently of visitor timezone',()=>{
  assert.equal(localInstant('2026-06-21',720).toISOString(),'2026-06-21T10:00:00.000Z');
  assert.equal(localInstant('2026-12-21',720).toISOString(),'2026-12-21T11:00:00.000Z');
  assert.equal(nextDate('2028-02-28'),'2028-02-29');assert.equal(nextDate('2026-12-31'),'2027-01-01');
  assert.equal(clockText(1439),'23:59');assert.equal(clockText(1440),'00:00');
});
test('sun, moon and sunrise/sunset follow location/date rather than an arbitrary color loop',()=>{
  const noon=celestial('2026-09-22',780),night=celestial('2026-09-22',30),times=solarEvents('2026-09-22');
  assert(noon.sun.altitude>25*Math.PI/180);assert(night.sun.altitude<-25*Math.PI/180);
  assert(times.sunrise>330&&times.sunrise<480);assert(times.sunset>1050&&times.sunset<1230);
  assert(Number.isFinite(noon.moon.altitude));assert(noon.illumination.fraction>=0&&noon.illumination.fraction<=1);
  const d=celestialDirection(noon.sun);assert(Math.abs(Math.hypot(...d)-1)<1e-10);assert(d[1]>0&&d[2]>0,'noon sun is above the southern horizon');
  assert(solarEvents('2026-06-21').sunset-solarEvents('2026-06-21').sunrise>solarEvents('2026-12-21').sunset-solarEvents('2026-12-21').sunrise);
});
test('steering ramps gently and stops immediately when released',()=>{
  const start=steeringStep(0,0,1,.016);assert(start.yaw<0&&start.velocity>0&&start.velocity<1.25);
  const held=steeringStep(start.yaw,start.velocity,1,.016);assert(held.velocity>start.velocity);
  const released=steeringStep(held.yaw,held.velocity,0,.016);assert.equal(released.yaw,held.yaw);assert.equal(released.velocity,0);
  assert(steeringStep(0,0,-1,.016).yaw>0);
  assert(Math.abs(angleDifference(-Math.PI+.05,Math.PI-.05)-.1)<1e-10);
});

import {blendInterior,interiorLightValues} from '../src/interior-lighting.js';
test('all portal transitions adapt lighting continuously in both directions at any frame rate',()=>{
  for(const inside of [true,false]){
    let weight=inside?0:1,previous=weight;
    for(let frame=0;frame<180;frame++){
      weight=blendInterior(weight,inside,1/60);
      assert(weight>=0&&weight<=1);
      assert(Math.abs(weight-previous)<.023,'no binary lighting jump');
      assert(inside?weight>=previous:weight<=previous,'adaptation is monotonic');
      previous=weight;
    }
    assert(Math.abs(weight-Number(inside))<.02,'reaches target lighting');
    let slow=inside?0:1;for(let i=0;i<30;i++)slow=blendInterior(slow,inside,.1);
    assert(Math.abs(slow-weight)<1e-12,'adaptation does not depend on FPS');
  }
  const halfway=blendInterior(0,true,.4);
  assert(blendInterior(halfway,false,1/60)<halfway,'turning back reverses smoothly');
  assert.equal(blendInterior(halfway,false,0),halfway,'no adaptation when no time elapses');
  for(const day of [0,.5,1]){
    const outside=interiorLightValues(day,0),inside=interiorLightValues(day,1),middle=interiorLightValues(day,.5);
    for(const key of Object.keys(middle))assert(Math.abs(middle[key]-(outside[key]+inside[key])/2)<1e-12,`${key} uses the same transition`);
  }
});

import {sunPosition,lightPhase,HORIZON,apparentAltitude,SITE} from '../src/daylight.js';
import {Atmosphere} from '../src/atmosphere.js';
import {presets} from '../src/weather.js';
import {Scene,FogExp2,Vector3} from 'three';
test('the same solar ephemeris drives local events, twilight, sky and shadows',()=>{
  // Published local times, Soltider, Sankt Olof. The almanac rounds to minutes.
  for(const [date,rise,set] of [['2026-06-21',259,1311],['2026-12-21',510,932],['2026-12-13',504,931]]){
    const e=solarEvents(date);
    assert(Math.abs(e.sunrise-rise)<=1&&Math.abs(e.sunset-set)<=1,date);
    assert(e.dawn<e.sunrise&&e.dusk>e.sunset);
  }
  for(const date of ['2026-03-29','2026-06-21','2026-10-25','2026-12-21']){
    const {rise,set}=solarEvents(date);
    for(const t of [rise,set]){
      assert(Math.abs(sunPosition(t).altitude-HORIZON)<.000003);
      assert(Math.abs(apparentAltitude(sunPosition(t).altitude)*180/Math.PI+16/60)<.001);
    }
    assert.equal(lightPhase(sunPosition(rise-1000).altitude),'Bürgerliche Dämmerung');
    assert.equal(lightPhase(sunPosition(rise+1000).altitude),'Tag');
    assert.equal(lightPhase(sunPosition(set-1000).altitude),'Tag');
    assert.equal(lightPhase(sunPosition(set+1000).altitude),'Bürgerliche Dämmerung');
  }
  assert.equal(lightPhase(sunPosition(localInstant('2026-06-21',66)).altitude),'Nautische Dämmerung');
  assert.equal(lightPhase(sunPosition(localInstant('2026-12-21',66)).altitude),'Nacht');
  const normal=celestialDirection({azimuth:(SITE.bearing-90)*Math.PI/180,altitude:0});
  assert(Math.abs(normal[0])<1e-10&&normal[2]>.9999);
  const scene=new Scene();scene.fog=new FogExp2();
  const sky=new Atmosphere(scene,{});
  assert(!sky.sky.material.fragmentShader.includes('L0 += ( vSunE'));
  for(const minute of [60,390,780,1190,1380]){
    sky.setTime(localInstant('2026-06-21',minute));
    sky.applyWeather(presets.sonne,0);
    const d=sky.sunDirection;
    assert(d.distanceTo(sky.sky.material.uniforms.sunPosition.value.clone().normalize())<1e-8);
    if(minute===60||minute===1380)assert.equal(sky.sunPower,0);
    else{
      assert(sky.sunPower>0&&sky.sun.intensity>0);
      assert(d.distanceTo(sky.sun.position.clone().normalize())<1e-8);
      assert(minute===390?d.x>0:minute===780?d.z>0:d.x<0);
    }
    const before=new Vector3().copy(d);
    for(const w of ['wolken','regen','schnee','nebel']){
      sky.applyWeather(presets[w],0);
      assert.equal(sky.sun.intensity,0);
      assert.equal(sky.direct,0);
      assert(sky.sunDirection.equals(before));
    }
  }
});

import catalog from '../src/stars.json' with {type:'json'};
const testSky=()=>{
  const scene=new Scene();scene.fog=new FogExp2();
  return new Atmosphere(scene,{getPixelRatio:()=>1.5});
};
test('shadow reuse leaves sky motion continuous and honours door changes and time jumps',()=>{
  const sky=testSky(),shadow=sky.sun.shadow;
  const noon=+localInstant('2026-06-05',720);
  shadow.mapSize.set(1536,1536);
  sky.setTime(new Date(noon));
  assert.equal(shadow.needsUpdate,true);
  const position=sky.sun.position.clone();
  shadow.map={};shadow.needsUpdate=false;
  sky.setTime(new Date(noon+3000));
  assert.equal(shadow.needsUpdate,false);
  assert(position.distanceTo(sky.sun.position)>0);
  shadow.needsUpdate=true;
  sky.setTime(new Date(noon+4000));
  assert.equal(shadow.needsUpdate,true);
  shadow.needsUpdate=false;
  sky.setTime(new Date(noon+60000));
  assert.equal(shadow.needsUpdate,true);
  shadow.needsUpdate=false;
  shadow.mapSize.set(3072,3072);
  sky.setTime(new Date(noon+61000));
  assert.equal(shadow.needsUpdate,true);
});
test('catalog positions and all constellation lines use the same stars',()=>{
  const {points,lines}=testSky().stars;
  const position=points.geometry.getAttribute('position');
  assert.equal(position.count,5047);
  assert.equal(new Set(catalog.stars.map(row=>row[0])).size,position.count);
  assert.equal(Object.keys(catalog.figures).length,88);
  assert.equal(lines.geometry.getAttribute('position'),position);
  assert.equal(lines.geometry.index.count,2*743);
  const links=lines.geometry.index.array;
  for(let i=0;i<links.length;i+=2){
    assert(links[i]<position.count&&links[i+1]<position.count);
    assert.notEqual(links[i],links[i+1]);
    assert.equal(points.geometry.attributes.node.getX(links[i]),1);
    assert.equal(points.geometry.attributes.node.getX(links[i+1]),1);
  }
  assert(catalog.figures.Ori.some(p=>p.map(i=>catalog.stars[i][0]).join(',')==='26727,26311,25930'));
});
test('sky follows local time, season and church orientation, including the direction of rotation',()=>{
  // Reference alt/az computed separately with USNO GMST, Capitaine et al.
  // (2003) eq. 40 and scalar spherical trigonometry, no refraction.
  const sky=testSky(),{stars}=sky,rad=Math.PI/180;
  const position=stars.points.geometry.attributes.position;
  for(const [date,minute,hip,alt,az] of [
    ['2026-12-13',0,11767,56.152,359.374],
    ['2026-12-13',0,32349,15.511,159.323],
    ['2026-12-13',0,27989,41.317,168.904],
    ['2026-12-13',180,32349,14.759,204.060],
    ['2026-12-13',180,27989,33.711,225.490],
    ['2026-06-21',60,11767,55.165,.729],
    ['2026-06-21',60,32349,-49.807,340.049],
    ['2026-06-21',60,27989,-26.951,359.040]
  ]){
    sky.setTime(localInstant(date,minute));
    const i=catalog.stars.findIndex(s=>s[0]===hip);
    const v=new Vector3().fromBufferAttribute(position,i).normalize().applyQuaternion(stars.quaternion);
    assert(Math.abs(Math.asin(v.y)/rad-alt)<.01,'altitude of HIP '+hip);
    const bearing=(Math.atan2(-v.x,v.z)/rad+90+SITE.bearing+360)%360;
    assert(Math.abs(bearing-az)<.01,'azimuth of HIP '+hip);
  }
  const camera={position:new Vector3(8,19,-23)};
  sky.tick(0,camera);
  assert(stars.position.equals(camera.position));
  assert.equal(stars.uniforms.pixelRatio.value,1.5);
});
test('only deep night reveals figures and the same weather masks both sky layers',()=>{
  const sky=testSky(),{stars}=sky;
  sky.setTime(localInstant('2026-12-13',720));
  assert(!stars.visible&&!stars.lines.visible);
  sky.setTime(localInstant('2026-06-21',60));
  assert(stars.visible&&!stars.lines.visible);
  const midnight=localInstant('2026-12-13',0);
  for(const [alt,expected] of [[-18,0],[-21,.5],[-24,1]]){
    stars.setTime(midnight,alt);
    assert.equal(stars.lineStrength,expected);
  }
  sky.setTime(midnight);
  for(const w of ['wolken','regen','schnee','nebel']){
    sky.applyWeather(presets[w],.1);
    assert(!stars.visible&&!stars.lines.visible);
  }
  sky.applyWeather(presets.sonne,.1);
  assert(stars.visible&&stars.lines.visible);
  assert.equal(stars.lineStrength,1);
  for(const mesh of [stars.lines,stars.points]){
    assert.equal(mesh.material.uniforms.cloudShift,sky.sky.material.uniforms.cloudShift);
    assert.equal(mesh.material.uniforms.cloudCover,sky.sky.material.uniforms.cloudCover);
    assert(mesh.material.depthTest&&!mesh.material.depthWrite);
  }
});
