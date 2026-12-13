import {clockText,localInstant,localMinutes,localDate} from './daylight.js';
import {churchYear,festival} from './church-year.js';
import {swedishNow,presets} from './weather.js';

const $=id=>document.getElementById(id);
const short=d=>d.slice(8)+'.'+d.slice(5,7)+'.';
export function feastOptions(select,date){
  const year=+date.slice(0,4);
  if(+select.dataset.year!==year){
    select.dataset.year=year;
    select.replaceChildren(new Option('Festtag auswählen …',''));
    const list=new Map();
    for(const {start,label} of churchYear(year)){
      list.set(start,list.has(start)?list.get(start)+' · '+label:label);
    }
    for(const [key,name] of list)select.add(new Option(short(key)+'  '+name,key));
  }
  select.value=Array.from(select.options).some(o=>o.value===date)?date:'';
}
export function startOptions(query,stations,webgl){
  const dialog=$('film-dialog'),form=$('film-form');
  const date=$('film-date'),time=$('film-time'),weather=$('film-weather'),photos=$('film-photos');
  const events=$('film-festival'),view=$('film-view'),local=$('start-local'),online=$('start-weather');
  const cinema=query.get('kino')==='1',place=query.get('blick');
  if(!webgl){
    $('film-title').textContent='Sankt Olof in Fotografien';
    form.querySelector('.film-intro').textContent='Dieses Gerät unterstützt kein WebGL 2. Du kannst einen neunminütigen Fotofilm mit 18 lokalen Aufnahmen ansehen. Wetter und Festschmuck benötigen die 3D-Ansicht.';
    for(const node of form.querySelectorAll('label,.film-pair,.film-date-tools,.film-data'))node.hidden=true;
    date.required=time.required=false;
    local.textContent='Lokalen Fotofilm starten';online.hidden=true;
  }
  if(webgl&&!cinema&&Object.hasOwn(stations,place)){
    view.add(new Option(stations[place].label,place));
    view.value=place;$('view-choice').hidden=false;
  }
  const today=swedishNow();
  let followDate=true,followTime=true;
  date.value=today.date;time.value=clockText(today.time);
  const requested=query.get('datum');
  if(/^20\d{2}-\d{2}-\d{2}$/.test(requested)){
    date.value=requested;
    if(date.validity.valid)followDate=false;
    else date.value=today.date;
  }
  const requestedTime=query.get('zeit');
  if(/^([01]\d|2[0-3]):[0-5]\d$/.test(requestedTime)){
    time.value=requestedTime;followTime=false;
  }
  if(Object.hasOwn(presets,query.get('wetter')))weather.value=query.get('wetter');
  photos.checked=!!import.meta.env?.WEBGPU_TEST&&query.get('fotos')==='1';
  function refresh(){
    if(!webgl||!date.value||!date.validity.valid)return;
    const year=+date.value.slice(0,4);
    feastOptions(events,date.value);
    const {label,candles}=festival(date.value);
    const occasion=$('film-occasion');
    occasion.hidden=!label;
    occasion.textContent=label+(candles?' · '+candles+(candles===1?' von 4 Kerzen brennt':' von 4 Kerzen brennen'):'');
    const sample=weather.value==='auto',now=swedishNow(),future=date.value>now.date;
    const usesService=sample&&!future;
    $('film-source').textContent=!sample?'Deine Wetterwahl gilt für den ganzen Film.':future?
      'Typisches Wetter für den '+short(date.value):date.value===now.date?
      'Aktuelles Wetter aus Sankt Olof laden?':'Wetter für den '+short(date.value)+year+' laden?';
    $('film-privacy').hidden=!usesService;
    $('film-local').hidden=usesService;
    $('film-local').textContent=(sample?'Die regionalen Mittelwerte von 1991 bis 2020 ergeben einen beispielhaften Tagesverlauf. ':'')+
      'Es werden keine externen Daten abgerufen.';
    online.hidden=!usesService;
    local.textContent=usesService?'Ohne externe Daten starten':view.value?'Ansicht öffnen':'Film starten';
  }
  function updateNow(){
    time.setCustomValidity('');
    const now=swedishNow();
    if(followDate)date.value=now.date;
    if(followTime)time.value=clockText(now.time);
    refresh();
  }
  date.oninput=()=>{followDate=false;refresh();};
  time.oninput=()=>{followTime=false;time.setCustomValidity('');};
  events.onchange=()=>{if(events.value){time.setCustomValidity('');followDate=false;date.value=events.value;refresh();}};
  $('film-now').onclick=()=>{followDate=followTime=true;time.setCustomValidity('');updateNow();};
  weather.onchange=view.onchange=refresh;
  date.addEventListener('input',()=>time.setCustomValidity(''));
  dialog.addEventListener('cancel',e=>e.preventDefault());
  refresh();dialog.showModal();
  const timer=setInterval(()=>{if((followDate||followTime)&&![date,time,events,weather].includes(document.activeElement))updateNow();},15000);
  return new Promise(resolve=>{
    form.onsubmit=e=>{
      e.preventDefault();
      const external=e.submitter===online&&!online.hidden;
      const now=new Date();
      if(followDate)date.value=localDate(now);
      const [h,m]=time.value.split(':').map(Number);
      const minutes=followTime?localMinutes(now):h*60+m;
      const start=followTime&&date.value===localDate(now)?now:localInstant(date.value,minutes);
      if(localMinutes(start)!==minutes){
        time.setCustomValidity('Diese Ortszeit entfällt bei der Zeitumstellung. Bitte wähle eine andere Uhrzeit.');
        time.reportValidity();return;
      }
      clearInterval(timer);dialog.close();document.body.classList.remove('choosing-film');
      $('load-text').textContent='Der Rundflug wird vorbereitet …';
      resolve({start,external,weather:weather.value,photos:photos.checked,view:view.value});
    };
  });
}
