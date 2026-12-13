import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {FLIGHT_DURATION,FLIGHT_STOPS,filmCaptions,flightRoute,filmInstant,flightClock} from '../src/flight.js';
import {matches,comparisonLayer} from '../src/matches.js';
import {filmWeather,filmWeatherURL,weatherTimeline,typicalDay} from '../src/film-weather.js';
import {presets} from '../src/weather.js';
import {localInstant,sunPosition} from '../src/daylight.js';
import {churchYear,festival,decorationLabel} from '../src/church-year.js';
import {seasonalDisplay} from '../src/festive.js';
import {pixelRatio,ResolutionBudget} from '../src/render-budget.js';

test('automatic resolution caps Retina work without changing the phone or manual presets',()=>{
  assert.equal(pixelRatio('auto',390,844,3),1.25);
  assert.equal(pixelRatio('auto',1280,720,2),1.25);
  assert.equal(pixelRatio('auto',800,600,1),1);
  for(const [w,h] of [[1920,1080],[2560,1440],[3840,2160]]){
    const r=pixelRatio('auto',w,h,2);
    assert(w*h*r*r<=1_600_001);
    assert(pixelRatio('auto',w,h,2,1)<r);
    assert.equal(pixelRatio('high',w,h,2,3),1.8);
    assert.equal(pixelRatio('low',w,h,2,3),1.25);
  }
});

test('resolution ignores isolated stalls, adapts to sustained load and recovers slowly',()=>{
  const budget=new ResolutionBudget();
  function frames(count,dt){
    let changes=0;
    for(let i=0;i<count;i++)if(budget.sample(dt))changes++;
    return changes;
  }
  assert.equal(frames(90,1/60),0);
  assert.equal(frames(1,.7),0);
  assert.equal(frames(90,1/60),0);
  budget.reset();
  assert.equal(frames(25,.05),0);
  budget.reset(); // pause, resume
  assert.equal(frames(25,.05),0);
  assert.equal(frames(15,.05),1);
  assert.equal(budget.level,1);
  assert.equal(frames(640,1/60),0);
  assert.equal(frames(110,1/60),1);
  assert.equal(budget.level,0);
  assert.equal(frames(400,.05),3);
  assert.equal(budget.level,3);
  assert.equal(frames(400,1/32),0);
});

const now=Date.parse('2026-12-13T14:18:00Z'),start=new Date(now),day=86400000;
test('the Swedish clock advances 24 real hours at all start times, including DST and New Year',()=>{
  for(const date of ['2026-03-28','2026-03-29','2026-10-24','2026-10-25','2026-12-31']){
    for(const time of [0,78,589,1439]){
      const anchor=localInstant(date,time);
      assert.equal(+filmInstant(anchor,0),+anchor);
      let previous=+anchor;
      for(let t=1;t<=FLIGHT_DURATION;t++){
        const stamp=+filmInstant(anchor,t);
        assert(stamp>previous&&stamp-previous<750000,'forward and continuous at '+t);
        previous=stamp;
      }
      assert.equal(+filmInstant(anchor,FLIGHT_DURATION),+anchor+day);
    }
  }
  assert.deepEqual(flightClock('2026-03-28',FLIGHT_DURATION,720),{date:'2026-03-29',time:780});
  assert.deepEqual(flightClock('2026-10-24',FLIGHT_DURATION,720),{date:'2026-10-25',time:660});
  assert.deepEqual(flightClock('2026-12-31',FLIGHT_DURATION,1393),{date:'2027-01-01',time:1393});
});

test('each of the five dissolves can be omitted without a hold or a lens change',()=>{
  for(const shot of matches){
    const t=FLIGHT_STOPS.slice(0,shot.leg).reduce((s,v)=>s+v.seconds,0)+(shot.leg===0?3.5:0);
    for(const route of [flightRoute(),flightRoute(matches.filter(m=>m!==shot))]){
      assert.equal(route(t).comparison,null);
      const a=route(t-.05).position,b=route(t).position,c=route(t+.05).position;
      assert(a.distanceTo(c)>.012,shot.subject);
      assert(new Vector3().subVectors(b,a).angleTo(c.sub(b))<.2,shot.subject);
    }
    const match=flightRoute(matches)(t).comparison;
    assert.equal(match.shot,shot);
    assert.equal(match.mix,1);
  }
});

