import {markWick} from './taper-light.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finish} from './surfaces.js';

// The front faces east. The local +X axis runs to the viewer's right (north).
const face=-8.51, centre=-3;
const fontX=6.91, fontZ=-2.27;
export const organView={pos:[-1.24,1.66,-3.06],look:[face,2.67,centre]};
export const deskView={pos:[-6.62,1.66,-3.27],look:[face+.22,.95,centre]};
export const fontView={pos:[5.31,1.66,-.91],look:[fontX,.73,fontZ]};

// Bounds use the Blender coordinates of collisions.json, including the space
// beneath the curved returns. The low console projects beyond the case.
export function instrumentBounds(){
  const organ=(label,l,r,b,t,back,front)=>({name:'Orgel · '+label,
    min:[face+back,l-centre,b],max:[face+front,r-centre,t]});
  return [
    organ('Unterbau',-1,1,0,2.8,-.92,.1),
    organ('Prospekt',-1.82,1.82,1.82,6.12,-.92,.1),
    organ('Spieltisch',-.87,.87,0,1.62,.1,.48),
    organ('Pedal und Bank',-.77,.77,0,.68,.48,1.11),
    organ('Trompeten',-.82,.82,2.75,3.04,.1,.88),
    {name:'Taufstein',min:[fontX-.36,-fontZ-.36,0],max:[fontX+.36,-fontZ+.36,1.06]},
    {name:'Leuchter am Taufstein',min:[fontX-.14,-fontZ+.59,0],max:[fontX+.14,-fontZ+.87,1.64]}
  ];
}

// Clear the two rearmost pairs of pews in the north aisle only. This is
// shared by the GLB filter, the extra trim and the navigation geometry.
export const organBay=(x,z)=>x< -6.68&&x> -9.14&&z<-.15;

const material=(color,kind='',roughness=.76,metalness=0)=>
  finish(new T.MeshStandardMaterial({color,roughness,metalness}),kind);
function mount(group,name,geometry,m){
  const mesh=new T.Mesh(geometry,m);
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  return mesh;
}
function turned(profile,n=32){
  return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n);
}
function board(points,back,front){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(shape,{depth:front-back,bevelEnabled:false}).translate(0,0,back);
}
function assemble(group,name,pieces,m){
  mount(group,name,mergeGeometries(pieces),m);
  for(const g of pieces)g.dispose();
}

