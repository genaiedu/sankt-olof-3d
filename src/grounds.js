import * as THREE from 'three';
import {finish,seeded} from './surfaces.js';
import {Batch,thresholds} from './architecture.js';

// All plan coordinates here are Three.js X/Z (east/south). The only source
// in east/north coordinates is the landscape exported with the Blender model.
const paths=[
  // The main gravel approach bends to the existing gap in the west wall.
  [2.28,[-49,3],[-36,3],[-33,3],[-31,0],[-13,0],[-10,0]],
  [1.73,[-31,-25],[-31,25]], [1.72,[-31,15],[-13,15],[-8,9]],
  [1.7,[-31,-13],[-12,-13],[-10,-8]], [1.68,[-16.5,15],[-16.5,25]],
  [1.84,[9,46],[9,25],[9,9.2]], [1.7,[17,-25],[17,-12],[16.1,-8.5],[16.1,-5.7]],
  [1.95,[28,-45],[28,25]],[1.74,[-31,-25],[28,-25]],
  [1.73,[-31,25],[28,25]],[2.46,[-1,14.4],[-1,12]],
  [1.23,[18.5,5.9],[18.5,3.2]], [1.5,[23,-4],[28,-4],[31,-6.9]],
  [1.83,[28,-12],[35,-12],[38,-9],[55,-9]]
];
export function groundHeight(x,z){
  const edge=Math.max(Math.abs(x-1)-37,Math.abs(z)-34);
  const a=THREE.MathUtils.smoothstep(edge,6,104),b=THREE.MathUtils.smoothstep(edge,58,208);
  return -.003-.56*THREE.MathUtils.smoothstep(edge,1,13)
    +THREE.MathUtils.smoothstep(edge,2,14)*(.185*Math.sin(.31*x+.17*z)*Math.cos(.21*z)+.115*Math.sin(.35*z-.12*x))
    +a*(1.9*Math.sin(x*.042+.9)*Math.cos(z*.034)+1.4*Math.sin(z*.067))
    +b*(8+5*Math.sin(x*.028+z*.016)+4*Math.cos(x*.019-z*.033));
}

function mask(size,metres,color){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  c.fillStyle=color;c.fillRect(0,0,size,size);
  c.translate(size/2,size/2);c.scale(size/metres,size/metres);
  c.lineJoin=c.lineCap='round';
  const map=new THREE.CanvasTexture(canvas);map.flipY=false;map.anisotropy=4;
  return {c,map};
}
function track(c,points,width,color,curve=true){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length-1;i++){
    const [x,z]=points[i],end=points[i+1];
    if(curve)c.quadraticCurveTo(x,z,(x+end[0])*.5,(z+end[1])*.5);
    else c.lineTo(x,z);
  }
  c.lineTo(...points.at(-1));c.stroke();
}
function shade(c,x,z,w,d,a){
  c.save();c.translate(x,z);c.scale(w,d);
  const ramp=c.createRadialGradient(0,0,0,0,0,1);
  ramp.addColorStop(0,'rgba(0,0,0,'+a+')');ramp.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=ramp;c.fillRect(-1,-1,2,2);c.restore();
}

