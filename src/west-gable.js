import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {arch,solid,circle} from './gable-shapes.js';
import {finish} from './surfaces.js';

// West elevation, Hans A. Rosbach 20090622-46 and -44, checked against
// Jorchr's 2007 view. Local u increases to the viewer's right (south).
// Each pair gives a half-width and the level of the tile bed.
const courses=[[6,8.94],[5,10.10],[3.86,11.23],[2.76,12.37],[1.65,13.50],[.67,14.39]];
const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x-w/2,y+h/2],[x+w/2,y+h/2],[x+w/2,y-h/2]];
const reflect=points=>points.map(([x,y])=>[-x,y]);
const bottom=7.92;

// A narrow pendant separates the heads but stops well above the sill.
function pairedLights(x){
  const left=arch(x-.235,.18,bottom+.042,11.015,.255);
  const right=arch(x+.235,.18,bottom+.042,11.015,.255);
  return [...left.slice(0,-1),[x-.055,10.72],[x-.03,10.66],[x+.03,10.66],
    [x+.055,10.72],...right.slice(1)];
}

// The little west window has a shallow segmental head and six dark panes.
function atticWindow(){
  const cx=-.78, r=.247, sill=8.74, spring=9.54, rise=.103;
  const radius=(r*r+rise*rise)/(2*rise);
  const arc=Array.from({length:33},(_,i)=>{
    const x=r*(i/16-1);
    return [cx+x,spring+rise-radius+Math.sqrt(radius*radius-x*x)];
  });
  return [[cx-r,sill],...arc,[cx+r,sill]];
}

// Recessed channel running just inside each stepped edge. The two sides
// leave an uninterrupted strip of white masonry at the centre.
function margin(offset){
  const p=[[5-offset,8.08]];
  for(let i=1;i<courses.length-1;i++){
    const [x,h]=courses[i];
    p.push([x-offset,h-offset],[courses[i+1][0]-(i===4?0:offset),h-offset]);
  }
  return p;
}

function coping(left,right,h,tiles,back=-.39,front=.433){
  const count=Math.round((right-left)/.175),step=(right-left)/count;
  // Individual curved, overlapping pan tiles with a closed lip on both
  // faces of the gable. The tile bed below seals each step against the sky.
  const bed=solid([[left+.018,h-.004],[right-.018,h-.004],[right-.018,h+.036],[left+.018,h+.036]],[],back+.052,front-.05);
  const pos=bed.attributes.position;
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>h)pos.setY(i,h+.036+.14*(front-pos.getZ(i)));
  bed.computeVertexNormals();
  tiles.push(bed);
  for(let i=0;i<count;i++){
    const a=left+i*step-.009,b=left+(i+1)*step+.009;
    const wave=Array.from({length:13},(_,k)=>{
      const t=k/12;
      return [a+(b-a)*t,h+.048+.052*(.5+.5*Math.cos(t*2*Math.PI))];
    });
    const section=[...wave,...wave.map(([x,y])=>[x,y-.031]).reverse()];
    const pan=solid(section,[],back,front);
    const {position:p}=pan.attributes;
    for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)+.14*(front-p.getZ(j)));
    pan.computeVertexNormals();
    tiles.push(pan);
  }
}