export function buildOrgan(parent,Batch){
  const group=new T.Group();group.name='Mårtensson-Orgel';
  group.rotation.y=Math.PI/2;group.position.set(face,0,centre);parent.add(group);
  const batch=new Batch(group);
  const timber=material('#ffffff','timber',.58);
  const bright=material('#ffffff','',.37,.17);
  const brass=material('#c89c56','',.32,.62);
  const tin=material('#dfdfdf','organMetal',.235,.71);
  const darkTin=material('#403933','',.44,.58);
  const maple=0xc79561,light=0xe0b47c,walnut=0x5b3421,edge=0x43281f,black=0x211920;
  const block=(color,x,y,z,w,h,d,yaw=0,tilt=0,m=timber)=>
    batch.add('Orgel · Rahmen und Spieltisch','box',m,x,y,z,w,h,d,yaw,tilt,0,color);
  const rod=(m,x,y,z,r,len,tilt=0,color=0xffffff)=>
    batch.add('Orgel · Beschläge','rod',m,x,y,z,2*r,len,2*r,0,tilt,0,color);

  // The straight trunk carries two hollow curved shoulders and the tall
  // middle case. A dark inner lining stays visible between the pipe feet.
  block(walnut,0,.066,-.365,1.99,.132,1.085);
  block(maple,0,.838,-.437,1.91,1.43,.956);
  block(edge,0,1.56,-.39,1.98,.077,1.044);
  block(walnut,0,2.17,-.55,1.85,1.19,.73);
  block(black,0,4.41,-.70,1.53,3.29,.43);
  for(const x of [-.805,.805]){
    block(maple,x,3.83,-.427,.076,4.48,.974);
    block(light,x,3.83,.07,.075,4.49,.029);
  }
  block(walnut,0,6.049,-.422,1.688,.094,1.046);
  block(light,0,6.098,-.422,1.717,.025,1.073);
  for(const h of [2.713,2.788,3.037]){
    block(h===2.788?maple:edge,0,h,-.396,1.72,.068,1.094);
  }
  const returns=[],curves=[],shades=[];
  const sides=[-1,1];
  for(const s of sides){
    const profile=[],cap=[],rim=[];
    for(let i=0;i<=36;i++){
      const a=i/36*Math.PI/2;
      profile.push([s*(.954+.831*(1-Math.cos(a))),1.70+.732*Math.sin(a)]);
      const u=i/36,x=s*(.832+.953*u),y=4.625+.93*(1-Math.sqrt(1-.952*u*u));
      cap.push([x,y]);rim.push([x,y+.078]);
    }
    const under=profile.map(([x,y])=>[x-s*.057,y+.066]);
    returns.push(board([...profile,[s*1.785,2.72],[s*.954,2.72]],-.906,-.102));
    curves.push(board([...profile,...under.reverse()],-.917,-.035));
    shades.push(board([[s*.832,2.7],...cap,[s*1.785,2.7]],-.9,-.455));
    curves.push(board([...cap,...rim.reverse()],-.918,-.028));
    block(light,s*1.785,3.885,-.478,.055,2.927,.905);
    block(maple,s*.906,2.135,-.437,.151,1.171,.811);
    block(walnut,s*1.3,2.729,-.465,1.013,.051,.886);
    // Graduated red wooden bass pipes. Individual toe boards, square lips
    // and a recessed slot under each lip catch the light from the side.
    for(let i=0;i<5;i++){
      const x=s*(.934+i*.182),h=1.654+.455*(i/4)**2;
      const paint=[0x9c4635,0xab513b,0xb45640,0xb75c47,0xad4f38][i];
      block(paint,x,2.96+h/2,-.298,.173,h,.37);
      block(0x532723,x,2.961,-.1,.153,.025,.03);
      block(paint,x,2.899,-.287,.172,.095,.361);
      block(0x723429,x,2.989,-.106,.147,.027,.028,0,-.32);
      rod(darkTin,x,2.802,-.245,.031,.107);
      block(0x975e36,x,2.607,-.091,.012,.188,.024);
    }
  }
  assemble(group,'Orgel · geschwungene Wangen',returns,material('#b78350','timber'));
  assemble(group,'Orgel · gebogene Gesimse',curves,material('#3f2824','timber'));
  assemble(group,'Orgel · seitliche Resonanzkästen',shades,material('#452322','timber'));

  // Pipe bodies, tapered feet and rolled open ends are actual turned
  // surfaces. Each flattened speaking lip sits just outside the cylinder.
  const metal=[],bells=[];
  function pipe(x,z,bottom,length,r,foot,scale=1){
    const y=bottom+foot;
    const profile=[[r*.2,0],[r*.24,.016*scale],[r*.98,foot-.012*scale],[r,foot],
      [r,length-.008*scale],[r*1.035,length-.004*scale],[r*1.035,length],
      [r*.91,length],[r*.91,length-.085*scale]];
    metal.push(turned(profile,scale===1?32:16).translate(x,bottom,z));
    const h=r*.68;
    block(0x201e1c,x,y+h*.54,z+r,.99*r,h,.103*r,0,0,bright);
    block(0xd1cdc2,x,y+h*1.59,z+r*.975,1.09*r,1.2*h,.1*r,0,-.18,bright);
    block(0xeaded1,x,y,z+r,1.14*r,.104*r,.125*r,0,0,bright);
  }
  for(let i=-6;i<=6;i++){
    const t=Math.abs(i)/6;
    pipe(i*.115,-.027-.062*t*t,3.071,2.052+.827*t**1.26,.046+.009*t,.565+.102*t*t);
  }
  // The lower division is set well back between partly folded shutters.
  block(0x281a17,0,2.133,-.182,1.435,1.046,.043);
  block(edge,0,1.615,-.052,1.49,.056,.321);
  for(let i=0;i<19;i++)pipe((i-9)*.061,-.099,1.642,.958-.685*i/18,.025,.151,.42);
  assemble(group,'Orgel · offene Metallpfeifen',metal,tin);
  for(const s of sides)for(let i=0;i<3;i++){
    const x=s*(.603+i*.071);
    block(i%2?maple:light,x,2.145,.112,.046,1.077,.244,s*(i%2?.13:-.13));
  }
  // Projecting horizontal pipes have flared, open bells and dark bores.
  for(let i=-11;i<=11;i++){
    const t=Math.abs(i)/11,h=.426+.427*t*t,r=.021+t*.009;
    const profile=[[.012,0],[.014,h*.7],[r*.74,h*.88],[r*.94,h-.028],[r,h-.008],
      [r*1.072,h-.005],[r*1.072,h],[r*.93,h],[r*.76,h-.035]];
    bells.push(turned(profile,20).rotateX(Math.PI/2).translate(i*.067,2.914,.005));
    rod(darkTin,i*.067,2.914,h-.029,r*.82,.006,Math.PI/2);
  }
  assemble(group,'Orgel · waagerechte Pfeifen',bells,tin);
  block(walnut,0,2.886,.31,1.576,.027,.032);
  for(const s of sides)block(edge,s*.752,2.863,.201,.032,.066,.266);

  // Recessed desk, projecting cheeks, two manuals, stops, pedals and bench.
  block(0x663c27,0,1.088,.058,1.8,.891,.049);
  block(0xb28050,0,1.274,.087,1.109,.472,.029);
  block(walnut,0,1.08,.133,1.089,.041,.117);
  block(light,0,1.101,.188,1.109,.02,.026);
  for(const s of sides){
    block(maple,s*.749,1.17,.142,.333,.699,.19);
    block(light,s*.922,.832,.126,.05,1.398,.187);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=s*(.642+i*.102),y=1.037+j*.125;
      rod(brass,x,y,.245,.031,.027,Math.PI/2);
      rod(darkTin,x,y,.28,.018,.058,Math.PI/2);
      rod(bright,x,y,.313,.025,.032,Math.PI/2,0xe7dabe);
    }
    block(walnut,s*.57,.875,.289,.055,.18,.364);
    block(maple,s*.696,.344,.808,.065,.531,.302);
    block(walnut,s*.696,.052,.808,.083,.104,.398);
  }
  block(walnut,0,.769,.271,1.722,.062,.409);
  block(maple,0,.811,.27,1.713,.033,.405);
  const sharp=[0,1,3,4,5];
  for(let level=0;level<2;level++){
    const y=.841+level*.084,z=.377-level*.145;
    block(edge,0,y-.026,z,1.085,.044,.18);
    for(let i=0;i<33;i++){
      const x=(i-16)*.032;
      block(0xefe3c9,x,y,z,.0308,.023,.163,0,0,bright);
      if(i<32&&sharp.includes(i%7))block(0x201d1c,x+.016,y+.023,z-.032,.017,.024,.094,0,0,bright);
    }
  }
  block(walnut,0,.042,.484,1.34,.084,.834);
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.069;
    block(light,x,.103,.486,.048,.045,.797);
    if(i<17&&sharp.includes(i%7))block(edge,x+.0345,.153,.245,.038,.06,.265);
  }
  block(walnut,0,.321,.701,1.38,.096,.063);
  block(maple,0,.614,.808,1.508,.072,.336);
  block(0xa87241,0,.561,.808,1.409,.049,.289);
  batch.build();
}

