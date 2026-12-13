import * as T from 'three';
import {finish,seeded} from './surfaces.js';
import {adventWreath,seasonalShapes} from './advent.js';
import {festival} from './church-year.js';

const tau=2*Math.PI,cos=Math.cos,sin=Math.sin;
const green=['#153d29','#24573b','#426b3e','#66804a'];
const red='#ab1c2a',white='#fffae6',gold='#eab750',blue='#356cab';
const table=1.342,centre=14.32;
const sides=[-1,1];
const treeX=12.81,trees=[-1.10,1.10];

// Coordinates follow the communion rail, the two stone plinths and the
// existing mensa. All additions except the firs stand on existing furniture.
export function festiveGroup({ids,candles,label},kit){
  const has=id=>ids.has(id);
  const root=new T.Group();
  root.name='Festschmuck · '+label;
  const random=seeded(1912);
  const batches=new Map(),obj=new T.Object3D(),up=new T.Vector3(0,1,0);
  const shape={
    ball:()=>new T.SphereGeometry(1,10,7),leaf:()=>new T.OctahedronGeometry(1),
    rod:()=>new T.CylinderGeometry(1,1,1,has('advent')?24:14),twig:()=>new T.CylinderGeometry(.02,1,1,6),
    box:()=>new T.BoxGeometry(1,1,1),...seasonalShapes
  };
  function add(kind,color,x,y,z,w,h,d,rotation){
    if(kind==='leaf'&&kit)kind='Leaf';
    if(!batches.has(kind))batches.set(kind,[]);
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    if(rotation?.isQuaternion)obj.quaternion.copy(rotation);
    else obj.rotation.set(...(rotation||[0,0,0]));
    obj.updateMatrix();
    batches.get(kind).push([obj.matrix.clone(),new T.Color(color)]);
  }
  const ball=(color,x,y,z,r,h=r,d=r,rotation)=>add('ball',color,x,y,z,r,h,d,rotation);
  const rod=(color,x,y,z,r,h)=>add('rod',color,x,y,z,r,h,r);
  const box=(color,x,y,z,w,h,d,tilt=0)=>add('box',color,x,y,z,w,h,d,[tilt,0,0]);
  const flame=(x,y,z,r)=>add('light',new T.Color(4,1.96,.5),x,y,z,r,r*2.35,r);
  function stem(color,a,b,r,taper=false){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const h=v.length(),q=new T.Quaternion().setFromUnitVectors(up,v.normalize());
    add(taper?'twig':'rod',color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,q);
  }
  function candle(x,y,z,h,r,lit=true,wax=white){
    rod('#b59146',x,y+.012,z,r*1.35,.024);
    rod(wax,x,y+.022+h/2,z,r,h);
    rod('#362216',x,y+h+.031,z,.003,.021);
    if(lit)flame(x,y+h+.069,z,.017);
  }
  // Blossom faces the nave. Stagger the petals in depth for the side views.
  function flower(x,y,z,color,r){
    if(kit){
      const kind=has('easter')?'Lily':color===blue?'Cornflower':
        (has('pentecost')||has('olof')||has('christmas')||has('memorial'))?'Rose':'Daisy';
      const face=new T.Vector3(-1,.27+.44*Math.abs(sin(x*7+z*4)),.43*sin(z*31+y*5)).normalize();
      const rot=new T.Quaternion().setFromUnitVectors(up,face);
      rot.multiply(new T.Quaternion().setFromAxisAngle(up,z*19+x*7));
      add(kind,color,x,y,z,r,r,r,rot);
      return;
    }
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      ball(color,x+.1*r*sin(a),y+.54*r*cos(a),z+.54*r*sin(a),
        .18*r,.56*r,.30*r,[a,0,.24]);
    }
    ball('#e2a738',x-r*.16,y,z,r*.32);
  }
  function bouquet(x,y,z,colors){
    if(kit)add('Vase',0xffffff,x,y,z,1,1,1);
    else{
      rod('#a58145',x,y+.023,z,.116,.046);
      ball('#c8a05f',x,y+.12,z,.098,.12);
      rod(gold,x,y+.20,z,.079,.032);
    }
    for(let i=0;i<21;i++){
      const a=i*2.4,r=Math.sqrt(i/21)*.192;
      const xx=x+r*cos(a),zz=z+r*sin(a),yy=y+.52-r*.88+random()*.048;
      stem('#49652d',[x,y+.17,z],[xx,yy,zz],.004);
      add('leaf',green[i%4],xx,yy-.082,zz,.029,.105,.04,[sin(a),0,-cos(a)]);
      flower(xx,yy,zz,colors[i%colors.length],.042+.016*random());
    }
  }
  function wreath(x,y,z,r,thick,colors=[]){
    // A continuous fir core supports the sockets even at grazing angles.
    for(let i=0;i<48;i++){
      const a=i*tau/48,b=(i+1)*tau/48;
      stem(green[0],[x+r*cos(a),y,z+r*sin(a)],[x+r*cos(b),y,z+r*sin(b)],.71*thick);
    }
    for(let i=0;i<136;i++){
      const a=tau*i/136,t=r+thick*(random()-.5);
      const xx=x+t*cos(a),zz=z+t*sin(a);
      add('leaf',green[i%4],xx,y+random()*thick*.6,zz,thick*.6,thick*1.65,thick*.48,
        [Math.PI/2-a,.3*random(),Math.PI/2-.5*random()]);
      if(i%4===0){
        if(colors.length)flower(xx,y+thick*.68,zz,colors[(i/4)%colors.length],thick*.67);
        else ball(i%12?red:gold,xx,y+thick*.55,zz,thick*.26);
      }
    }
  }
  function ribbons(x,y,z,colors){
    if(kit){
      const scale=y>2?.76:.93;
      add('Ribbon',colors[z<0?0:1],x,y,z,scale,scale,scale,[0,x>0?0:z===9&&x>-.99?Math.PI:0,0]);
      ball(gold,x+(x<0&&x>-.99?.074:-.074)*scale,y,z,.014*scale);
      return;
    }
    for(const sign of sides){
      const a=sign*.29;
      box(colors[sign===1?1:0],x,y-.235,z+sin(a)*.24,.015,.50,.078,-a);
      ball(colors[sign===1?1:0],x-.024,y,z+sign*.075,.023,.045,.089,[a,0,0]);
    }
    ball(gold,x-.045,y,z,.032);
  }
  function garland(colors,bands,keepCentre=false){
    // Fasten the garland to the rail. Leave the cross and the red
    // Pentecost bows free on combinations with National Day.
    if(keepCentre){
      for(const sign of sides){
        for(let i=0;i<36;i++){
          const t=i/35,z=sign*(.48+.92*t),y=.91-.24*sin(t*Math.PI);
          ball(green[i%4],11.707,y,z,.063,.078);
          if(i%3===0)flower(11.636,y,z,colors[(i/3)%colors.length],.054);
        }
      }
      return;
    }
    for(let i=0;i<=156;i++){
      const z=3.24*(i/156-.5),y=.93-.295*Math.abs(sin(3*Math.PI*i/156));
      if(i%3===0)ball(green[i%4],11.697,y,z,.072,.062,.083);
      add('leaf',green[i%4],11.663,y+.034*random(),z,.064,.125,.060,[1.15+.75*random(),0,.5]);
      if(i%3===0)flower(11.591,y,z,colors[(i/3)%colors.length],.049+.022*random());
    }
    for(const z of [-1.57,-.54,.54,1.57])ribbons(11.566,.92,z,bands);
  }
  function frontal(color,emblem){
    // Woven hanging on the central front panel of the wooden rail.
    box(color,11.692,.595,0,.026,.655,.71);
    box(color,11.797,.959,0,.23,.041,.71);
    box(color,11.692,.93,0,.026,.075,.71);
    for(const sign of sides)box(gold,11.675,.595,sign*.314,.008,.648,.016);
    for(const y of [.301,.33,.873])box(gold,11.674,y,0,.01,.012,.645);
    for(let i=-14;i<=14;i++)rod(gold,11.69,.241,i*.022,.006,.062);
    if(emblem==='crown'){
      box(gold,11.66,.509,0,.028,.066,.394);
      for(const i of [-1,0,1]){
        const end=[11.66,i?.68:.746,i*.212];
        stem(gold,[11.66,.51,i*.127],end,.07,true);
        ball(gold,...end,.032);
      }
    }else{
      box(emblem,11.66,.588,0,.015,.406,.052);
      box(emblem,11.66,.654,0,.015,.052,.289);
    }
  }
  function fir(x,z){
    rod('#63422b',x,1.26,z,.045,2.52);
    rod(gold,x,2.685,z,.014,.37);
    rod('#79523a',x,.13,z,.19,.26);
    for(let tier=0;tier<13;tier++){
      const y=.43+tier*.173,r=.465-tier*.03,n=14-Math.floor(tier/2);
      for(let j=0;j<n;j++){
        const a=tau*j/n+tier*1.9,reach=r*(.84+.15*random());
        const tip=[x+reach*cos(a),y-.07+random()*.1,z+reach*sin(a)];
        if(kit){
          // A drooping spray runs from the trunk to the ornament, in metres.
          const v=new T.Vector3(tip[0]-x,tip[1]-y-.156,tip[2]-z),size=v.length();
          const q=new T.Quaternion().setFromEuler(new T.Euler(0,-a,Math.asin(v.y/size),'YXZ'));
          stem(green[j%3],[x,y+.156,z],tip,r*.19,true);
          add('Fir',j%3===0?0xdde8d1:0xffffff,x,y+.156,z,size,size,reach*1.14,q);
          if(j%2===0)flame(tip[0],tip[1]+.028,tip[2],.013);
          else if(tier%2===0)add('Bauble',j%3?red:gold,tip[0],tip[1]-.044,tip[2],.042,.042,.042);
          continue;
        }
        stem(green[j%3],[x,y+.255,z],tip,r*.302,true);
        for(let l=0;l<6;l++){
          const side=(l%2?1:-1)*.52,t=.19+.091*l;
          stem(green[(j+l)%3],[x+t*reach*cos(a),y+.23*(1-t),z+t*reach*sin(a)],
            [x+t*reach*cos(a)+.32*r*cos(a+side),y+.15*(1-t)-.078,z+t*reach*sin(a)+.32*r*sin(a+side)],
            .118*r,true);
        }
        if(j%2===0)flame(tip[0],tip[1]+.028,tip[2],.013);
        else if(tier%2===0)ball(j%3?red:gold,tip[0],tip[1]-.044,tip[2],.043);
      }
    }
    if(kit)add('Star',0xffffff,x,2.87,z,1,1,1);
    else for(let i=0;i<8;i++){
      const a=i*tau/8,r=i%2?.103:.178;
      stem(gold,[x,2.87,z],[x,2.87+r*cos(a),z+r*sin(a)],.048,true);
    }
    flame(x-.034,2.87,z,.021);
  }
  if(has('advent')){
    adventWreath({add,ball,rod,flame},centre,table,candles);
    if(!has('christmas'))for(const s of sides)ribbons(11.64,.935,s*1.55,[red,red]);
  }
  if(has('lucia')){
    // Separate the two feasts: the crown hangs from the middle porch
    // beam, well above the flight path. The altar is reserved for Advent.
    const x=-1,y=2.83,z=9;
    wreath(x,y,z,.486,.075);
    for(let i=0;i<7;i++){
      const a=i*tau/7+.16;
      candle(x+.486*cos(a),y+.53*.075,z+.486*sin(a),.223,.023);
    }
    for(let i=0;i<3;i++){
      const a=i*tau/3+.60;
      stem(red,[x+.486*cos(a),y,z+.486*sin(a)],[x,y+1,z],.014);
    }
    const beam=6.14;
    rod(gold,x,(beam+y+1)/2,z,.011,beam-y-1);
    ribbons(x-.486,y,z,[red,red]);
    ribbons(x+.486,y,z,[red,red]);
  }
  if(has('christmas')){
    for(const z of trees)fir(treeX,z);
    garland([red,white,red],[red,gold]);
    if(!has('advent'))for(const s of sides)bouquet(14.035,table,s*.514,[red,red,white]);
  }
  if(has('easter')){
    const x=14.19,z=-.49;
    candle(x,table,z,.81,.072);
    for(const y of [1.451,1.49,2.103])rod(gold,x,y,z,.074,.014);
    box(red,x-.074,1.82,z,.008,.27,.026);
    box(red,x-.074,1.88,z,.008,.025,.119);
    bouquet(14.14,table,.396,[white,white,'#ffde53']);
    frontal('#fdf4d7',gold);
  }
  if(has('pentecost')){
    for(const s of sides)bouquet(14.12,table,s*.42,['#df2e26','#991327','#ff5231']);
    frontal(red,gold);
    for(const s of sides)ribbons(11.64,.93,s*1.55,[gold,red]);
  }
  if(has('summer')||has('john')||has('sweden')){
    const colors=has('sweden')?[blue,'#ffdc3b']:[white,blue,'#ffce32',white,'#d7799e'];
    garland(colors,[blue,'#f8cb30'],has('easter')||has('pentecost'));
    if(!has('easter')&&!has('pentecost'))for(const s of sides)bouquet(14.12,table,s*.43,colors);
    if(has('john')){
      wreath(6.91,1.061,-2.27,.303,.047,[white,gold,blue]);
      ribbons(6.562,1.061,-2.27,[white,blue]);
    }
  }
  if(has('olof')){
    frontal(red,'crown');
    for(const s of sides)bouquet(14.12,table,s*.42,[red,white]);
  }
  if(has('harvest')){
    for(const s of sides){
      const z=s*.46;
      for(let j=0;j<28;j++){
        const a=j*2.4,h=.46+.23*random(),dx=.17*cos(a),dz=.17*sin(a),c=j%2?gold:'#c28532';
        stem(c,[centre-dx*.55,table,z-dz*.55],[centre+dx,table+h,z+dz],.006);
        if(kit)add('Ear',c,centre+dx,table+h,z+dz,1,1,1,
          new T.Quaternion().setFromUnitVectors(up,new T.Vector3(dx*1.55,h,dz*1.55).normalize()));
        else ball(c,centre+dx,table+h,z+dz,.016,.076,.016,[dz,0,-dx]);
      }
      // Crossed stems span about 25 cm at the base. Bind them at
      // their intersection rather than leaving a band inside the bundle.
      rod(red,centre,table+.217,z,.071,.042);
      for(const side of sides)stem(red,[centre-.067,table+.217,z],[centre-.155,table+.041,z+side*.08],.013);
      for(let j=0;j<4;j++)add(kit?'Apple':'ball',j%3?'#ae2923':'#99b332',
        14.025,table+(kit ? .060 : .064),z+j*.142*s-.18*s,.068,.068,.068,[0,j*1.3,0]);
    }
  }
  if(has('memorial')){
    for(const s of sides){
      bouquet(14.13,table,s*.43,[white]);
      for(let j=0;j<8;j++){
        const z=s*(.11+.19*j);
        if(kit)add('Lamp',0xffffff,11.81,.973,z,1,1,1);
        else rod('#aa3b29',11.81,1.027,z,.056,.11);
        flame(11.81,1.114,z,.016);
      }
    }
  }
  for(const [kind,instances] of batches){
    const prototype=kit?.[kind];
    const geometry=prototype?prototype.geometry:shape[kind]();
    const vertexColors=!!geometry.attributes.color;
    const material=prototype?prototype.material:kind==='light'?new T.MeshBasicMaterial({vertexColors}):
      kind==='contact'?new T.MeshBasicMaterial({vertexColors,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}):
      kind==='halo'?new T.MeshBasicMaterial({vertexColors,transparent:true,blending:T.AdditiveBlending,
        depthWrite:false,side:T.DoubleSide,forceSinglePass:true}):
      new T.MeshStandardMaterial({vertexColors,roughness:kind==='cup'?.31:kind==='ball'?.43:.76,
        metalness:kind==='cup'?.68:0,side:vertexColors?T.DoubleSide:T.FrontSide});
    if(material.isMeshStandardMaterial)finish(material);
    const mesh=new T.InstancedMesh(geometry,material,instances.length);
    mesh.name=root.name+' · '+kind;
    mesh.userData.seasonPart=!!prototype;
    if(prototype&&(kind==='Fir'||kind==='Ear')){
      // Keep both trees and both sheaves complete at every distance.
      const fir=kind==='Fir';
      const coarse=fir?new T.ConeGeometry(.26,1,6).rotateZ(-Math.PI/2).translate(.5,0,0):
        new T.IcosahedronGeometry(1,0).scale(.018,.075,.018);
      const color=new T.Color(fir?'#315937':0xffffff);
      const colors=new T.Float32BufferAttribute(new Float32Array(coarse.attributes.position.count*3),3);
      for(let i=0;i<colors.count;i++)colors.setXYZ(i,color.r,color.g,color.b);
      coarse.setAttribute('color',colors);
      mesh.userData={seasonPart:true,full:geometry,coarse,limit:fir?12:9};
    }
    instances.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.castShadow=mesh.receiveShadow=kind!=='light'&&kind!=='halo'&&kind!=='contact';
    if(kind==='spray')mesh.castShadow=false; // the core provides a solid, stable shadow
    if(prototype&&['Fir','Ear','Leaf','Rose','Daisy','Cornflower','Lily'].includes(kind))mesh.castShadow=false;
    root.add(mesh);
  }
  return root;
}