test('no external request after declining, for future dates or when specifying weather',async()=>{
  let n=0;
  const spy=async()=>{n++;return {ok:false};};
  for(const d of [start,new Date(now-300*day),new Date(now+day)]){
    for(const weather of Object.keys(presets)){
      const model=await filmWeather({start:d,weather,external:true},spy,now);
      assert.equal(model.sample(d).state,presets[weather]);
    }
    const model=await filmWeather({start:d,weather:'auto',external:false},spy,now);
    assert.equal(model.source,'typical');
  }
  const future=new Date(now+day);
  await filmWeather({start:future,weather:'auto',external:true},spy,now);
  assert.equal(n,0);
  assert.equal(filmWeatherURL(future,now),null);
  const recent=new URL(filmWeatherURL(new Date(now-day),now));
  assert.equal(recent.hostname,'api.open-meteo.com');
  assert(!recent.searchParams.has('current'));
  const historical=new URL(filmWeatherURL(new Date(now-100*day),now));
  assert.equal(historical.hostname,'archive-api.open-meteo.com');
  assert(!historical.searchParams.get('hourly').includes('visibility'));
  const fallback=await filmWeather({start,weather:'auto',external:true},spy,now);
  assert.equal(n,1);assert(fallback.failed);assert.equal(fallback.source,'typical');
});

test('weather starts at the latest observation and follows the requested hour into tomorrow',async()=>{
  const base=Date.parse('2026-12-13T14:00:00Z')/1000;
  const row={temperature_2m:8,weather_code:3,cloud_cover:100,wind_speed_10m:5,wind_direction_10m:7};
  const hourly={time:Array.from({length:26},(_,i)=>base+i*3600)};
  for(const [key,value] of Object.entries(row))hourly[key]=Array(26).fill(value);
  const current={...row,time:now/1000-180,temperature_2m:-3,weather_code:0,cloud_cover:0};
  const model=await filmWeather({start,weather:'auto',external:true},async(url,options)=>{
    assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
    assert(new URL(url).searchParams.has('current'));
    return {ok:true,json:async()=>({hourly,current})};
  },now);
  assert.equal(model.sample(start).temperature,-3);
  assert.equal(model.sample(start).state.cloud,0);
  assert.equal(model.sample(now+21*60000).state.cloud,.5);
  assert.equal(model.sample(now+day).temperature,8);
  assert.equal(weatherTimeline({hourly},start,now)(start).temperature,8);
  assert.throws(()=>weatherTimeline({hourly:{time:[]}},start,now));
});

test('typical days use the 366-day reference, including leap day, without a forecast',()=>{
  for(let i=0;i<366;i++){
    const instant=new Date(Date.UTC(2028,0,1+i,12));
    const {state,temperature}=typicalDay(instant.toISOString().slice(0,10))(instant);
    assert(Number.isFinite(temperature));assert(Object.values(state).every(Number.isFinite));
    for(const k of ['rain','snow','cover','cloud','fog'])assert(state[k]>=0&&state[k]<=1);
  }
});

test('movable festivals, local observances and overlapping Advent and Lucia',()=>{
  for(const [date,id] of Object.entries({
    '2026-01-06':'christmas','2026-04-05':'easter','2027-03-28':'easter',
    '2026-05-24':'pentecost','2027-05-16':'pentecost','2026-06-06':'sweden',
    '2026-06-19':'summer','2027-06-26':'summer','2027-06-27':'john','2026-06-24':'john',
    '2026-07-29':'olof','2026-10-11':'harvest','2026-10-31':'memorial',
    '2026-11-01':'memorial','2026-12-13':'lucia','2026-12-24':'christmas'
  }))assert(festival(date).ids.has(id),date);
  for(const date of ['2026-01-07','2026-04-03','2026-07-30','2026-11-28'])assert.equal(festival(date).label,'');
  for(const [i,d] of ['11-29','12-06','12-13','12-23'].entries())assert.equal(festival('2026-'+d).candles,i+1);
  for(let year=2000;year<=2099;year++){
    const summer=churchYear(year).find(f=>f.id==='summer');
    assert.equal(new Date(summer.start).getUTCDay(),5);
    assert.equal(new Date(summer.end).getUTCDay(),6);
    const fourth=churchYear(year).find(f=>f.candles===4);
    assert.equal(festival(fourth.start).candles,4);
    assert.equal(festival(year+'-12-23').candles,fourth.start.endsWith('12-24')?3:4);
  }
});

