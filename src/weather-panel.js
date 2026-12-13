import {presets,weatherFeed} from './weather.js';
import {localMinutes,clockText} from './daylight.js';

const icons={
  film:['Film','<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14m10-14v14M3 10h4m-4 4h4m10-4h4m-4 4h4"/>'],
  sonne:['Sonne','<circle cx="12" cy="12" r="4.3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M17.8 6.2L20 4"/>'],
  wolken:['Wolken','<path d="M7 18a4.5 4.5 0 1 1 .5-9 5.9 5.9 0 0 1 11.4 1.6A3.8 3.8 0 0 1 18 18Z"/>'],
  regen:['Regen','<path d="M6 14a3.75 3.75 0 0 1 .9-7.4A6 6 0 0 1 18.5 8a3.2 3.2 0 0 1 .1 6M6 17l-1.6 3.5M11 16l-2 5m7-5-2 5m6-4-1.6 3.5"/>'],
  nebel:['Nebel','<path d="M3 5h12m4 0h2M6 10h15M3 15h7m4 0h5M5 20h15"/>'],
  schnee:['Schnee','<path d="M12 1v22M2.5 6.5l19 11m0-11-19 11M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-1-1-4m15 9-4 1 1 4M3 14l4 1-1 4m15-9-4-1 1-4"/>']
};
const number=new Intl.NumberFormat('de-DE',{maximumFractionDigits:1});
export function weatherPanel(initial,onChange){
  const $=id=>document.getElementById(id);
  const controls=$('time-controls'),status=$('weather-status'),liveButton=$('local-weather');
  const buttons=[];
  const state={...presets.film};
  let mode='film',target=presets.film,nextMinute=0,nextCheck=0;
  for(const [key,[text,shape]] of Object.entries(icons)){
    const b=document.createElement('button');
    b.type='button';b.dataset.weather=key;
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+shape+'</svg>'+text;
    if(key==='film')b.title='Ursprünglicher Film mit Fotoübergängen';
    b.onclick=()=>choose(key);
    $('weather-presets').append(b);buttons.push(b);
  }
  const feed=weatherFeed((data,failed,retrySoon)=>{
    target=data?.state||presets.film;
    $('weather-title').textContent=failed?'Wetter offline':'Wetter vor Ort';
    $('weather-retry').hidden=!failed;
    if(data){
      const time=clockText(localMinutes(new Date(data.stamp)));
      $('weather-value').textContent=data.label+' · '+number.format(data.temperature)+' °C';
      status.textContent=(failed?'Letzter Abruf · ':'')+'Stand '+time+' Uhr · Wind '+number.format(data.speed)+' m/s';
    }else{
      $('weather-value').textContent='Keine aktuellen Daten';
      status.textContent='Ersatzweise wird das Filmwetter gezeigt. '+(retrySoon?'Neuer Versuch in Kürze.':'Neuer Versuch in drei Minuten.');
    }
    liveButton.removeAttribute('aria-busy');
  });
  function choose(key){
    feed.stop();
    mode=key;
    const live=mode==='live';
    target=presets[key]||presets.film;
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.weather===mode));
    liveButton.setAttribute('aria-pressed',String(live));
    liveButton.removeAttribute('aria-busy');
    controls.dataset.weather=mode;
    $('weather-value').textContent=live?'Wetter wird geladen …':'Jetzt in Sankt Olof';
    $('weather-title').textContent=live?'Wetter vor Ort':'Wetter & Zeit';
    $('weather-retry').hidden=true;
    status.textContent=live?'Die Uhr zeigt die Ortszeit der Kirche.':'Aktuelles Wetter und Ortszeit übernehmen';
    if(live){
      liveButton.setAttribute('aria-busy','true');
      nextMinute=Math.floor(Date.now()/60000)+1;
      feed.poll();
    }
    onChange(live);
  }
  $('weather-retry').onclick=()=>feed.poll(true);
  liveButton.onclick=()=>choose(mode==='live'?'film':'live');
  choose(initial==='live'||Object.hasOwn(presets,initial)?initial:'film');
  Object.assign(state,target);
  return {
    state,
    get live(){return mode==='live';},
    get original(){return mode==='film';},
    tick(dt,reduced){
      let minuteChanged=false;
      if(mode==='live'){
        const now=Date.now();
        if(now>=nextCheck){nextCheck=now+1000;feed.poll();}
        if(now>=nextMinute*60000){nextMinute=Math.floor(now/60000)+1;minuteChanged=true;}
      }
      const weight=reduced?1:1-Math.exp(-dt*2.35);
      for(const k in state){
        const delta=target[k]-state[k];
        if(delta!==0)state[k]+=Math.abs(delta)<.0005?delta:delta*weight;
      }
      return minuteChanged;
    }
  };
}
