import {markWick} from './taper-light.js';
import {westGable} from './west-gable.js';
import {arch,solid,circle,ring} from './gable-shapes.js';
import {porchTree} from './porch-tree.js';
import {railBounds} from './communion.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finish} from './surfaces.js';
import {organBay,instrumentBounds} from './instruments.js';
import {buildTriptych,gracePanel,altarBounds} from './altarpiece.js';
import {sideBounds} from './side-altars.js';

// The archived GLB is batched by material. Work in site coordinates, including
// the node transforms used by Meshopt, before adding the rebuilt fittings.
function edit(mesh,select,move){
  const g=mesh.geometry, pos=g.attributes.position, idx=g.index.array;
  const inv=mesh.matrixWorld.clone().invert(), p=new T.Vector3(), remove=new Uint8Array(pos.count);
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
    if(select?.(p))remove[i]=1;
    else if(move?.(p)){
      p.applyMatrix4(inv);pos.setXYZ(i,p.x,p.y,p.z);
    }
  }
  if(select){
    let n=0;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if(remove[a]&&remove[b]&&remove[c])continue;
      idx[n++]=a;idx[n++]=b;idx[n++]=c;
    }
    g.setIndex(new T.BufferAttribute(idx.slice(0,n),1));
    if(!n)mesh.visible=false;
  }
  if(move){pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
}

const inPew=(x,y,z)=>y<1.14&&(organBay(x,z)||(x>.21&&x<1.07&&Math.abs(z)<2.57));
export function endShift(x){
  if(Math.abs(x-1.96)<.43)return .60;
  if(Math.abs(x+4.64)<.43||Math.abs(x+3.32)<.43)return .44;
  return 0;
}

// A pair of short pews used to occupy the same space as the side altar.
// Shorten the ends next to the bases of the two piers in the same pass.
export function fittedCollisions(rows){
  const result=railBounds();
  const {x:tx,y:ty}=porchTree;
  result.push({name:'Baum vor der Vorhalle',min:[tx-.13,ty-.13,0],max:[tx+.13,ty+.13,2.55]});
  for(const row of rows){
    if(['Chorschranke mit Durchgang','Altarmensa','Orgelgehäuse','Taufsteinfuß','Trinitätsaltarsockel','Kanzelstütze','Kanzelkorb'].includes(row.name))continue;
    let {name,min,max}=row;
    if(['Sitzbank','Banklehne','Bankwange'].includes(name)){
      const x=(min[0]+max[0])/2;
      if(inPew(x,max[2],-(min[1]+max[1])/2))continue;
      const shift=v=>Math.abs(v)<.5?v+Math.sign(v)*endShift(x):v;
      min=[min[0],shift(min[1]),min[2]];max=[max[0],shift(max[1]),max[2]];
    }
    if(name==='Südportal'&&Math.abs(max[2]-6.6)<.01)max=[max[0],max[1],7.54];
    result.push({name,min,max});
  }
  result.push(...instrumentBounds(),...altarBounds(),...sideBounds,
    {name:'Kanzel · Aufgang',min:[6.73,-3.96,0],max:[7.575,-2.46,2.79]},
    {name:'Kanzel · Korb',min:[5.84,-5.52,.88],max:[7.575,-3.68,2.80]},
    {name:'Kanzel · Lesepult',min:[5.62,-4.58,2.8],max:[6.72,-3.72,3.24]},
    {name:'Kanzel · Schalldeckel',min:[5.75,-5.60,4.14],max:[7.575,-3.60,5.36]},
    {name:'Trinitätsaltar · Mensa',min:[-.18,-.84,0],max:[1.21,.84,.99]},
    {name:'Trinitätsaltar · Aufbau',min:[.51,-.78,.99],max:[1.21,.78,1.59]},
    {name:'Trinitätsaltar · Schrein',min:[.47,-.59,1.59],max:[1.20,.59,4.23]});
  return result;
}