test('festive geometry is finite, reusable and removed cleanly between dates',()=>{
  const scene=new Scene(),show=seasonalDisplay(scene);
  for(const f of churchYear(2026)){
    show(f.start);
    assert.equal(scene.children.length,2);
    const [group]=scene.children;
    const advent=festival(f.start).ids.has('advent');
    assert(group.children.length>0&&group.children.length<=(advent?13:6));
    for(const mesh of group.children){
      assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
      assert(mesh.instanceMatrix.array.every(Number.isFinite));
      assert(mesh.instanceColor.array.every(Number.isFinite));
    }
    if(f.id==='advent'){
      assert.equal(group.children.find(m=>m.name.endsWith('light')).count,f.candles+(f.start==='2026-12-13'?7:0));
    }
    show(f.start);assert.equal(scene.children[0],group);
    assert.equal(show.blocks(12.81,1.17),false);
    const yard=scene.children[1],winter=['christmas','advent'].some(id=>festival(f.start).ids.has(id));
    assert.equal(show.blocks(-6.22,13.69),winter||f.id==='sweden');
    assert.equal(show.blocks(-1,13.69),false);
    assert.equal(!!yard.getObjectByName('Fichte vor dem Südportal'),winter);
    assert.equal(!!yard.getObjectByName('Schwedische Flagge'),f.id==='sweden');
    for(const o of yard.children){
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
      if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite));
    }
    if(winter){
      const size=new Box3().setFromObject(yard);
      assert(size.min.z>10&&size.max.y>8&&size.max.y<9.5);
      assert(yard.children.find(m=>m.isInstancedMesh&&m.name.endsWith(' · light')).count>130);
    }
  }
  show('2026-09-10');assert.equal(scene.children.length,0);
});

test('the same film cues reflect the sun in Skåne instead of a fixed start hour',()=>{
  const winter=filmCaptions(localInstant('2026-12-13',480));
  const summer=filmCaptions(localInstant('2026-06-24',300));
  const evening=filmCaptions(localInstant('2026-06-24',1200));
  assert.equal(winter(0,182).title,'Sankt Olof im Abendlicht');
  assert.equal(summer(0,182).title,'Der zweite Rundflug'); // transition from day to evening
  assert.equal(evening(0,182).title,'Sankt Olof am Morgen');
  assert.equal(winter(0,251).title,'Das Langhaus bei Nacht');
  assert.match(winter(0,415).text,/Polarstern/);
  assert.doesNotMatch(evening(0,415).text,/Polarstern/);
  assert.equal(evening(0,251).title,'Das Langhaus am Morgen');
  assert.equal(filmCaptions(localInstant('2026-12-13',300))(0,530).title,'Nacht auf dem Kirchhof');
  assert.equal(summer(0,530).title,'Morgen auf dem Kirchhof');
  assert.equal(summer(0,25).title,'Die roten Dächer');
  assert.equal(summer(0,25,1).title,'Die Dachlandschaft');
  assert.doesNotMatch(filmCaptions(localInstant('2026-06-24',0))(0,25).title,/roten/);
  assert.doesNotMatch(evening(0,124).text,/fällt Licht/);
  assert.match(winter(0,240).title,/Lucia/);
  assert.match(winter(0,275).title,/3. Advent/);
  assert.match(winter(0,275).text,/Drei der vier/);
  assert.match(summer(0,128).text,/Johannes/);
  assert.equal(filmCaptions(localInstant('2026-06-24',1320))(0,182).title,'Sankt Olof am Morgen');
});

test('the bell chamber is explained when the louvres are in frame, also in the photo film',async()=>{
  const {shots}=await import('../src/photo-film.js');
  const check=({title,text})=>{
    assert.match(title+' '+text,/Schallöffnung/);
    assert.match(text,/Hinter .*hängen die Glocken/);
  };
  for(const start of [localInstant('2026-03-21',960),localInstant('2026-12-13',480)]){
    const cue=filmCaptions(start);
    for(const seconds of [169.38,407.52]){
      const caption=cue(0,seconds);
      check(caption);
      assert.equal(caption.opacity,1);
    }
    assert.match(cue(0,175).text,/Holzlamellen.*Klang/);
  }
  const [,title,text]=shots.find(([id,label])=>id===2&&label==='Die Schallöffnung');
  check({title,text});
});

test('titles stay short and stable across a day change for all decorated starts',()=>{
  for(const f of churchYear(2026)){
    for(const minute of [0,450,1320]){
      const cue=filmCaptions(localInstant(f.start,minute));
      for(let t=0;t<FLIGHT_DURATION;t++){
        const {title,text}=cue(0,t);
        assert(title.length<30&&text.length<65,title+' '+text);
      }
    }
  }
});