export function seasonalDisplay(scene,kit){
  let lastDate,group,event,lights;
  function show(date){
    if(lastDate===date)return event.label;
    lastDate=date;
    const next=festival(date);
    if(event?.label===next.label)return event.label;
    if(group){
      scene.remove(group);
      for(const mesh of group.children){
        mesh.dispose();
        mesh.userData.coarse?.dispose();
        if(!mesh.userData.seasonPart){mesh.geometry.dispose();mesh.material.dispose();}
      }
    }
    event=next;
    group=event.label?festiveGroup(event,kit):null;
    lights=group?.children.find(m=>m.name.endsWith(' · light'));
    if(group)scene.add(group);
    return event.label;
  }
  show.detail=(position,overhead)=>{
    if(!group)return;
    group.visible=!overhead;
    if(overhead)return;
    const distance=Math.hypot(position.x-centre,position.y-1.54,position.z);
    for(const mesh of group.children){
      const geo=mesh.geometry,coarse=geo.userData.distantCount;
      if(mesh.userData.limit){
        if(distance>mesh.userData.limit+2)mesh.geometry=mesh.userData.coarse;
        else if(distance<mesh.userData.limit)mesh.geometry=mesh.userData.full;
      }
      if(coarse){
        if(distance>9)geo.setDrawRange(0,coarse);
        else if(distance<7.5)geo.setDrawRange(0,geo.index.count);
      }
    }
  };
  show.candles=()=>event?.candles||0;
  show.flames=()=>lights;
  show.advent=()=>event?.ids.has('advent');
  show.blocks=(x,z)=>event?.ids.has('christmas')&&trees.some(c=>Math.hypot(x-treeX,z-c)<.53);
  return show;
}