// One continuous walkable surface. The path, its dusty edge, grass exclusions
// and planted borders share the same mask, including at the four gates.
function yardPlan(data,low){
  const n=low?1024:2048;
  const path=mask(n,112,'black'),ao=mask(n/2,112,'white');
  const ring=data.pathPolylines[0].points.slice(0,-1).map(([x,y])=>[x,-y]);
  // Leave the small tree at (18, -7) in turf, clear of the junction.
  const loop=[...ring.map(([x,z])=>[x,(x===19||x===10)&&z<0?z+.29:z]),ring[0],ring[1]];
  // Paint all shoulders first. A later branch cannot cut its outline
  // through an earlier stretch of gravel at a junction.
  for(const [extra,color] of [[.27,'#262626'],[.11,'#626262'],[0,'#c7c7c7'],[-.13,'white']]){
    for(const [w,...points] of [[2.10,...loop],...paths])
      track(path.c,points,w+extra,color,w>2||points.length>2);
  }
  // A gravel apron at the service gate and narrow access tracks at farms.
  // Keep the apron outside the wall and the churchyard walks on the same mask.
  track(path.c,[[40,-9.6],[47,-9.6],[51,-9.4]],4.9,'#ddd');
  track(path.c,[[42,-13],[45,-14],[50,-14]],4.6,'#ddd');
  const distant=mask(1024,320,'white'),access=mask(1024,320,'black');
  for(const [x,z,w,d,angle] of farms){
    const nx=Math.abs(x+48)<Math.abs(x-54.5)?-48-1.8*Math.sin(.038*z):54.5+2*Math.sin(.037*z);
    const nz=Math.abs(z+45)<Math.abs(z-46.5)?-45-2.6*Math.sin(.027*x):46.5+1.6*Math.sin(.052*x);
    const endpoint=Math.abs(x-nx)<Math.abs(z-nz)?[nx,z]:[x,nz];
    track(access.c,[[x,z],[(endpoint[0]+x)*.5+2,(endpoint[1]+z)*.5-2],endpoint],2.65,'#dedede');
    access.c.save();access.c.translate(x,z);access.c.rotate(-angle);
    access.c.fillStyle='#ccc';access.c.fillRect(-w/2-1,-d/2-1.9,w+2,d+4.4);access.c.restore();
    distant.c.save();distant.c.translate(x,z);distant.c.rotate(-angle);
    shade(distant.c,0,0,w*.94,d,.83);
    distant.c.fillStyle='rgba(0,0,0,.43)';
    distant.c.fillRect(-w/2-.47,-d/2-.47,w+.94,d+.94);
    distant.c.restore();
  }
  const plan=path.c.getImageData(0,0,n,n).data;
  const isPath=(x,z)=>Math.abs(x)<56&&Math.abs(z)<56&&plan[4*(Math.floor((z/112+.5)*n)*n+Math.floor((x/112+.5)*n))]>24;
  const c=ao.c;
  for(const [x,z,w,d] of [[-1,0,18.64,12.64],[12,0,8.65,6.65],[18.5,0,5.65,6.65],[-1,9,6.66,6.66],[32,-9,6,3.4]]){
    for(let i=14;i>0;i--){
      const pad=i*.065;c.fillStyle='rgba(0,0,0,'+(.008+.11*(1-i/14)**2)+')';
      c.fillRect(x-w*.5-pad,z-d*.5-pad,w+2*pad,d+2*pad);
    }
  }
  for(const p of data.graveAreas){
    shade(c,p.x-.4,-p.y,.64,p.depth*.91,.72);shade(c,p.x+.26,-p.y,1.3,p.depth*.71,.39);
  }
  for(const t of data.trees){
    shade(c,t.x,-t.y,t.radius*1.35,t.radius*1.32,.37);
    shade(c,t.x,-t.y,1,1,.65);
  }
  for(const [x,z,w,h] of [[-36,0,.68,68],[38,0,.68,68],[1,-34,74,.68],[1,34,74,.68]]){
    for(let i=1;i<10;i++){c.fillStyle='rgba(0,0,0,.067)';c.fillRect(x-w/2-i*.06,z-h/2-i*.06,w+i*.12,h+i*.12);}
  }
  return {path:path.map,access:access.map,ambient:ao.map,distant:distant.map,isPath,
    grove:(x,z,w,d)=>shade(distant.c,x,z,w,d,.56),shadow:(x,z,w,d,a)=>shade(c,x,z,w,d,a)};
}

