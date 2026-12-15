import {markWick} from './taper-light.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finish} from './surfaces.js';

// Local +u points right when viewed from the nave, +d out from the panel.
// The open side faces the stairs along the east wall. All heights are estimates.
export const pulpitView={pos:[1.82,1.66,3.31],look:[6.71,3.01,4.27]};
const X=6.76,Z=4.60,step=Math.PI/4,west=-2*step;
const point=(a,u,y,d)=>new T.Vector3(X+Math.cos(a)*u+Math.sin(a)*d,y,Z-Math.sin(a)*u+Math.cos(a)*d);
const paint=(color,metalness=0,roughness=.76)=>finish(new T.MeshStandardMaterial({color,roughness,metalness}),metalness>.45?'gilding':'');

export function buildPulpit(parent,batch,photos=[]){
  const bone=paint('#eee8e2'),sage=paint('#a1b6b8'),ash=paint('#b2a79d'),
    gold=paint('#c7aa72',.39,.33),ochre=paint('#966733',.32,.49),
    slate=paint('#474238'),ink=paint('#281f19'),blue=paint('#7a8a91');
  const chunks=new Map();
  function add(name,mat,geometry){
    if(!chunks.has(mat))chunks.set(mat,{name,parts:[]});
    chunks.get(mat).parts.push(geometry);
  }
  function block(mat,...p){batch.add('Kanzel · Holzprofile','box',mat,...p);}
  function trim(a,mat,u,y,d,w,h,b,tilt=0,roll=0){
    block(mat,...point(a,u,y,d),w,h,b,a,tilt,roll);
  }
  function bead(a,mat,u,y,d,w,h=w,b=w){
    batch.add('Kanzel · Perlstab','ball',mat,...point(a,u,y,d),w,h,b,a);
  }
  function course(mat,y,r,h){
    batch.add('Kanzel · Gesims','oct',mat,X,y,Z,2*r,h,2*r,step/2);
  }
  function curve(a,mat,r,path,closed=false){
    const c=new T.CatmullRomCurve3(path.map(q=>point(a,...q)),closed);
    add('Kanzel · Schnitzwerk',mat,new T.TubeGeometry(c,Math.max(10,3*path.length),r,6,closed));
  }
  function ellipse(a,mat,r,u,y,d,w,h){
    curve(a,mat,r,Array.from({length:12},(_,i)=>[u+w*Math.cos(i*Math.PI/6),y+h*Math.sin(i*Math.PI/6),d]),true);
  }
  function flower(a,u,y,d,r){
    for(let i=0;i<8;i++){
      const b=i*step;
      bead(a,gold,u+Math.cos(b)*r*.65,y+Math.sin(b)*r*.65,d,r*.68,r*.68,r*.51);
    }
    bead(a,ochre,u,y,d,r*1.35,r*1.35,r*.68);
    bead(a,gold,u,y,d+.012,r,r,r*.75);
  }

  // Leave the photos intact. Map the four corners of each carved field
  // separately so neither the wall nor adjacent pilasters enter the frame.
  const surfaces=photos.map(map=>map&&finish(new T.MeshStandardMaterial({
    map,vertexColors:true,roughness:.81,color:new T.Color(1.36,1.33,1.26)
  })));
  function relief(a,image,corners,u,y,d,w,h,depth=0,gain=1){
    const mat=surfaces[image];
    if(!mat)return;
    const g=new T.PlaneGeometry(w,h,24,40),{position:p,uv}=g.attributes;
    // Balance the dark niche on the oblique, shaded side of the source photo.
    g.setAttribute('color',new T.BufferAttribute(new Float32Array(p.count*3).fill(gain),3));
    for(let i=0;i<p.count;i++){
      const s=uv.getX(i),t=uv.getY(i);
      const mix=j=>(1-s)*corners[j]+s*corners[j+2];
      uv.setXY(i,(mix(4)*(1-t)+mix(0)*t)/960,1-(mix(5)*(1-t)+mix(1)*t)/(image?1283:1863));
      const bulge=depth*1.6*Math.sin(Math.PI*s)**4*Math.sin(Math.PI*t)**2;
      p.setXYZ(i,...point(a,u+p.getX(i),y+p.getY(i),d+bulge));
    }
    g.computeVertexNormals();add('Kanzel · Bildfelder',mat,g);
  }
  const saints=[
    [0,[439,1299,506,1294,449,1534,522,1530]],
    [0,[565,1289,670,1282,580,1528,690,1524]],
    [1,[308,448,469,434,303,833,467,831]],
    [1,[573,440,714,453,573,827,717,825]]
  ];

  // Seven treads, a landing and a continuous sloped, panelled balustrade.
  const start=2.53,run=1.38,rise=1.53;
  const slope=Math.atan2(rise,run),length=Math.hypot(run,rise);
  for(let i=0;i<7;i++){
    const y=rise*(i+1)/7,z=start+(i+.5)*run/7;
    block(ash,7.19,y-.132,z,.76,.223,run/7);
    block(slate,7.19,y-.022,z-.01,.76,.044,run/7+.025);
  }
  block(ash,7.16,1.435,4.04,.83,.19,.39);
  block(bone,6.826,.573,start,.122,1.146,.116);
  block(ash,6.826,1.16,start,.15,.058,.14);
  function rail(m,x,h,w,b){
    block(m,x,h+rise/2,start+run/2,w,b,length,0,-slope);
  }
  rail(ash,6.856,.54,.085,.73);
  for(const [h,m,b] of [[.033,blue,.12],[.15,bone,.061],[.213,gold,.021],
    [.922,gold,.022],[.986,blue,.055],[1.046,bone,.06],[1.112,ochre,.047],[1.16,bone,.045]])
    rail(m,6.812,h,.115,b);
  for(let i=0;i<=3;i++){
    const z=start+run*i/3,y=.565+rise*i/3;
    block(bone,6.795,y,z,.091,.76,.081);
    for(const s of [-1,1])block(gold,6.767,y+s*.046,z+s*.041,.053,.71,.014);
  }
  for(let i=1;i<32;i++)bead(west,gold,start-Z+i*run/32,1.075+i*rise/32,-.003,.033);

  // The pendent bowl is lathed about the vertical axis. Its ribs follow the
  // same profile so their feet converge at the pendant, well above the floor.
  const profile=[[.015,.807],[.15,.84],[.25,.875],[.44,.896],[.57,.934],[.68,1.004],[.753,1.11],[.791,1.245],[.801,1.363],[.79,1.397],[0,1.397]];
  add('Kanzel · Unterkorb',sage,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48).translate(X,0,Z));
  for(const [r,y,h,m] of [[.129,.789,.093,bone],[.155,.741,.03,gold],[.101,.696,.079,ash],[.12,.645,.035,gold],[.043,.591,.093,ochre]])
    course(m,y,r,h);
  bead(0,gold,0,.54,0,.187,.178,.187);
  for(let i=0;i<8;i++){
    const a=west+i*step;
    curve(a+step/2,bone,.023,profile.slice(1,-2).map(([d,y])=>[0,y,d]));
    if(i>2&&i<6)continue;
    bead(a,bone,0,1.308,.79,.433,.241,.058);
    ellipse(a,gold,.012,0,1.301,.826,.122,.061);
    bead(a,ochre,0,1.302,.825,.19,.08,.037);
    for(const s of [-1,1]){
      const path=[[.276,1.38,.766],[.195,1.396,.792],[.15,1.303,.808],[.207,1.25,.78],[.241,1.276,.761]];
      curve(a,gold,.014,path.map(([u,y,d])=>[s*u,y,d]));
      curve(a,bone,.024,[[s*.21,1.273,.768],[s*.14,1.186,.766],[s*.071,1.185,.79],[0,1.102,.749]]);
    }
    bead(a,bone,0,1.143,.778,.078,.147,.052);
    bead(a,gold,0,1.154,.804,.048);
  }

  // Keep the basket hollow above the landing, including a clear stair mouth.
  for(const [y,r,h,m] of [[1.398,.875,.044,bone],[1.431,.876,.023,gold],[1.515,.853,.15,ash]])
    course(m,y,r,h);
  block(slate,7.408,1.341,Z,.344,.363,.845);
  // A short return closes the gap between the last pilaster and the stair.
  block(ash,6.602,2.073,3.862,.437,1.078,.102);
  for(const [y,m] of [[1.63,bone],[2.515,gold],[2.567,blue],[2.656,bone],[2.71,gold],[2.755,bone]])
    block(m,6.596,y,3.826,.46,.045,.147);
  for(let i=-1;i<=4;i++){
    const a=west+i*step;
    trim(a,ash,0,2.073,.744,.633,1.078,.102);
    for(const [y,d,h,m] of [[1.619,.81,.029,bone],[1.647,.836,.019,gold],[1.675,.815,.038,bone],
      [2.478,.814,.037,slate],[2.508,.836,.024,gold],[2.541,.852,.047,blue],
      [2.6,.849,.076,ash],[2.651,.86,.021,bone],[2.685,.88,.05,ochre],
      [2.726,.889,.036,bone],[2.755,.904,.022,gold],[2.78,.922,.035,bone]])
      trim(a,m,0,y,(.677+d)/2,d*Math.tan(step/2)*2,h,d-.677);
    for(let n=-5;n<=5;n++)bead(a,gold,n*.058,2.682,.883,.041);
    if(i>2)continue;
    // Carved niches, stepped frame and inscribed lower frieze.
    trim(a,bone,0,2.075,.802,.455,.762,.025);
    trim(a,slate,0,2.075,.817,.402,.735,.012);
    const [image,uv]=saints[i+1];
    relief(a,image,uv,0,2.075,.824,.399,.734,.039,i===-1?1.64:1);
    for(const s of [-1,1]){
      trim(a,ochre,s*.224,2.075,.813,.05,.779,.059);
      trim(a,gold,s*.208,2.075,.843,.031,.759,.033);
      trim(a,gold,s*.245,2.075,.843,.011,.743,.029);
      trim(a,gold,0,2.075+s*.372,.841,.44,.03,.046);
      trim(a,bone,0,1.525+s*.063,.799,.416,.011,.021);
      trim(a,bone,s*.202,1.525,.799,.014,.132,.02);
    }
    curve(a,gold,.009,Array.from({length:15},(_,j)=>[.184*Math.cos(Math.PI*j/14),2.235+.183*Math.sin(Math.PI*j/14),.84]));
    if(i===1)relief(a,1,[304,909,458,915,305,984,457,989],0,1.525,.808,.391,.113);
    else if(i===0)relief(a,0,[582,1565,701,1564,590,1627,705,1619],0,1.525,.808,.391,.113);
    else trim(a,ash,0,1.525,.801,.373,.093,.017);
  }
  for(let i=-1;i<=3;i++){
    const a=west+(i-.5)*step;
    trim(a,bone,0,2.071,.868,.127,.80,.097);
    relief(a,1,[474,403,557,404,492,836,565,839],0,2.072,.918,.132,.765,.037);
    for(const [y,w,h,m] of [[1.689,.185,.04,gold],[1.723,.155,.032,bone],[2.436,.175,.032,ochre],[2.464,.196,.035,gold],[2.503,.201,.039,bone]])
      trim(a,m,0,y,.884,w,h,.121);
    for(const s of [-1,1])ellipse(a,gold,.009,s*.067,2.416,.954,.022,.021);
    trim(a,bone,0,1.529,.878,.155,.181,.116);
    flower(a,0,1.535,.942,.071);
    flower(a,0,2.685,.953,.044);
  }

  // Book rest, gilt edges, central spine and two brass candle sockets.
  const lectern=west-step/2;
  for(const side of [-1,1]){
    trim(lectern,ink,side*.124,2.885,.834,.051,.23,.069,.28);
    trim(lectern,ink,side*.158,3.019,.88,.317,.057,.408,-.37,side*-.063);
    trim(lectern,ash,side*.158,3.047,.875,.30,.046,.386,-.37,side*-.063);
    trim(lectern,ink,side*.158,3.077,.868,.314,.016,.403,-.37,side*-.063);
    trim(lectern,gold,side*.158,3.005,1.076,.013,.008,.078,-.37);
    trim(lectern,gold,side*.158,3.01,1.068,.057,.009,.012,-.37);
    const a=lectern+side*.54;
    for(const [y,r,h,m] of [[2.81,.052,.025,ochre],[2.855,.017,.089,gold],[2.898,.034,.046,gold],
      [3.066,.021,.301,bone],[3.22,.004,.014,ink]]){
      batch.add('Kanzel · Leuchter','rod',m,...point(a,0,y,.811),2*r,h,2*r);
    }
    bead(a,gold,0,2.858,.811,.054);
    markWick(parent,'Kanzel',...point(a,0,3.22,.811));
  }
  trim(lectern,ink,0,3.041,.876,.038,.065,.411,-.37);

  // Wall-hung sounding board. Model the recessed soffit as stepped coffers.
  for(const [y,r,h,m] of [[4.175,.296,.033,ochre],[4.201,.515,.04,ink],[4.227,.553,.022,gold],
    [4.25,.618,.035,ash],[4.283,.751,.035,slate],[4.314,.91,.041,ink],[4.354,1.011,.053,bone],
    [4.393,1.023,.024,gold],[4.454,.991,.105,ash],[4.521,1.015,.031,bone],
    [4.576,1.034,.082,slate],[4.63,1.065,.038,gold],[4.666,1.053,.037,bone]])
    course(m,y,r,h);
  for(let i=-2;i<=3;i++){
    const a=west+i*step;
    for(let j=-5;j<=5;j++)bead(a,gold,.067*j,4.573,.957,.047);
    for(const s of [-1,1]){
      function scroll(m,r,path){
        curve(a,m,r,path.map(([u,y,d])=>[s*u,y,d]));
      }
      scroll(gold,.016,[[.345,4.31,.886],[.239,4.272,.887],[.141,4.293,.891],[.085,4.213,.885],[.033,4.259,.882],[.056,4.284,.882]]);
      scroll(gold,.013,[[.158,4.29,.89],[.205,4.223,.894],[.256,4.251,.894],[.228,4.265,.89]]);
      scroll(bone,.032,[[.077,4.699,.858],[.17,4.772,.855],[.226,4.982,.848],[.282,4.872,.852],[.355,4.824,.856],[.33,4.713,.86],[.252,4.745,.86],[.293,4.789,.854]]);
      scroll(gold,.012,[[.063,4.693,.883],[.163,4.789,.887],[.222,4.999,.88],[.284,4.889,.883],[.364,4.826,.885],[.347,4.708,.885],[.244,4.747,.886],[.293,4.797,.886]]);
      trim(a,gold,s*.116,4.878,.898,.027,.194,.039,0,-s*.59);
      bead(a,gold,s*.176,4.96,.901,.051);
    }
    trim(a,bone,0,4.903,.843,.137,.445,.088);
    trim(a,gold,0,4.896,.876,.245,.245,.06,0,Math.PI/4);
    bead(a,ash,0,4.89,.912,.193,.226,.043);
    relief(a,0,[559,500,622,498,558,567,624,566],0,4.893,.935,.168,.184,.01);
    ellipse(a,gold,.024,0,4.89,.946,.099,.111);
    for(const [y,w,h,m] of [[4.705,.207,.043,gold],[5.067,.169,.065,bone],[5.109,.247,.036,gold]])
      trim(a,m,0,y,.862,w,h,.107);
    bead(a,gold,0,5.151,.857,.073);
    add('Kanzel · Schnitzwerk',gold,new T.ConeGeometry(.026,.191,10).translate(...point(a,0,5.261,.857)));
    flower(a,.365,4.313,.899,.048);
  }
  for(const [mat,{name,parts}] of chunks){
    const geometry=mergeGeometries(parts);
    const mesh=new T.Mesh(geometry,mat);
    mesh.name=name;mesh.receiveShadow=mesh.castShadow=true;parent.add(mesh);
    for(const g of parts)g.dispose();
  }
}
