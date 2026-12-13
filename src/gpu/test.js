import './test.css';
import {FrameMeter,comparisonUrl} from './comparison.js';

const $=id=>document.getElementById(id);
let engine,requested,compare,meter,readout;
const stats=new FrameMeter();
export async function prepare(query,onLoss){
  requested=query.get('grafik')!=='webgl';
  if(!requested||!navigator.gpu)return;
  try{
    const {createGPU}=await import('./renderer.js');
    const gpu=await createGPU();
    if(!gpu)return;
    engine='WebGPU';
    gpu.renderer.onDeviceLost=info=>{
      if(info.reason==='destroyed')return;
      onLoss();failed();
    };
    return gpu;
  }catch(error){console.warn('WebGPU-Start',error);}
}

export function announce(context){
  engine??=context?'WebGL 2':'Fotofilm';
  const fallback=requested&&engine!=='WebGPU';
  const caption=fallback?'WebGPU hier nicht verfügbar · '+engine:engine+' · Testfassung';
  const kicker=document.querySelector('.film-kicker');
  kicker.querySelector('span').textContent=caption;
  $('viewport').dataset.renderer=engine;
  if(engine==='Fotofilm')return;
  if(engine==='WebGPU')$('quality').querySelector('[value=high]').textContent='Hoch · Auflösung, Laub & Schatten';
  meter=document.createElement('details');
  meter.className='gpu-meter';
  meter.innerHTML='<summary><span></span> <b>Start …</b></summary><div><small></small><output aria-live="off"></output><a></a><a href="./">Zur bisherigen Seite</a><button type="button">Anzeige ausblenden (G)</button></div>';
  meter.querySelector('span').textContent=engine;
  meter.querySelector('summary').title='Grafikvergleich öffnen';
  meter.querySelector('small').textContent=caption;
  readout=meter.querySelector('b');
  compare=meter.querySelector('a');
  compare.textContent=engine==='WebGPU'?'Ab Start mit WebGL 2 vergleichen':'Ab Start mit WebGPU testen';
  compare.href=comparisonUrl(location.href,engine).href;
  compare.hidden=fallback;
  meter.querySelector('button').onclick=()=>{meter.open=false;meter.hidden=true;$('viewport').focus();};
  document.addEventListener('pointerdown',event=>{if(!meter.contains(event.target))meter.open=false;});
  meter.addEventListener('keydown',e=>{if(e.key==='Escape'){meter.open=false;$('viewport').focus();}});
  document.addEventListener('keydown',e=>{
    if(e.code==='KeyG'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.target.closest('input,select,textarea,dialog')){
      meter.hidden=!meter.hidden;meter.open=false;
    }
  });
  document.querySelector('.stage').append(meter);
}
export function setComparison(options){
  if(!compare)return;
  compare.href=comparisonUrl(location.href,engine,options).href;
}
export function measure(canvas,firstFrame,mode,paused){
  if(!meter)return;
  const resting=paused&&mode==='flight';
  const sample=stats.measure(performance.now(),firstFrame||resting);
  if(resting&&readout.textContent!=='Pause')readout.textContent='Pause';
  if(!sample)return;
  readout.textContent=sample.fps+' fps';
  meter.querySelector('small').textContent=engine+' · '+canvas.width+' × '+canvas.height+' px';
  meter.querySelector('output').textContent='Längster Bildabstand · '+sample.longest+' ms';
}
export function failed(){
  if($('gpu-error'))return;
  const notice=document.createElement('div');
  notice.id='gpu-error';notice.setAttribute('role','alert');
  notice.innerHTML='<strong>WebGPU wurde unterbrochen.</strong><a>Mit WebGL 2 neu starten</a>';
  notice.querySelector('a').href=compare?.href||comparisonUrl(location.href,'WebGPU').href;
  document.querySelector('.stage').append(notice);
}
