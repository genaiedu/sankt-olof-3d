import {MathUtils} from 'three';

// Each camera is registered to a landmark in the actual frame. Calibration
// coordinates use uniformly scaled copies; originals are untouched. For each
// shot: [width,height,principal point x/y,focal length,maximum crop width].
// Do not stretch tall pictures or interpolate the photograph's geometry.
export const matches=[
  {leg:0,subject:'Kirchhof',file:'references/00.jpg',credit:'L.G.foto · CC BY-SA 4.0',
    camera:[-65.18,76.32,43.60],aim:[-10,13.5,0],lens:[720,480,376,145,529,468]},
  {leg:11,subject:'Langhaus',file:'references/06.jpg',credit:'Gunnar Bach Pedersen',
    camera:[-7.4,1.96,1.93],aim:[8,3.29,0],lens:[695,520,345,240,748,680]},
  {leg:13,subject:'Hochaltar',file:'textures/hochaltar.webp',credit:'David Castor',
    camera:[6.32,1.64,-.03],aim:[14.98,2.06,0],lens:[704,520,377,215,788,642]},
  {leg:23,subject:'Glockengiebel',file:'references/02.jpg',credit:'Gunnar Bach Pedersen',
    camera:[3.38,3.64,23.0],aim:[-.853,9.02,12.25],lens:[660,495,154,192,303,296]},
  {leg:36,subject:'Kanzel',file:'textures/kanzel-1.jpg',credit:'Gunnar Bach Pedersen',
    camera:[.593,1.997,3.185],aim:[6.04,2.246,4.10],lens:[375,728,199,534,690,342]}
];
const ease=MathUtils.smoothstep;

// The entrance pupil stays still through a dissolve. Both the perspective
// lens and the crop continue the same subtle push on the film's clock.
export function matchLens(shot,dt,aspect){
  const [w,h,cx,cy,f,maxWidth]=shot.lens;
  const push=1-.033*ease(dt,-2.8,2.8);
  const height=Math.min(1.94*Math.min(cy,h-cy),maxWidth/aspect)*push;
  return {fov:2*Math.atan(height/(2*f))*180/Math.PI,
    width:w/(height*aspect),height:h/height,x:cx/w,y:cy/h};
}

export function matchFrame(t,times,aspect,holds){
  for(const shot of matches){
    if(holds&&!holds.has(shot.leg))continue;
    const dt=t-times[shot.leg]-(shot.leg===0?3.5:0);
    const distance=Math.abs(dt);
    const ramp=shot.leg===36?6.95:shot.leg===0?9:5.55;
    if(distance>=ramp)continue;
    const lens=matchLens(shot,dt,aspect);
    const mix=1-ease(distance,.65,1.99);
    return {shot,dt,lens,mix,weight:1-ease(distance,2.05,ramp)};
  }
  return null;
}

// Decode before entry. If a local file fails or arrives after its cue, stay
// with the live model for that shot. Never flash a late or incomplete image.
export async function comparisonLayer(viewport,asset,caption){
  const pictures=new Map();
  const layer=document.createElement('div'),byline=document.createElement('span');
  layer.className='match-frame';layer.hidden=true;layer.setAttribute('aria-hidden','true');
  byline.className='match-credit';byline.hidden=true;
  viewport.append(layer);caption.prepend(byline);
  const live=viewport.querySelector('canvas');
  let current=null,shown=false;
  // Settle all five local assets before selecting the route. A missing
  // image leaves a moving camera in that section, even on a slow device.
  await Promise.all(matches.map(async shot=>{
    const img=new Image();
    img.alt='';img.decoding='async';img.src=asset(shot.file);
    try{await img.decode();pictures.set(shot,img);}catch{ /* Keep the 3D leg. */ }
  }));
  const shortSide=()=>Math.min(viewport.clientWidth,viewport.clientHeight);
  function show(frame){
    if(!frame||frame.mix<=0){
      if(current){
        layer.hidden=byline.hidden=true;live.style.filter='';
        layer.replaceChildren();current=null;shown=false;
        delete viewport.dataset.comparison;
      }
      return;
    }
    const {shot,lens,mix}=frame;
    if(current!==shot){
      current=shot;shown=pictures.has(shot);
      if(shown){
        layer.replaceChildren(pictures.get(shot));
        byline.textContent='Originalaufnahme · '+shot.credit;
        layer.hidden=byline.hidden=false;viewport.dataset.comparison=shot.subject;
      }
    }
    if(!shown)return;
    const img=layer.firstChild,size=shortSide();
    img.style.width=100*lens.width+'%';img.style.height=100*lens.height+'%';
    img.style.transform='translate('+(-100*lens.x)+'%,'+(-100*lens.y)+'%)';
    // Short rack focus across the handover suppresses double contours on
    // objects that differ from the reconstruction, notably trees and pews.
    const soft=4*mix*(1-mix);
    const radius=soft*soft*Math.min(16,size*(shot.leg===11?.017:.011));
    live.style.filter=img.style.filter=radius>.025?'blur('+radius.toFixed(2)+'px)':'';
    layer.style.opacity=String(ease(mix,.08,.92));
    byline.style.opacity=String(ease(mix,0,.68));
  }
  return {show,visible:[...pictures.keys()]};
}
