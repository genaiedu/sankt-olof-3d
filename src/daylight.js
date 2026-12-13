import SunCalc from 'suncalc';

export const SITE = { latitude: 55.63507, longitude: 14.12270, bearing: 85.1, zone: 'Europe/Stockholm' };
const formatter = new Intl.DateTimeFormat('sv-SE', { timeZone: SITE.zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:SITE.zone,year:'numeric',month:'2-digit',day:'2-digit'});
export const localDate=instant=>calendar.format(instant);
export function clockText(minutes) {
  const n=((Math.floor(minutes)%1440)+1440)%1440;
  return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
}
export function nextDate(date) { return new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10); }
export function localInstant(date, minutes) {
  // Convert the chosen Swedish civil time, not the visitor's computer timezone.
  const [y,m,d]=date.split('-').map(Number),target=Date.UTC(y,m-1,d,Math.floor(minutes/60),Math.floor(minutes%60));
  let instant=target;
  for(let i=0;i<3;i++) {
    const p=Object.fromEntries(formatter.formatToParts(new Date(instant)).map(x=>[x.type,x.value]));
    const represented=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);
    instant+=target-represented;
  }
  return new Date(instant);
}
export function localMinutes(instant) {
  const p=Object.fromEntries(formatter.formatToParts(instant).map(x=>[x.type,x.value]));
  return +p.hour*60+(+p.minute);
}
// Meeus / NOAA short solar ephemeris. Work in UTC even on days when
// the Swedish 02:00 hour is skipped or occurs twice.
const rad=Math.PI/180;
const latitude=SITE.latitude*rad;
export const HORIZON=-(50/60)*rad;
export function sunPosition(instant) {
  const ms=+instant,t=(ms/86400000-10957.5)/36525;
  const mean=((280.46646+t*(36000.76983+.0003032*t))%360)*rad;
  const anomaly=(357.52911+t*(35999.05029-.0001537*t))*rad;
  const ecc=.016708634-t*(.000042037+.0000001267*t);
  const centre=(1.914602-t*(.004817+.000014*t))*Math.sin(anomaly)
    +(.019993-.000101*t)*Math.sin(2*anomaly)+.000289*Math.sin(3*anomaly);
  const node=(125.04-1934.136*t)*rad;
  const longitude=mean+(centre-.00569-.00478*Math.sin(node))*rad;
  const axis=(23+(26+(21.448-t*(46.815+t*(.00059-.001813*t)))/60)/60+.00256*Math.cos(node))*rad;
  const dec=Math.asin(Math.sin(axis)*Math.sin(longitude));
  const y=Math.tan(axis/2)**2;
  const equation=y*Math.sin(2*mean)-2*ecc*Math.sin(anomaly)
    +4*ecc*y*Math.sin(anomaly)*Math.cos(2*mean)-.5*y*y*Math.sin(4*mean)-1.25*ecc*ecc*Math.sin(2*anomaly);
  const hourAngle=((ms%86400000)/240000-180+SITE.longitude)*rad+equation;
  const altitude=Math.asin(Math.sin(latitude)*Math.sin(dec)+Math.cos(latitude)*Math.cos(dec)*Math.cos(hourAngle));
  // Geographic azimuth measured from south towards west, as in SunCalc.
  const azimuth=Math.atan2(Math.sin(hourAngle),Math.cos(hourAngle)*Math.sin(latitude)-Math.tan(dec)*Math.cos(latitude));
  return {altitude,azimuth};
}

// Refraction for the visible disc and the incident rays only. Use the
// standard 34' at first/last contact, easing to NOAA's model at 0 degrees.
export function apparentAltitude(altitude){
  const h=altitude/rad,k=Math.tan(altitude);
  if(h<=-2||h>=85)return altitude;
  const correction=h<0
    ?(h<HORIZON/rad?2040*(h+2)/(2+HORIZON/rad):1735+305*altitude/HORIZON)
    :h<5?1735+h*(-518.2+h*(103.4+h*(-12.79+.711*h)))
    :58.1/k-.07/k**3+.000086/k**5;
  return altitude+correction/3600*rad;
}

export function lightPhase(altitude){
  if(altitude>=HORIZON)return 'Tag';
  if(altitude>=-6*rad)return 'Bürgerliche Dämmerung';
  if(altitude>=-12*rad)return 'Nautische Dämmerung';
  if(altitude>=-18*rad)return 'Astronomische Dämmerung';
  return 'Nacht';
}
export function celestial(date, minutes,instant=localInstant(date,minutes)) {
  return celestialAt(instant);
}
export function celestialAt(instant) {
  const sun=sunPosition(instant),moon=SunCalc.getMoonPosition(instant,SITE.latitude,SITE.longitude);
  const illumination=SunCalc.getMoonIllumination(instant);
  return {instant,sun,moon,illumination};
}

// In Skåne both the standard horizon and civil twilight limits are
// crossed twice every day. Bisect the same solar altitude as the renderer.
let cachedDate,cachedEvents;
export function solarEvents(date) {
  if(cachedDate===date)return cachedEvents;
  const mid=Date.parse(date+'T12:00:00Z')-SITE.longitude*240000;
  function crossing(threshold,evening){
    let lo=mid+(evening?0:-11*3600000),hi=lo+11*3600000;
    for(let i=0;i<20;i++){
      const centre=(lo+hi)/2;
      if((sunPosition(centre).altitude<threshold)!==evening)lo=centre;
      else hi=centre;
    }
    return (lo+hi)/2;
  }
  const rise=crossing(HORIZON,false),set=crossing(HORIZON,true);
  const minute=ms=>localMinutes(new Date(ms+30000));
  cachedDate=date;
  return cachedEvents={sunrise:minute(rise),sunset:minute(set),
    dawn:minute(crossing(-6*rad,false)),dusk:minute(crossing(-6*rad,true)),
    duration:Math.round((set-rise)/60000),rise,set};
}

// +X follows the nave towards the choir. Its bearing is approximately
// 85.1° from north (OpenStreetMap way 33798741, north wall). Rotate both
// celestial bodies into this basis without changing geographical azimuths.
export function celestialDirection({azimuth,altitude}) {
  const a=azimuth+(90-SITE.bearing)*rad;
  return [-Math.cos(altitude)*Math.sin(a),Math.sin(altitude),Math.cos(altitude)*Math.cos(a)];
}
export function steeringStep(yaw,velocity,turn,dt) {
  // Ramp gently while held, but never continue rotating after release.
  const speed=turn?velocity+(turn*1.25-velocity)*(1-Math.exp(-Math.min(dt,.05)*12)):0;
  return {yaw:yaw-speed*Math.min(dt,.05),velocity:speed};
}
export function angleDifference(to,from) { return Math.atan2(Math.sin(to-from),Math.cos(to-from)); }
