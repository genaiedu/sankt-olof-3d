import {CatmullRomCurve3,Vector3,MathUtils} from 'three';
import {nextDate} from './daylight.js';

// Two different three-minute flights share a continuous transition outside.
// The first enters west/exits south; the second enters south/exits west.
const first=[
  [[-29,13.4,28],[.6,6.1,1.8],12],[[4,17.4,37],[.5,6.1,2],10.5],[[35,21,17],[5,5,0],12],
  [[34,18,-20],[4,5,0],12],[[-3,15.8,-35],[.5,5.6,0],12],[[-27,15,-18],[-3,5.5,0],8],
  [[-28,7.8,0],[-9,5.6,0],6],[[-17,2.4,0],[-9.3,2.9,0],4],[[-12.5,1.85,0],[0,3,1],4],
  [[-9.15,1.85,0],[-7,2.6,2.1],4],[[-9.15,1.9,3],[8,4,0],7],[[-4,2.2,3],[8,5.6,0],7],
  [[5.8,2.15,3],[12,3,0],5],[[6,2.1,0],[14,3,0],5],[[11.3,2.1,0],[14.9,2.85,-.9],8],
  [[10.4,2.2,0],[6.91,1.03,-2.27],4.5],[[6,2.2,0],[-1,4,3],3],[[6,2.2,3],[-1,2.5,4.5],5],
  [[-1,2.1,3],[-1,2,9],4],[[-1,1.9,5],[-1,2,10],3],[[-1,1.9,7],[-1,2,13],4],
  [[-1,1.85,11],[-1,2,16],3],[[-1,1.85,13.5],[4,3.1,17],7],[[1,8,21],[-.8,6.9,9],8],
  [[20,16,25],[2,6,3],0]
];
const second=[
  [[20,16,25],[2,6,3],10],[[31,12,10],[9,5,0],11],[[23,19,-22],[7,5,0],11],
  [[-8,22,-24],[0,5.5,0],11],[[-25,17,-8],[-5,6,0],9],[[-24,13.5,23],[-3,6.6,7],6],
  [[-9,6,22],[-1,5.8,11],6],[[-1,2.15,18],[-1,2,11],4],[[-1,1.85,13.5],[-1,2,8],5],
  [[-1,1.85,11],[-1,2,6],3],[[-1,1.9,7],[-1,2.5,3],5],[[-1,1.9,5],[5,4,3],6],
  [[-1,2.1,3],[6.65,2.85,4.25],5],[[5.8,2.15,3],[14,3,2],5],[[6,2.1,0],[14,3,0],8],
  [[11.3,2.1,0],[14.8,3.1,1.1],8],[[10.4,2.2,0],[2,5,3],4],[[6,2.2,0],[-1,4,-3],6],
  // Settle on the organ before the turn back towards the chancel.
  [[6,2.2,-3],[-8.51,3.35,-3],7],[[-1.88,1.83,-3.03],[-8.51,2.71,-3],10],[[-.5,2.3,-3],[6,4,0],4],
  [[6,2.2,-3],[4,5.5,3],5],[[6,2.2,3],[-6,3,3],6],[[-4,2.15,3],[-9.3,2,0],5],
  [[-9.15,1.9,3],[-11,2,0],4],[[-9.15,1.85,0],[-17,2,0],4],[[-12.5,1.85,0],[-14,3,-7],6],
  [[-19,2.3,0],[-10,5,0],6],[[-16,1.9,0],[-10,2,0],6],[[-11.5,1.66,0],[-9,1.66,0],0]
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
function tangent(values,i) {
  if(i===knots||i===0)return 0;
  const a=(values[i]-values[i-1])/FLIGHT_STOPS[i-1].seconds;
  const b=(values[i+1]-values[i])/FLIGHT_STOPS[i].seconds;
  return a*b>0?2*a*b/(a+b):0;
}
function cubic(a,b,da,db,u){
  return a+(b-a)*u*u*(3-2*u)+u*(1-u)*((1-u)*da-u*db);
}
// Equalize the actual path speed on both sides of each stop. The ratio
// cancels the chord-length scaling used by centripetal Catmull–Rom.
const spans=FLIGHT_STOPS.slice(0,-1).map((_,i)=>Math.sqrt(path.points[i].distanceTo(path.points[i+1])));
function slope(i) {
  if(!i||i===knots)return 0;
  const a=spans[i-1]/FLIGHT_STOPS[i-1].seconds,b=spans[i]/FLIGHT_STOPS[i].seconds;
  return 2*a*b/(a+b);
}
export function sampleFlight(seconds,aspect=16/9){
  const t=MathUtils.clamp(seconds,0,FLIGHT_DURATION);
  let i=0;
  while(i<knots-1&&t>=times[i+1]-1e-9)i++;
  const duration=FLIGHT_STOPS[i].seconds;
  const u=MathUtils.clamp((t-times[i])/duration,0,1);
  const fraction=cubic(0,1,slope(i)*duration/spans[i],slope(i+1)*duration/spans[i],u);
  const position=path.getPoint(MathUtils.clamp((i+fraction)/knots,0,1));
  // Interpolating aim points can whip the lens around as the target crosses
  // the camera. Interpolate unwrapped pan and tilt angles independently.
  const pan=values=>cubic(values[i],values[i+1],duration*tangent(values,i),duration*tangent(values,i+1),u);
  // Gently track the pulpit on the night approach, with zero angular
  // velocity from this offset at both ends of the aisle.
  const glance=i===SECOND_FLIGHT_START+12?Math.sin(Math.PI*u)**2:0;
  const yaw=pan(headings)+.239*glance,pitch=pan(elevations)+.052*glance,r=2.5*Math.cos(pitch);
  const look=new Vector3(r*Math.cos(yaw),2.5*Math.sin(pitch),r*Math.sin(yaw)).add(position);
  // Use more working distance on tall screens. Fade the offset away well
  // before the doors so the aisles and all interior marks stay identical.
  const aerial=1-MathUtils.smoothstep(t,56,73)
    +MathUtils.smoothstep(t,170,187)*(1-MathUtils.smoothstep(t,216,234));
  const narrow=1-MathUtils.smoothstep(aspect,.44,1.18);
  const pullback=narrow*aerial;
  if(pullback>0){
    const view=look.clone().sub(position).normalize();
    const centre=new Vector3(3.9,5.9,1.5);
    position.addScaledVector(position.clone().sub(new Vector3(3.9,1,1.5)),.60*pullback);
    view.lerp(centre.sub(position).normalize(),.79*pullback).normalize();
    look.copy(position).addScaledVector(view,2.5);
  }
  return {position,look,leg:i,flight:t<FIRST_FLIGHT_DURATION?1:2,done:t>=FLIGHT_DURATION};
}
export function flightClock(date,seconds){
  const total=300+1440*MathUtils.clamp(seconds/FLIGHT_DURATION,0,1);
  return {date:total>=1440?nextDate(date):date,time:total%1440};
}
export function flightBlocked(p,boxes,radius=.18){
  return boxes.some(b=>p.x>b.min.x-radius&&p.x<b.max.x+radius&&p.y>b.min.y-radius&&p.y<b.max.y+radius&&p.z>b.min.z-radius&&p.z<b.max.z+radius);
}
const s=SECOND_FLIGHT_START;
const CAPTIONS=[
  [0,['Sankt Olof · Eine Kirche in Österlen','Stein, Licht, Erinnerung.','Ein Tag beginnt.']],
  [2,['Weiße Treppengiebel. Rote Ziegeldächer.','Ein Bau, gewachsen über Jahrhunderte.']],
  [4,['Ihre Ursprünge reichen ins Mittelalter.','Später kam das zweischiffige Langhaus hinzu.']],
  [6,['Durch das Westportal.','Von außen nach innen.']],
  [10,['Zwei Schiffe. Ein gemeinsamer Raum.','Zwei Mittelpfeiler tragen die Gewölbe.']],
  [13,['Ein niedriger Bogen öffnet den Chor.','Im Chor erzählen Bilder vom Glauben.']],
  [15,['Am Chorbogen steht der Taufstein.']],
  [17,['Ein anderer Weg führt wieder hinaus.','Durch die südliche Vorhalle.']],
  [22,['Zurück auf den Kirchhof.','Das Licht verändert den Bau.']],
  [s,['Ein zweiter Flug. Ein anderer Blick.','Der Abend beginnt.']],
  [s+3,['Sankt Olof war ein Ziel von Pilgerreisen.','Der Name erinnert an Olaf Haraldsson.']],
  [s+7,['Diesmal durch das Südportal.','Die Nacht verändert den Raum.']],
  [s+12,['Nachts leuchtet die Kirche von innen.','Bilder, Stein und warmes Licht.']],
  [s+17,['Zurück durch das nördliche Schiff.']],
  [s+18,['An der Westwand steht die Orgel von 1970.']],
  [s+19,['Über uns kreuzen sich die Gewölberippen.']],
  [s+21,['Ein letzter Blick durch das Langhaus.']],
  [s+25,['Durch das Westportal wieder hinaus.','Der Morgen kehrt zurück.']],
  [s+28,['Ein Tag ist vergangen.','Jetzt beginnt dein eigener Weg.']]
];
export function flightCaption(leg,seconds){
  const index=CAPTIONS.findLastIndex(c=>c[0]<=leg),startLeg=CAPTIONS[index][0],nextLeg=CAPTIONS[index+1]?.[0]??FLIGHT_STOPS.length-1;
  const start=FLIGHT_STOPS.slice(0,startLeg).reduce((n,p)=>n+p.seconds,0),end=FLIGHT_STOPS.slice(0,nextLeg).reduce((n,p)=>n+p.seconds,0),lines=CAPTIONS[index][1],duration=(end-start)/lines.length;
  const local=MathUtils.clamp(seconds-start,0,end-start),line=Math.min(lines.length-1,Math.floor(local/duration)),phase=(local-line*duration)/duration;
  return {text:lines[line],opacity:Math.max(0,Math.min(1,phase/.14,(1-phase)/.18))};
}
