import {PointLight,Vector3,MathUtils} from 'three';
import {bakeWindows,bakeVault,skyField} from './window-light.js';

// Positions of the brass bodies, also used to install the Blender details.
// Each has two tiers of eight flames at 52 and 107 cm above the body.
export const chandelierSites=[
  [-4.25,4.96,-3],[-6,4.4,3],[0,4.4,-3],[0,4.4,3],[5,4.4,-3],[5,4.4,3],[12,4.39,0]
];
export const chandelierRange=8.5;

function centre(mesh,start,count){
  const point=new Vector3(),sum=new Vector3();
  for(let i=start;i<start+count;i++){
    sum.add(point.fromArray(mesh.instanceMatrix.array,16*i+12));
  }
  return sum.divideScalar(count);
}

// Individual altar and Advent candles keep their own positions. Broader
// groups share their centre of light. Reuse six slots even on a change of
// feast so the renderer never needs a new program during the flight.
function candleGroups(altar,festival,advent){
  const groups=[];
  function add(name,position,strength,range,permanent=false){
    groups.push({name,position,strength,range,permanent});
  }
  if(!advent){
    for(const first of [0,7])add('Siebenarmiger Leuchter',centre(altar,first,7),.76,4.5);
    for(const i of [14,15])add('Altarkerze',centre(altar,i,1),.135,2.7);
  }
  if(!festival)return groups;
  const clusters=new Map();
  for(let i=0;i<festival.count;i++){
    const p=centre(festival,i,1);
    // The crown is in the porch, the votives on the rail, and the two
    // trees straddle the aisle. Remaining flames are on the altar table.
    const name=p.z>6?'Luciakrone':p.x<12?'Gedenklichter':p.x<13.5?'Weihnachtsbaum':null;
    if(!name){
      add(advent?'Adventskerze':'Osterkerze',p,advent?.145:.23,2.7,true);
      continue;
    }
    const key=name==='Luciakrone'?name:name+Math.sign(p.z);
    if(!clusters.has(key))clusters.set(key,{name,sum:new Vector3(),count:0});
    const cluster=clusters.get(key);
    cluster.sum.add(p);cluster.count++;
  }
  for(const {name,sum,count} of clusters.values()){
    const crown=name==='Luciakrone',tree=name==='Weihnachtsbaum';
    add(name,sum.divideScalar(count),crown?1.95:tree?.72:.46,crown?5.5:4.5,true);
  }
  return groups;
}

export function churchLights(scene,model){
  const panes=model.getObjectByName('Gewölbte Fensteröffnungen');
  skyField.map.value=bakeWindows(panes.userData.windows);
  const altar=model.getObjectByName('Chor · Kerzenschein');
  const chandelierFlames=[];
  model.traverse(o=>{
    if(o.isMesh&&o.material.name==='Kerzenflamme'){
      chandelierFlames.push(o);
      o.castShadow=false;
    }
  });
  const fixtures=chandelierSites.map(([x,y,z])=>{
    const light=new PointLight('#ffd199',0,chandelierRange,2);
    light.name='Kronleuchter';
    light.position.set(x,y+.795,z);
    light.userData.strength=x>8?5.15:5.1;
    scene.add(light);
    return light;
  });
  skyField.bounce.value=bakeVault(fixtures);
  const shadowed=[fixtures[1],fixtures[3],fixtures[6]];
  for(const light of shadowed){
    light.shadow.mapSize.set(512,512);
    // Leave the central rod and chain outside the shadow camera.
    Object.assign(light.shadow.camera,{near:.22,far:light.distance});
    light.shadow.camera.updateProjectionMatrix();
    Object.assign(light.shadow,{normalBias:.022,bias:-.0001,intensity:.52,autoUpdate:false});
  }
  const candles=Array.from({length:6},()=>{
    const light=new PointLight('#ffb367',0,2.7,2);
    scene.add(light);return light;
  });
  let elapsed=0,groups=[],lastFestival,lastAdvent=null;
  const flicker=i=>.017*Math.sin(elapsed*7.37+i*1.7)+.012*Math.sin(elapsed*11.83+i*4.5)
    +.014*Math.sin(elapsed*3.13+i);
  function refreshShadows(door){
    for(const light of shadowed){
      if(!light.castShadow)continue;
      // Only a nearby leaf can affect the cached six faces. In particular,
      // moving the west door must never invalidate the chancel shadow.
      if(door){
        const {x,y,z}=light.position;
        const nearest=Math.hypot(x-door.x,y-door.head,z-door.z)-door.half;
        if(nearest>=light.distance)continue;
      }
      light.shadow.needsUpdate=true;
    }
  }
  function quality(high){
    for(const light of shadowed)light.castShadow=high;
    refreshShadows();
  }
  function update(dt,day,sky,festival,advent){
    elapsed+=dt;
    skyField.tint.value.setRGB(.79,.88,1).multiplyScalar(sky);
    if(festival!==lastFestival||advent!==lastAdvent){
      groups=candleGroups(altar,festival,advent);
      lastFestival=festival;lastAdvent=advent;
      candles.forEach((light,i)=>{
        const source=groups[i];
        light.intensity=0;
        light.name=source?.name||'';
        if(!source)return;
        light.position.copy(source.position);
        light.distance=source.range;
      });
      refreshShadows();
    }
    const dusk=1-MathUtils.smoothstep(day,0,.78);
    const lit=dusk>.002&&!advent;
    altar.visible=lit;
    altar.material.color.setRGB(3.9,1.56,.31).multiplyScalar((1+flicker(4))*dusk);
    for(const mesh of chandelierFlames)mesh.material.emissiveIntensity=1.65+dusk*1.45;
    let output=0,power=0;
    for(let i=0;i<fixtures.length;i++){
      const light=fixtures[i];
      light.intensity=light.userData.strength*(.34+.66*dusk)*(1+.31*flicker(i));
      output+=light.intensity;
      power+=light.userData.strength;
    }
    skyField.reflected.value.copy(fixtures[0].color).multiplyScalar(output/power);
    for(let i=0;i<groups.length;i++){
      const {strength,permanent}=groups[i];
      const level=permanent?.55+.45*dusk:lit?dusk:0;
      candles[i].intensity=strength*level*(1+flicker(7+i));
    }
  }
  return {quality,refreshShadows,update};
}