function clearOriginal(model){
  const materials={};
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.material.name;
    if(o.userData.category==='architecture'){
      if(name.includes('Kalkputz · CC0')){
        materials.wall=o.material;
        edit(o,({x,y,z})=>{
          if(z<11.55||z>12.45||Math.abs(x+1)>3.01)return false;
          // Exclude the moulded cap, the lateral buttresses and both roofs.
          if(Math.abs(Math.abs(z-12)-.325)<.002 && (Math.abs(y-6.6)<.002||Math.abs(y-7.8)<.002))return false;
          if(y>14.3&&Math.abs(z-12)>.33)return false;
          if(y>7.79&&y<14.39)return true;
          return Math.abs(x+1)<1.41&&y>6.36&&y<7.79&&Math.abs(z-12)>.136;
        },p=>{
          if(Math.abs(Math.abs(p.z-12)-.325)<.002&&Math.abs(p.x+1)<3.01&&
             (Math.abs(p.y-6.6)<.002||Math.abs(p.y-7.8)<.002)){
            p.y=4.42;return true;
          }
        });
      }else if(name.includes('Eichenlamellen'))o.visible=false;
      else if(name==='Dunkles Eichenholz')edit(o,p=>p.z>11.86&&p.y>6.59);
      else if(name.includes('Vertiefungen'))edit(o,p=>p.z>12.22);
      else if(name.startsWith('Rote Dachziegel'))edit(o,null,p=>{
        // Project the stepped copings beyond the new limewashed wall.
        if(Math.abs(Math.abs(p.z-12)-.31)<.002&&p.y>8.91&&p.y<13.51){
          p.z=12+Math.sign(p.z-12)*.405;return true;
        }
      });
    }
    if(o.userData.category!=='interior')return;
    if(name==='Dunkles Eichenholz'||name.startsWith('Bankfassung')){
      edit(o,p=>Math.abs(p.x-10)<.079&&Math.abs(p.z)<2.16&&p.y<1.42);
    }
    // Remove only the original high altar and its four brass rails from
    // the material batches. The altar cloth had its own mesh.
    if(name.startsWith('Hochaltar')||name==='Altartuch'){o.visible=false;return;}
    if(name==='Dunkles Eichenholz'||name==='Messing'||name.startsWith('Kalkputz')){
      edit(o,p=>p.x>13.72&&p.x<15.24&&Math.abs(p.z)<2.51&&p.y<4.2);
    }
    // Keep the hanging light and its chain together above the aisle,
    // clear of the tall pipe front. The top still enters the vault.
    if(['Messing','Schmiedeeisen','Kerzenflamme','Kerzenwachs'].includes(name)){
      edit(o,null,p=>{
        // Raise the choir chandelier just enough to clear the whole triptych.
        if(Math.abs(p.x-12)<.94&&Math.abs(p.z)<.94&&p.y>3.01&&p.y<6.9){
          p.y+=.39;return true;
        }
        if(Math.abs(p.x+6)<.93&&Math.abs(p.z+3)<.93&&p.y>3.46){
          p.x+=1.75;
          if(p.y<6.95)p.y+=.56;
          return true;
        }
      });
    }
    if(name.startsWith('Trinitätsaltar')){
      materials.icon=o.material;o.visible=false;
    }else if(name.startsWith('Roter Ziegelboden'))o.visible=false;
    else if(name==='Naturstein'){
      edit(o,p=>p.x< -7.14&&p.x> -8.46&&Math.abs(p.z+3)<.66&&p.y<1.33);
    }else if(name==='Messing'||name==='Dunkles Eichenholz'||name.startsWith('Bank')){
      edit(o,p=>(p.x>1.88&&p.x<2.15&&p.y>1.16&&p.y<4.64&&p.z>-.06&&p.z<1.56)
        ||inPew(p.x,p.y,p.z)
        ||(name.startsWith('Bankfassung')&&p.x< -8.84&&p.z< -1.08&&p.z> -4.92&&p.y<3.86)
        ||(name==='Messing'&&p.z< -1.21&&p.z> -4.79&&(
          (p.x< -8.74&&p.x> -8.86&&p.y>1.99&&p.y<4.42)||
          (Math.abs(p.x+7.8)<.53&&Math.abs(p.z+3)<.53&&Math.abs(p.y-1.28)<.02)))
        ||(p.x>5.54&&p.x<7.86&&p.z>3.74&&p.z<6.06&&(
          (name.startsWith('Bankfassung')&&p.y>1.3&&p.y<4.42)||
          (name==='Dunkles Eichenholz'&&p.y<1.61)||
          (name==='Messing'&&p.y>2.51&&p.y<2.67))),p=>{
          // The two aisle panels of each pair were on the inner faces
          // of the 10 cm cheeks. Place them 7 mm beyond the aisle faces.
          if(name.startsWith('Bankmalerei')&&Math.abs(Math.abs(p.z)-3)<.70){
            p.z+=.114*Math.sign(Math.sign(p.z)*3-p.z);return true;
          }
          if(p.y<1.14&&Math.abs(p.z)<.5&&endShift(p.x)){
            p.z+=Math.sign(p.z)*endShift(p.x);return true;
          }
        });
    }
  });
  return materials;
}

