import climate from './climate.json' with {type:'json'};
import {localDate,localMinutes} from './daylight.js';
import {presets,readWeather,sky,weatherURL} from './weather.js';

const hour=3600000,day=24*hour;
const bounded=x=>Math.min(1,Math.max(0,x));
const iso=t=>new Date(t).toISOString().slice(0,10);

// A reproducible illustration for this calendar day, never a forecast.
// Open-Meteo 1991–2020, regional grid cell, centred 15-day window.
// The cloud fluctuations and timing of any showers are illustrative.
export function typicalDay(date){
  const k=(Date.parse('2000'+date.slice(4))-Date.UTC(2000,0,1))/day;
  const [temp,cloud,wind,wet,snow]=climate[k];
  const phase=k*2.39996,rank=((k+1)*.618034)%1;
  const flakes=rank<snow/100,showers=rank<wet/100;
  return instant=>{
    const angle=localMinutes(instant)*Math.PI/720;
    const pulse=showers?bounded((Math.cos(angle+phase)-.74)*3.85):0;
    const clouds=bounded(cloud/100+.105*Math.cos(angle*2+phase)+.055*Math.sin(angle*5-phase));
    const state=sky(Math.max(clouds,.96*pulse),.16*pulse,flakes?0:.46*pulse,flakes ? .49*pulse : 0,
      flakes&&temp<20 ? .18*pulse : 0,wind/10*(.67+.12*Math.sin(angle+phase)),245+32*Math.sin(phase));
    return {state,label:'Typisches Wetter',temperature:temp/10};
  };
}

export function filmWeatherURL(start,now=Date.now()){
  const date=localDate(start);
  if(date>localDate(now))return null;
  const archive=+start<now-10*day;
  const url=new URL(weatherURL);
  let vars=url.searchParams.get('current');
  if(archive){
    url.hostname='archive-api.open-meteo.com';
    url.pathname='/v1/archive';
    vars=vars.replace(',visibility','');
  }
  if(date!==localDate(now))url.searchParams.delete('current');
  // UTC days include the last interpolation sample even on a clock change.
  url.searchParams.set('hourly',vars);
  url.searchParams.set('start_date',iso(+start));
  url.searchParams.set('end_date',iso(+start+day+hour));
  return url.href;
}

export function weatherTimeline(data,start,now=Date.now()){
  const h=data?.hourly,points=[];
  for(const [i,t] of (h?.time||[]).entries()){
    if(!Number.isFinite(t))continue;
    const current={interval:3600};
    for(const key of Object.keys(h))current[key]=h[key][i];
    try{points.push(readWeather({current},t*1000));}catch{ /* skip incomplete rows */ }
  }
  // Prefer the current 15-minute report to interpolated hourly values.
  if(data?.current&&Math.abs(now-start)<60000){
    try{
      const latest=readWeather(data,now);
      while(points.length&&points[0].stamp<=+start)points.shift();
      points.unshift({...latest,stamp:+start});
    }catch{ /* Hourly model remains usable. */ }
  }
  if(!points.length||points[0].stamp>+start||points.at(-1).stamp<+start+day||
    points.some((p,i)=>i&&p.stamp-points[i-1].stamp>2*hour))throw Error('Unvollständiger Wetterverlauf');
  return instant=>{
    const t=+instant;
    const i=points.findIndex(p=>p.stamp>t);
    if(i<0)return points.at(-1);
    if(!i)return points[0];
    const a=points[i-1],b=points[i],f=(t-a.stamp)/(b.stamp-a.stamp);
    const mix=(l,r)=>l+(r-l)*f;
    const state={};
    for(const key in a.state)state[key]=mix(a.state[key],b.state[key]);
    return {state,temperature:mix(a.temperature,b.temperature),label:f<.5?a.label:b.label};
  };
}

export async function filmWeather({start,weather,external},request=fetch,now=Date.now()){
  if(Object.hasOwn(presets,weather))return {source:weather,sample:()=>({state:presets[weather]})};
  const date=localDate(start);
  const local={source:'typical',sample:typicalDay(date)};
  const url=external&&filmWeatherURL(start,now);
  if(!url)return local;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8500);
  try{
    const response=await request(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!response.ok)throw Error('Wetterdienst nicht erreichbar');
    return {source:date===localDate(now)?'today':'past',sample:weatherTimeline(await response.json(),start,now)};
  }catch{
    return {...local,failed:true};
  }finally{clearTimeout(timeout);}
}
