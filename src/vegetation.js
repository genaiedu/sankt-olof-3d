import {porchTree} from './porch-tree.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded,finish} from './surfaces.js';
import {clearView,createGrounds,groundHeight} from './grounds.js';
import {Batch} from './architecture.js';

const tau=Math.PI*2;
function texture(n,draw){
  const c=document.createElement('canvas');c.width=c.height=n;
  draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return t;
}

// Paint actual branching sprays instead of dots scattered inside a circle.
// Use seed-stable color variation so the canopy holds still while orbiting.
function leafTexture(){
  return texture(256,c=>{
    const r=seeded(835);c.lineCap='round';
    function twig(x,y,a,l,depth){
      const dx=Math.cos(a)*l,dy=Math.sin(a)*l;
      c.strokeStyle=depth?'#605239':'#827648';c.lineWidth=.85+depth*.51;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke();
      for(let j=0;j<5;j++){
        const f=.24+j*.186,sign=j%2?1:-1;
        if(depth){twig(x+dx*f,y+dy*f,a+sign*(.39+r()*.94),l*(.32+.17*r()),depth-1);continue;}
        const size=8+r()*10;
        c.save();c.translate(x+dx*f,y+dy*f);c.rotate(a+sign*(.43+r()*.92));
        c.fillStyle='hsl('+(69+r()*27)+' '+(25+r()*18)+'% '+(30+r()*26)+'%)';
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.29*size,-.39*size,.68*size,-.45*size,size,0);
        c.bezierCurveTo(.71*size,.31*size,.24*size,.48*size,0,0);c.fill();
        c.strokeStyle='rgba(232,232,174,.43)';c.lineWidth=.65;c.beginPath();c.moveTo(0,0);c.lineTo(size*.84,0);c.stroke();c.restore();
      }
    }
    for(let i=0;i<5;i++)twig(123,218,-2.52+i*.48,114+r()*29,2);
  });
}

function grassTexture(){
  return texture(128,c=>{
    const r=seeded(781);
    for(let j=0;j<46;j++){
      const x=18+92*r(),l=20+92*r(),end=x+34*(r()-.5);
      const gradient=c.createLinearGradient(0,128,0,128-l);
      gradient.addColorStop(0,'#3f4925');gradient.addColorStop(1,r()<.18?'#bab16a':'#93a25d');
      c.fillStyle=gradient;c.beginPath();c.moveTo(x-1.6,128);
      c.quadraticCurveTo(x,128-l*.68,end,128-l);c.quadraticCurveTo(x+2,128-l*.6,x+1.6,128);c.fill();
    }
  });
}

// Background trees use crossed silhouettes with drawn boughs and several
// depths of leaves. They are beyond the walkable wall and the camera path.
function treeTexture(species){
  return texture(512,c=>{
    const r=seeded(127+species*321);
    c.lineCap='round';
    const branch=(x,y,u,v,w)=>{
      c.strokeStyle='#493f2d';c.lineWidth=w;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+u)*.5+(r()-.5)*17,(y+v)*.5+15,u,v);c.stroke();
    };
    const tuft=(x,y,w,h,light)=>{
      for(let j=0;j<125;j++){
        const t=r()*tau,k=Math.sqrt(r()),u=x+Math.sin(t)*k*w,v=y+Math.cos(t)*k*h;
        const l=light+7*(y-v)/h+15*r();
        c.fillStyle='hsl('+(species===2?108+r()*25:72+species*9+r()*16)+' '+(21+r()*19)+'% '+l+'%)';
        c.beginPath();c.ellipse(u,v,1+r()*6,1+r()*5,r()*tau,0,tau);c.fill();
      }
    };
    branch(257,513,251,156,12);
    if(species===2){
      for(let j=0;j<52;j++){
        const y=446-8.17*j,w=(.54+.46*r())*(1-j/52)**.73*209;
        for(const s of [-1,1]){
          branch(255,y-25,255+s*w,y,3);
          for(let k=0;k<6;k++)tuft(255+s*w*k/6,y-38+k*7,w*.24+4,11+r()*12,10+6*r()+k);
        }
      }
    }else{
      const lobes=[];
      for(let j=0;j<21;j++){
        const a=tau*j/21,k=.65+r()*.35;
        const x=253+Math.sin(a)*k*(species===1?101:163),y=202+Math.cos(a)*k*145;
        branch(254,396-r()*116,x,y,3+5*r());
        for(let i=0;i<5;i++){
          const u=x+(r()-.5)*76,v=y-r()*27;
          branch(x,y+24,u,v,1.9);lobes.push([u,v,27+r()*29,16+r()*24]);
        }
      }
      for(let j=0;j<62;j++)lobes.push([255+(r()-.5)*178,90+r()*232,48,36]);
      for(const [x,y,w,h] of lobes)tuft(x,y,w,h,15+r()*8);
      for(const [x,y,w,h] of lobes.slice(0,101))tuft(x+9,y-9,w*.77,h*.8,20+r()*12);
    }
  });
}

