import {filmInstant,FLIGHT_DURATION} from './film-clock.js';
import {motionTime} from './score-motion.js';
import {matches,matchFrame} from './matches.js';
import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
import {festival} from './church-year.js';
import {sunPosition,lightPhase,localInstant,localMinutes,localDate} from './daylight.js';

// Absolute cue sheet in seconds of the finished mix. Landmarks use phrase
// changes, with measured beats between them (the tempo breathes). Keep the
// three chapter boundaries exact. No network or audio analysis at playback.
export {filmInstant,FLIGHT_DURATION};
export const FIRST_FLIGHT_DURATION=180,ROOF_START=360;
const match=(at,index)=>[at,matches[index].camera,matches[index].aim];
const first=[
  match(0,0), // Opening panorama
  [17.28,[-3,18.3,39],[0.5,6.1,2]], // Southern sweep
  [28.16,[35,21,17],[5,5,0]], // East end
  [37.74,[34,18,-20],[4,5,0]],
  [51,[-3,15.8,-35],[0.5,5.6,0]], // Northern sweep
  [59.11,[-27,15,-18],[-3,5.5,0]],
  [66.88,[-28,7.8,0],[-9,6.64,0]], // West gable
  [73.43,[-17,2.4,0],[-9.3,2.9,0]],
  [77.36,[-12.5,1.85,0],[0,3,1]], // West entrance
  [82.19,[-9.15,1.85,0],[-7,2.6,2.1]],
  [85.66,[-9.15,1.9,3],[8,4,0]],
  match(92.72,1),
  [103.47,[5.8,2.15,3],[12,3,0]],
  match(108.92,2), // High altar
  [117.95,[11.23,2.1,0],[15,2.62,0]],
  [130.4,[10.4,2.2,0],[6.91,1.03,-2.27]],
  [138.08,[6,2.2,0],[-1,4,3]], // Return along the aisle
  [141.03,[6,2.2,3],[-1,2.5,4.5]],
  [145.43,[-1,2.1,3],[-1,2,9]],
  [149.84,[-1,1.9,5],[-1,2,10]],
  [152.49,[-1,1.9,7],[-1,2,13]],
  [156.91,[-1,1.85,11],[-1,2,16]],
  [159.57,[-1,1.85,13.5],[4,3.1,17]], // Through the porch
  match(169.38,3)
];
const second=[
  [180,[20,16,22.4],[2,6,3]],
  [187.28,[31,12,10],[9,5,0]], // East facade
  [196.29,[23,19,-22],[7,5,0]],
  [205.09,[-8,22,-24],[0,5.5,0]],
  [212.2,[-25,17,-8],[-5,6,0]],
  [219.4,[-24,13.5,23],[-3,6.6,7]], // Bell gable
  [226.61,[-9,6,22],[-1,5.8,11]],
  [232.01,[-1,2.15,18],[-1,2,11]],
  [236.54,[-1,1.85,13.5],[-1,2,8]],
  [240.98,[-1,1.85,11],[-1,2,6]],
  [244.56,[-1,1.9,7],[-1,2.5,3]],
  [249.18,[-1,1.9,5],[5,4,3]],
  match(257.36,4), // Pulpit
  [264.58,[5.8,2.15,3],[14,3,2]],
  [269.02,[6,2.1,0],[14,3,0]],
  [277.01,[11.4,2.03,0],[15,2.68,0]], // Altarpiece
  [288.52,[10.4,2.2,0],[4.3,4.4,4.6]],
  [292.08,[6,2.2,0],[-1,4,-3]], // Turn into the north aisle
  [298.4,[6,2.2,-3],[-8.51,3.35,-3]],
  [305.66,[-1.88,1.83,-3.03],[-8.51,2.71,-3]], // Organ
  [317,[-2.23,1.93,-1.27],[1,2.66,0]],
  [322.57,[6,2.2,-3],[4,6.8,3]],
  [328.75,[6,2.2,3],[-6,3,3]],
  [333.8,[-4,2.15,3],[-9.3,2.5,0]], // Back to the west door
  [338.35,[-9.15,1.9,3],[-11,2,0]],
  [342.05,[-9.15,1.85,0],[-17,2,0]],
  [345.84,[-12.5,1.85,0],[-14,3,-7]],
  [352.48,[-19,2.3,0],[-10,5,0]],
  [357.4,[-20.6,4.2,0],[-10,7.2,0]] // Second recording enters under the last chord
];
// Optional fourth value: pitch in degrees for the night panorama.
// Reuse each musical cue, the horizontal pan and the tested camera path.
const roof=[
  [360,[-20,7.3,0],[-10,10,0]],
  [367.22,[-18,12.4,-0.7],[-10,11.8,0],15],
  [374.28,[-14,16.9,-1.3],[-7,13,0],7], // Crest of the west gable
  [380.4,[-9.5,17.1,-0.8],[0.5,12.8,0.1],3],
  [386.52,[-3.4,16.7,0.1],[6,12.4,1.3],-4], // Ridge to porch
  [394.33,[4.8,18,3.8],[3.7,10,9.3],-7],
  [400.36,[8.6,18.4,10.8],[-1,10.2,9],-2], // Turn around the porch
  [407.52,[6.3,15.2,18.6],[-1,10.7,12],10], // Bell opening
  [415.36,[-1,13.6,21],[-1,11,12.1],26], // Cross
  [424.92,[-9,16.5,17],[-1,10,8.5],3],
  [436.28,[-2.5,21.5,9.5],[5,11,1.3],-14], // Above the porch
  [443.37,[7.5,19,1.3],[14,9.3,-1.45]],
  [450.36,[17.6,15.8,0],[18.8,7,-2.15]], // Sacristy
  [458.15,[23.4,14,6.6],[18,6.75,0.4],-4],
  [465.2,[29,16.6,0.4],[12,7.5,0],7], // Three roof heights
  [473.86,[24,21,-10.7],[5.5,8,0],-4],
  [483.57,[12,25,-17],[0.8,7.5,1.3],-19],
  [494.48,[2.8,34,-12],[2.5,5,1.4]], // Climb to the plan view
  [502.92,[0.2,38,-3.3],[1.3,5,3.5]],
  [509.8,[-8,33,-2],[2,6,2]], // Turn west
  [518.04,[-20,23,-4.5],[1,8,0.6],-4], // Reprise and descent
  [524.54,[-24,14,-3],[-5,7,0],10],
  [531.72,[-18.45,5.1,-0.36],[-10,3.35,0],3], // Final cadence
  [536.19,[-13.05,1.99,0],[-9.5,1.86,0]],
  [540,[-11.5,1.66,0],[-9,1.66,0]]
];
export const SECOND_FLIGHT_START=first.length,THIRD_FLIGHT_START=first.length+second.length;
const cues=[...first,...second,...roof];
const times=cues.map(([at])=>at);
export const FLIGHT_STOPS=cues.map(([at,p,look],i)=>({p,look,seconds:(times[i+1]??at)-at}));
// Let the camera settle slightly at musical cadences, with continuous
// velocity into the next phrase. A photo dissolve can still hold it still.
const cadences=new Set([17.28,28.16,51,66.88,108.92,138.08,187.28,219.4,292.08,333.8,
  357.4,374.28,386.52,400.36,415.36,436.28,450.36,465.2,494.48,509.8,518.04,531.72]);
