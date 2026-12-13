import {sunPosition} from './daylight.js';

export const FLIGHT_DURATION=540;
const day=86400000,scale=day/FLIGHT_DURATION;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Each interval includes a substantial passage through the nave and a
// neighbouring outdoor scene. Pair them in both possible orders of light.
// The two indoor visits are at ~82–157 s and ~238–343 s.
const visits=[
  [[43,134],[192,310]],  // courtyard → nave, south facade → organ
  [[43,134],[269,418]],  // courtyard → nave, organ → roof
  [[99,216],[269,418]]   // nave → courtyard, organ → roof
];

// Work in seconds of a nominal uniform film clock. Use absolute UTC instants
// throughout, even if a Swedish civil hour occurs twice or is skipped.
function solarWindows(start,strict){
  const heights=[];
  for(let i=0;i<=288;i++)heights.push(sunPosition(start+i*300000).altitude*180/Math.PI);
  const high=Math.min(7,Math.max(...heights)-4.5);
  // Near midsummer even solar midnight is twilight in Skåne.
  const minimum=Math.min(...heights);
  const target=Math.max(-24,minimum+3.3);
  const low=strict&&minimum< -18?Math.min(-18,target):target;
  const windows=[];
  for(const [i,h] of heights.entries()){
    const light=h>=high?1:h<=low?-1:0;
    if(!light)continue;
    const at=i*FLIGHT_DURATION/288,last=windows.at(-1);
    if(last?.light===light)last.end=at;
    else windows.push({light,begin:at,end:at});
  }
  return windows;
}

// Fit a forward-only clock close to uniform speed. The four inner knots
// must stay in the two chosen solar windows. Pin the largest violation
// and interpolate the remaining free knots on either side.
function fit(visits,a,b){
  const x=[0,...visits[0],...visits[1],FLIGHT_DURATION];
  const lo=[0,a.begin,a.begin,b.begin,b.begin,FLIGHT_DURATION];
  const hi=[0,a.end,a.end,b.end,b.end,FLIGHT_DURATION];
  // In early May and August the Sun can dip below −18° only briefly.
  const rate=Math.min(.16,.9*a.end/x[2],.9*(FLIGHT_DURATION-b.begin)/(FLIGHT_DURATION-x[3]),
    .9*(a.end-a.begin)/(x[2]-x[1]),.9*(b.end-b.begin)/(x[4]-x[3]));
  if(rate<=0)return null;
  const step=i=>rate*(x[i+1]-x[i]);
  for(let i=1;i<6;i++)lo[i]=Math.max(lo[i],lo[i-1]+step(i-1));
  for(let i=4;i>=0;i--)hi[i]=Math.min(hi[i],hi[i+1]-step(i));
  if(lo.some((v,i)=>v>hi[i]))return null;
  const y=x.slice();
  function stretch(l,r){
    let pivot=0,error=0;
    for(let i=l+1;i<r;i++){
      const target=y[l]+(y[r]-y[l])*(x[i]-x[l])/(x[r]-x[l]);
      y[i]=clamp(target,lo[i],hi[i]);
      const diff=Math.abs(y[i]-target);
      if(diff>error){error=diff;pivot=i;}
    }
    if(pivot){stretch(l,pivot);stretch(pivot,r);}
  }
  stretch(0,5);
  const slopes=x.slice(1).map((v,i)=>(y[i+1]-y[i])/(v-x[i]));
  const cost=slopes.reduce((sum,m,i)=>sum+(x[i+1]-x[i])*(m-1)**2*(1+.2/m),0);
  // Harmonic tangents give continuous speed without overshooting a knot.
  const tangent=[slopes[0]];
  for(let i=1;i<5;i++)tangent.push(2/(1/slopes[i-1]+1/slopes[i]));
  tangent.push(slopes[4]);
  function at(t){
    const i=x.findIndex(v=>v>=t)-1;
    const span=x[i+1]-x[i],u=(t-x[i])/span;
    return y[i]+(y[i+1]-y[i])*u*u*(3-2*u)
      +span*u*(1-u)*((1-u)*tangent[i]-u*tangent[i+1]);
  }
  return {at,cost};
}

function schedule(start,strict=true){
  const windows=solarWindows(start,strict);
  let best;
  for(let i=0;i<windows.length-1;i++){
    for(const pair of visits){
      const option=fit(pair,windows[i],windows[i+1]);
      if(!option)continue;
      // Prefer a dark ridge and bell gable when the start time allows it.
      for(const t of [380.4,415.36,465.2]){
        const altitude=sunPosition(start+option.at(t)*scale).altitude*180/Math.PI;
        option.cost-=14*clamp((-altitude-6)/18,0,1);
      }
      if(!best||option.cost<best.cost)best=option;
    }
  }
  if(best)return best.at;
  // A fleeting crossing need not contain two usable five-minute samples.
  if(strict)return schedule(start,false);
  throw new Error('Kein Zeitfenster für die Ansichten bei Tag und Nacht.');
}

let anchor,clock;
export function filmInstant(start,seconds){
  const ms=+start;
  if(seconds<=0)return new Date(ms);
  if(seconds>=FLIGHT_DURATION)return new Date(ms+day);
  if(ms!==anchor){anchor=ms;clock=schedule(ms);}
  return new Date(ms+Math.round(clock(seconds)*scale));
}