// The west side faces away from the morning sun during the first pass.
// Attenuate indirect light near the reveals without tinting the limewash
// or baking the sun's direction into the plaster.
function westPlaster(plaster){
  const m=finish(plaster.clone(),'lime',true),base=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'olof:west-reveals';
  m.onBeforeCompile=(shader,renderer)=>{
    base(shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      float u=abs(vSite.z), h=vSite.y, d=-vSite.x-10.;
      if(h>7.90 && u<5.4 && d>-.01 && d<.3249){
        float depth=1.-smoothstep(.06,.325,d);
        vec2 p=vec2(u,h);
        float edge=min(abs(length(p-vec2(0.,12.88))-.448),abs(length(p-vec2(1.865,11.445))-.347));
        vec3 span=u<1.46?vec3(.78,.552,12.10):u<2.64?vec3(2.13,.321,10.86):
          u<3.6?vec3(3.12,.312,10.21):vec3(4.1,.307,9.575);
        vec2 q=vec2(abs(u-span.x),h-span.z+1.52*span.y);
        float shift=.6552*span.y;
        float border=length(vec2(q.x+shift,max(0.,q.y)))-(span.y+shift);
        edge=min(edge,min(abs(border),abs(h-7.92)));
        if(u<1.34 && d<.1659){
          float eye=abs(length(p-vec2(.78,11.485))-.306);
          float twin=abs(length(vec2(abs(abs(u-.78)-.235)+.091,max(0.,h-10.76)))-.271);
          // The two sub-arches meet in a short pendant, not a mullion.
          float pendant=length(vec2(max(0.,abs(u-.78)-.055),max(0.,10.66-h)));
          if(h<10.72)twin=min(pendant,abs(abs(u-.78)-.415));
          edge=min(edge,h>11.09?eye:twin);
        }
        float access=1.-(.17*depth+.29*exp(-edge*12.)+.105)*smoothstep(0.,.065,.325-d);
        reflectedLight.indirectDiffuse*=access;
        reflectedLight.indirectSpecular*=access;
      }`);
  };
  return m;
}

export function westGable(group,batch,plaster=new T.MeshStandardMaterial({color:'#ede7db'})){
  const g=new T.Group();g.name='Westgiebel';g.rotation.y=-Math.PI/2;g.position.x=-10;group.add(g);
  const box=(mat,x,y,d,w,h,t)=>batch.add('Westgiebel · Sohlbänke und Sprossen','box',mat,-10-d,y,x,t,h,w);
  const shade=new T.MeshStandardMaterial({color:'#302921',roughness:1});
  const pane=new T.MeshStandardMaterial({color:'#22313b',roughness:.36,metalness:.16});
  const iron=new T.MeshStandardMaterial({color:'#272220',roughness:.68});
  const tiles=[],body=[],dark=[];
  const wing=courses.flatMap(([x,y],i)=>[[x,i?courses[i-1][1]:7.8],[x,y]]);
  const outline=[...wing,...reflect(wing).reverse()];
  const window=atticWindow(),through=[window],detail=[],front=[];
  const channel=[...margin(.118),...margin(.318).reverse()];
  const slot=rect(0,10.20,.045,.346);
  const socket=rect(-2.13,10.29,.127,.148);
  const high=rect(1.022,10.12,.126,.135);
  through.push(high,socket);
  front.push(circle(0,12.88,.448),channel,reflect(channel),slot,rect(0,13.91,.039,.34));
  dark.push(solid(slot,[],.176,.181));
  for(const s of [-1,1]){
    for(const [x,r,top] of [[4.1,.307,9.575],[3.12,.312,10.21],[2.13,.321,10.86],[.78,.552,12.10]]){
      const centre=s*x;
      front.push(arch(centre,r,bottom,top,r*1.52));
      box(plaster,centre,bottom-.012,.282,r*2+.042,.043,.19);
    }
    front.push(circle(s*1.865,11.445,.347));
    detail.push(pairedLights(s*.78),circle(s*.78,11.485,.306));
    // The paint is the same limewash as on the wall. The relief itself
    // produces the shadows, including the stepped channel and roundels.
    const slit=rect(s*1.369,12.39,.025,.288);
    detail.push(slit);
    dark.push(solid(slit,[],.071,.075));
  }
  // The cutouts in adjacent courses are nested, never coplanar decals.
  // The aperture in the left hand light passes through both inner layers.
  body.push(solid(outline,through,-.326,.059),
    solid(outline,[...detail,socket],.059,.166),
    solid(outline,front,.166,.325));
  dark.push(solid(socket,[],-.085,-.077),solid(high,[],-.073,-.063));
  const glass=new T.Mesh(solid(window,[],-.062,-.045),pane);
  glass.name='Westgiebel · kleines Bogenfenster';glass.receiveShadow=true;g.add(glass);
  box(iron,-.78,9.186,-.025,.024,.91,.034);
  for(const h of [9.018,9.281])box(iron,-.78,h,-.025,.494,.021,.036);
  box(plaster,-.78,8.735,.017,.508,.043,.182);

  // The narrow south-west corner has a single high slit, three socket
  // rows and a longer opening between the sockets of the middle row.
  const centre=6.02,holes=[rect(centre,10.14,.094,.325),rect(centre,4.62,.068,.302)];
  for(const [y,dx] of [[5.87,.245],[4.63,.294],[3.35,.309]]){
    for(const s of [-1,1])holes.push(rect(centre+s*dx,y,.082,.07));
  }
  // Keep the ground-level corner separate from the gable so their
  // bounding volumes do not enclose the open west portal.
  const corner=solid(rect(centre,5.45,1.18,10.90),holes,-.45,.65);
  for(const hole of holes)dark.push(solid(hole,[],.593,.603));
  // The shorter north-west buttress has its own tiled steps and a
  // recessed cross. The little roof used to have an open triangular end.
  const north=-5.97;
  const cap=[[.53,7.89],[.53,8.08],[.352,8.08],[.352,8.335],[.152,8.335],[.152,8.61]];
  const end=[...cap,...reflect(cap).reverse()].map(([x,y])=>[north+x,y]);
  const arm=[[.033,7.675],[.033,8.044],[.133,8.044],[.133,8.117],[.033,8.117],[.033,8.205]];
  const cross=[...arm,...reflect(arm).reverse()].map(([x,y])=>[north+x,y]);
  body.push(solid(end,[],-.48,.475),solid([[north+.53,7.59],
    ...end.slice(1,-1),[north-.53,7.59]],[cross],.475,.563));
  for(const s of [-1,1]){
    for(const [a,b,h] of [[.352,.53,8.08],[.152,.352,8.335]]){
      const x=north+s*(a+b)/2;
      coping(x-(b-a)/2-.02,x+(b-a)/2+.02,h,tiles,-.50,.626);
    }
  }
  coping(north-.18,north+.18,8.61,tiles,-.51,.63);
  for(let i=0;i<courses.length;i++){
    const [x,y]=courses[i],inner=courses[i+1]?.[0];
    if(!inner)coping(-x-.044,x+.044,y,tiles);
    else{coping(-x-.042,-inner,y,tiles);coping(inner,x+.042,y,tiles);}
  }
  const clay=finish(new T.MeshStandardMaterial({color:'#a64930',roughness:.91}),'rock',true);
  function add(name,parts,mat){
    const geometry=mergeGeometries(parts);
    const {position,normal,uv}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const d=-10-position.getZ(i);
      uv.setXY(i,(Math.abs(normal.getX(i))>.7?d:-position.getX(i))*.5,
        1-(Math.abs(normal.getY(i))>.7?d:position.getY(i))*.5);
    }
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
  }
  const lime=westPlaster(plaster);
  add('Westgiebel · acht Blendnischen',body,lime);
  add('Westgiebel · südwestlicher Eckbau',[corner],lime);
  add('Westgiebel · Öffnungen',dark,shade);
  add('Westgiebel · Ziegelabdeckungen',tiles,clay);
}
