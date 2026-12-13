import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {arch,ring,solid} from './gable-shapes.js';
import {finish} from './surfaces.js';

// Local +z faces the churchyard (the porch for the inner door).
// Each pass has four film cues: start, fully open, clear, closed.
// Tying the angle to the same clock as the camera also handles pause,
// seeking by URL, and frames skipped on slower devices.
const specs=[
  {id:'Westportal',x:-10,z:0,yaw:-Math.PI/2,r:.9,top:3.15,half:.755,head:2.775,
    cues:[[75.7,78.65,82.45,85.1],[340.6,343.1,346.2,348.8]]},
  {id:'Vorhalle',x:-1,z:6,yaw:0,r:1,top:3.2,half:.836,head:2.86,
    cues:[[146.9,149.5,153.6,155.8],[242.1,244.1,248,250.4]]},
  {id:'Südportal',x:-1,z:12,yaw:0,r:1.05,top:3.5,half:.854,head:2.68,shoulders:true,
    cues:[[153.9,156.3,160.8,163.4],[234.3,236.7,241.3,243.6]]}
];
const hingeDepth=.26;
function outline(spec,offset=0,base=0){
  const w=spec.half+offset,h=spec.head+offset;
  if(!spec.shoulders)return arch(0,w,base,h,w);
  const pts=[[-w,base]];
  for(let i=0;i<=24;i++){
    const t=i*Math.PI/48;
    pts.push([.52-w-.52*Math.cos(t),h-.54+.54*Math.sin(t)]);
  }
  return [...pts,...pts.map(([x,y])=>[-x,y]).reverse()];
}

// Clip each course to the same curved boundary as the backing board.
function clip(points,axis,value,sign){
  const result=[];
  let a=points.at(-1);
  for(const b of points){
    const u=(a[axis]-value)*sign,v=(b[axis]-value)*sign;
    if(u*v<0)result.push(a.map((p,i)=>p+(b[i]-p)*u/(u-v)));
    if(v>=0)result.push(b);
    a=b;
  }
  return result;
}
function mesh(parent,geometry,material,name){
  const part=new T.Mesh(geometry,material);
  part.name=name;part.castShadow=part.receiveShadow=true;parent.add(part);
  return part;
}
function leaf(panel,s,a,materials){
  const {wood,iron,brass}=materials;
  const pivot=new T.Group();
  pivot.name=s<0?'Linker Flügel':'Rechter Flügel';
  pivot.position.set(s*a,0,hingeDepth);
  const timber=[solid(panel,[],-.063,-.021)],straps=[],pull=[];
  const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z).toNonIndexed();
  const pin=(r,d,x,y,z)=>new T.CylinderGeometry(r,r,d,12).rotateX(Math.PI/2).translate(x,y,z).toNonIndexed();
  const height=Math.max(...panel.map(p=>p[1]));
  for(let y=.012;y<height;y+=.19){
    const board=clip(clip(panel,1,y,1),1,y+.18,-1);
    if(board.length>=3)timber.push(solid(board,[],-.022,0),solid(board,[],-.078,-.062));
  }
  timber.push(box(.046,1.99,.022,s*(a-.026),1.01,.003));
  // Applied meeting stile covers the central seam when closed.
  if(s<0)timber.push(box(.047,height-.042,.027,-.004,height/2,.012));
  for(const y of [.35,1.79]){
    straps.push(box(a*.78,.051,.011,s*a*.59,y,-.083),
      new T.CylinderGeometry(.02,.02,.165,14).translate(s*a,y,.004).toNonIndexed());
    for(const f of [.28,.54,.87])straps.push(pin(.013,.009,s*a*f,y,-.091));
  }
  for(const face of [-1,1]){
    const x=s*.091,z=face>0?0:-.078;
    straps.push(box(.058,.184,.01,x,1.046,z+face*.005));
    pull.push(pin(.023,.037,x,1.084,z+face*.024),
      new T.TorusGeometry(.053,.008,8,32).translate(x,1.035,z+face*.045).toNonIndexed());
  }
  for(const [parts,mat,name] of [[timber,wood,'Bohlen'],[straps,iron,'Türbänder'],[pull,brass,'Griffring']]){
    const geometry=mergeGeometries(parts);
    const {position,uv}=geometry.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i),position.getY(i));
    mesh(pivot,geometry.translate(-s*a,0,0),mat,name);
  }
  return pivot;
}