const flow=i=>cadences.has(times[i]) ? .76 : 1;
const path=new CatmullRomCurve3(FLIGHT_STOPS.map(p=>new Vector3(...p.p)),false,'centripetal');
// Use the same motion clock for both tangents at each knot. The curve
// keeps its tested spatial clearance, even when two legs have different speeds.
const headings=[], elevations=[];
for(const [i,stop] of FLIGHT_STOPS.entries()){
  const d=new Vector3(...stop.look).sub(new Vector3(...stop.p));
  const yaw=Math.atan2(d.z,d.x);
  const last=headings[i-1]??yaw;
  headings.push(last+Math.atan2(Math.sin(yaw-last),Math.cos(yaw-last)));
  elevations.push(Math.atan2(d.y,Math.hypot(d.x,d.z)));
}
const nightElevations=cues.map((cue,i)=>cue[3]===undefined?elevations[i]:MathUtils.degToRad(cue[3]));
const knots=FLIGHT_STOPS.length-1;
const glance=(t,a,b,c,d)=>MathUtils.smoothstep(t,a,b)*(1-MathUtils.smoothstep(t,c,d));
// The same cue sheet drives both modes. Only a decoded
// photograph needs a stationary pupil. In 3D the whole leg is travel time.
function timing(visible){
  const holds=new Map([[SECOND_FLIGHT_START+15,1.45],[15,.48]]);
  for(const shot of visible)holds.set(shot.leg,shot.leg===0?5.55:2.05);
  // Holds and lens changes use real seconds. Only the motion between
  // them follows the dynamics, reaching each musical cue at its exact time.
  const start=times.map((at,i)=>motionTime(at+(holds.get(i)||0)));
  const travel=times.slice(1).map((at,i)=>motionTime(at-(holds.get(i+1)||0))-start[i]);
  return {holds,travel,start};
}
const continuous=timing([]),registered=timing(matches);
function tangent(values,i,{holds,travel}) {
  if(holds.has(i)||i===knots||i===0)return 0;
  const a=(values[i]-values[i-1])/travel[i-1];
  const b=(values[i+1]-values[i])/travel[i];
  return a*b>0?flow(i)*2*a*b/(a+b):0;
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
  return flow(i)*2*a*b/(a+b);
}
export function flightRoute(visible=[],date){
  const ids=date?festival(date).ids:new Set();
  const profile=visible.length===0?continuous:visible.length===matches.length?registered:timing(visible);
  return (seconds,aspect=16/9,starVisibility=0,night=starVisibility)=>{
    const frame=sampleFlight(seconds,aspect,profile,night);
    // Keep the music cues fixed. The pans use the existing
    // turn through the choir and the two approaches to the side altars.
    const mural=glance(seconds,96,99.9,102.2,105.8)*(1-(frame.comparison?.weight||0));
    const king=glance(seconds,119.3,122.4,124.5,128.4);
    const anna=glance(seconds,141.4,145.5,147.2,149.8);
    const mary=glance(seconds,297.8,301,302.8,305.6);
    if(mural+king+anna+mary>0){
      const d=frame.look.sub(frame.position);
      const tilt=Math.atan2(d.y,Math.hypot(d.x,d.z))+
        MathUtils.degToRad(26*mural-3*king-12*anna-6*mary);
      const pan=Math.atan2(d.z,d.x)+MathUtils.degToRad(
        -6*mural+king*9*(seconds-123.9)+24*anna+13*mary);
      const r=2.5*Math.cos(tilt);
      d.set(r*Math.cos(pan),2.5*Math.sin(tilt),r*Math.sin(pan)).add(frame.position);
      frame.focus=.58*king+.42*mary;
      frame.subjectWidth=1.94;
    }
    // The first two tours each have one short view of the stars.
    // Preserve the musical timing, flight path, photo matches and doorways.
    if(starVisibility>0){
      const lift=23*glance(seconds,51,64,66.88,73.43)+20*glance(seconds,212.2,219.4,222,230);
      if(lift>0){
        const d=frame.look.sub(frame.position);
        const horizontal=Math.hypot(d.x,d.z);
        const angle=Math.atan2(d.y,horizontal)+MathUtils.degToRad(lift*starVisibility);
        d.y=horizontal*Math.tan(angle);
        d.setLength(2.5).add(frame.position);
      }
    }
    if(ids.has('lucia')){
      frame.look.y+=.67*glance(seconds,235.64,239.2,240.98,244.56);
    }
    if(ids.size&&!ids.has('advent')&&seconds>264.58&&seconds<272.5){
      const aim=new Vector3(11.81,1.12,0).sub(frame.position).setLength(2.5).add(frame.position);
      frame.look.lerp(aim,.92*glance(seconds,264.58,267.24,269.9,272.5));
    }
    if(ids.has('advent')||ids.has('easter')||ids.has('harvest')){
      const f=frame.focus=glance(seconds,268.14,273.48,277.01,281.45);
      frame.subjectWidth=ids.has('advent')?1.62:2.08;
      if(f){
        // Clear the front pair of candles during the slow approach. The
        // endpoints and the subsequent view of the retable stay unchanged.
        if(ids.has('advent'))frame.position.y+=.67*f;
        const aim=new Vector3(14.32,ids.has('advent')?1.565:1.75,0).sub(frame.position).setLength(2.5).add(frame.position);
        frame.look.lerp(aim,f);
      }
    }
    return frame;
  };
}
export function sampleFlight(seconds,aspect=16/9,profile=continuous,night=0){
  const {travel,holds,start}=profile;
  const t=MathUtils.clamp(seconds,0,FLIGHT_DURATION);
  let i=0;
  while(i<knots-1&&t>=times[i+1]-1e-9)i++;
  const duration=travel[i];
  const u=MathUtils.clamp((motionTime(t)-start[i])/duration,0,1);
  const fraction=cubic(0,1,slope(i,profile)*duration/spans[i],slope(i+1,profile)*duration/spans[i],u);
  const position=path.getPoint(MathUtils.clamp((i+fraction)/knots,0,1));
  // Interpolating aim points can whip the lens around as the target crosses
  // the camera. Interpolate unwrapped pan and tilt angles independently.
  const pan=values=>cubic(values[i],values[i+1],duration*tangent(values,i,profile),duration*tangent(values,i+1,profile),u);
  // Gently track the pulpit on the second approach, with zero angular
  // velocity from this offset at both ends of the aisle.
  const pulpit=i===SECOND_FLIGHT_START+12?Math.sin(Math.PI*u)**2:0;
  const correction=holds.has(SECOND_FLIGHT_START+12) ? .184 : .302;
  const yaw=pan(headings)+correction*pulpit,pitch=pan(elevations)+.088*pulpit,r=2.5*Math.cos(pitch);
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
  // Rise directly over the small roofs on a phone. Elsewhere retreat
  // along the optical axis so the subject stays framed.
  if(t>=ROOF_START&&narrow){
    const extra=narrow*MathUtils.smoothstep(t,ROOF_START,ROOF_START+15)*(1-MathUtils.smoothstep(t,518.04,528.34));
    const overhead=MathUtils.smoothstep(t,424,435)*(1-MathUtils.smoothstep(t,452,465));
    const retreat=position.clone().sub(look).setLength(extra*position.y*.39*(1-overhead));
    position.add(retreat);look.add(retreat);
    if(overhead){
      const target=look.clone().sub(position).setLength(11).add(position);
      position.y+=extra*overhead*5;
      look.copy(target.sub(position).setLength(2.5).add(position));
    }
  }
  // Keep the sacristy close-up, the plan view and the landing. Tilt and
  // widen in between, independently of moving clouds and weather controls.
  const skyWeight=night*(glance(t,360,367.22,424.92,443.37)
    +glance(t,450.36,465.2,473.86,494.48)+glance(t,509.8,524.54,526,536.19));
  if(skyWeight>0){
    const direction=look.sub(position);
    const base=Math.atan2(direction.y,Math.hypot(direction.x,direction.z));
    const tilt=MathUtils.lerp(base,pan(nightElevations),skyWeight);
    const radius=2.5*Math.cos(tilt);
    look.set(radius*Math.cos(yaw),2.5*Math.sin(tilt),radius*Math.sin(yaw)).add(position);
  }
  return {position,look,comparison,skyWeight,leg:i,flight:t<FIRST_FLIGHT_DURATION?1:t<ROOF_START?2:3,done:t>=FLIGHT_DURATION};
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
const s=SECOND_FLIGHT_START,r=THIRD_FLIGHT_START;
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
  [11.33,'Die Wandmalereien','Figuren und Blüten sind auf dem alten Kalkputz zu erkennen.'],
  [11.93,'Der Chorbogen','Ein niedriger Spitzbogen verbindet das Langhaus mit dem Chor.'],
  [12.58,'Der Hochaltar','Der Flügelaltar zeigt in der Mitte die Kreuzigung.'],
  [14.27,'Der heilige Olaf','An der Nordwand sitzt der gekrönte König mit seiner Axt.'],
  [14.68,'Der Taufstein','Das Becken stammt wohl aus dem frühen 12. Jahrhundert.','font'],
  [15.54,'Das südliche Schiff','Zwischen den Bankreihen geht es zurück zum Quergang.'],
  [17.63,'Der Annenaltar','Rechts neben der Tür sitzen Anna, Maria und das Kind.'],
  [18.68,'Die Vorhalle','Ein eigener Raum verbindet das Langhaus mit dem Südportal.'],
  [20,'Das Südportal','Durch die zweite Tür gelangt man hinaus auf den Kirchhof.'],
  [22.49,'Der Glockengiebel','Hinter der Schallöffnung über dem Südportal hängen die Glocken.'],
  [23.32,'Die Schallläden','Die schrägen Holzlamellen lenken den Klang und halten Regen ab.'],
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
  [s+18,'Der Marienaltar','Rechts vor der Orgel steht der Schrein mit Maria und dem Kind.'],
  [s+18.71,'Die Orgel von 1970','Eine Reihe von Pfeifen ragt waagerecht in den Raum.'],
  [s+19.17,'Im Quergang','Zwischen den Pfeilern öffnet sich der Blick zum Seitenaltar.'],
  [s+19.66,'Der Trinitätsaltar','Vor dem Mittelpfeiler hält Gottvater den gekreuzigten Christus.'],
  [s+20.19,'Die Gewölbemalerei','Die roten Ranken an den Rippen sind frei nachgezeichnet.'],
  [s+21.64,'Zurück zum Westportal','Wir folgen den Bankreihen durch das südliche Schiff.'],
  [s+24,'Das Westportal','Der Ausgang liegt zwischen den beiden Schiffen.'],
  [s+26,'Auf dem Kirchhof','Vom Westportal steigt die Kamera zum Treppengiebel auf.'],
  [r,'Über den Dächern','Sechs Stufen führen auf jeder Seite zur Giebelspitze.'],
  [r+2,'Über dem Langhaus','Der First verläuft über der Pfeilerreihe im Kirchenraum.'],
  [r+4,'Der Blick nach Süden','Das Dach der Vorhalle steht quer zum langen Hauptdach.'],
  [r+6.32,'Die Schallöffnung','Hinter den Holzlamellen hängen die Glocken der Kirche.'],
  [r+7.6,'Das Giebelkreuz','Das Kreuz krönt den Treppengiebel über der Glockenstube.','north'],
  [r+9,'Zurück zum Hauptdach','Hinter der Vorhalle treffen zwei Dachrichtungen aufeinander.'],
  [r+10.5,'Vom Langhaus zum Chor','Am Chorbogen wechselt auch die Höhe des Dachs.'],
  [r+12,'Über der Sakristei','Der kleinste Giebel schließt die Kirche nach Osten ab.'],
  [r+13.6,'Drei Dachhöhen','Hinter der Sakristei steigen Chor und Langhaus auf.'],
  [r+15,'Von Norden gesehen','Die Vorhalle liegt jetzt hinter dem Dach des Langhauses.'],
  [r+16.6,'Aus der Vogelperspektive','Am Grundriss lässt sich die Breite der beiden Schiffe ablesen.'],
  [r+18.6,'Die Achse der Kirche','Vom Westportal führt der Weg fast genau nach Osten.'],
  [r+20,'Über dem Kirchhof','Unter dem Westgiebel liegt der Eingang zum Langhaus.'],
  [r+21.4,'Auf dem Kirchhof','Seit dem Start sind fast 24 Stunden vergangen.','end'],
  [r+22.85,'Vor der Westtür','Von hier aus kannst du die Kirche selbst erkunden.']
].map(([mark,title,text,cue])=>{
  const i=Math.floor(mark);
  return {at:times[i]+(mark-i)*FLIGHT_STOPS[i].seconds,title,text,cue};
});
// A title stays on screen for many simulated minutes. Determine the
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
  if(ids.has('christmas'))return ['Weihnachtszeit','Vor dem Südportal leuchtet der Stern auf der großen Fichte.'];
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
    if(cue==='decor'&&occasion)return {...entry,title:occasion[0],text:occasion[1]};
    if(a!==b)return entry;
    const [when,ending]=phrases[a];
    if(cue==='north'&&a==='night')return {...entry,title:'Über dem Giebelkreuz',text:'Der Polarstern steht hier rund 56° über dem Nordhorizont.'};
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