const soil=`
  vec2 p=vSite.xz;
  vec3 fine=texture2D(uGrain,p*.31).rgb-.5;
  vec3 mottling=texture2D(uGrain,p*.041+fine.r*.0015).rgb-.5;
  vec3 broad=texture2D(uGrain,p*.006).rgb-.5;
  float outer=max(abs(p.x),abs(p.y));
  // Offset mask coordinates very slightly to break the hard vector edge.
  vec2 yardUV=.5+(p+fine.rg*.18+fine.gb*.062)/112.;
  float limit=1.-smoothstep(54.,56.,outer);
  float path=texture2D(uPath,yardUV).r*limit;
  float contact=mix(1.,texture2D(uContact,p/112.+.5).r,limit);
  float grassVar=clamp(.44+mottling.r*.8+mottling.g*.58+broad.r*.5,0.,1.);
  vec3 grass=mix(vec3(.051,.080,.023),vec3(.20,.224,.069),grassVar);
  float stripes=sin(p.x*.62+p.y*1.76+.15*mottling.g);
  float patches=smoothstep(.04,.43,mottling.g+broad.r*.65+fine.r*.09);
  grass=mix(grass,vec3(.269,.225,.092),patches*.48);
  grass*=mix(vec3(1.),vec3(.78,1.08,.94),smoothstep(.15,.43,broad.b+mottling.r*.6));
  grass*=.76+.32*diffuseColor.g+.044*stripes+fine.g*.24+fine.b*.19;
  // A road north and west of the wall and patchwork farmland beyond it.
  float north=abs(p.y+45.+2.6*sin(.027*p.x)),westRoad=abs(p.x+48.+1.8*sin(.038*p.y));
  float road=min(north,westRoad);
  road=min(road,1.52*min(abs(p.x-54.5-2.*sin(.037*p.y)),abs(p.y-46.5-1.6*sin(.052*p.x))));
  vec2 field=mat2(.91,.412,-.412,.91)*p;
  float cropType=texture2D(uGrain,(floor(field/vec2(65.,42.))+.5)/8.).r;
  vec3 crop=mix(vec3(.057,.107,.041),vec3(.32,.23,.093),smoothstep(.24,.81,cropType));
  grass=mix(grass,crop*(.93+broad.g*.48+mottling.r*.45+fine.g*.3),smoothstep(51.,76.,outer));
  float verge=1.-smoothstep(2.9,3.65,road+.26*fine.g);
  vec3 gravel=vec3(.425,.353,.262)*(1.+mottling.g*.23+fine.r*.22+fine.g*.62+fine.b*.63);
  gravel*=1.-.25*smoothstep(.35,.47,fine.b+.4*fine.g);
  float accessPath=texture2D(uDrive,(p+fine.rg*.26)/320.+.5).r;
  grass=mix(grass,vec3(.87,.75,.54)*dot(grass,vec3(.36,.63,.18)),uWinter*.58);
  grass=mix(grass,gravel*.69,accessPath);
  float ruts=1.-smoothstep(.07,.38,abs(abs(road-1.38)-.71));
  float shoulder=smoothstep(2.48,3.24,road+fine.g*.25);
  vec3 asphalt=mix(vec3(.091,.094,.093),gravel*.57,shoulder);
  asphalt*=1.+.42*fine.g+.24*mottling.g-.106*ruts;
  float stripe=1.-smoothstep(.041,.107+fwidth(p.x),north);
  float dash=1.-smoothstep(2.45,2.63,mod(p.x+1000.,6.));
  asphalt+=vec3(.34)*stripe*dash*step(4.,westRoad)*smoothstep(-52.,-28.,p.x)*smoothstep(-56.,-37.,-p.x);
  grass=mix(grass,asphalt,verge);
  // Fine grit, worn centres and broken grassy shoulders of the footpaths.
  float grit=texture2D(uGrain,p*.93).b;
  gravel*=.89+.19*grit+.065*smoothstep(.63,1.,path);
  grass*=1.-.14*smoothstep(.06,.32,path)*(1.-smoothstep(.35,.68,path));
  grass=mix(grass,gravel,smoothstep(.05,.96,path+fine.b*.12));
  vec2 west=(p+vec2(10.2,0.))*vec2(.79,.95),south=(p+vec2(1.,-12.18))*vec2(1.,.86);
  float entry=exp(-dot(west,west))+exp(-dot(south,south));
  totalEmissiveRadiance+=vec3(.225,.111,.038)*entry*uDusk;
  float woodland=mix(texture2D(uGrove,p/320.+.5).r,1.,smoothstep(134.,159.,outer));
  // Tracks, paths and the two entrances hold less snow than the turf.
  float traffic=clamp(path*.74+verge*.86+entry*.43+accessPath*.6,0.,1.);
  grass*=1.-uWet*(.24+.24*traffic+.19*mottling.g);
  float depth=uSnow-.665*traffic+.62*mottling.g+.26*broad.r+.31*fine.r;
  float powder=smoothstep(.04,.77,depth)*smoothstep(0.,.20,uSnow);
  vec3 snow=vec3(.73,.805,.89)*(.96+.15*mottling.r+.08*fine.g);
  grass=mix(grass,snow,powder);
  diffuseColor.rgb=grass*contact*woodland;
`;

