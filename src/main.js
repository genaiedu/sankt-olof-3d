import {prepareEntrance} from './flight-preparation.js';
import {sanctuaryLight} from './sanctuary-light.js';
import {startOptions,feastOptions} from './start.js';
import {shrineViews} from './side-altars.js';
import {filmWeather} from './film-weather.js';
import {installFurnishings,furnishingParts} from './furnishings.js';
import {seasonParts} from './season-parts.js';
import {interiorDetail} from './interior-detail.js';
import {seasonalDisplay} from './festive.js';
import {decorationLabel,festival} from './church-year.js';
import {comparisonLayer} from './matches.js';
import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { AlphaAwareSSAOPass } from './AlphaAwareSSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { pointBlocked } from './navigation.js';
import { Atmosphere } from './atmosphere.js';
import { weatherPanel } from './weather-panel.js';
import { swedishNow } from './weather.js';
import { precipitation } from './precipitation.js';
import { restoreMaterials, surfaceWeather } from './surfaces.js';
import { organView, deskView, fontView } from './instruments.js';
import { pulpitView } from './pulpit.js';
import { buildPortals } from './portals.js';
import { detailChurch } from './architecture.js';
import { fittedCollisions } from './fittings.js';
import { Vegetation } from './vegetation.js';
import { clockText, lightPhase, localInstant, localDate, localMinutes, solarEvents, steeringStep } from './daylight.js';
import { flightRoute, filmCaptions, filmInstant, FLIGHT_DURATION } from './flight.js';
import { photoFilm } from './photo-film.js';
import { createScore } from './score.js';
import { pixelRatio, ResolutionBudget } from './render-budget.js';
import { setupPhotos } from './photos.js';
import { blendInterior, interiorLightValues } from './interior-lighting.js';

const $ = (id) => document.getElementById(id);
const base = import.meta.env.BASE_URL;
const asset = (name) => `${base}assets/${name}`;
const root = document.documentElement;
const query=new URLSearchParams(location.search);
const cinema=query.get('kino')==='1';
$('flight-caption').hidden=query.get('titel')==='0';
const preferenceKey=import.meta.env.WEBGPU_TEST?'sankt-olof-gpu-test':'sankt-olof-view';
const saved = (() => { try { return JSON.parse(localStorage.getItem(preferenceKey) || '{}'); } catch { return {}; } })();
const prefs = { palette:'graphite',theme:'light',quality:'auto',...saved,...swedishNow() };
const valid = { palette: ['graphite','atelier','slate','plum','bordeaux'], theme: ['light','dark'], quality: ['auto','high','low'] };
for (const k of Object.keys(valid)) if (!valid[k].includes(prefs[k])) prefs[k] = valid[k][0];
delete prefs.flare;
delete prefs.softness;
const SOFTNESS_PX=.55;
function savePrefs() { if(cinema)return;try { localStorage.setItem(preferenceKey,JSON.stringify(prefs)); } catch {} }
function applyReading() { root.dataset.palette=prefs.palette;root.dataset.theme=prefs.theme; }
applyReading();
for (const d of document.querySelectorAll('dialog:not(#film-dialog)')) {
  d.querySelector('.close').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) { const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close(); } });
  d.addEventListener('close', () => {clearInput();clock?.getDelta();syncMusic();});
}
function openDialog(id) { clearInput(); if(document.pointerLockElement)document.exitPointerLock();$(id).showModal();syncMusic(); }
$('sources-open').onclick=() => openDialog('sources-dialog');
$('flight-sources').onclick=() => openDialog('sources-dialog');
$('compare-open').onclick=goPhotos;
$('photos-open').onclick=goPhotos;$('photos-jump').onclick=goPhotos;$('photos-from-sources').onclick=goPhotos;
$('back-to-church').onclick=()=>{stage.scrollIntoView({block:'start',behavior:'instant'});viewport.focus({preventScroll:true});};
$('settings-open').onclick=() => openDialog('settings-dialog');
for(const k of Object.keys(valid)) {$(k).value=prefs[k];$(k).addEventListener('change',()=>{prefs[k]=$(k).value;applyReading();savePrefs();if(renderer&&k==='quality')applyQuality();if(scene)applyLight();});}
// The documentary starts with local resources only. Wikimedia requests
// remain opt-in in the gallery, including after a reload.
setupPhotos(openDialog);
let sceneVisible=true;
async function goPhotos(){
  if(document.fullscreenElement)await document.exitFullscreen();
  if($('sources-dialog').open)$('sources-dialog').close();pauseScene();$('photographs').scrollIntoView({block:'start',behavior:'instant'});$('photo-toggle').focus({preventScroll:true});
}

let portals,panes,weather,precip;
let trial,gpu,renderer,scene,camera,controls,model,sun,hemi,pmrem,clock,composer,ao,bloom,soften,atmosphere,vegetation;
let ready=false,mode='orbit',place='overview',yaw=0,pitch=0,indoors=false,frameCount=0,lastStats=0;
let playing=false,skyInstant,detailWeight=0,skyWeight=0,subjectWidth=0,turnVelocity=0,timeElapsed=0,interiorBlend=0;
let flightTime=0,flightPaused=true,filmStart,filmDate;
let route=flightRoute(),captions,display,updateDetail,firstFrame=true,photoStops=[];
function setFilmStart(instant){
  filmStart=instant;filmDate=localDate(instant);
  route=flightRoute(photoStops,filmDate);
  captions=filmCaptions(filmStart);
}
const keys=new Set();const pressedMoves=new Set();const windowLights=[],nightLights=[];let colliders=[];
let interiorFX;
let stillFilm=null,showComparison,match=null;
const viewport=$('viewport');const stage=document.querySelector('.stage');
// Sound is optional and is loaded only when a local track is supplied.
const musicFile=document.querySelector('meta[name="film-score"]')?.content;
const musicButton=$('score-button');
let music;
function prepareScore(){
  if(musicFile&&!music){
    const audio=new Audio();
    audio.preload='auto';
    music=createScore(audio,musicButton,FLIGHT_DURATION);
    musicButton.addEventListener('click',()=>viewport.focus({preventScroll:true}));
    audio.src=asset(musicFile)+'?v=three-flights';
  }
}
function movieRunning(){
  return mode==='flight'&&!flightPaused&&sceneVisible&&!document.hidden&&!document.querySelector('dialog[open]');
}
function syncMusic(){ music?.sync(flightTime,movieRunning()&&(!firstFrame||!!stillFilm)); }
let hideTimer;
function showControls(){
  stage.classList.remove('unobstructed','detail-clear');
  clearTimeout(hideTimer);
  if(mode==='walk'&&['altarbild','altartisch','leuchter'].includes(place))hideTimer=setTimeout(()=>{
    if(mode==='walk'&&['altarbild','altartisch','leuchter'].includes(place)&&Math.hypot(camera.position.x-stations[place].pos[0],camera.position.z-stations[place].pos[2])<.1&&!$('time-controls').open&&!document.querySelector('dialog[open]')&&
       !stage.querySelector('button:focus-visible,summary:focus-visible'))stage.classList.add('detail-clear');
  },2400);
  if(mode==='flight'&&!flightPaused)hideTimer=setTimeout(()=>{
    if(mode==='flight'&&!flightPaused&&!$('time-controls').open&&!document.querySelector('dialog[open]')&&
       !stage.querySelector('button:focus-visible,summary:focus-visible'))stage.classList.add('unobstructed');
  },3500);
}
for(const name of ['pointermove','pointerdown','keydown','focusin','fullscreenchange'])
  document.addEventListener(name,showControls,{passive:true});