function scatter(group,geometry,mat,name,items,shadow){
  const mesh=new THREE.InstancedMesh(geometry,mat,items.length);
  const o=new THREE.Object3D();
  items.forEach(([x,y,z,w,h,yaw,tilt,roll,color],i)=>{
    o.position.set(x,y,z);o.rotation.set(tilt,yaw,roll,'YXZ');
    o.scale.set(w,h,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,color);
  });
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);return mesh;
}

function treeLines(group,plan){
  const r=seeded(8276),trees=[[],[],[]];
  function grow(x,z,h,species){
    if(!clearView(x,z)||Math.max(Math.abs(x),Math.abs(z))<47)return;
    const w=h*(species===0?1.06:species===1?.83:.68)*(.85+.33*r());
    const yaw=r()*Math.PI,c=new THREE.Color().setRGB(.63+r()*.44,.65+r()*.39,.62+r()*.46);
    const y=groundHeight(x,z)+h*.5-.38;
    for(const angle of [yaw,yaw+Math.PI*.5])trees[species].push([x,y,z,w,h,angle,0,0,c]);
    if(Math.abs(x)<154&&Math.abs(z)<154)plan.grove(x,z,w*.53,w*.52);
  }
  for(let i=0;i<61;i++){
    const a=2.4*i,d=58+87*r(),cx=d*Math.cos(a),cz=d*Math.sin(a),kind=r();
    for(let j=0;j<7+5*kind;j++){
      grow(cx+(r()-.5)*34,cz+(r()-.5)*23,7+r()*11,kind>.87&&d>88?2:r()<.32?1:0);
    }
  }
  // Two discontinuous woodland belts leave openings onto the next ridge.
  for(let i=0;i<810;i++){
    const a=r()*tau,offset=17*Math.cos(8*a)+24*Math.cos(5*a);
    const d=152+offset+r()*85;
    grow(d*Math.cos(a),d*Math.sin(a),8+r()*14,r()>.81?2:0);
  }
  for(let i=0;i<3;i++){
    const m=finish(new THREE.MeshLambertMaterial({map:treeTexture(i),side:THREE.DoubleSide,alphaTest:.39}),'foliage',true);
    const crown=scatter(group,new THREE.PlaneGeometry(),m,'Feldgehölze und Waldsaum',trees[i],false);
    // Keep side-on tree cards softly lit instead of producing black vertical bands.
    const prepare=m.onBeforeCompile;
    m.onBeforeCompile=(shader,renderer)=>{
      prepare(shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal=normalize(normal*.36+mat3(viewMatrix)*vec3(.0,.86,.0));`);
    };
    m.customProgramCacheKey=()=> 'olof:woodland';
    crown.receiveShadow=false;
  }
}

// Keep the grave silhouettes and location from the mesh. Tint whole stones
// (including paired plinths) in linear colour, with damp feet and paler tops.
function cemeteryStone(model,data){
  const palette=[0x868988,0x959b99,0xf5ebd7,0xf0f0ef,0xb09282,0x586165,0xe8c5a5];
  const plots=data.graveAreas.map((q,i)=>({...q,tint:new THREE.Color(palette[(i*71+q.depth*211|0)%palette.length]).multiplyScalar(1.34)}));
  const p=new THREE.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||o.userData.category!=='landscape'||!o.material.name.includes('Naturstein'))return;
    const pos=o.geometry.attributes.position,colors=new Float32Array(pos.count*3).fill(1);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      if(Math.abs(p.x-1)>35.5||Math.abs(p.z)>33.4)continue;
      const stone=plots.find(g=>Math.abs(p.x-g.x)<1.24&&Math.abs(p.z+g.y)<.64);
      if(!stone)continue;
      const factor=.8+.36*THREE.MathUtils.smoothstep(p.y,.07,1);
      colors.set([stone.tint.r*factor,stone.tint.g*factor,stone.tint.b*factor],3*i);
    }
    o.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));o.material.vertexColors=true;
  });
}

function planting(group,plan,data,model){
  const r=seeded(188),batch=new Batch(group);
  const green=finish(new THREE.MeshLambertMaterial({}),'',true);
  // Locate the top corners of the beds already present in the GLB instead of
  // treating every grave (including plain slabs) as a flower bed.
  const beds=new Set(),a=new THREE.Vector3();
  model.traverse(o=>{
    if(o.userData.category!=='landscape'||!o.isMesh||!o.material.name.includes('Eichenholz'))return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      if(Math.abs(a.y-.034)<.003)beds.add(Math.round(a.x*10)+':'+Math.round(a.z*10));
    }
  });
  const ball=(x,y,z,w,h,d,color)=>batch.add('Beetpflanzen und Blüten','ball',green,x,y,z,w,h,d,0,0,0,color);
  const trim=seeded(1614);
  for(const g of data.graveAreas){
    const x=g.x+.42,z=-g.y,d=g.depth-.22;
    const key=Math.round((x+.675)*10)+':'+Math.round((z+d/2)*10);
    if(!beds.has(key))continue;
    if(trim()<.37){
      // Low box borders follow three sides of planted plots. Keep the stone
      // itself visible and leave gaps between neighbouring gardens.
      const tone=trim()<.4?0x53632b:0x344829;
      const tuft=(u,v)=>ball(u,.128+trim()*.03,v,.222+trim()*.081,.231+trim()*.064,.20+trim()*.065,tone);
      for(const sign of [-1,1])for(let n=0;n<9;n++)tuft(x-.62+n*.15,z+sign*d*.5);
      for(let n=1;n<5;n++)tuft(x+.66,z+d*(n/5-.5));
      plan.shadow(x,z,1.24,d*.91,.38);
    }
    const blooms=[0xe8c5a5,0xc3acda,0xe5d9bb,0xac5255,0xb78da1][Math.floor(r()*5)];
    for(let j=0;j<7;j++){
      const u=x+(r()-.5)*1.04,v=z+(r()-.5)*d*.67,h=.13+.22*r();
      ball(u,.048+h*.35,v,.19+r()*.18,h,.22+r()*.13,r()<.45?0x455729:0x34472a);
      if(j<4)for(let k=0;k<4;k++)ball(u+(r()-.5)*.16,.045+h*.83+r()*.06,v+(r()-.5)*.13,.061,.056,.059,blooms);
    }
  }
  // Small masses of foliage beside the wall and beyond the four sides.
  const shrubs=[];
  for(let i=0;i<230;i++){
    const side=i%4,t=(r()-.5)*68;
    const x=side<2?t:side===2?-38.6-r()*3:40.1+r()*4;
    const z=side<2?(side===0?-1:1)*(36+r()*2.9):t;
    if(plan.isPath(x,z)||!clearView(x,z)||Math.abs(z-3)<2.8&&x<0||Math.abs(x-9)<2.5&&z>0)continue;
    const h=.55+1.9*r();
    shrubs.push({x,y:-z,radius:.61*h,crownZ:groundHeight(x,z)+.39*h,seed:42190+i});
    plan.shadow(x,z,h,h,.56);
  }
  for(const [x,z,radius,h] of [[-19,-5,.74,.72],[-23,9,.69,.79],[15,-4.2,.82,.58],[13.7,-4.2,.64,.51],[24,11,.8,.83],[21,-16,.62,.7]]){
    shrubs.push({x,y:-z,radius,crownZ:h*.65,seed:1043+shrubs.length});
    plan.shadow(x,z,radius*1.7,radius*1.7,.64);
  }
  batch.build(false);return shrubs;
}

// The original bare branch skeleton sometimes sticks out high above the
// foliage. Taper only the outer forks into the same crown envelope used for
// the leaf cards. This keeps the trunk bases and collision positions fixed.
function fitBranches(model,trees){
  const p=new THREE.Vector3();
  model.traverse(o=>{
    if(!o.isMesh||!o.material.name.includes('Baumrinde'))return;
    const pos=o.geometry.attributes.position,inv=o.matrixWorld.clone().invert();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      let nearest,dist=Infinity;
      for(const tree of trees){
        const d=(p.x-tree.x)**2+(p.z+tree.y)**2;
        if(d<dist){dist=d;nearest=tree;}
      }
      const {x,y,radius,crownZ}=nearest;
      const dy=p.y-crownZ;
      if(dy<-radius*.63)continue;
      const rho=Math.sqrt(dist+(dy/.81)**2)/radius;
      if(rho<.56)continue;
      const f=(.56+.21*Math.tanh((rho-.56)/.21))/rho;
      p.set(x+(p.x-x)*f,crownZ+dy*f,-y+(p.z+y)*f).applyMatrix4(inv);
      pos.setXYZ(i,p.x,p.y,p.z);
    }
    pos.needsUpdate=true;
  });
}

// The camera passes this tree at eye level. Each fork starts on its parent's
// centreline. Merge the tapered limbs so all of the wood uses one draw call.
export function porchBranches(group){
  const tree=porchTree,rand=seeded(tree.seed),parts=[];
  const point=(x,y,z)=>new THREE.Vector3(x,y,z);
  const h=tree.crownZ-groundHeight(tree.x,-tree.y);
  function limb(points,root,tip,steps,sides){
    const path=new THREE.CatmullRomCurve3(points);
    const tube=new THREE.TubeGeometry(path,steps,1,sides);
    const {position,normal}=tube.attributes;
    const p=point(0,0,0),n=point(0,0,0);
    for(let i=0;i<=steps;i++){
      const radius=THREE.MathUtils.lerp(root,tip,i/steps);
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j;
        p.fromBufferAttribute(position,k).addScaledVector(n.fromBufferAttribute(normal,k),radius-1);
        position.setXYZ(k,p.x,p.y,p.z);
      }
    }
    parts.push(tube);
    return path;
  }
  const trunk=limb([point(0,-.09,0),point(.015,.6,-.012),point(-.035,1.59,.01),
    point(-.12,2.38,.066),point(-.048,3.04,.084),point(-.19,3.96,-.01),
    point(-.12,4.87,-.16),point(.05,h+.28,-.04)],.143,.029,40,14);
  for(let i=0;i<5;i++){
    const a=i*2.39,dx=Math.cos(a),dz=Math.sin(a);
    limb([trunk.getPointAt(.06),point(.12*dx,.09,.12*dz),point(.39*dx,-.068,.39*dz)],.083,.022,6,8);
  }
  for(let i=0;i<7;i++){
    const a=i*2.39+.32*rand(),spread=tree.radius*(.44+.21*rand());
    const from=trunk.getPointAt(.33+i*.055+.026*rand());
    const out=(r,y,angle)=>point(r*Math.cos(angle),y,r*Math.sin(angle));
    const bend=out(.44*spread,from.y+.46+rand()*.28,a-.17);
    const fork=out(.76*spread,from.y+(h-from.y)*.52,a+.17);
    limb([from,bend,fork,out(spread,h-.85,a),out(.91*spread,h+.07,a+.16)],.069-i*.003,.012,16,9);
    for(const sign of [-1,1]){
      const angle=a+sign*(.5+.34*rand());
      limb([fork,out(.96*spread,fork.y+.39,a+sign*.38),out(1.09*spread,h-.42+rand()*.43,angle)],.032,.006,9,7);
    }
  }
  const wood=finish(new THREE.MeshLambertMaterial({color:'#756550'}),'bark',true);
  const mesh=new THREE.Mesh(mergeGeometries(parts),wood);
  mesh.name='Laubbaum an der Vorhalle';
  mesh.position.set(tree.x,groundHeight(tree.x,-tree.y),-tree.y);
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
}

export class Vegetation{
  constructor(scene,data,model,low){
    this.group=new THREE.Group();this.group.name='Kirchhof und Kulturlandschaft';scene.add(this.group);
    this.dusk={value:0};this.wind={value:0};
    let grass;
    model.traverse(o=>{if(o.isMesh&&o.material.name.includes('Gras ·'))grass=o.material;});
    fitBranches(model,data.trees);
    cemeteryStone(model,data);
    porchBranches(this.group);
    data={...data,trees:[...data.trees,porchTree]};
    const plan=createGrounds(this.group,data,grass,this.dusk,low);
    treeLines(this.group,plan);
    const shrubs=planting(this.group,plan,data,model);
    this.material=finish(new THREE.MeshLambertMaterial({map:leafTexture(),side:THREE.DoubleSide,alphaTest:.31}),'foliage',true);
    const wind=this.wind,shade=this.material.onBeforeCompile;
    this.material.onBeforeCompile=(s,renderer)=>{
      shade(s,renderer);s.uniforms.leafTime=wind;
      s.vertexShader='uniform float leafTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float phase=instanceMatrix[3].x*.58+instanceMatrix[3].z*.69;
        float gust=sin(leafTime*.74+phase*.47)*.044+sin(leafTime*1.81+phase)*.015;
        transformed.x+=gust*(position.y+.63);
        transformed.z+=sin(leafTime*.56+phase)*.019;
      `);
    };
    this.material.customProgramCacheKey=()=> 'olof:wind';
    const foliage=[],trees=[...data.trees,...shrubs];
    const lobes=trees.map(t=>{
      const r=seeded(t.seed*211);
      return Array.from({length:17},(_,j)=>{
        const a=j*2.399+r()*.65,b=j/16*1.68-.86,w=Math.sqrt(1-b*b)*(.39+.38*r());
        return [w*Math.cos(a)+b*.15*Math.sin(t.seed),b*.81,w*Math.sin(a)+.11*Math.cos(t.seed),.26+.21*r()];
      });
    });
    const varieties=[0xf1edc7,0xc8d4be,0xd3c495,0xafbd97,0xe4dbb8,0xbdddba];
    // Interleave all trees so reducing count never drops a whole species.
    for(let j=0;j<920;j++)for(const [i,t] of trees.entries()){
      const bush=i>=data.trees.length;
      if(bush&&j%23!==0)continue;
      const r=seeded(Math.imul(t.seed,14027)+j*11939),[cx,cy,cz,spread]=lobes[i][j%17];
      const a=r()*tau,b=2*r()-1,k=Math.cbrt(r())*spread,w=Math.sqrt(1-b*b)*k;
      const x=cx+w*Math.cos(a),z=cz+w*Math.sin(a),y=cy+b*k;
      const bound=Math.max(1,Math.hypot(x,y,z)),rad=t.radius/bound;
      const size=(.78+.61*r())*(bush?t.radius*.81:Math.min(1.09,t.radius*.39));
      const color=new THREE.Color(varieties[t.seed%varieties.length]).multiplyScalar((bush?.7:.89)*(.86+.33*y+.33*r()));
      foliage.push([t.x+x*rad,t.crownZ+y*rad*(.72+.165*Math.sin(t.seed)),-t.y+z*rad,size,size*.94,r()*tau,(r()-.5)*2.12,(r()-.5)*2.3,color]);
    }
    this.leafCount=foliage.length;
    this.leaves=scatter(this.group,new THREE.PlaneGeometry(),this.material,'Verzweigte Laubkronen',foliage,true);
    const r=seeded(4287),blades=[];
    for(let j=0;j<29000&&blades.length<14000;j++){
      const x=(r()-.5)*90,z=(r()-.5)*81;
      if(plan.isPath(x,z)||data.exclusions.some(q=>Math.abs(x-q.x)<q.width/2&&Math.abs(z+q.y)<q.depth/2))continue;
      if(data.graveAreas.some(q=>Math.abs(x-q.x)<q.width/2&&Math.abs(z+q.y)<q.depth/2))continue;
      const verge=Math.abs(x-1)>35.8||Math.abs(z)>32.4;
      const h=(.047+r()**3*.091)*(verge?2.45:1);
      blades.push([x,groundHeight(x,z)+h*.44,z,.18+r()*.22,h,r()*Math.PI,0,0,new THREE.Color().setScalar(.65+.37*r())]);
    }
    const gm=finish(new THREE.MeshLambertMaterial({map:grassTexture(),side:THREE.DoubleSide,alphaTest:.32}),'foliage',true);
    const grassShader=gm.onBeforeCompile;
    gm.onBeforeCompile=(shader,renderer)=>{
      grassShader(shader,renderer);shader.uniforms.grassTime=wind;
      shader.vertexShader='uniform float grassTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float wave=dot(instanceMatrix[3].xz,vec2(.73,.38));
        float tip=pow(clamp(position.y+.5,0.,1.),2.);
        transformed.x+=tip*(.081*sin(wave+grassTime*1.46)+.033*sin(wave*2.5+grassTime*2.11));
      `);
    };
    gm.customProgramCacheKey=()=> 'olof:grass-wind';
    this.grassCount=blades.length;
    this.grass=scatter(this.group,new THREE.PlaneGeometry(),gm,'Gräser am Weg',blades,false);
  }
  setQuality(low){
    this.leaves.count=Math.floor(this.leafCount*(low?.52:1));
    this.grass.count=Math.floor(this.grassCount*(low?.31:1));
    this.leaves.castShadow=!low;
  }
  tick(dt,day,speed=2.4){this.wind.value+=dt*Math.min(2.6,.4+speed*.25);this.dusk.value=1-day;}
}