function part(parent,name,geometry,material){
  const o=new T.Mesh(geometry,material);o.name=name;o.castShadow=o.receiveShadow=true;
  parent.add(o);return o;
}
const material=(color,kind='',metalness=0,roughness=.86)=>
  finish(new T.MeshStandardMaterial({color,roughness,metalness}),kind);

function bellGable(group,batch,wall){
  const g=new T.Group();g.name='Glockengiebel';g.position.x=-1;group.add(g);
  const wood=material('#ac7540','timber'),edge=material('#81512e','timber');
  const shadow=material('#492e1e','timber'),sill=material('#777775','rock');
  const box=(m,x,y,z,...dimensions)=>batch.add('Schallöffnung und Gesims','box',m,x-1,y,z,...dimensions);
  const plaster=wall||material('#ede7db','lime');
  // The sill and tip are at 52% and 72% of the height up to the metal cap.
  // Punched recesses continue across the stepped courses and the upper crown.
  const half=[[3,4.42]];
  for(let i=0;i<5;i++){
    const top=7.8+1.12*(i+1);
    half.push([3-.52*i,top],[3-.52*(i+1),top]);
  }
  half.push([.40,14.38]);
  const face=[...half,...half.map(([x,y])=>[-x,y]).reverse()];
  const hole=arch(0,.68,7.54,10.45),panel=arch(0,1.18,6.86,11.38);
  const niches=[panel,arch(0,.27,12.08,14.02,.27)];
  for(let s of [-1,1]){
    for(const [x,r,base,top] of [[.64,.15,12.1,12.98],[1.16,.155,11,11.96],
       [1.62,.17,6.88,10.88],[2.12,.16,6.88,9.73],[2.794,.113,6.88,7.46]]){
      niches.push(arch(s*x,r,base,top,r));
    }
  }
  for(let i=-2;i<=2;i++)niches.push(arch(i*.58,.174,5.08,6.02,.21));
  const masonry=[solid(face,[hole],11.675,12.218),solid(face,niches,12.218,12.325)];
  // Nested jambs, with an independent hood mould terminating at the spring.
  for(const [r,front] of [[.74,12.242],[.81,12.269],[.88,12.291]]){
    masonry.push(ring(arch(0,r,7.41,10.45+1.3*(r-.68)),arch(0,r-.044,7.41,10.45+1.3*(r-.724)),12.21,front));
  }
  masonry.push(ring(arch(0,1.103,9.35,11.0),arch(0,1.018,9.35,10.89),12.214,12.376));
  for(const s of [-1,1])box(plaster,s*1.057,9.343,12.30,.16,.085,.20);
  const body=mergeGeometries(masonry);
  // Match the projected UVs on the adjoining Blender wall, including the
  // glTF V direction, and project returns on a perpendicular plane.
  const {position,normal,uv}=body.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)-7,y=position.getY(i),z=-position.getZ(i);
    uv.setXY(i,(Math.abs(normal.getX(i))>.7?z:x)*.5,1-(Math.abs(normal.getY(i))>.7?z:y)*.5);
  }
  part(g,'Verputzter Stufengiebel mit Blendnischen',body,plaster);
  box(sill,0,7.46,12.17,1.8,.14,.56,0,.144);
  box(sill,0,7.398,12.431,1.83,.07,.07);
  part(g,'Rücklage der Schallöffnung',solid(arch(0,.68,7.54,10.45),[],11.868,11.937),shadow);
  const crown=10.356;
  const tracery=[ring(arch(0,.664,7.54,10.43),arch(0,.606,7.54,crown),11.928,12.062)];
  // Carry the paired heads up by two courses, keeping the louvre pitch.
  const pitch=.098,rows=22,head=7.575+(rows-1)*pitch+.086;
  const eyes=[],slats=[];
  for(const s of [-1,1]){
    const x=s*.302;
    const aperture=arch(x,.256,7.57,head,.375);eyes.push(aperture);
    tracery.push(ring(arch(x,.30,7.55,head+.077,.45),aperture,11.93,12.08));
    // Each slat terminates in the actual arch, including its curved ends.
    // A small rake towards the outside sheds water and catches the light.
    const a=(.375**2-.256**2)/(2*.256);
    for(let i=0;i<rows;i++){
      const lo=7.575+i*pitch,hi=lo+.081;
      const left=[],right=[];
      for(let j=0;j<=4;j++){
        const y=lo+(hi-lo)*j/4,v=Math.max(0,y-(head-.375));
        const w=Math.sqrt((a+.256)**2-v*v)-a+.009;
        left.push([x-w,y]);right.push([x+w,y]);
      }
      const slat=solid([...left,...right.reverse()],[],11.964,12.037);
      const p=slat.attributes.position;
      for(let j=0;j<p.count;j++)p.setZ(j,p.getZ(j)-.32*(p.getY(j)-lo-.046));
      slat.computeVertexNormals();slats.push(slat);
    }
  }
  // The upper return of each louvre is sheltered by the one above it.
  // Bake that local shade into the slat material even in diffuse light.
  const slatMaterial=finish(new T.MeshStandardMaterial({color:'#a76a37',roughness:.82}),'louvre',true,{},`
    float h=(vSite.y-7.575)/${pitch};
    float detail=1.-smoothstep(.26,.65,fwidth(h));
    float edgeLight=1.13-.70*smoothstep(.04,.82,fract(h));
    float fibre=texture2D(uGrain,vec2(vSite.x*.35,vSite.y*1.6)).g;
    diffuseColor.rgb*=mix(.72,edgeLight,detail)*(.87+.26*fibre);
  `);
  part(g,'Eichenlamellen',mergeGeometries(slats),slatMaterial);
  // Seat the roundel 12 mm into the crown and into both curved shoulders.
  // The overlapping depths keep the joints closed even in oblique views.
  const radius=.354,eyeY=crown+.012-radius;
  const eye=circle(0,eyeY,radius-.066);
  tracery.push(solid(circle(0,eyeY,radius),[eye],11.94,12.086));
  part(g,'Rundornament und Doppellanzette',mergeGeometries(tracery),wood);
  part(g,'Holzfüllung im Spitzbogen',solid(arch(0,.62,7.55,10.376),eyes,11.925,11.971),edge);
  const postTop=head-.103;
  box(edge,0,(7.54+postTop)/2,12.048,.07,postTop-7.54,.096);
  box(wood,0,7.578,12.008,1.31,.082,.135);
  box(wood,0,head-.082,12.057,.115,.132,.087);
}