$('time-controls').addEventListener('toggle',showControls);
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',showControls));
const move=new THREE.Vector3();const target=new THREE.Vector3();
const stations={
  ...shrineViews,
  baeume:{label:'Bäume im Jahreslauf',pos:[2.4,7.38,22.4],look:[2.53,6.35,15.86],tag:'Kirchhof',title:'Vom Blütenstand zur Frucht',text:'Als Vorbild für diesen Baum dient die Schwedische Mehlbeere. Die genaue Art vor Ort ist ungewiss. Vergleiche unter „Datum & Wetter“ Anfang Juni, Ende September und Mitte Dezember.'},
  sterne:{label:'Sternenhimmel',pos:[-2.6,1.66,29],look:[-.89,25.5,9.07],tag:'Blick nach Norden',title:'Über dem Glockengiebel',text:'Bei klarer Nacht steht der Polarstern über dem Giebel. Ziehe im Bild, um dich umzusehen. Unter „Datum & Wetter“ kannst du eine Winternacht und „Sonne“ für klaren Himmel wählen.'},
  overview:{label:'Außenansicht',pos:[-26,11.4,26],look:[1,5.9,1.8],tag:'Architektur',title:'Ein auffälliger Umriss.',text:'Weiße Wände, rote Dächer und gestufte Giebel prägen den heutigen Bau. Die ältesten Teile sind Chor und Sakristei.'},
  nave:{label:'Im Langhaus',pos:[-7,1.66,3],look:[12,2.4,0],tag:'Der Kirchenraum',title:'Zwei Schiffe. Ein Raum.',text:'Das im 15. Jahrhundert hinzugefügte Langhaus hat zwei Schiffe. Pfeiler tragen die Gewölbe. Ihre Bemalung ist hier ornamental angenähert; genaue Motive lassen sich in den Fotografien prüfen.'},
  choir:{label:'Im Chor',pos:[10.94,1.66,0],look:[15,2.34,0],tag:'Der Hochaltar',title:'Der Flügelaltar',text:'Im Mittelschrein drängen sich die Menschen unter den drei Kreuzen. Auf den beiden Seitenflügeln stehen je acht Figuren in zwei Reihen. Der Altar entstand um die Mitte des 15. Jahrhunderts.'},
  leuchter:{label:'Siebenarmiger Leuchter',pos:[13.45,1.66,1.72],look:[14.49,1.637,1.76],tag:'Im Chor',title:'Die siebenarmigen Leuchter',text:'Auf den Steinsockeln links und rechts des Hochaltars steht je ein Messingleuchter. Drei geschwungene Armpaare tragen die äußeren Kerzen. Die siebte sitzt etwas höher auf dem mittleren Schaft.'},
  altartisch:{label:'Am Altartisch',pos:[13.03,1.66,0],look:[14.32,1.528,0],tag:'Festschmuck',title:'Im Lauf des Kirchenjahres',text:'Wähle unter „Datum & Wetter“ einen Adventssonntag. Mit jeder Woche brennt eine weitere Kerze. Vergleiche den Tisch mit dem zu Ostern oder an Erntedank.'},
  adventskranz:{label:'Am Adventskranz',pos:[12.84,2.29,-.06],look:[14.22,1.46,0],tag:'Im Chor',title:'Der Adventskranz',text:'Jeden Adventssonntag kommt eine Flamme hinzu. An der Höhe der roten Kerzen erkennt man, welche schon länger gebrannt haben.'},
  altarbild:{label:'Die Kreuzigung',pos:[12.64,1.66,0],look:[15.04,2.67,0],tag:'Im Mittelschrein',title:'Die Kreuzigung',text:'Im Zentrum steht das Kreuz Christi. Die beiden kleineren Kreuze ragen links und rechts über die Figurengruppen hinaus. Der blaue Grund hebt die vergoldeten Bögen und die farbigen Gewänder hervor.'},
  portal:{label:'Vor dem Südportal',pos:[-1.42,1.66,16.75],look:[-1,1.78,12],tag:'Südportal',title:'Unter dem Glockengiebel',text:'Mehrere gestaffelte Spitzbögen rahmen den Eingang. Beim Näherkommen öffnen sich die beiden Türflügel zur Vorhalle.'},
  vorhalle:{label:'In der Vorhalle',pos:[-.67,1.66,10.26],look:[-1,1.68,6],tag:'Am Südportal',title:'Vom Kirchhof ins Langhaus',text:'Die Vorhalle verbindet den Kirchhof mit dem südlichen Schiff. Gehe auf die innere Tür zu, um ins Langhaus zu gelangen.'},
  westportal:{label:'Vor dem Westportal',pos:[-14.6,1.66,.35],look:[-10,1.74,0],tag:'Auf dem Kirchhof',title:'Das Westportal',text:'Unter dem Spitzbogen schließt die Holztür rund ab. Wenn du auf sie zugehst, gibt sie den Blick ins Langhaus frei.'},
  westgiebel:{label:'Am Westgiebel',pos:[-21.15,11.86,-1.62],look:[-10.23,10.47,.05],tag:'Über dem Westportal',title:'Acht Spitzbogennischen',text:'In den beiden breiten Mittelfeldern sitzen je zwei kleine Spitzbögen unter einer runden Blende. Nur das linke Feld hat ein kleines Fenster.'},
  giebel:{label:'Am Glockengiebel',pos:[2.45,10.75,28.2],look:[-1,9.35,12.2],tag:'Südportal',title:'Die Öffnung im Giebel.',text:'Hinter dem Spitzbogen sitzen zwei Felder aus Holzlamellen. Darüber ist ein rundes Ornament zu erkennen. Die kleineren Bögen daneben sind Nischen im Mauerwerk.'},
  kanzel:{label:'An der Kanzel',...pulpitView,tag:'Am Chorbogen',title:'Die Kanzel',text:'Über den Aufgang an der Wand gelangt man in den Kanzelkorb. Zwischen den hellen Pilastern stehen vergoldete Figuren in Bogennischen. Der breite Schalldeckel darüber lenkt die Stimme ins Langhaus.'},
  altar:{label:'Am Trinitätsaltar',pos:[-3.04,1.66,-.16],look:[.86,2.34,0],tag:'Im Langhaus',title:'Der Gnadenstuhl.',text:'Vor dem östlichen Mittelpfeiler steht der Trinitätsaltar. Gottvater hält den gekreuzigten Christus vor sich. Die Bildfelder des Schreins zeigen Ausschnitte einer Fotografie von Hans A. Rosbach.'},
  orgel:{label:'Vor der Orgel',...organView,tag:'Im nördlichen Schiff',title:'Die Orgel von 1970',text:'Über dem Spieltisch ragt eine Reihe von Pfeifen waagerecht in den Raum. Die Orgel stammt von Mårtensson in Lund. Torsten Leon-Nilsson entwarf die Schauseite mit den geschwungenen Seitenfeldern.'},
  spieltisch:{label:'Am Spieltisch',...deskView,tag:'An der Orgel',title:'Hände und Füße',text:'Die beiden Tastenreihen heißen Manuale. Mit den Füßen spielt man das Pedal. Die Registerzüge an den Seiten bestimmen, welche Pfeifen erklingen. Die einzelnen Tasten und Registerzüge sind im Modell beispielhaft dargestellt.'},
  font:{label:'Am Taufstein',...fontView,tag:'Am Chorbogen',title:'Der Taufstein',text:'Auf der Nordseite des Chorbogens steht eines der ältesten Stücke der Kirche. Laut Kirchenführer stammt der Taufstein vermutlich aus dem frühen 12. Jahrhundert. Die zugehörige Messingschale von 1626 ist hier nicht eingelegt.'}
};