// The illuminated gravel used to run beneath the threshold stones, meeting
// them at zero depth separation. Give every slab its own opening in the grid
// so the colour and occlusion passes both see just one surface.
export function terrainGeometry(){
  const openings=thresholds.map(({x,z,west,slab,run})=>{
    const joints=[-1.5,-.5,.5,1.5].map(k=>(west?z:x)+k*slab);
    return west?{x:[x-run,x],z:joints}:{x:joints,z:[z,z+run]};
  });
  function axis(key){
    const spans=openings.map(o=>o[key]);
    const values=spans.flat();
    for(let i=-98;i<=98;i++){
      const v=i/196,t=Math.sign(v)*(Math.abs(v)*124+640*Math.pow(Math.abs(v)*2,4.4));
      if(!spans.some(a=>t>=a[0]-.1&&t<=a.at(-1)+.1))values.push(t);
    }
    return values.sort((a,b)=>a-b);
  }
  const xs=axis('x'),zs=axis('z'),stride=xs.length;
  const geom=new THREE.PlaneGeometry(1,1,stride-1,zs.length-1);
  const {position,uv}=geom.attributes,indices=geom.index.array;
  let count=0;
  for(let j=0;j<zs.length;j++)for(let i=0;i<stride;i++){
    const x=xs[i],z=zs[j],a=j*stride+i;
    position.setXYZ(a,x,groundHeight(x,z),z);
    uv.setXY(a,x*.234,z*.234);
    if(i===stride-1||j===zs.length-1)continue;
    if(openings.some(o=>x>=o.x[0]&&x<o.x.at(-1)&&z>=o.z[0]&&z<o.z.at(-1)))continue;
    const b=a+stride;
    indices[count++]=a;indices[count++]=b;indices[count++]=a+1;
    indices[count++]=b;indices[count++]=b+1;indices[count++]=a+1;
  }
  geom.setIndex(new THREE.BufferAttribute(indices.subarray(0,count),1));
  geom.computeVertexNormals();
  return geom;
}

function terrain(group,plan,grass,dusk){
  const geom=terrainGeometry();
  const mat=new THREE.MeshStandardMaterial({map:grass.map,normalMap:grass.normalMap,roughness:1});
  mat.normalScale.set(.27,-.27);
  const mesh=new THREE.Mesh(geom,finish(mat,'grounds',true,{uPath:{value:plan.path},uContact:{value:plan.ambient},uDrive:{value:plan.access},uDusk:dusk,uGrove:{value:plan.distant}},soil));
  mesh.name='Kirchhof, Kies, Landstraße und Felder';mesh.receiveShadow=true;group.add(mesh);
}

