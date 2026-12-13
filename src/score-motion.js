import dynamics from './score-levels.json' with {type:'json'};

// Quiet passages slow the glide, crescendos carry it forward. Limit the
// influence of the recording so that small accents never shake the camera.
// These offline levels are independent of playback volume, buffering and mute.
const {step,levels}=dynamics;
const pace=levels.map(db=>1+Math.max(-.20,Math.min(.16,(db+19.5)*.045)));
const distance=[0];
for(let i=1;i<pace.length;i++)
  distance.push(distance[i-1]+step*(pace[i-1]+pace[i])/2);

// Integral of the smoothstep between two consecutive speed samples.
// Evaluate by absolute soundtrack time so replay and jumps follow exactly
// the same curve. The camera normalizes this distance between score cues.
export function motionTime(seconds){
  const t=Math.max(0,Math.min(seconds,(pace.length-1)*step));
  const i=Math.min(Math.floor(t/step),pace.length-2),u=t/step-i;
  return distance[i]+step*(pace[i]*u+(pace[i+1]-pace[i])*u**3*(1-u/2));
}