function fail(message) {
  $('opening-screen').hidden=true;$('load-text').textContent=message;$('progress').hidden=true;
  const a=document.createElement('a');a.href='https://www.svenskakyrkan.se/simrishamn/st-olofs-kyrka';a.textContent='Offizielle Fotos und 360°-Ansichten öffnen ↗';a.className='text-link';$('load-text').after(a);
  $('status').textContent='3D nicht verfügbar';
}
function lowQuality() { return prefs.quality==='low'||(prefs.quality==='auto'&&(matchMedia('(pointer:coarse)').matches||(navigator.deviceMemory&&navigator.deviceMemory<4))); }
const budget=new ResolutionBudget();
function applyQuality() {
  const low=lowQuality(),high=prefs.quality==='high';
  budget.level=0;
  budget.reset();
  renderer.shadowMap.enabled=true;
  const size=high?3072:low?1024:1536;
  if(sun){sun.shadow.mapSize.set(size,size);if(!gpu&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}sun.shadow.needsUpdate=true;}
  if(vegetation)vegetation.setQuality(low);
  for(const [i,l] of nightLights.entries()){
    l.castShadow=high&&i<3;
    // Reuse the six shadow faces between changes to the doors.
    l.shadow.intensity=i===2?.44:.59;
    l.shadow.autoUpdate=false;l.shadow.needsUpdate=true;
  }
  if(ao)ao.enabled=high;if(bloom)bloom.enabled=high;
  resize();
}
function aimSun(instant){
  skyInstant=instant;
  const {sun,moon,illumination}=atmosphere.setTime(instant);
  if(panes)panes.uniforms.daylight.value=atmosphere.day;
  for(const l of nightLights)l.intensity=l.userData.strength*(1-atmosphere.day);
  const height=sun.altitude*180/Math.PI;
  const bearing=(sun.azimuth*180/Math.PI+180)%360;
  const phase=lightPhase(sun.altitude);
  if($('light-phase').textContent!==phase)$('light-phase').textContent=phase;
  const label=phase+' · Höhe '+height.toFixed(1).replace('.',',')+'° · Azimut '+Math.round(bearing)%360+'°';
  if($('sun-position').textContent!==label)$('sun-position').textContent=label;
  viewport.dataset.solarAltitude=height.toFixed(2);
  viewport.dataset.sunDirection=atmosphere.sunDirection.toArray().join(',');
  viewport.dataset.moonDirection=atmosphere.moonDirection.toArray().join(',');
  viewport.dataset.moonAltitude=(moon.altitude*180/Math.PI).toFixed(2);
  return {moon,illumination};
}
// Keep the light in step with the camera between changes of the clock label.
function advanceSky(instant){
  if(+instant===+skyInstant)return;
  if(skyInstant&&Math.floor(+instant/60000)===Math.floor(+skyInstant/60000)){
    aimSun(instant);
    return;
  }
  prefs.date=localDate(instant);
  prefs.time=localMinutes(instant);
  applyLight(instant);
}
function applyLight(at) {
  if(!atmosphere)return;
  const {date,time}=weather?.live&&mode!=='flight'?swedishNow():prefs;
  const instant=at??(mode==='flight'?filmInstant(filmStart,flightTime):
    weather?.live?new Date():localInstant(date,time));
  const decorationDate=mode==='flight'?filmDate:date;
  const occasion=display?.(decorationDate)||'';
  weather?.at(instant,date,decorationLabel(occasion,date,decorationDate));
  viewport.dataset.festival=occasion;
  viewport.dataset.date=date;
  vegetation?.setDate(date,time);
  const values=aimSun(instant);
  $('clock-label').textContent=clockText(time);$('clock-input').value=clockText(time);$('time').value=Math.floor(time);
  if($('date').value!==decorationDate&&document.activeElement!==$('date'))$('date').value=decorationDate;
  if($('feast-picker').dataset.date!==decorationDate){
    feastOptions($('feast-picker'),decorationDate);
    $('feast-picker').dataset.date=decorationDate;
  }
  const events=solarEvents(date);
  $('sun-events').textContent=`Aufgang ${clockText(events.sunrise)} · Untergang ${clockText(events.sunset)} · Tageslänge ${Math.floor(events.duration/60)} h ${events.duration%60} min`;
  viewport.dataset.clock=clockText(time);
  $('moon-info').textContent=`Mond: ${Math.round(values.illumination.fraction*100)} % beleuchtet · ${values.moon.altitude>0?'über':'unter'} dem Horizont`;
  applyInteriorLighting();
  model?.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.name.includes('Kerzenflamme'))m.emissiveIntensity=1.5+(1-atmosphere.day)*2;if(m.name.includes('Fensterglas')){m.emissive.set('#ffd39a');m.emissiveIntensity=(1-atmosphere.day)*.62;}}});
}
function setInteriorLighting(inside) { indoors=inside; }
function applyInteriorLighting() {
  if(!atmosphere)return;
  atmosphere.applyInterior(interiorBlend);
  const light=interiorLightValues(atmosphere.day,interiorBlend);
  for(const l of windowLights){
    if(!l.userData.candle)l.intensity=l.userData.strength*light.window*(1-.38*atmosphere.overcast);
    else if(l.position.x<=12)l.intensity=4+(1-atmosphere.day)*9;
    else{
      // Reuse the chancel lamp so a change of date does not recompile the
      // lighting shaders. A dim pool of light survives even in winter sun.
      const count=display?.candles()||0;
      if(count)l.position.set(14.295,1.94,0);
      else l.position.set(13.68,2.36,0);
      l.intensity=count?(.14+.34*(1-atmosphere.day))*count:3.1*(1-atmosphere.day);
    }
  }
  // Let the eye adapt to the darker nave and the historic choir photograph
  // on the same ramp as the lens, before any pixels are cross-faded.
  const adapt=match?.shot.leg===11?.72:match?.shot.leg===13?.83:1;
  scene.fog.density=.00485+.022*(weather?.state.fog||0)**1.5-(match?.shot.leg===0?.0032*match.weight:0);
  if(ao)ao.ssaoMaterial.uniforms.mistDensity.value=scene.fog.density-.00485;
  renderer.toneMappingExposure*=1+(adapt-1)*(match?.weight||0);
  viewport.dataset.interiorBlend=interiorBlend.toFixed(5);
  viewport.dataset.exposure=renderer.toneMappingExposure.toFixed(5);
}
function resize() {
  if(!renderer)return;
  const w=viewport.clientWidth,h=viewport.clientHeight;
  if(!w||!h)return;
  const ratio=pixelRatio(prefs.quality,w,h,devicePixelRatio,budget.level);
  renderer.setDrawingBufferSize(w,h,ratio);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  // The composer stays at ratio 1 and receives exact physical dimensions.
  const {width,height}=renderer.domElement;
  if(!composer)return;
  composer.setSize(width,height);
  if(ao.enabled)ao.setSize(Math.round(width*.75),Math.round(height*.75));
  soften.enabled=prefs.quality!=='auto'||ratio>1;
  soften.uniforms.pixel.value.set(SOFTNESS_PX/w,SOFTNESS_PX/h);
  budget.reset();
}
function insideBuilding(p) {
  return (p.x>-10.2&&p.x<8.3&&Math.abs(p.z)<6.3)||(p.x>=8&&p.x<21.3&&Math.abs(p.z)<3.3)||(p.x>-4.3&&p.x<2.3&&p.z>=6&&p.z<12.4);
}
function blocked(x,z) {
  return pointBlocked(x,z,colliders)||portals.blocks(x,z)||display?.blocks(x,z);
}
function setLook(look) {camera.lookAt(...look);yaw=camera.rotation.y;pitch=camera.rotation.x;}
function frameLens(){
  const p=camera.position;
  const wide=THREE.MathUtils.smoothstep(p.y,2.4,12);
  const portrait=1-THREE.MathUtils.smoothstep(camera.aspect,.55,1.36);
  let target=mode==='orbit'?49+portrait*34:58-wide*12+portrait*(8+wide*27);
  if(mode==='orbit'&&place==='westgiebel')target=Math.max(47,2*Math.atan(.676/camera.aspect)*180/Math.PI);
  if(mode==='flight'&&skyWeight)target=THREE.MathUtils.lerp(target,74+portrait*10,skyWeight);
  if(mode==='flight'&&detailWeight){
    const fit=2*Math.atan(subjectWidth/(2*camera.aspect*2.9))*180/Math.PI;
    target=THREE.MathUtils.lerp(target,THREE.MathUtils.clamp(fit,24,64),detailWeight);
  }
  if(mode==='flight'&&match){
    // Interpolate focal length geometrically for a controlled optical move.
    const half=Math.PI/360;
    target=Math.atan(Math.exp(THREE.MathUtils.lerp(Math.log(Math.tan(target*half)),
      Math.log(Math.tan(match.lens.fov*half)),match.weight)))/half;
  }
  if(mode==='walk'){
    target=place==='sterne'?74+portrait*10:58;
    if(Object.hasOwn(shrineViews,place)){
      const [x,,z]=stations[place].pos;
      const weight=1-THREE.MathUtils.smoothstep(Math.hypot(p.x-x,p.z-z),.08,.82);
      const fov={fresken:63,gewaelbe:82,olof:54,maria:53,madonna:59,anna:55}[place];
      const width={fresken:1.75,gewaelbe:1.28,olof:.36,maria:.86,madonna:.64,anna:.47}[place];
      const fit=2*Math.atan(width/(2*camera.aspect))*180/Math.PI;
      target=THREE.MathUtils.lerp(58,Math.max(fov,Math.min(fit,115)),weight);
    }
    if(place==='adventskranz'){
      const fit=2*Math.atan(.43/camera.aspect)*180/Math.PI;
      target=THREE.MathUtils.lerp(58,Math.max(42,Math.min(110,fit)),wreathView(p));
    }
    if(['choir','altarbild','altartisch','leuchter'].includes(place)){
      const [x,,z]=stations[place].pos;
      const weight=1-THREE.MathUtils.smoothstep(Math.hypot(p.x-x,p.z-z),.06,1.22);
      const detail=place!=='choir';
      const fit=2*Math.atan((place==='leuchter' ? .42 : detail ? .59 : .755)/camera.aspect)*180/Math.PI;
      target=THREE.MathUtils.lerp(58,THREE.MathUtils.clamp(fit,place==='leuchter'?35:detail?43:58,120),weight);
    }
  }
  if(Math.abs(camera.fov-target)>.0001){camera.fov=target;camera.updateProjectionMatrix();}
}
function setMode(next) {
  if(next!=='flight'){portals?.flight(0);detailWeight=skyWeight=0;}
  const leavingFilm=mode==='flight'&&next!=='flight';
  if(leavingFilm){flightPaused=true;pauseTime();match=null;showComparison?.(null);}
  mode=next;
  document.querySelector('.minimap svg').setAttribute('viewBox',next==='walk'&&place==='sterne'?'-27 -17 60 50':'-24 -21 54 44');
  // A visitor walking after midnight should see the new day's decorations.
  if(leavingFilm&&!stillFilm)applyLight(weather?.live?undefined:skyInstant);
  musicButton.hidden=next!=='flight'||!music;showControls();if(controls)controls.enabled=next==='orbit';clearInput();document.body.classList.toggle('tour-view',next==='flight');document.body.classList.remove('explore-view');$('free-intro').hidden=true;
  for(const id of ['time','clock-input','time-play','time-speed'])$(id).disabled=next==='flight';for(const b of document.querySelectorAll('[data-sky]'))b.disabled=next==='flight';
  $('flight').textContent=next==='flight'?(flightPaused?'Flug fortsetzen':'Flug pausieren'):'Rundflug';$('flight').setAttribute('aria-pressed',String(next==='flight'&&!flightPaused));
  $('walk').hidden=next==='walk';$('orbit').hidden=next==='orbit';$('walking-tools').hidden=next!=='walk';$('touch-pad').hidden=next!=='walk'||(!matchMedia('(pointer:coarse)').matches&&innerWidth>760);
  $('help').textContent=next==='orbit'?'Ziehen zum Drehen · Scrollen zum Zoomen':'↑ / ↓: vor & zurück · ← / →: drehen · Ziehen: umsehen';
  $('reticle').hidden=next!=='walk'||Object.hasOwn(shrineViews,place)||['choir','altarbild','altartisch','leuchter','altar','sterne','adventskranz'].includes(place);
  if(next==='orbit'&&document.pointerLockElement)document.exitPointerLock();
}
function updateFlight(dt){
  if(movieRunning())flightTime=Math.min(music?.advance(flightTime,dt)??flightTime+dt,FLIGHT_DURATION);
  syncMusic();
  const instant=filmInstant(filmStart,flightTime);
  if(stillFilm){
    viewport.dataset.date=localDate(instant);
    viewport.dataset.clock=clockText(localMinutes(instant));
  }else advanceSky(instant);
  let caption;
  if(stillFilm){
    caption=stillFilm(flightTime);
    $('view-label').textContent='Fotofilm · 3D auf diesem Gerät nicht verfügbar';
  }else{
    const frame=route(flightTime,camera.aspect,atmosphere.stars.lineStrength,atmosphere.night);
    detailWeight=frame.focus||0;subjectWidth=frame.subjectWidth||0;skyWeight=frame.skyWeight;
    camera.position.copy(frame.position);setLook(frame.look.toArray());
    portals.flight(flightTime);
    match=frame.comparison;showComparison?.(match);

    $('view-label').textContent=`Rundflug ${frame.flight} von 3 · Sankt Olof`;
    caption=captions(frame.leg,flightTime,weather.state.cover);
    const inside=insideBuilding(camera.position)&&camera.position.y<7.5;if(inside!==indoors)setInteriorLighting(inside);
    viewport.dataset.flightLeg=String(frame.leg);viewport.dataset.flightNumber=String(frame.flight);
  }
  if($('flight-text').textContent!==caption.text||$('flight-title').textContent!==caption.title){
    $('flight-title').textContent=caption.title;
    $('flight-text').textContent=caption.text;
  }
  $('flight-caption').style.opacity=flightPaused?1:caption.opacity;
  viewport.dataset.flightTime=flightTime.toFixed(3);viewport.dataset.flightPaused=String(flightPaused);
  if(flightTime>=FLIGHT_DURATION&&!flightPaused)finishFlight();
}
function startFlight(paused=false,offset=0){
  if(!ready)return;
  if(!stillFilm&&mode!=='flight'&&skyInstant)setFilmStart(skyInstant);
  prepareScore();delete viewport.dataset.flightComplete;
  firstFrame=true;skyInstant=null;flightTime=offset;clock.getDelta();
  flightPaused=paused;setMode('flight');$('view-label').textContent='Rundflug 1 von 3 · Sankt Olof';$('time-speed').value=String(1440/FLIGHT_DURATION);
  if(paused)pauseTime();else startTime();updateFlight(0);weather?.tick(0,true);updateMap();
}
function finishFlight(){
  flightPaused=true;
  if(stillFilm){
    showControls();playing=false;musicButton.hidden=true;
    $('flight').textContent='Film erneut starten';$('flight').setAttribute('aria-pressed','false');
    viewport.dataset.flightComplete='true';viewport.dataset.flightPaused='true';
    return;
  }
  place='walk';setMode('walk');document.body.classList.add('explore-view');$('view-label').textContent='Dein eigener Weg · am Westportal';$('free-intro').hidden=false;$('help').textContent='↑ / ↓ gehen · ← / → drehen';viewport.dataset.flightComplete='true';viewport.dataset.flightPaused='true';viewport.focus({preventScroll:true});savePrefs();updateMap();
}
$('flight').onclick=()=>{if(mode!=='flight'||flightTime>=FLIGHT_DURATION){startFlight();return;}clock?.getDelta();flightPaused=!flightPaused;syncMusic();showControls();if(flightPaused)pauseTime();else startTime();$('flight').textContent=flightPaused?'Flug fortsetzen':'Flug pausieren';$('flight').setAttribute('aria-pressed',String(!flightPaused));};
$('explore').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();goTo('overview');};
function goTo(key) {
  if(!ready)return;
  place=key;const s=stations[key];
  const gable=key==='giebel'||key==='westgiebel';
  const outside=key==='overview'||gable||key==='baeume';
  controls.minDistance=key==='baeume'?3.4:gable?7:15;
  setMode(outside?'orbit':'walk');camera.position.fromArray(s.pos);setLook(s.look);
  if(mode==='orbit'){controls.target.fromArray(s.look);controls.update();}
  $('view-label').textContent=s.label;$('context-label').textContent=s.tag;$('context-title').textContent=s.title;$('context-text').textContent=s.text;
  for(const b of document.querySelectorAll('[data-place]')){const active=b.dataset.place===key;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
  setInteriorLighting(insideBuilding(camera.position));viewport.focus({preventScroll:true});updateMap();
  // On small screens standpoints live below the viewer: bring the selected view into reach.
  if(innerWidth<=760&&stage.getBoundingClientRect().bottom<120)stage.scrollIntoView({block:'start',behavior:'instant'});
}
for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>goTo(b.dataset.place);
$('walk').onclick=()=>{if(!ready)return;place='walk';setMode('walk');camera.position.set(-15,1.66,0);setLook([-9,1.9,0]);$('view-label').textContent='Freie Begehung';viewport.focus({preventScroll:true});updateMap();};
$('orbit').onclick=()=>goTo('overview');
// The stage always covers the visual viewport during the film. Native
// fullscreen without a user gesture is available only in authorised browsers.
let requestingScreen=false;
async function enterScreen(){
  if(!document.fullscreenEnabled||document.fullscreenElement||requestingScreen)return;
  requestingScreen=true;
  try{await stage.requestFullscreen({navigationUI:'hide'});}
  catch{ /* Keep the window-filling stage and the manual control. */ }
  finally{requestingScreen=false;}
}
async function automaticScreen(){
  if(!document.fullscreenEnabled||!navigator.permissions?.query||document.hidden)return;
  try{
    const permission=await navigator.permissions.query({name:'fullscreen',allowWithoutGesture:true});
    if(permission.state==='granted'&&!document.hidden&&mode==='flight'&&!flightPaused)await enterScreen();
  }catch{ /* Unsupported permission descriptor. No permission prompt. */ }
}
function toggleScreen(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else if(document.fullscreenEnabled)enterScreen();
  else stage.scrollIntoView({block:'start'});
}
$('fullscreen').onclick=()=>{music?.unlock();toggleScreen();};
$('opening-screen').hidden=!document.fullscreenEnabled||query.has('blick');
$('opening-screen').onclick=enterScreen;
document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement;
  $('opening-screen').hidden=active||!document.fullscreenEnabled||query.has('blick');
  $('fullscreen').setAttribute('aria-label',active?'Vollbild beenden':'3D-Ansicht als Vollbild');
  $('fullscreen').title=active?'Vollbild beenden (F)':'Vollbild (F)';
});
viewport.addEventListener('click',()=>{
  if(ready&&mode==='flight'){
    music?.unlock();
    if(!document.fullscreenElement)enterScreen();
  }
});
document.addEventListener('keydown',e=>{
  if(mode!=='flight'||!ready||!sceneVisible||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
     document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable]'))return;
  if(e.code==='KeyF'){music?.unlock();toggleScreen();}
  else if(e.code==='KeyM')music?.toggle();
  else if(e.code==='KeyT')$('flight-caption').hidden=!$('flight-caption').hidden;
  else if(e.code==='Space'&&!e.target.closest('button,a,summary')){
    e.preventDefault();$('flight').click();
  }
});
$('lock-mouse').onclick=async()=>{try{if(document.pointerLockElement)document.exitPointerLock();else await viewport.requestPointerLock();}catch{$('help').textContent='Zum Umsehen im Bild ziehen.';}};
document.addEventListener('pointerlockchange',()=>{$('lock-mouse').textContent=document.pointerLockElement?'Maus lösen (Esc)':'Maus koppeln';clearInput();});
function clearInput(){keys.clear();pressedMoves.clear();turnVelocity=0;for(const b of document.querySelectorAll('[data-move]'))b.classList.remove('pressed');}
window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',clearInput);
document.addEventListener('keydown',e=>{
  if(mode!=='walk'||!ready||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(document.activeElement?.tagName||''))return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);$('free-intro').hidden=true;}
});
document.addEventListener('keyup',e=>keys.delete(e.code));
for(const b of document.querySelectorAll('[data-move]')){
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pressedMoves.add(b.dataset.move);b.classList.add('pressed');$('free-intro').hidden=true;});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{pressedMoves.delete(b.dataset.move);b.classList.remove('pressed');});
}
let dragging=false,pointerX=0,pointerY=0,dragId;
viewport.addEventListener('pointerdown',e=>{viewport.focus({preventScroll:true});if(mode==='walk'){dragging=true;dragId=e.pointerId;pointerX=e.clientX;pointerY=e.clientY;viewport.setPointerCapture(e.pointerId);}});
function look(dx,dy){yaw-=dx*.003;pitch=THREE.MathUtils.clamp(pitch-dy*.003,-1.48,1.48);camera.rotation.set(pitch,yaw,0,'YXZ');}
viewport.addEventListener('pointermove',e=>{if(mode!=='walk'||!camera)return;if(document.pointerLockElement===viewport)look(e.movementX,e.movementY);else if(dragging&&e.pointerId===dragId){look(e.clientX-pointerX,e.clientY-pointerY);pointerX=e.clientX;pointerY=e.clientY;}});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(ev,()=>dragging=false);
viewport.addEventListener('contextmenu',e=>e.preventDefault());
function updateMap(){
  if(!camera)return;
  viewport.dataset.position=camera.position.toArray().map(n=>n.toFixed(3)).join(',');
  viewport.dataset.mode=mode;
  viewport.dataset.heading=yaw.toFixed(4);
  viewport.dataset.pitch=pitch.toFixed(4);
  const direction=new THREE.Vector3();camera.getWorldDirection(direction);
  const angle=Math.atan2(-direction.z,direction.x)*180/Math.PI;
  $('map-marker').setAttribute('transform',`translate(${camera.position.x.toFixed(2)} ${(-camera.position.z).toFixed(2)}) rotate(${angle.toFixed(1)})`);
}
function wreathView(p){
  const [x,,z]=stations.adventskranz.pos;
  return 1-THREE.MathUtils.smoothstep(Math.hypot(p.x-x,p.z-z),.06,.7);
}
function stepWalk(dt) {
  const f=Number(keys.has('KeyW')||keys.has('ArrowUp')||pressedMoves.has('forward'))-Number(keys.has('KeyS')||keys.has('ArrowDown')||pressedMoves.has('backward'));
  const turn=Number(keys.has('KeyD')||keys.has('ArrowRight')||pressedMoves.has('right'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')||pressedMoves.has('left'));
  if(f||turn)$('reticle').hidden=false;
  if(f||turn)stage.classList.remove('detail-clear');
  const steering=steeringStep(yaw,turnVelocity,turn,dt);yaw=steering.yaw;turnVelocity=steering.velocity;camera.rotation.set(pitch,yaw,0,'YXZ');
  const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?3.4:2.1)*dt;
  move.set(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(speed*f);
  portals.walk(camera.position,move,dt);
  if(f){
    // Separate axes allow sliding along walls; small substeps prevent tunnelling.
    const n=Math.max(1,Math.ceil(move.length()/.08));
    for(let i=0;i<n;i++){if(!blocked(camera.position.x+move.x/n,camera.position.z))camera.position.x+=move.x/n;if(!blocked(camera.position.x,camera.position.z+move.z/n))camera.position.z+=move.z/n;}
  }
  camera.position.y=1.66+(place==='adventskranz'?.63*wreathView(camera.position):0);
  const inside=insideBuilding(camera.position);if(inside!==indoors)setInteriorLighting(inside);
}
function loop(){
  requestAnimationFrame(loop);if(!renderer||document.hidden||!sceneVisible){budget.reset();return;}
  const delta=clock.getDelta(),elapsed=mode==='flight'?delta:Math.min(delta,.25),dt=Math.min(elapsed,.05);
  if(prefs.quality==='auto'){
    if(firstFrame||!movieRunning())budget.reset();
    else if(budget.sample(delta))resize();
  }
  if(playing&&mode!=='flight'&&ready&&!weather.live&&!document.querySelector('dialog[open]')){
    advanceSky(new Date(+skyInstant+elapsed*Number($('time-speed').value)*60000));
    timeElapsed+=elapsed;
    if(timeElapsed>3){savePrefs();timeElapsed=0;}
  }
  if(ready){if(mode==='walk')stepWalk(dt);else if(mode==='flight')updateFlight(elapsed);else controls.update();frameLens();updateMap();}
  if(ready){
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const motion=reduced||(flightPaused&&mode==='flight')?0:dt;
    weather.tick(elapsed,reduced);
    if(weather.live&&mode!=='flight'&&Math.abs(Date.now()-skyInstant)>1000)advanceSky(new Date());
    const conditions=weather.state;
    surfaceWeather.uSnow.value=conditions.cover;surfaceWeather.uWet.value=conditions.rain;

    panes.uniforms.wind.value.set(conditions.windX,conditions.windZ);
    panes.uniforms.wet.value=conditions.rain;panes.uniforms.elapsed.value+=motion;
    atmosphere.applyWeather(conditions,motion);
    interiorBlend=blendInterior(interiorBlend,indoors,elapsed);applyInteriorLighting();
    const zoom=Math.max(1,.554/Math.tan(camera.fov*Math.PI/360));
    const overhead=updateDetail(camera.position,zoom);
    display.detail(camera.position,overhead);
    interiorFX(motion,atmosphere,interiorBlend,prefs.quality!=='high',display.advent());
    atmosphere.tick(motion,camera);
    vegetation.detail?.(camera.position,indoors,zoom);
    vegetation.tick(motion,atmosphere.day,Math.hypot(conditions.windX,conditions.windZ));
    precip(motion,conditions,atmosphere.day,prefs.quality!=='high');
  }
  if(composer)composer.render();else renderer.render(scene,camera);
  trial?.measure(renderer.domElement,firstFrame,mode,flightPaused);
  // Shader compilation must not skip the opening comparison on a slow GPU.
  if(firstFrame){clock.getDelta();firstFrame=false;if(mode==='flight')syncMusic();}
  frameCount++;
  if(performance.now()-lastStats>1600){viewport.dataset.fps=(frameCount*1000/(performance.now()-lastStats)).toFixed(1);frameCount=0;$('status').textContent=ready?(mode==='walk'?(indoors?'Im Kirchenraum':'Auf dem Kirchhof'):'Modell bereit'):'Modell lädt';lastStats=performance.now();}
}
function startStillFilm(){
  stillFilm=photoFilm(viewport,asset,FLIGHT_DURATION);
  document.body.classList.add('still-film');
  viewport.setAttribute('aria-label','Fotofilm mit Originalaufnahmen. Leertaste für Pause, F für Vollbild, T für Titel, M für Musik.');
  $('loading').hidden=true;$('flight').disabled=false;
  $('status').textContent='Fotofilm · WebGL 2 ist nicht verfügbar';
  ready=true;
  clock=new THREE.Clock();
  startFlight();
  stage.classList.add('unobstructed');
  automaticScreen();
  function tick(){
    requestAnimationFrame(tick);
    const elapsed=clock.getDelta();
    if(movieRunning())updateFlight(elapsed);
  }
  tick();
}
async function init(){
  try{
    if(import.meta.env.WEBGPU_TEST){
      trial=await import('./gpu/test.js');
      gpu=await trial.prepare(query,()=>{ready=false;pauseScene();renderer=null;});
    }
    const canvas=gpu?.renderer.domElement??document.createElement('canvas');
    // The WebGL output is already anti-aliased by FXAA.
    const context=gpu||canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
    trial?.announce(context);
    const options=await startOptions(query,stations,!!context);
    trial?.setComparison(options);
    filmStart=options.start;filmDate=localDate(filmStart);
    prefs.date=filmDate;prefs.time=localMinutes(filmStart);
    if(!context)return startStillFilm();
    if(!options.view)prepareScore();
    const weatherPromise=filmWeather(options);
    renderer=gpu?.renderer??new THREE.WebGLRenderer({canvas,context,alpha:false,powerPreference:'high-performance'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.type=gpu?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
    viewport.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
    const comparisonPromise=options.photos?comparisonLayer(viewport,renderer.domElement,asset,$('flight-caption')):null;
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;pauseScene();$('loading').hidden=false;fail('Die Grafikverbindung wurde unterbrochen. Bitte lade die Seite neu oder wähle eine sparsame Grafikqualität.');});
    scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#c7d8e1',.00485);
    camera=new THREE.PerspectiveCamera(58,1,.09,1800);camera.rotation.order='YXZ';camera.position.fromArray(stations.overview.pos);camera.lookAt(...stations.overview.look);
    if(!gpu){
      composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));ao=new AlphaAwareSSAOPass(scene,camera,512,512,12);ao.kernelRadius=.46;ao.minDistance=.00065;ao.maxDistance=.018;composer.addPass(ao);bloom=new UnrealBloomPass(new THREE.Vector2(512,512),.085,.46,1.45);composer.addPass(bloom);
      soften=new ShaderPass({uniforms:{tDiffuse:{value:null},pixel:{value:new THREE.Vector2()}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D tDiffuse;uniform vec2 pixel;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv)*.40;c+=(texture2D(tDiffuse,vUv+vec2(pixel.x,0.))+texture2D(tDiffuse,vUv-vec2(pixel.x,0.))+texture2D(tDiffuse,vUv+vec2(0.,pixel.y))+texture2D(tDiffuse,vUv-vec2(0.,pixel.y)))*.10;c+=(texture2D(tDiffuse,vUv+pixel)+texture2D(tDiffuse,vUv-pixel)+texture2D(tDiffuse,vUv+vec2(pixel.x,-pixel.y))+texture2D(tDiffuse,vUv+vec2(-pixel.x,pixel.y)))*.05;gl_FragColor=c;}'});composer.addPass(soften);composer.addPass(new OutputPass());composer.addPass(new FXAAPass());
    }
    controls=new OrbitControls(camera,renderer.domElement);controls.target.fromArray(stations.overview.look);controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=15;controls.maxDistance=75;controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.1;controls.enablePan=false;
    atmosphere=new Atmosphere(scene,renderer);sun=atmosphere.sun;hemi=atmosphere.hemi;
    for(const [x,z,power] of [[-7,-5.5,55],[-1,-5.5,65],[5,-5.5,65],[-7,5.5,65],[5,5.5,65],[10.26,2.04,31],[10.26,-2.04,31]]) {
      const p=new THREE.PointLight('#e4efff',0,12,2);p.position.set(x,3.7,z);p.userData.strength=power*.31;windowLights.push(p);scene.add(p);
    }
    for(const x of [-6,0,5,12]){const p=new THREE.PointLight('#f2bd79',0,11,2);p.position.set(x===12?13.68:x,x===12?2.36:3.8,0);p.userData.candle=true;windowLights.push(p);scene.add(p);}
    for(const [x,y,z,power] of [[-5,5.9,0,170],[3,5.9,0,180],[13.01,3.8,.34,31],[-1,4.9,9,85],[18.5,3.25,0,70]]){
      const p=new THREE.PointLight('#ffe8cb',0,20,2);p.name='Warme Innenbeleuchtung bei Nacht';p.position.set(x,y,z);p.userData.strength=power*.62;p.shadow.mapSize.set(512,512);p.shadow.camera.near=.15;p.shadow.camera.far=20;p.shadow.normalBias=.035;p.shadow.bias=-.0001;nightLights.push(p);scene.add(p);
    }
    clock=new THREE.Clock();applyQuality();applyLight();new ResizeObserver(resize).observe(viewport);window.addEventListener('resize',resize);

    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);pmrem=gpu?gpu.environment():new THREE.PMREMGenerator(renderer);
    const environmentPromise=new HDRLoader().loadAsync(asset('textures/daylight.hdr')).then(hdr=>{const env=pmrem.fromEquirectangular(hdr);scene.environment=env.texture;hdr.dispose();pmrem.dispose();}).catch(()=>{ /* Hemisphere and local lights remain a usable fallback. */ });
    const landscapePromise=fetch(asset('landscape.json')).then(r=>{if(!r.ok)throw Error('Landschaftsdaten fehlen');return r.json();});
    const collisionPromise=fetch(asset('collisions.json')).then(r=>{if(!r.ok)throw Error('Kollisionsdaten fehlen');return r.json();}).then(rows=>{colliders=fittedCollisions(rows).map(b=>new THREE.Box3(new THREE.Vector3(b.min[0],b.min[2],-b.max[1]),new THREE.Vector3(b.max[0],b.max[2],-b.min[1])));});
    // Local details of the altars and pulpit are independent of the optional external gallery.
    const pictureLoader=new THREE.TextureLoader();
    const photoMaps=Promise.all(['textures/kanzel-1.jpg','textures/kanzel-2.jpg','textures/hochaltar.webp','textures/gnadenstuhl.webp',
      'textures/maria.jpg','textures/anna.jpg','references/12.jpg','references/10.jpg','references/13.jpg',
      'textures/maria-wings.jpg'].map(async filename=>{
      try{
        const map=await pictureLoader.loadAsync(asset(filename));
        map.colorSpace=THREE.SRGBColorSpace;
        map.anisotropy=Math.min(8,(renderer.capabilities??renderer).getMaxAnisotropy());
        return map;
      }catch{ return null; }
    }));
    const woodwork=loader.loadAsync(asset('furnishings.glb'))
      .then(({scene})=>furnishingParts(scene))
      .catch(error=>{console.warn('Grundausstattung wird verwendet.',error);return null;});
    const seasons=loader.loadAsync(asset('seasons.glb'))
      .then(({scene})=>seasonParts(scene))
      .catch(error=>{console.warn('Vereinfachte Pflanzen und Festdekorationen werden verwendet.',error);return null;});
    const churchPromise=loader.loadAsync(asset('sankt-olof.glb'),e=>{if(e.total){const v=Math.min(90,Math.round(e.loaded/e.total*90));$('progress').value=v;$('load-text').textContent=`Gebäude und Materialien laden … ${v} %`;}});
    const [gltf,landscape,photos,film,comparisons,furniture,year]=await Promise.all([
      churchPromise,landscapePromise,photoMaps,weatherPromise,comparisonPromise,woodwork,seasons,collisionPromise,environmentPromise
    ]);
    photoStops=comparisons?.visible??[];
    setFilmStart(filmStart);
    showComparison=comparisons?.show;
    weather=weatherPanel(film,filmStart,live=>{
      if(!ready)return;
      if(live&&mode!=='flight'&&playing)pauseTime();
      applyLight();showControls();
    });
    model=gltf.scene;
    restoreMaterials(model,renderer);
    const details=detailChurch(model,photos,furniture?.Seven);
    const [panels]=Object.values(import.meta.glob('./generated/*-lod.json',{eager:true,import:'default'}));
    updateDetail=interiorDetail(model,panels);
    panes=details.getObjectByName('Gewölbte Fensteröffnungen').material;
    panes.uniforms.daylight.value=atmosphere.day;
    portals=buildPortals(details,()=>{
      sun.shadow.needsUpdate=true;
      if(atmosphere.day<1){
        for(const light of nightLights.slice(0,2))if(light.castShadow)light.shadow.needsUpdate=true;
      }
    });
    if(furniture)installFurnishings(details,furniture);
    scene.add(model);
    interiorFX=sanctuaryLight(scene,model,windowLights);
    vegetation=new Vegetation(scene,landscape,model,lowQuality(),year);
    vegetation.setQuality(lowQuality());
    precip=precipitation(scene,gpu?.rainMaterial);
    display=seasonalDisplay(scene,year);
    weather.tick(0,true);
    applyLight(filmStart);
    if(gpu){
      $('load-text').textContent='WebGPU bereitet Licht und Materialien vor …';
      await gpu.convert(scene,camera,atmosphere,vegetation);
    }
    if(!options.view){
      $('load-text').textContent='Westportal, Kirchenschiff und Chor vorbereiten …';
      $('progress').value=96;
      try{
        await prepareEntrance({renderer,scene,camera,route,target:composer?.readBuffer,portals,updateDetail,display,vegetation});
      }catch(error){
        console.warn('Der Rundflug startet ohne vollständige Vorschau.',error);
      }
    }
    clock.start();
    ready=true;$('walk').disabled=false;$('flight').disabled=false;$('progress').value=100;$('loading').hidden=true;
    const view=options.view;
    if(!cinema&&Object.hasOwn(stations,view))goTo(view==='adventskranz'&&!display.advent()?'choir':view);
    else {
      const offset=Number(query.get('t'));
      startFlight(matchMedia('(prefers-reduced-motion:reduce)').matches,Number.isFinite(offset)&&offset>0&&offset<FLIGHT_DURATION?offset:0);
      if(flightTime>0)interiorBlend=Number(indoors);
      stage.classList.add('unobstructed');
      automaticScreen();
    }
    $('status').textContent='Modell bereit';
  }catch(e){console.error('Sankt Olof loading failed',e);if(gpu){trial.failed();return;}fail('Die 3D-Ansicht konnte nicht geladen werden. Prüfe die Internetverbindung und ob dein Browser WebGL unterstützt.');}
  if(renderer)loop();
}
function pauseTime(){music?.sync(flightTime,false);playing=false;$('time-play').setAttribute('aria-pressed','false');$('time-play').textContent='Zeitraffer starten';if(!stillFilm)savePrefs();}
function startTime(){playing=true;$('time-play').setAttribute('aria-pressed','true');$('time-play').textContent='Zeitraffer pausieren';}
function selectTime(value){
  pauseTime();
  const t=localInstant(prefs.date,THREE.MathUtils.clamp(value,0,1439));
  prefs.time=localMinutes(t);
  applyLight(t);
  savePrefs();
}
$('time').addEventListener('input',e=>selectTime(Number(e.target.value)));
$('clock-input').addEventListener('change',e=>{const [h,m]=e.target.value.split(':').map(Number);if(Number.isFinite(h+m))selectTime(h*60+m);});
function chooseDate(date){
  if(!ready||!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date)))return;
  weather.stopLive();
  if(mode==='flight'){
    setFilmStart(localInstant(date,localMinutes(filmStart)));
    skyInstant=null;
    updateFlight(0);
  }else{
    pauseTime();
    const instant=localInstant(date,prefs.time);
    prefs.date=date;prefs.time=localMinutes(instant);applyLight(instant);savePrefs();
  }
  weather.tick(0,true);
}
$('date').onchange=e=>{if(e.target.validity.valid)chooseDate(e.target.value);};
$('feast-picker').onchange=e=>{if(e.target.value)chooseDate(e.target.value);};
$('show-feast').onclick=()=>{
  if(!ready||!$('date').reportValidity())return;
  const requested=$('date').value;
  weather.stopLive();
  if(document.pointerLockElement)document.exitPointerLock();
  goTo(festival(requested).ids.has('advent')?'adventskranz':'choir');
  prefs.date=requested;selectTime(720);
  $('time-controls').open=false;
};
$('time-play').onclick=()=>{if(playing)pauseTime();else startTime();};
for(const b of document.querySelectorAll('[data-sky]'))b.onclick=()=>{
  const {rise,set}=solarEvents(prefs.date);
  // Use exact contact times for sunrise and sunset.
  const instant={dawn:rise,day:(rise+set)/2,sunset:set,night:(rise+set)/2-12*3600000}[b.dataset.sky];
  selectTime(localMinutes(instant+30000));
};
if(innerWidth<850)$('time-controls').open=false;
function pauseScene(){pauseTime();clearInput();if(mode==='flight'&&flightTime<FLIGHT_DURATION){flightPaused=true;showControls();$('flight').textContent='Flug fortsetzen';$('flight').setAttribute('aria-pressed','false');viewport.dataset.flightPaused='true';}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseScene();clock?.getDelta();}});

// A direct link keeps its requested viewpoint. A normal visit begins at
// the first shot, even when the previous visit ended in the photo gallery.
if(!location.hash){
  history.scrollRestoration='manual';
  window.scrollTo(0,0);
  viewport.focus({preventScroll:true});
}
new IntersectionObserver(entries=>{
  sceneVisible=entries[0].isIntersecting;
  clock?.getDelta();
  if(!sceneVisible&&ready)pauseScene();
},{threshold:0}).observe(stage);
init();