const farms=[
  // Schematic farms outside the churchyard, not surveyed buildings.
  [-68,18,14,7,.13],[-75,33,19,8,1.59],[-73,-23,14,8,-.16],
  [63,-20,13,7,.14],[71,-7,17,7,1.7],[84,-23,12,6,.17],
  [21,-72,16,7,-.12],[41,-74,18,8,.01],[52,-83,9,6,1.42],
  [-31,-97,17,8,-.32],[-22,85,15,7,.13],[-41,83,17,8,.03],
  [76,72,17,7,-.42],[81,58,15,6,1.17],[-116,6,18,7,1.44]
];
function homesteads(group){
  const batch=new Batch(group),rand=seeded(10);
  const wall=finish(new THREE.MeshStandardMaterial({roughness:.92}),'',true);
  const roof=finish(new THREE.MeshStandardMaterial({roughness:.87}),'farmRoof',true);
  const box=(m,...p)=>batch.add('Gehöfte in der Ferne','box',m,...p);
  const ends=[],colors=[];
  for(const [x,z,w,d,angle] of farms){
    const y=groundHeight(x,z),h=2.8+rand()*1.3,rise=d*.405;
    const paint=[0xd4c9ad,0x823c2d,0xc0ad8e,0xebe0cb][Math.floor(rand()*4)];
    const clay=[0x883924,0x9c5030,0x4c4941][Math.floor(rand()*3)];
    const at=(a,b,c)=>[x+Math.cos(angle)*a+Math.sin(angle)*c,y+b,z-Math.sin(angle)*a+Math.cos(angle)*c];
    box(wall,...at(0,h/2-.45,0),w,h+.9,d,angle,0,0,paint);
    for(const s of [-1,1]){
      const e=s*w/2;
      ends.push(...at(e,h,-d/2),...at(e,h,d/2),...at(e,h+rise,0));
      for(let i=0;i<3;i++)colors.push(...new THREE.Color(paint).toArray());
      box(roof,...at(0,h+rise/2,s*d*.25),w+.44,.185,Math.hypot(d/2,rise)+.47,angle,s*Math.atan2(rise,d/2),0,clay);
      box(wall,...at(0,h-.12,s*(d/2+.011)),w,.24,.14,angle,0,0,0x594d3f);
      box(wall,...at(0,.15,s*(d/2+.035)),w,.30,.15,angle,0,0,0x65594c);
      box(wall,...at(e+s*.044,h+.65,0),.096,.85,.66,angle,0,0,0x433934);
      const n=Math.floor(w/2.5);
      for(let j=0;j<n;j++){
        const a=w*((j+.5)/n-.5),door=j===Math.floor(n/2);
        box(wall,...at(a,door?1.12:1.75,s*(d/2+.043)),1.18,door?2.45:1.45,.12,angle,0,0,0xd3c6aa);
        box(wall,...at(a,door?1.1:1.75,s*(d/2+.116)),.96,door?2.27:1.22,.04,angle,0,0,door?0x37291f:0x293030);
        if(!door){
          box(wall,...at(a,1.75,s*(d/2+.15)),.064,1.26,.048,angle,0,0,0xd4cbbc);
          box(wall,...at(a,1.91,s*(d/2+.15)),1,.055,.048,angle,0,0,0xd4cbbc);
        }
      }
    }
    box(wall,...at(w*.25,h+rise,.56),.62,1.97,.65,angle,0,0,0x65554a);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(ends,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const faces=new THREE.Mesh(g,finish(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}),'',true));
  group.add(faces);batch.build(false);
}

export function createGrounds(group,data,grass,dusk,low){
  const plan=yardPlan(data,low);
  terrain(group,plan,grass,dusk);homesteads(group);
  return plan;
}
export function clearView(x,z){
  return Math.abs(x+48+1.8*Math.sin(.038*z))>5&&Math.abs(z+45+2.6*Math.sin(.027*x))>5&&
    Math.abs(x-54.5-2*Math.sin(.037*z))>3.7&&Math.abs(z-46.5-1.6*Math.sin(.052*x))>3.7&&
    farms.every(([u,v,w])=>Math.hypot(u-x,v-z)>w*.55+1.3);
}