test('all five local photos fade in and release the renderer, including on replay',async t=>{
  class Element{
    style={};dataset={};
    setAttribute(){}
    append(node){this.layer=node;}
    prepend(node){this.credit=node;}
    replaceChildren(node){this.firstChild=node;}
  }
  globalThis.document={createElement:()=>new Element()};
  globalThis.Image=class extends Element { async decode(){} };
  t.after(()=>{delete globalThis.Image;delete globalThis.document;});
  const viewport=new Element(),canvas=new Element(),caption=new Element();
  viewport.clientWidth=1280;viewport.clientHeight=720;
  const {show,visible}=await comparisonLayer(viewport,canvas,file=>file,caption);
  const route=flightRoute(visible);
  for(let n=0;n<2;n++){
    for(const shot of matches){
      const t=FLIGHT_STOPS.slice(0,shot.leg).reduce((s,v)=>s+v.seconds,0)+(shot.leg===0?3.5:0);
      show(route(t-1.3).comparison);
      assert.match(canvas.style.filter,/blur/);
      show(route(t).comparison);
      assert.equal(viewport.layer.style.opacity,'1');
      assert.equal(viewport.layer.firstChild.src,shot.file);
      assert.equal(viewport.dataset.comparison,shot.subject);
      assert.equal(caption.credit.hidden,false);
      show(route(t+1.3).comparison);
      show(route(t+2.1).comparison);
      assert.equal(canvas.style.filter,'');
      assert.equal(viewport.layer.hidden,true);
      assert.equal(viewport.dataset.comparison,undefined);
      assert.equal(caption.credit.hidden,true);
    }
  }
});

import {Matrix4,Box3} from 'three';
function pieces(date){
  const scene=new Scene();
  seasonalDisplay(scene)(date);
  const parts=[];
  for(const mesh of scene.children[0].children){
    const matrix=new Matrix4();
    mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      const p=new Vector3().setFromMatrixPosition(matrix);
      const size=new Vector3().setFromMatrixScale(matrix);
      const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      parts.push({type:mesh.name.split(' · ').at(-1),p,size,bounds});
    }
  }
  return parts;
}
const countOn=(parts,x,z,r)=>parts.filter(({p})=>Math.abs(Math.hypot(p.x-x,p.z-z)-r)<.0001).length;
test('the four Advent candles sit on their own ring, seven Lucia candles on the porch crown',()=>{
  for(const [i,d] of ['11-29','12-06','12-13','12-20'].entries()){
    const date='2026-'+d,parts=pieces(date);
    const lights=parts.filter(p=>p.type==='light');
    const wax=parts.filter(({type,size})=>type==='rod'&&size.y>.19&&size.y<.31);
    assert.equal(countOn(wax,14.32,0,.38),4);
    assert.equal(countOn(lights,14.32,0,.38),i+1);
    assert.equal(countOn(lights,-1,9,.486),i===2?7:0);
    assert.equal(countOn(wax,-1,9,.486),i===2?7:0);
    for(const {p} of lights){
      assert(wax.some(({p:q,bounds})=>Math.hypot(q.x-p.x,q.z-p.z)<.001&&Math.abs(p.y-bounds.max.y-.047)<.001));
    }
    const frame=flightRoute([],date)(275);
    const target=new Vector3(14.32,1.565,0).sub(frame.position);
    assert(frame.focus===1&&target.angleTo(frame.look.sub(frame.position))<.001);
  }
});
test('the wreath keeps the ring, bow, candles and cones while needle detail follows the lens',()=>{
  const scene=new Scene(),show=seasonalDisplay(scene);
  show('2026-12-20');
  const group=scene.children[0];
  const find=name=>group.children.find(m=>m.name.endsWith(' · '+name));
  const spray=find('spray'),full=spray.geometry.index.count;
  assert(spray.count>=60&&full*spray.count/3<90000);
  assert(find('bow')&&find('cone').count>=6);
  assert.equal(find('cup').count,4);
  assert.equal(find('halo').count,4);
  show.detail(new Vector3(1,2,0),false);
  assert(spray.geometry.drawRange.count<full/3);
  show.detail(new Vector3(0,20,0),true);
  assert(!group.visible);
  show.detail(new Vector3(11.4,2.7,0),false);
  assert(group.visible&&spray.geometry.drawRange.count===full);
  show('2026-12-13');
  assert.equal(scene.children.length,2);
  assert.equal(scene.children[0].children.find(m=>m.name.endsWith(' · halo')).count,3);
});