export function buildFont(parent,Batch){
  const group=new T.Group();group.name='Taufe am Chorbogen';
  group.position.set(fontX,0,fontZ);parent.add(group);
  const stone=material('#88817d','rock',.91);
  // A continuous stone profile, including the hollow basin. Small
  // irregularities vary smoothly around the rim, including at the seam.
  const bowl=turned([[0,.006],[.266,.006],[.288,.018],[.296,.043],[.292,.102],
    [.28,.126],[.219,.17],[.19,.207],[.179,.241],[.179,.294],[.19,.313],[.19,.334],
    [.184,.344],[.204,.364],[.235,.48],[.275,.58],[.305,.614],[.326,.62],[.339,.651],
    [.343,.922],[.337,1.006],[.325,1.024],[.288,1.029],[.264,1.024],[.253,1.006],
    [.249,.938],[.236,.866],[.205,.811],[.156,.778],[.086,.764],[0,.762]],96);
  const p=bowl.attributes.position,tones=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(x,z);
    const variation=1+.009*Math.sin(7*a+.5*y)+.005*Math.sin(15*a-3*y)+.006*Math.cos(23*a+5*y);
    const wear=.003*Math.sin(9*a)+.0015*Math.cos(27*a);
    p.setXYZ(i,x*variation,y+wear*T.MathUtils.smoothstep(y,.1,.95),z*variation);
    const shade=.48+.52*T.MathUtils.smoothstep(Math.hypot(x,z),.14,.28);
    const tint=y>.748?shade:y<.34?.77:.95;
    tones.push(tint,tint,tint);
  }
  bowl.setAttribute('color',new T.Float32BufferAttribute(tones,3));stone.vertexColors=true;
  bowl.computeVertexNormals();
  mount(group,'Taufstein · ausgehöhlte Kuppa',bowl,stone);
  const batch=new Batch(group),paving=material('#847c72','rock');
  for(const x of [-.235,.235])for(const z of [-.241,.241]){
    batch.add('Taufstein · Steinplatten','box',paving,x,-.01,z,.466,.033,.477,0,0,0,
      x*z>0?0xd4cac0:0xf5ebdf);
  }
  const brass=material('#af8649','',.31,.73);
  const stem=turned([[0,.007],[.135,.007],[.135,.034],[.122,.05],[.101,.058],[.057,.118],
    [.045,.151],[.05,.17],[.028,.208],[.022,.825],[.043,.853],[.047,.882],[.03,.916],
    [.028,.987],[.122,1.017],[.127,1.037],[.056,1.034],[.051,1.112],[0,1.115]],40);
  mount(group,'Taufleuchter',stem.translate(0,-.006,-.73),brass);
  batch.add('Taufkerze','rod',material('#ffefd4'),0,1.353,-.73,.074,.529,.074);
  batch.add('Docht','rod',material('#3f3022'),0,1.625,-.73,.006,.02,.006);
  markWick(parent,'Taufstein',fontX,1.625,fontZ-.73);
  batch.build();
}