// West-facing Trinity shrine in front of the polygonal pier at x=2.
// All components, including the cornice, end west of the capital (x=1.30).
function trinity(group,batch,icon,portrait){
  const oak=material('#5f4337','timber'), red=material('#95584a','timber');
  const brass=material('#ae8548','',.52,.47),wax=material('#fff3cd');
  const brick=material('#dfb693','rock'),mortar=material('#baa996','rock'),slab=material('#cbbba2','rock');
  const add=(shape,m,...args)=>batch.add('Trinitätsaltar',shape,m,...args);
  const box=(m,...args)=>add('box',m,...args);
  const turned=(m,x,y,z,r,h)=>add('rod',m,x,y,z,r*2,h,r*2);
  // Running bond with staggered partial bricks at each edge, and mortar in
  // the joints. The lower table projects forward beyond the high plinth.
  const shades=[0xe2d6c9,0xffefd9,0xe9d2be,0xfffbf4,0xe3c4b8,0xf8ece7];
  function courses(left,right,r,base,n){
    const height=.102;
    box(mortar,(left+right)/2,base+n*height/2,0,right-left-.018,height*n,2*r-.018);
    for(let i=0;i<n;i++){
      const y=base+(i+.5)*height;
      const run=(a,b,f)=>{
        for(let l=a-(i%2)*.14,j=0;l<b-.01;l+=.28,j++){
          const start=Math.max(a,l),end=Math.min(b,l+.28);
          if(end-start>.015)f((start+end)/2,end-start-.009,shades[(i*7+j*5)%shades.length]);
        }
      };
      for(let s of [-1,1]){
        run(-r,r,(z,w,t)=>box(brick,s<0?left+.057:right-.057,y,z,.114,height-.009,w,0,0,0,t));
        run(left+.114,right-.114,(x,w,t)=>box(brick,x,y,s*(r-.057),w,height-.009,.114,0,0,0,t));
      }
    }
  }
  courses(-.14,1.19,.794,0,9);
  box(slab,.515,.954,0,1.39,.072,1.68);
  courses(.54,1.19,.757,.99,5);
  box(slab,.87,1.539,0,.70,.078,1.56);
  box(oak,.875,1.614,0,.63,.074,1.14);
  box(red,.872,1.731,0,.51,.168,1.004);
  box(oak,.852,1.829,0,.62,.045,1.143);
  box(red,.88,1.975,0,.5,.267,1.024);
  box(oak,.848,2.127,0,.628,.055,1.129);
  box(brass,.55,2.134,0,.044,.014,1.126);
  box(oak,1.104,2.991,0,.116,1.68,.928);
  // Use only the photographed carved panels. The former rectangular crop
  // included a strip of church wall, vault and an unrelated pier on the left.
  // Map each tier independently to compensate for the oblique source view.
  if(icon){
    icon.color.setRGB(1.78,1.72,1.62);
    const triangles=[],uv=[];
    function panel(x,bottom,top,w,lower,upper){
      const ps=[[x,bottom,-w/2],[x,bottom,w/2],[x,top,w/2],[x,top,-w/2]];
      const coords=[lower[0],lower[1],upper[1],upper[0]];
      for(const i of [0,1,2,0,2,3]){
        triangles.push(...ps[i]);uv.push(coords[i][0]/200,coords[i][1]/455);
      }
    }
    panel(.614,1.653,1.808,.956,[[89,448],[185,450]],[[89,427],[185,427]]);
    if(!portrait)panel(.627,1.852,2.101,.996,[[89,418],[185,419]],[[89,390],[185,390]]);
    if(!portrait){
      panel(1.043,2.154,3.281,.915,[[67,381],[171,382]],[[67,238],[168,234]]);
      panel(1.043,3.281,3.81,.915,[[91,232],[178,235]],[[92,164],[179,169]]);
    }
    panel(.507,3.843,3.977,1.065,[[83,150],[193,161]],[[82,131],[194,140]]);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(triangles,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    part(group,'Trinitätsaltar · Bildfelder',geo,icon);
  }
  if(portrait)gracePanel(group,portrait);
  for(const s of [-1,1]){
    box(red,1.055,2.986,.462*s,.135,1.684,.057);
    box(brass,.98,2.986,.449*s,.024,1.674,.016);
    // Slender polychrome uprights with gilded bases and stepped capitals.
    turned(oak,.606,2.924,s*.503,.019,1.59);
    turned(red,.582,2.882,s*.503,.011,1.463);
    for(const z of [.479,.526])turned(brass,.592,2.882,s*z,.0045,1.459);
    for(const [h,r] of [[2.165,.041],[2.189,.032],[3.469,.024],[3.496,.035],[3.519,.045]]){
      turned(h===3.496?red:brass,.602,h,s*.503,r,.022);
    }
    for(const y of [1.804,1.851,2.106,3.83,3.978])box(brass,y<3?.574:.506,y,s*.268,y<3?.09:.022,.009,.537);
    for(const y of [2.216,3.314,3.568])turned(brass,.606,y,s*.503,.024,.048);
    box(oak,.858,3.713,s*.485,.536,.209,.048);
    // Two taper candles in turned brass sockets on the projecting mensa.
    for(const [y,r,h] of [[1.008,.082,.036],[1.042,.05,.038],[1.125,.022,.156],[1.203,.05,.024],[1.234,.034,.045]])
      turned(brass,.161,y,s*.594,r,h);
    turned(wax,.161,1.405,s*.594,.021,.314);
    turned(oak,.161,1.568,s*.594,.004,.014);
    markWick(group,'Trinitätsaltar',.161,1.568,s*.594);
  }
  // An open arch and projecting canopy give the shrine depth from both aisles.
  const canopy=(r,h)=>Array.from({length:41},(_,i)=>{
    const a=i*Math.PI/40;
    return [-r*Math.cos(a),3.482+h*Math.sin(a)];
  });
  const outer=canopy(.52,.355),inner=canopy(.455,.284);
  const border=ring(outer,inner,0,.085);
  border.rotateY(-Math.PI/2).translate(.622,0,0);
  part(group,'Trinitätsaltar · Bogen des Baldachins',border,red);
  const beading=ring(canopy(.473,.304),inner,0,.014);
  beading.rotateY(-Math.PI/2).translate(.542,0,0);
  part(group,'Trinitätsaltar · vergoldeter Innenbogen',beading,brass);
  box(oak,.86,3.811,0,.657,.065,1.11);
  box(red,.835,3.91,0,.65,.141,1.095);
  box(brass,.83,3.988,0,.677,.022,1.132);
  box(oak,.83,4.018,0,.712,.051,1.168);
  for(let i=-3;i<=3;i++){
    const z=i*.162;
    box(red,.548,4.114,z,.037,.157,.028);
    box(brass,.548,4.135,z,.036,.027,.104);
    for(const s of [-1,1])add('ball',brass,.548,4.139,z+s*.05,.039,.043,.039);
    add('ball',brass,.548,4.196,z,.044,.052,.044);
  }
}

export function fitChurch(model,group,batch,photos=[]){
  const {wall,icon}=clearOriginal(model);
  westGable(group,batch,wall);
  bellGable(group,batch,wall);
  trinity(group,batch,icon,photos[3]);
  buildTriptych(group,batch,photos[2]);
}