test('festival fittings are clear of all three flight paths including simultaneous feasts',()=>{
  const occasions=new Map();
  for(let y=2000;y<=2099;y++)for(const f of churchYear(y)){
    const ids=[...festival(f.start).ids].sort().join(',');
    if(!occasions.has(ids))occasions.set(ids,f.start);
  }
  assert(occasions.has('advent,christmas')&&occasions.has('pentecost,sweden'));
  for(const [ids,date] of occasions){
    const parts=pieces(date);
    const bounds=new Box3();
    for(const piece of parts)bounds.union(piece.bounds);
    assert(bounds.min.y>-.005&&bounds.max.y<6.2,ids);
    if(ids.includes('christmas')){
      const stars=parts.filter(({type,p})=>type==='light'&&p.y>2.8);
      assert.equal(stars.length,0);
    }
    if(ids.includes('john')){
      const flowers=parts.filter(({type,p})=>type==='ball'&&p.x<8&&p.y>1.07);
      assert(flowers.length>100);
      assert(flowers.every(({p})=>Math.abs(Math.hypot(p.x-6.91,p.z+2.27)-.303)<.06));
    }
    if(ids.includes('memorial'))assert.equal(parts.filter(p=>p.type==='light'&&p.p.y<1.2).length,16);
    if(ids.includes('easter'))assert.equal(countOn(parts.filter(p=>p.type==='light'),14.19,-.49,0),1);
    if(ids.includes('sweden')&&ids.includes(',')){
      const flowers=parts.filter(({type,p})=>type==='ball'&&p.y<1&&p.x<12);
      assert(flowers.length>50&&flowers.every(({p})=>Math.abs(p.z)>.4),'keep the frontal and cross clear');
    }
    const route=flightRoute([],date);
    for(let k=0;k<=FLIGHT_DURATION*5;k++){
      const {position,look}=route(k/5);
      assert(Number.isFinite(look.x+look.y+look.z));
      if(bounds.distanceToPoint(position)>.32)continue;
      for(const piece of parts)assert(piece.bounds.distanceToPoint(position)>.32,ids+' '+k);
    }
  }
});

test('midnight separates the start-day decorations from the date shown after the film',()=>{
  const show=seasonalDisplay(new Scene()),start='2027-06-24';
  const end=flightClock(start,FLIGHT_DURATION,1080).date;
  assert.equal(decorationLabel(show(start),end,start),'Schmuck vom 24.06. (Johannistag)');
  assert.equal(decorationLabel(show(end),end,end),'Midsommar');
  assert.equal(decorationLabel(show('2026-12-13'),'2026-12-14','2026-12-13'),'Schmuck vom 13.12. (3. Advent · Lucia)');
  assert.equal(show('2026-12-14'),'3. Advent');
});


test('both indoor and outdoor sequences have sustained daylight and darkness at every start hour',()=>{
  const dates=new Set(Array.from({length:12},(_,i)=>Date.UTC(2026,i,21)));
  for(const date of ['2026-03-29','2026-05-04','2026-08-06','2026-10-25','2026-12-31'])dates.add(Date.parse(date));
  // These are continuous visits well away from doors and photo dissolves.
  const passes=[[43,70],[113,134],[192,216],[269,310],[370,418]];
  for(const shots of [[],matches]){
    const route=flightRoute(shots);
    for(const [i,[from,to]] of passes.entries()){
      for(let t=from;t<=to;t++){
        const {position:p,comparison}=route(t);
        const inside=p.y<7.5&&p.x> -10.2&&p.x<21&&Math.abs(p.z)<6.3;
        assert.equal(inside,i===1||i===3);
        assert(!comparison?.mix);
      }
    }
  }
  for(const date of dates)for(let hour=0;hour<24;hour++){
    const start=date+hour*3600000;
    const elevation=t=>sunPosition(t).altitude*180/Math.PI;
    let low=90;
    for(let i=0;i<=288;i++)low=Math.min(low,elevation(start+i*300000));
    const night=low< -18.15?-17.99:low+3.32;
    const levels=passes.map(([from,to])=>Array.from({length:to-from+1},(_,i)=>elevation(filmInstant(start,from+i))));
    for(const indices of [[1,3],[0,2,4]]){
      const samples=indices.map(i=>levels[i]);
      assert(samples.some(series=>Math.min(...series)>5),'daylight '+new Date(start).toISOString());
      assert(samples.some(series=>Math.max(...series)<=night),'darkness '+new Date(start).toISOString());
    }
  }
});