function install(parent,spec,materials){
  const {x,z,yaw,r,top,half}=spec;
  const frame=new T.Group();
  frame.name=spec.id;frame.position.set(x,0,z);frame.rotation.y=yaw;parent.add(frame);
  // Fill the head of the pointed masonry opening permanently. The wooden
  // stop overlaps the leaves so there is no slit of sky along the arch.
  const infill=ring(arch(0,r+.01,0,top+.018),outline(spec),-.09,.145);
  const {position,uv}=infill.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)*.5,1-position.getY(i)*.5);
  mesh(frame,infill,materials.plaster,'Verputztes Bogenfeld');
  mesh(frame,ring(outline(spec,.038),outline(spec,-.026),.14,.177),materials.wood,'Türanschlag');
  const a=half+.012,profile=outline(spec,.012,.012);
  const leaves=[-1,1].map(s=>leaf(clip(profile,0,0,s),s,a,materials));
  frame.add(...leaves);
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const local=(px,pz)=>[(px-x)*cos-(pz-z)*sin,(px-x)*sin+(pz-z)*cos-hingeDepth];
  let phase=0,opened=false;
  function set(value){
    const next=T.MathUtils.clamp(value,0,1);
    if(phase===next)return false;
    // Cube shadows need twelve passes. Refresh them in small angular
    // increments, while the actual hinge follows the film on every frame.
    const refresh=Math.round(phase*26)!==Math.round(next*26)||next===0||next===1;
    phase=next;
    // The overlapping leaf opens first and seats last.
    leaves[0].rotation.y=-Math.PI/2*T.MathUtils.smootherstep(phase,0,.94);
    leaves[1].rotation.y= Math.PI/2*T.MathUtils.smootherstep(phase,.06,1);
    return refresh;
  }
  return {
    flight(time){
      opened=false;
      for(const [start,open,clear,close] of spec.cues){
        if(time>=start&&time<=close)return set(Math.min((time-start)/(open-start),(close-time)/(close-clear)));
      }
      return set(0);
    },
    walk(p,move,dt){
      const [u,d]=local(p.x,p.z);
      const normal=move.x*sin+move.z*cos;
      if(d*normal<0&&Math.abs(normal)>.5*dt&&Math.abs(d)<4.2&&Math.abs(u)<1.22)opened=true;
      else if(Math.abs(d)>2.6||Math.abs(u)>1.65)opened=false;
      return set(phase+(opened?dt/1.06:-dt/1.65));
    },
    blocks(px,pz){
      const [u,d]=local(px,pz);
      if(Math.abs(d)>1.3||Math.abs(u)>1.4)return false;
      if(Math.abs(d+hingeDepth)<.43&&Math.abs(u)>half-.22)return true;
      // If the walk starts right in front of a leaf (e.g. after the film),
      // wait outside its sweep instead of letting it pass through the eye.
      if(opened&&phase<.8&&d>0&&Math.abs(u)<a+.24&&
         (a-Math.abs(u))**2+d*d<(a+.29)**2)return true;
      // Distance to the two rotating segments, including body clearance.
      return leaves.some(({position,rotation})=>{
        const x=u-position.x,dx=-position.x*Math.cos(rotation.y),dz=position.x*Math.sin(rotation.y);
        const t=T.MathUtils.clamp((x*dx+d*dz)/(a*a),0,1);
        return (x-dx*t)**2+(d-dz*t)**2<.285**2;
      });
    }
  };
}

export function buildPortals(parent,onChange=()=>{}){
  const plaster=parent.getObjectByName('Mauerwerk und Bogenlaibungen').material;
  const metal=(color,metalness)=>finish(new T.MeshStandardMaterial({color,roughness:.48,metalness}));
  // Use leaf-local UVs to keep the horizontal grain attached during the swing.
  const wood=finish(new T.MeshStandardMaterial({color:'#704432',roughness:.71}),'door',false,{},`
    float course=(vUv.y-.012)/.19;
    float board=floor(course);
    float gap=abs(fract(course+.526)-.5);
    float grain=texture2D(uGrain,vec2(vUv.y*1.65,vUv.x*.31+board*.19)).g;
    diffuseColor.rgb*=.91+.67*(grain-.5)+.19*fract(board*.618);
    float joint=smoothstep(.0,.017,abs(vUv.x))*smoothstep(.0,.055,gap);
    diffuseColor.rgb*=mix(.32,1.,joint);
  `);
  wood.defines.USE_UV='';
  const materials={plaster,wood,iron:metal('#302c29',.55),brass:metal('#92714b',.64)};
  const doors=specs.map(spec=>install(parent,spec,materials));
  function update(method,...args){
    let refresh=false;
    for(const door of doors)if(door[method](...args))refresh=true;
    if(refresh)onChange();
  }
  return {
    flight:t=>update('flight',t),
    walk:(p,move,dt)=>update('walk',p,move,dt),
    blocks:(x,z)=>doors.some(door=>door.blocks(x,z))
  };
}
