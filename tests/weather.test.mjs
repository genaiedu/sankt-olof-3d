import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {weatherURL,weatherFeed,readWeather,swedishNow,presets} from '../src/weather.js';
import {precipitation,roofs} from '../src/precipitation.js';
import {FLIGHT_DURATION,flightCaption,sampleFlight} from '../src/flight.js';
import {SITE} from '../src/daylight.js';

const now=Date.parse('2026-12-13T09:18:00Z');
const current={time:1797153300,interval:900,temperature_2m:-5.5,weather_code:2,cloud_cover:67,
  precipitation:0,snowfall:0,wind_speed_10m:1.6,wind_direction_10m:5,visibility:45860,snow_depth:0};
const read=(extra={})=>readWeather({current:{...current,...extra}},now);
test('church coordinates and Swedish summer and winter time are independent of the visitor',()=>{
  const url=new URL(weatherURL);
  assert.equal(+url.searchParams.get('latitude'),SITE.latitude);
  assert.equal(+url.searchParams.get('longitude'),SITE.longitude);
  assert.equal(url.searchParams.get('wind_speed_unit'),'ms');
  assert.deepEqual(swedishNow(new Date(now)),{date:'2026-12-13',time:618});
  assert.deepEqual(swedishNow(new Date('2026-06-30T22:04:00Z')),{date:'2026-07-01',time:4});
  assert.deepEqual(swedishNow(new Date('2026-12-31T23:12:00Z')),{date:'2027-01-01',time:12});
});
test('cold and dry, precipitation and snow depth have independent effects',()=>{
  assert.equal(read().label,'Bewölkt');
  assert.equal(read().state.rain+read().state.snow+read().state.cover,0);
  assert.equal(read({weather_code:0,snow_depth:.12}).state.cover,1);
  assert.equal(read({weather_code:0,snow_depth:.12}).state.snow,0);
  const flakes=read({weather_code:73,precipitation:.3,snowfall:.21}).state;
  assert(flakes.snow>.4&&flakes.rain===0&&flakes.cover===0);
  assert(read({weather_code:65}).state.rain>read({weather_code:51}).state.rain);
  assert(read({weather_code:45}).state.fog>.8);
  assert(read({weather_code:3,visibility:230}).state.fog>.8);
  assert(read({wind_direction_10m:270}).state.windX>1.5);
  assert(read({wind_direction_10m:0}).state.windZ>1.5);
  for(const code of [0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,97,99]){
    const state=read({weather_code:code,snow_depth:null,visibility:null}).state;
    for(const key of ['cloud','rain','fog','snow','cover'])assert(state[key]>=0&&state[key]<=1);
  }
  for(const bad of [{temperature_2m:null},{cloud_cover:103},{time:0},{time:now/1000+7200},{weather_code:null}])assert.throws(()=>read(bad));
});
test('updates use real minutes, expire old reports and recover after an outage',async()=>{
  let t=now,ok=true,calls=0;
  const states=[];
  const feed=weatherFeed((data,failed)=>states.push([data?.stamp,failed]),async (url,options)=>{
    assert.equal(url,weatherURL);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
    calls++;return {ok,json:async()=>({current:{...current,time:t/1000}})};
  },()=>t);
  await feed.poll();t+=14*60000;await feed.poll();assert.equal(calls,1);
  t+=60000;ok=false;await feed.poll();assert.deepEqual(states.at(-1),[now,true]);
  t+=31*60000;await feed.poll();assert.deepEqual(states.at(-1),[undefined,true]);
  ok=true;t+=3*60000;await feed.poll();assert.deepEqual(states.at(-1),[t,false]);
});
test('switching away cancels requests and ignores responses that arrive late',async()=>{
  let finish,received,signal;
  const feed=weatherFeed(()=>received=true,(_,opts)=>new Promise(resolve=>{finish=resolve;signal=opts.signal;}),()=>now);
  const promise=feed.poll();feed.stop();assert(signal.aborted);
  finish({ok:true,json:async()=>({current})});await promise;assert.equal(received,undefined);
});
test('outdoor precipitation skips the occupied spaces and needs only one draw',()=>{
  const sheltered=(x,y,z)=>roofs.some(([x0,x1,z0,z1,eave,ridge,axis])=>{
    const f=axis==='x'?(z-z0)/(z1-z0):(x-x0)/(x1-x0);
    return x>x0&&x<x1&&z>z0&&z<z1&&y<ridge-Math.abs(2*f-1)*(ridge-eave);
  });
  for(const p of [[-8,5.9,-4],[1,1.66,2],[-1,4,9],[13,3,2],[18,1,0]])assert(sheltered(...p));
  for(const p of [[-12,1,0],[-1,1,13],[6,2,-7],[12,11,0]])assert(!sheltered(...p));
  const scene=new Scene(),tick=precipitation(scene);
  tick(.1,presets.sonne,1,false);assert.equal(scene.children.length,0);
  tick(.1,presets.regen,1,false);
  const [mesh]=scene.children,count=mesh.geometry.instanceCount;
  assert(mesh.visible&&mesh.userData.noOcclusion);
  tick(.1,presets.schnee,1,true);
  assert(mesh.geometry.instanceCount<count);assert.equal(scene.children.length,1);
  tick(.1,presets.nebel,1,false);assert(!mesh.visible);
});
test('captions respect real time and snowy roofs while keeping the original journey',()=>{
  assert.equal(FLIGHT_DURATION,360);
  for(let t=0;t<FLIGHT_DURATION;t++){
    const {leg}=sampleFlight(t);
    const {title,text}=flightCaption(leg,t,true,1);
    assert.doesNotMatch(title+' '+text,/Abend|Nacht|Morgengrauen|ganzer Tag|roten Dächer/);
  }
});

test('one automatic quick retry after a failed first request, then back off',async()=>{
  let t=now,calls=0;
  const attempts=[];
  const feed=weatherFeed((data,failed,soon)=>attempts.push(soon),async()=>{calls++;return {ok:false};},()=>t);
  await feed.poll();t+=4000;await feed.poll();assert.equal(calls,1);
  t+=1100;await feed.poll();assert.deepEqual(attempts,[true,false]);
  t+=170000;await feed.poll();assert.equal(calls,2);
});
