import {SITE,localMinutes} from './daylight.js';

const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:SITE.zone,year:'numeric',month:'2-digit',day:'2-digit'});
export function swedishNow(now=new Date()){
  return {date:calendar.format(now),time:localMinutes(now)};
}

// Model input only. No browser location, visitor identifier or API key.
export const weatherURL='https://api.open-meteo.com/v1/forecast?latitude='+SITE.latitude+
  '&longitude='+SITE.longitude+'&current=temperature_2m,weather_code,cloud_cover,precipitation,snowfall,wind_speed_10m,wind_direction_10m,visibility,snow_depth&wind_speed_unit=ms&timeformat=unixtime';
const clamp=v=>Math.max(0,Math.min(1,v));
function sky(cloud,fog,rain,snow,cover,speed,bearing){
  // Meteorological bearings indicate where the wind comes FROM.
  const a=bearing*Math.PI/180;
  return {cloud,fog,rain,snow,cover,windX:-speed*Math.sin(a),windZ:speed*Math.cos(a)};
}
export const presets={
  film:sky(.40,0,0,0,0,2.4,259),
  sonne:sky(.065,0,0,0,0,1.9,238),
  wolken:sky(.94,.07,0,0,0,4.2,252),
  regen:sky(1,.19,.82,0,0,5.1,244),
  nebel:sky(.98,1,0,0,0,.53,172),
  schnee:sky(.96,.27,0,.82,.94,2.1,44)
};
const flurries=[71,73,75,77,85,86];
const showers=[51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,97,99];
export function readWeather(report,now=Date.now()){
  const c=report?.current;
  if(!c||!['time','temperature_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m']
     .every(k=>Number.isFinite(c[k]))||c.cloud_cover<0||c.cloud_cover>100||c.wind_speed_10m<0||
     c.wind_speed_10m>120||c.wind_direction_10m<0||c.wind_direction_10m>360||
     ![0,1,2,3,45,48,...flurries,...showers].includes(c.weather_code))throw Error('Ungültige Wetterdaten');
  const stamp=c.time*1000;
  if(stamp>now+5*60000||now-stamp>45*60000)throw Error('Veraltete Wetterdaten');
  const code=c.weather_code;
  const amount=k=>Number.isFinite(c[k])?Math.max(0,c[k]):0;
  const hourly=3600/(amount('interval')||900);
  const fall=amount('snowfall')*hourly;
  const water=Math.max(0,amount('precipitation')*hourly-fall/0.7);
  const intensity=[75,86,65,67,82,95,96,97,99].includes(code) ? .94:[73,63,55,81].includes(code) ? .63:.31;
  const snow=clamp(Math.max(flurries.includes(code)?intensity:0,Math.sqrt(fall)*.62));
  const rain=clamp(Math.max(showers.includes(code)?intensity:0,flurries.includes(code)?0:Math.sqrt(water)*.39));
  // Snowfall and settled snow are independent. In particular, a cold dry
  // report must not create either flakes or a white ground.
  const cover=clamp(amount('snow_depth')/.052)**.64;
  const mist=Number.isFinite(c.visibility)?clamp(1-c.visibility/3500):0;
  const fog=Math.max(code===45||code===48 ? .83:0,mist,.17*rain,.24*snow);
  const cloud=Math.max(c.cloud_cover/100,(rain||snow) ? .69:0,fog*.92);
  const label=code>=95?'Gewitter':rain&&snow?'Schneeregen':snow?'Schneefall':rain?(code<60?'Nieselregen':'Regen'):
    fog>.65?'Nebel':cloud>.86?'Bedeckt':cloud>.5?'Bewölkt':cloud>.19?'Leicht bewölkt':'Klar';
  return {stamp,label,temperature:c.temperature_2m,speed:c.wind_speed_10m,
    state:sky(cloud,fog,rain,snow,cover,Math.min(18,c.wind_speed_10m),c.wind_direction_10m)};
}

// The film clock can run at 240×. Network updates always use real wall time.
export function weatherFeed(notify,request=fetch,now=Date.now){
  let pending=null,next=0,last=null,failures=0;
  function stop(){
    pending?.abort();pending=null;next=0;last=null;failures=0;
  }
  async function poll(force=false){
    if(pending||(!force&&now()<next))return;
    const controller=pending=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),18000);
    try{
      const response=await request(weatherURL,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
      if(!response.ok)throw Error('Wetterdienst nicht erreichbar');
      const data=await response.json();
      if(controller!==pending)return;
      last=readWeather(data,now());failures=0;next=now()+900000;
      notify(last,false);
    }catch{
      if(controller!==pending)return;
      if(last&&now()-last.stamp>45*60000)last=null;
      const retrySoon=++failures===1&&!last;
      next=now()+(retrySoon?5000:180000);
      notify(last,true,retrySoon);
    }finally{
      clearTimeout(timeout);
      if(controller===pending)pending=null;
    }
  }
  return {poll,stop};
}
