import {matches,matchFrame} from './matches.js';
import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
import {festival} from './church-year.js';
import {sunPosition,lightPhase,localInstant,localMinutes,localDate} from './daylight.js';

// Two different three-minute flights share a continuous transition outside.
// The first enters west/exits south; the second enters south/exits west.
const match=(index,duration)=>[matches[index].camera,matches[index].aim,duration];
const first=[
  match(0,18),[[-3,18.3,39],[.5,6.1,2],10],[[35,21,17],[5,5,0],10],
  [[34,18,-20],[4,5,0],10],[[-3,15.8,-35],[.5,5.6,0],10],[[-27,15,-18],[-3,5.5,0],8],
  [[-28,7.8,0],[-9,6.64,0],6],[[-17,2.4,0],[-9.3,2.9,0],4],[[-12.5,1.85,0],[0,3,1],4],
  [[-9.15,1.85,0],[-7,2.6,2.1],4],[[-9.15,1.9,3],[8,4,0],6],match(1,11),
  [[5.8,2.15,3],[12,3,0],6.5],match(2,7.5),[[11.23,2.1,0],[15,2.62,0],12.4],
  [[10.4,2.2,0],[6.91,1.03,-2.27],6],[[6,2.2,0],[-1,4,3],3.5],[[6,2.2,3],[-1,2.5,4.5],5],
  [[-1,2.1,3],[-1,2,9],4],[[-1,1.9,5],[-1,2,10],3],[[-1,1.9,7],[-1,2,13],4],
  [[-1,1.85,11],[-1,2,16],3],[[-1,1.85,13.5],[4,3.1,17],10.7],match(3,9),
  [[20,16,22.4],[2,6,3],0]
];
const second=[
  [[20,16,22.4],[2,6,3],8],[[31,12,10],[9,5,0],9],[[23,19,-22],[7,5,0],9],
  [[-8,22,-24],[0,5.5,0],9],[[-25,17,-8],[-5,6,0],8],[[-24,13.5,23],[-3,6.6,7],6],
  [[-9,6,22],[-1,5.8,11],6],[[-1,2.15,18],[-1,2,11],4],[[-1,1.85,13.5],[-1,2,8],5],
  [[-1,1.85,11],[-1,2,6],3],[[-1,1.9,7],[-1,2.5,3],5],[[-1,1.9,5],[5,4,3],8],
  match(4,8),[[5.8,2.15,3],[14,3,2],5],[[6,2.1,0],[14,3,0],8],
  [[11.4,2.03,0],[15,2.68,0],12.6],[[10.4,2.2,0],[4.3,4.4,4.6],4],[[6,2.2,0],[-1,4,-3],6],
  [[6,2.2,-3],[-8.51,3.35,-3],7],[[-1.88,1.83,-3.03],[-8.51,2.71,-3],11.8],[[-2.23,1.93,-1.27],[1,2.66,0],6.2],
  [[6,2.2,-3],[4,6.8,3],6],[[6,2.2,3],[-6,3,3],6],[[-4,2.15,3],[-9.3,2.5,0],5],
  [[-9.15,1.9,3],[-11,2,0],4],[[-9.15,1.85,0],[-17,2,0],4],[[-12.5,1.85,0],[-14,3,-7],6.5],
  [[-19,2.3,0],[-10,5,0],4],[[-16,1.9,0],[-10,2,0],4],[[-11.5,1.66,0],[-9,1.66,0],0]
];
export const FLIGHT_DURATION=360,FIRST_FLIGHT_DURATION=180;
function normalize(stops){const sum=stops.reduce((n,s)=>n+s[2],0);return stops.map(([p,look,seconds])=>({p,look,seconds:seconds*180/sum}));}
export const SECOND_FLIGHT_START=first.length-1;
export const FLIGHT_STOPS=[...normalize(first).slice(0,-1),...normalize(second)];
const path=new CatmullRomCurve3(FLIGHT_STOPS.map(p=>new Vector3(...p.p)),false,'centripetal');
// Use elapsed seconds for the tangent at each knot. The centripetal curve
// keeps its tested spatial clearance, even when two legs have different speeds.
const times=[0], headings=[], elevations=[];
for(const [i,stop] of FLIGHT_STOPS.entries()){
  const d=new Vector3(...stop.look).sub(new Vector3(...stop.p));
  const yaw=Math.atan2(d.z,d.x);
  const last=headings[i-1]??yaw;
  headings.push(last+Math.atan2(Math.sin(yaw-last),Math.cos(yaw-last)));
  elevations.push(Math.atan2(d.y,Math.hypot(d.x,d.z)));
  times.push(times[i]+stop.seconds);
}
const knots=FLIGHT_STOPS.length-1;
// Keep the same spatial knots, portal timings and score. Only a decoded
// photograph needs a stationary pupil. In 3D the whole leg is travel time.
function timing(visible){
  const holds=new Map([[SECOND_FLIGHT_START+15,1.45],[15,.48]]);
  for(const shot of visible)holds.set(shot.leg,shot.leg===0?5.55:2.05);
  const travel=FLIGHT_STOPS.map(({seconds},i)=>seconds-(holds.get(i)||0)-(holds.get(i+1)||0));
  return {holds,travel};
}
const continuous=timing([]),registered=timing(matches);
function tangent(values,i,{holds,travel}) {
  if(holds.has(i)||i===knots||i===0)return 0;
  const a=(values[i]-values[i-1])/travel[i-1];
  const b=(values[i+1]-values[i])/travel[i];
  return a*b>0?2*a*b/(a+b):0;
}
function cubic(a,b,da,db,u){
  return a+(b-a)*u*u*(3-2*u)+u*(1-u)*((1-u)*da-u*db);
}
// Equalize the actual path speed on both sides of each stop. The ratio
// cancels the chord-length scaling used by centripetal Catmull–Rom.
const spans=FLIGHT_STOPS.slice(0,-1).map((_,i)=>Math.sqrt(path.points[i].distanceTo(path.points[i+1])));
function slope(i,{holds,travel}) {
  if(holds.has(i))return 0;
  if(!i||i===knots)return 0;
  const a=spans[i-1]/travel[i-1],b=spans[i]/travel[i];
  return 2*a*b/(a+b);
}
export function flightRoute(visible=[],date){
  const ids=date?festival(date).ids:new Set();
  const profile=visible.length===0?continuous:visible.length===matches.length?registered:timing(visible);
  return (seconds,aspect=16/9)=>{
    const frame=sampleFlight(seconds,aspect,profile);
    const glance=(a,b,c,d)=>MathUtils.smoothstep(seconds,a,b)*(1-MathUtils.smoothstep(seconds,c,d));
    if(ids.has('lucia')){
      frame.look.y+=.67*glance(236,239.7,241,244.5);
    }
    if(ids.size&&!ids.has('advent')&&seconds>264&&seconds<272.5){
      const aim=new Vector3(11.81,1.12,0).sub(frame.position).setLength(2.5).add(frame.position);
      frame.look.lerp(aim,.92*glance(264,268,270,272.5));
    }
    if(ids.has('advent')||ids.has('easter')||ids.has('harvest')){
      const f=frame.focus=glance(268,273.8,276.6,281);
      frame.subjectWidth=ids.has('advent')?1.62:2.08;
      if(f){
        const aim=new Vector3(14.32,ids.has('advent')?1.565:1.75,0).sub(frame.position).setLength(2.5).add(frame.position);
        frame.look.lerp(aim,f);
      }
    }
    return frame;
  };
}
export function sampleFlight(seconds,aspect=16/9,profile=continuous){
  const {travel,holds}=profile;
  const t=MathUtils.clamp(seconds,0,FLIGHT_DURATION);
  let i=0;
  while(i<knots-1&&t>=times[i+1]-1e-9)i++;
  const duration=travel[i];
  const u=MathUtils.clamp((t-times[i]-(holds.get(i)||0))/duration,0,1);
  const fraction=cubic(0,1,slope(i,profile)*duration/spans[i],slope(i+1,profile)*duration/spans[i],u);
  const position=path.getPoint(MathUtils.clamp((i+fraction)/knots,0,1));
  // Interpolating aim points can whip the lens around as the target crosses
  // the camera. Interpolate unwrapped pan and tilt angles independently.
  const pan=values=>cubic(values[i],values[i+1],duration*tangent(values,i,profile),duration*tangent(values,i+1,profile),u);
  // Gently track the pulpit on the second approach, with zero angular
  // velocity from this offset at both ends of the aisle.
  const glance=i===SECOND_FLIGHT_START+12?Math.sin(Math.PI*u)**2:0;
  const correction=holds.has(SECOND_FLIGHT_START+12) ? .184 : .302;
  const yaw=pan(headings)+correction*glance,pitch=pan(elevations)+.088*glance,r=2.5*Math.cos(pitch);
  const look=new Vector3(r*Math.cos(yaw),2.5*Math.sin(pitch),r*Math.sin(yaw)).add(position);
  // Use more working distance on tall screens. Fade the offset away well
  // before the doors so the aisles and all interior marks stay identical.
  const aerial=1-MathUtils.smoothstep(t,52,63)
    +MathUtils.smoothstep(t,179,189)*(1-MathUtils.smoothstep(t,216,234));
  const narrow=1-MathUtils.smoothstep(aspect,.44,1.18);
  const comparison=profile===continuous?null:matchFrame(t,times,aspect,holds);
  const pullback=narrow*aerial*(1-(comparison?.weight||0))*MathUtils.smoothstep(position.y,7,13);
  if(pullback>0){
    const view=look.clone().sub(position).normalize();
    const centre=new Vector3(3.9,5.9,1.5);
    position.addScaledVector(position.clone().sub(new Vector3(3.9,1,1.5)),.60*pullback);
    view.lerp(centre.sub(position).normalize(),.79*pullback).normalize();
    look.copy(position).addScaledVector(view,2.5);
  }
  return {position,look,comparison,leg:i,flight:t<FIRST_FLIGHT_DURATION?1:2,done:t>=FLIGHT_DURATION};
}
// Advance in absolute minutes, even across a Swedish clock change. Use
// the same instant for both luminaries throughout the repeated autumn hour.
export function filmInstant(start,seconds){
  return new Date(+start+Math.floor(86400000*MathUtils.clamp(seconds/FLIGHT_DURATION,0,1)));
}
export function flightClock(date,seconds,startMinutes=300){
  const instant=filmInstant(localInstant(date,startMinutes),seconds);
  return {date:localDate(instant),time:localMinutes(instant)};
}
export function flightBlocked(p,boxes,radius=.18){
  return boxes.some(b=>p.x>b.min.x-radius&&p.x<b.max.x+radius&&p.y>b.min.y-radius&&p.y<b.max.y+radius&&p.z>b.min.z-radius&&p.z<b.max.z+radius);
}
// Each cue follows a camera stop or a fraction of a leg. Re-timing a leg
// therefore moves its title and the transitions on either side with it.
const s=SECOND_FLIGHT_START;
const CAPTIONS=[
  [0,'Sankt Olof','Eine mittelalterliche Kirche in Österlen, Südschweden.'],
  [.72,'Die Südseite','Der hohe Treppengiebel gehört zur Vorhalle vor dem Langhaus.'],
  [1.50,'Die Dachlandschaft','Nach Osten hin wird das Dach in zwei Stufen niedriger.','roof'],
  [2.28,'Chor und Sakristei','Die ältesten Teile der Kirche liegen an ihrem östlichen Ende.'],
  [3.23,'Der Kirchhof','Eine niedrige Mauer umschließt die Kirche und die Gräber.'],
  [4,'Das Langhaus','Unter dem breiten Dach liegen zwei Kirchenschiffe nebeneinander.'],
  [4.88,'Der Westgiebel','Acht Spitzbogennischen gliedern den Giebel über dem Portal.'],
  [6,'Das Westportal','Mehrere zurückgesetzte Bögen rahmen den Eingang.'],
  [8.14,'An der Westwand','Hinter der Tür führt der Weg nach rechts ins südliche Schiff.'],
  [10.15,'Zwei Kirchenschiffe','Die beiden Pfeiler in der Mitte tragen das Gewölbe.'],
  [11.33,'Das Kreuzrippengewölbe','Über jedem Gewölbefeld treffen sich die Rippen im Scheitel.'],
  [11.93,'Der Chorbogen','Ein niedriger Spitzbogen verbindet das Langhaus mit dem Chor.'],
  [12.58,'Der Hochaltar','Der Flügelaltar zeigt in der Mitte die Kreuzigung.'],
  [14.39,'Im Chor','Auf jeder Seite des Chors liegen zwei Fenster.','windows'],
  [14.68,'Der Taufstein','Das Becken stammt wohl aus dem frühen 12. Jahrhundert.','font'],
  [15.54,'Das südliche Schiff','Zwischen den Bankreihen geht es zurück zum Quergang.'],
  [17.82,'Die Vorhalle','Ein eigener Raum verbindet das Langhaus mit dem Südportal.'],
  [20,'Das Südportal','Durch die zweite Tür gelangt man hinaus auf den Kirchhof.'],
  [22.49,'Der Glockengiebel','Über dem Eingang füllen Holzlamellen die spitzbogige Öffnung.'],
  [s,'Der zweite Rundflug','Durch die Vorhalle geht es zurück ins Langhaus.','return'],
  [s+1,'Der Ostabschluss','Im niedrigsten Anbau hinter dem Chor liegt die Sakristei.'],
  [s+2,'Die Nordseite','Drei hohe Fenster gliedern die Nordwand des Langhauses.'],
  [s+3,'Ein Pilgerziel in Schonen','Namenspatron ist der norwegische König Olaf Haraldsson.'],
  [s+4,'Die Westseite','Der Eingang sitzt mittig zwischen den beiden hohen Fenstern.'],
  [s+5.23,'Der südliche Eingang','Das Kreuz über den Giebelstufen markiert die Vorhalle.'],
  [s+7,'Unter dem Glockengiebel','Die gestaffelten Bögen führen tief in die weiße Mauer hinein.'],
  [s+9,'Durch die Vorhalle','Hinter dem inneren Portal öffnet sich der Quergang.','porch'],
  [s+11,'Im Langhaus','Die Messingleuchter hängen in beiden Schiffen über den Gängen.','nave'],
  [s+11.51,'Die Kanzel','Vergoldete Bögen rahmen die Figuren am Kanzelkorb.'],
  [s+12.83,'Der Chor','Die gepolsterte Kniebank umschließt den Altar von drei Seiten.','decor'],
  [s+14.48,'Der Flügelaltar','Auf jedem Flügel stehen acht Figuren in zwei Reihen.','triptych'],
  [s+15.49,'Blick nach Westen','Vom Chor aus sieht man, wie die Pfeiler das Langhaus teilen.'],
  [s+17,'Das nördliche Schiff','Die bemalten Seiten der Kirchenbänke weisen zum Gang.'],
  [s+18,'Die Orgel von 1970','Eine Reihe von Pfeifen ragt waagerecht in den Raum.'],
  [s+19.17,'Im Quergang','Zwischen den Pfeilern öffnet sich der Blick zum Seitenaltar.'],
  [s+19.66,'Der Trinitätsaltar','Vor dem Mittelpfeiler hält Gottvater den gekreuzigten Christus.'],
  [s+20.19,'Die Gewölbemalerei','Die roten Ranken an den Rippen sind frei nachgezeichnet.'],
  [s+21.64,'Zurück zum Westportal','Wir folgen den Bankreihen durch das südliche Schiff.'],
  [s+24,'Das Westportal','Der Ausgang liegt zwischen den beiden Schiffen.'],
  [s+26,'Auf dem Kirchhof','Seit dem Start sind fast 24 Stunden vergangen.','end'],
  [s+28,'Vor der Westtür','Von hier aus kannst du die Kirche selbst erkunden.']
].map(([mark,title,text,cue])=>{
  const i=Math.floor(mark);
  return {at:times[i]+(mark-i)*FLIGHT_STOPS[i].seconds,title,text,cue};
});
// A title stays on screen for up to 40 simulated minutes. Determine the
// phase at BOTH ends of the shot, not at page load or on each video frame.
function phase(instant){
  const sun=sunPosition(instant);
  const minutes=localMinutes(instant);
  const phase=lightPhase(sun.altitude);
  if(phase==='Nacht')return 'night';
  if(phase!=='Tag')return sun.azimuth<0?'dawn':'dusk';
  if(minutes<660)return 'morning';
  if(minutes>=1080)return 'evening';
  return 'day';
}
const phrases={
  night:['bei Nacht','Nacht auf dem Kirchhof'],
  dawn:['im Morgenlicht','Morgendämmerung'],
  morning:['am Morgen','Morgen auf dem Kirchhof'],
  day:['bei Tag','Zurück am Westportal'],
  evening:['am Abend','Abend auf dem Kirchhof'],
  dusk:['im Abendlicht','Abenddämmerung']
};
function decorationTitle({ids,candles}){
  if(ids.has('advent'))return [candles+'. Advent',[
    'Auf dem Adventskranz brennt die erste Kerze.',
    'Zwei Kerzen leuchten auf dem Adventskranz.',
    'Drei der vier Kerzen auf dem Adventskranz brennen.',
    'Jetzt brennen alle vier Kerzen auf dem Adventskranz.'
  ][candles-1]];
  if(ids.has('christmas'))return ['Weihnachtszeit','Zwei geschmückte Tannen rahmen den Flügelaltar.'];
  if(ids.has('pentecost'))return ['Pfingsten','Das Rot der Blüten und des Tuchs erinnert an das Pfingstfeuer.'];
  if(ids.has('easter'))return ['Osterzeit','Ein rotes Kreuz schmückt die große Osterkerze.'];
  if(ids.has('john'))return ['Johannistag','Sommerblumen schmücken die Schranke vor dem Altar.'];
  if(ids.has('summer'))return ['Midsommar','Eine Girlande aus Sommerblumen schmückt die Altarschranke.'];
  if(ids.has('sweden'))return ['Schwedischer Nationaltag','Blau und Gelb greifen die Farben der schwedischen Flagge auf.'];
  if(ids.has('olof'))return ['Olofstag','Die goldene Krone erinnert an den heiligen König Olaf.'];
  if(ids.has('harvest'))return ['Erntedank','Ähren und Äpfel stehen für die Ernte des Jahres.'];
  if(ids.has('memorial'))return ['Allerheiligen','Die kleinen Lichter erinnern an die Verstorbenen.'];
}
export function filmCaptions(start){
  const event=festival(localDate(start));
  const occasion=decorationTitle(event);
  const titles=CAPTIONS.map((entry,i)=>{
    const {at,cue}=entry;
    if(!cue)return entry;
    if(cue==='porch'&&event.ids.has('lucia'))return {...entry,at:238,title:'Lucia in der Vorhalle',text:'Sieben weiße Kerzen leuchten auf der Luciakrone.'};
    if(cue==='triptych'&&['advent','easter','harvest'].some(id=>event.ids.has(id)))return {...entry,at:277.2};
    if(cue==='font'&&event.ids.has('john'))return {...entry,text:'Der Blumenkranz erinnert an Johannes den Täufer.'};
    const a=phase(filmInstant(start,at)),b=phase(filmInstant(start,CAPTIONS[i+1].at));
    const bright=[a,b].every(v=>['morning','day','evening'].includes(v));
    if(cue==='roof'&&bright)return {...entry,title:'Die roten Dächer'};
    if(cue==='windows'&&bright)return {...entry,text:'Auf jeder Seite des Chors fällt Licht durch zwei Fenster.'};
    if(cue==='decor'&&occasion)return {...entry,title:occasion[0],text:occasion[1]};
    if(a!==b)return entry;
    const [when,ending]=phrases[a];
    if(cue==='return')return {...entry,title:'Sankt Olof '+when};
    if(cue==='nave')return {...entry,title:'Das Langhaus '+when};
    if(cue==='end')return {...entry,title:ending};
    return entry;
  });
  return (leg,seconds,snow)=>flightCaption(leg,seconds,snow,titles);
}
export function flightCaption(leg,seconds,snow=0,titles=CAPTIONS){
  const i=titles.findLastIndex(c=>c.at<=seconds);
  const {at,title,text,cue}=titles[Math.max(0,i)];
  const end=titles[i+1]?.at??FLIGHT_DURATION;
  const opacity=MathUtils.smoothstep(Math.min(i<=0?1:seconds-at,end-seconds),0,.62);
  if(cue==='roof'&&snow>.1)return {title:'Die Dachlandschaft',text,opacity};
  return {title,text,opacity};
}
