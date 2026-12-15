import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {finish} from './surfaces.js';

// World X points into the chancel, Y up, Z to the viewer's right.
// The relative sizes and the painted reliefs follow David Castor's 2012
// front views. Depths, the angle of the open wings and profiles are estimates.
const oakFace=15.072,base=1.94,top=3.55,half=1.225;
const wood=(color)=>finish(new T.MeshStandardMaterial({color,roughness:.72}),'timber');
const brass=(color)=>finish(new T.MeshStandardMaterial({color,roughness:.335,metalness:.65}),'gilding');
const linen=(color)=>finish(new T.MeshStandardMaterial({color,roughness:.93}),'cloth');
const mesh=(parent,name,geo,mat)=>{
  const o=new T.Mesh(geo,mat);
  o.name=name;o.castShadow=o.receiveShadow=true;parent.add(o);return o;
};
export function painted(texture){
  // Compensate for the photographed shadows in the pigment, so a relief
  // still needs incoming light and models its own highlights and shadows.
  return finish(new T.MeshStandardMaterial({
    map:texture,roughness:.87,color:new T.Color(1.82,1.77,1.69)
  }),'');
}

// Interpolate the four measured corners of each photograph separately.
// The carved surfaces project forward from the wood. Their edge profiles
// return to the backing board so that oblique views leave no open seams.
export function relief(parent,name,mat,place,w,h,corners,n,m,model,dimensions=[1230,908]){
  const pos=[],uv=[],indices=[];
  const [[ax,ay],[bx,by],[cx,cy],[dx,dy]]=corners;
  for(let j=0;j<=m;j++){
    const v=j/m;
    for(let i=0;i<=n;i++){
      const u=i/n, mix=(a,b)=>a+(b-a)*u;
      const x=mix(ax,bx)*(1-v)+mix(dx,cx)*v;
      const y=mix(ay,by)*(1-v)+mix(dy,cy)*v;
      const edge=Math.min(1,i,j,n-i,m-j);
      pos.push(...place((u-.5)*w,(.5-v)*h,edge*model(x,y,u,v)));
      uv.push(x/dimensions[0],1-y/dimensions[1]);
      if(i<n&&j<m){
        const a=j*(n+1)+i,b=a+n+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const panel=mesh(parent,name,geo,mat);
  panel.userData.reliefGrid=[n,m];
  return panel;
}
export const oval=(x,y,cx,cy,rx,ry)=>Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2)**1.35;
const softness=(d,r)=>1-T.MathUtils.smoothstep(Math.abs(d),r*.62,r);
// Smooth, narrow modelling along a measured line in the front photograph.
function ridge(x,y,ax,ay,bx,by,r){
  const u=bx-ax,v=by-ay;
  const t=T.MathUtils.clamp(((x-ax)*u+(y-ay)*v)/(u*u+v*v),0,1);
  return Math.max(0,1-((x-ax-t*u)**2+(y-ay-t*v)**2)/(r*r))**1.25;
}
// Head positions in the two ranks. The front group includes the three
// seated women to the left of the cross and the kneeling men to its right.
const crowd=[
  [494,276],[508,274],[523,270],[539,268],[501,289],[517,289],[528,282],[547,280],
  [560,277],[601,276],[619,288],[719,275],[732,271],[741,279],[762,271],[773,276],
  [786,273],[797,272],[809,273],[791,284],[803,282],[813,282],
  [485,298],[499,299],[519,304],[537,287],[553,294],[571,294],[587,314],[601,319],
  [617,318],[644,291],[694,280],[690,315],[686,331],[718,285],[728,293],[752,285],
  [769,292],[795,298],[812,298],[829,299]
];
function calvary(x,y){
  let depth=.006;
  // Central cross, gilded quatrefoils and the carved figure before it.
  if(x>598&&x<725&&y<329){
    const beam=softness(y-217,7.8)*softness(x-662,54);
    const post=softness(x-662,7)*softness(y-248,78);
    const ends=Math.max(oval(x,y,613,217,12,12),oval(x,y,710,217,12,12),
      oval(x,y,662,184,11,11),oval(x,y,662,308,12,12));
    const figure=Math.max(oval(x,y,661,222,6.7,7.3),oval(x,y,662,242,8,19),
      ridge(x,y,630,214,660,231,3.8),ridge(x,y,663,231,695,214,3.8),
      ridge(x,y,659,255,662,292,4.2),ridge(x,y,665,254,662,292,3.6));
    depth+=Math.max(.049*Math.max(beam,post),.065*ends,.103*figure);
  }
  for(const [cx,cy] of [[548,202],[774,206]]){
    const beam=softness(y-cy,5)*softness(x-cx,21);
    const post=softness(x-cx,5)*softness(y-cy-34,42);
    depth=Math.max(depth,.038*Math.max(beam,post),.071*oval(x,y,cx,cy+13,9,19),
      .075*oval(x,y,cx,cy-5,6,7),.059*ridge(x,y,cx,cy+21,cx,cy+60,6.5));
  }
  if(y<257||y>364)return depth;
  for(let i=0;i<crowd.length;i++){
    const [cx,cy]=crowd[i];
    if(Math.abs(x-cx)>17||y<cy-11)continue;
    const front=i>=21,reach=Math.min(360-cy,front?63:44);
    const robe=oval(x,y,cx,cy+reach*.56,front?14:11,reach*.63);
    const head=oval(x,y,cx,cy,7.7,9.2);
    depth=Math.max(depth,(front?.123:.073)*head,(front?.101:.065)*robe*(1+.11*Math.cos((x-cx)*1.3)));
  }
  return depth;
}

export function altarBounds(){
  return [
    {name:'Altarmensa',min:[13.84,-1.12,0],max:[15,1.12,1.36]},
    {name:'Hochaltar · Unterbau',min:[14.95,-1.226,0],max:[15.27,1.226,base]},
    {name:'Hochaltar · Mittelschrein',min:[14.894,-half,base],max:[15.21,half,top]},
    ...[-1,1].map(s=>({name:'Hochaltar · Flügel',min:[14.445,s*1.82-.61,base],max:[15.205,s*1.82+.61,top]}))
  ];
}

export function buildTriptych(group,batch,texture){
  const root=new T.Group();root.name='Hochaltar · Flügelretabel';group.add(root);
  const oak=wood('#977051'),shadow=wood('#3c281c'),edge=wood('#bd925f');
  const gilt=brass('#d3aa69'),baseMetal=brass('#9b6a36'),iron=brass('#423833');
  const cloth=linen('#fffcf6'),wax=linen('#f9efce'),sky=wood('#d6ae5b');
  const add=(shape,m,...args)=>batch.add('Hochaltar · Schreinerarbeit',shape,m,...args);
  const box=(m,...args)=>add('box',m,...args);
  const rod=(m,x,y,z,r,h)=>add('rod',m,x,y,z,2*r,h,2*r);
  const photo=texture?.isTexture?painted(texture):null;
  const fillets=[];
  function curve(points,r,segments=16){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    fillets.push(new T.TubeGeometry(path,segments,r,5,false));
  }
  // The pivot lies on the vertical hinge line. Positive depth faces west.
  if(texture?.userData.schnitzwerk){
  // Sixteen newly illustrated panels inspired by the second opening of the
  // altarpiece. The subjects and poses are interpretive, not a transcription.
  // Use luminance, pigment and a smoothed depth field to raise the garments
  // off the gold. Keep the existing photograph only on the predella.
  const reliefMap=texture.userData.schnitzwerk;
  const raw=texture.userData.reliefPixels,material=painted(reliefMap);
  material.color.setRGB(.865,.94,1.10);
  function lift(u,v){
    let val=0;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const k=4*((Math.floor(u*raw.width)+i*2)+(Math.floor(v*raw.height)+j*2)*raw.width);
      const R=raw.data[k],G=raw.data[k+1],B=raw.data[k+2];
      const gilded=T.MathUtils.smoothstep(G-B,48,82)*T.MathUtils.smoothstep(R,166,211);
      val+=(1-gilded)*(.023+.027*T.MathUtils.smoothstep(G,22,171));
    }
    return val/9;
  }
  const goldleaf=wood('#e5b553'), darkleaf=wood('#bc8d46');
  function panel(side,outer){
    const angle=outer?-side*.152:0,c=Math.cos(angle),s=Math.sin(angle);
    const width=1.214,offset=side*(width/2+.005);
    const point=(u,y,d)=>[oakFace-c*d+s*(offset+u),y,(outer?side*half:0)+s*d+c*(offset+u)];
    const rail=(mat,u,y,d,w,h,depth)=>box(mat,...point(u,y,d),depth,h,w,angle);
    const mid=(base+top)/2,high=top-base,margin=.038,front=.123,inner=width-margin*2;
    rail(shadow,0,mid,-.055,width,high,.106);
    rail(goldleaf,0,mid,.001,inner,high-.07,.014);
    for(const dir of [-1,1]){
      const z=dir*(width-margin)/2;
      rail(oak,z,mid,front/2,margin,high,front+.012);
      rail(edge,z,mid,front+.006,margin*.63,high,.012);
      rail(darkleaf,dir*(inner/2+.003),mid,front-.004,.009,high-.035,.013);
      rail(shadow,dir*(inner/2-.006),mid,front-.024,.009,high-.063,.017);
      const y=dir===1?top-.025:base+.025;
      rail(oak,0,y,front*.51,inner,.05,front+.018);
      rail(edge,0,y,front+.01,inner,.023,.013);
    }
    rail(oak,0,mid,front/2,inner,.05,front+.01);
    rail(edge,0,mid,front+.005,inner,.022,.014);
    rail(oak,0,mid,.055,.031,high-.078,.107);
    rail(edge,0,mid,.112,.017,high-.078,.011);
    for(let row=0;row<2;row++){
      const upper=row===0?top-.047:mid-.023,lower=row===1?base+.047:mid+.023;
      for(let cell=0;cell<2;cell++){
        const index=row*8+((side<0?(outer?0:1):(outer?3:2))*2+cell);
        const centre=(cell-.5)*inner/2;
        const verts=[],uv=[],tri=[],n=39,m=41;
        const elev=new Float32Array((n+1)*(m+1));
        for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
          const u=(index%4+.013+.974*k/n)*.25,v=(Math.floor(index/4)+.013+.974*j/m)*.25;
          uv.push(u,1-v);elev[j*(n+1)+k]=lift(u,v);
        }
        for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
          const a=j*(n+1)+k,b=a+n+1;
          const weight=Math.min(1,j/3,(m-j)/3,k/3,(n-k)/3);
          let d=0;
          if(weight>0){
            let va=elev[a]*4;
            for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)va+=elev[a+di*(n+1)+dj];
            d=va/13;
          }
          verts.push(...point(centre+(.5*inner-.029)*(k/n-.5),lower+.013+.515*(1-j/m),.0105+weight*d));
          if(k<n&&j<m)tri.push(a,b,a+1,b,b+1,a+1);
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(tri);g.computeVertexNormals();mesh(root,'Hochaltar · Figurengruppe '+(1+index),g,material).userData.reliefGrid=[n,m];
        rail(edge,centre,lower+.014,.049,inner/2-.027,.022,.092);
      }
      const step=inner/4;
      rail(oak,0,upper-.011,front-.032,inner,.028,.064);
      rail(edge,0,upper-.014,front+.002,inner,.009,.014);
      for(let k=0;k<4;k++){
        const start=-inner/2+k*step;
        const lip=t=>upper-.126+.079*Math.sqrt(Math.max(0,4*t*(1-t)));
        const points=(offset,rise)=>Array.from({length:17},(_,j)=>{
          const u=.5-.5*Math.cos(j*Math.PI/16);
          return point(start+u*step,lip(u)+rise,front+offset);
        });
        curve(points(-.022,0),.0062);curve(points(-.026,.013),.0032);
        for(let j=0;j<11;j++){
          const u=(j+.5)/11,h=upper-lip(u)-.021;
          rail(j%2?edge:oak,start+step*u,upper-.018-h/2,front-.041,.009,h,.012);
        }
        for(let j=0;j<6;j++){
          const cusp=Array.from({length:7},(_,i)=>{
            const f=i/6,u=(j+f)/6;
            return point(start+step*u,lip(u)-.026+.017*Math.sin(Math.PI*f),front-.021);
          });
          curve(cusp,.0038,6);
          if(j)add('ball',gilt,...cusp[0],.011,.016,.011);
        }
        if(k)add('ball',gilt,...point(start,upper-.145,front-.022),.018,.034,.018);
      }
    }
  }
  for(const side of [-1,1]){panel(side,false);panel(side,true)}
  for(const side of [-1,0,1])for(const y of [base+.18,top-.43]){
    rod(iron,14.934,y,side*1.226,.016,.138);
    for(const h of [-.055,0,.055])rod(baseMetal,14.934,y+h,side*1.226,.018,.012);
  }
  }else{
  function panel(side){
    const angle=-side*.335,c=Math.cos(angle),s=Math.sin(angle);
    const width=side?1.202:2*half,offset=side*(width/2+.011);
    const point=(u,y,d)=>[oakFace-c*d+s*(offset+u),y,side*half+s*d+c*(offset+u)];
    const rail=(mat,u,y,d,w,h,depth)=>box(mat,...point(u,y,d),depth,h,w,angle);
    const mid=(base+top)/2,high=top-base,margin=side?.042:.052;
    const front=side ? .108 : .153;
    const inner=width-margin*2;
    rail(shadow,0,mid,-.055,width,high,.106);
    rail(sky,0,mid,-.002,inner,high-.07,.006);
    for(const dir of [-1,1]){
      const z=dir*(width-margin)/2;
      rail(oak,z,mid,front/2,margin,high,front+.012);
      rail(edge,z,mid,front+.006,margin*.63,high,.012);
      rail(gilt,dir*(inner/2+.003),mid,front-.004,.009,high-.035,.013);
      rail(shadow,dir*(inner/2-.006),mid,front-.024,.009,high-.063,.017);
      rail(baseMetal,z,mid,front+.014,.008,high-.05,.006);
      const y=dir===1?top-.025:base+.025;
      rail(oak,0,y,front*.51,inner,.05,front+.018);
      rail(edge,0,y,front+.01,inner,.023,.013);
    }
    const fields=side?2:1;
    if(side){
      rail(oak,0,mid,front/2,inner,.055,front+.01);
      rail(edge,0,mid,front+.005,inner,.025,.014);
    }
    for(let row=0;row<fields;row++){
      const upper=row===0?top-.047:mid-.023;
      const lower=row===fields-1?base+.047:mid+.023;
      const corners=!side?[[476,155],[840,161],[840,384],[477,381]]:
        side<0?(row===0?[[252,121],[457,152],[456,262],[253,251]]:
                        [[253,265],[457,277],[456,383],[254,386]]):
               (row===0?[[861,164],[1054,148],[1051,268],[861,272]]:
                        [[862,284],[1050,279],[1048,393],[861,386]]);
      const heads=side<0?(row?[280,332,383,427]:[280,339,382,426]):
                         (row?[885,928,977,1024]:[890,934,977,1024]);
      function saints(x,y,u,v){
        const dx=Math.min(...heads.map(h=>Math.abs(x-h)));
        return .006+.048*oval(dx,v,0,.68,22,.39)+.052*oval(dx,v,0,.345,13,.135);
      }
      if(photo)relief(root,side?'Hochaltar · '+(side<0?'linker':'rechter')+' Flügel '+(row+1):'Hochaltar · Kreuzigung',
        photo,(u,y,d)=>point(u,y+(upper+lower)/2,d+.003),inner+.004,upper-lower+.004,
        corners,side?88:244,side?48:150,side?saints:calvary);
      // Eight shallow arches across the centre and four above each wing.
      // Smaller cusps follow the gilded lip. Keep the centre clear for the
      // top of the cross, and batch all the mouldings into one draw call.
      const count=side?4:8,step=inner/count;
      rail(oak,0,upper-.011,front-.032,inner,.028,.064);
      rail(gilt,0,upper-.014,front+.002,inner,.009,.014);
      for(let k=0;k<count;k++){
        const start=-inner/2+k*step;
        const lip=t=>upper-.126+.079*Math.sqrt(Math.max(0,4*t*(1-t)));
        const points=(offset,rise)=>Array.from({length:17},(_,j)=>{
          const u=.5-.5*Math.cos(j*Math.PI/16);
          return point(start+u*step,lip(u)+rise,front+offset);
        });
        curve(points(-.022,0),.0062);
        curve(points(-.026,.013),.0032);
        for(let j=0;j<11;j++){
          const u=(j+.5)/11,h=upper-lip(u)-.021;
          rail(j%2?edge:baseMetal,start+step*u,upper-.018-h/2,front-.041,.005,h,.012);
        }
        for(let j=0;j<6;j++){
          const cusp=Array.from({length:7},(_,i)=>{
            const f=i/6,u=(j+f)/6;
            return point(start+step*u,lip(u)-.026+.017*Math.sin(Math.PI*f),front-.021);
          });
          curve(cusp,.0038,6);
          if(j)add('ball',gilt,...cusp[0],.011,.016,.011);
        }
        if(k){
          add('ball',gilt,...point(start,upper-.15,front-.022),.021,.031,.021);
          add('ball',gilt,...point(start,upper-.17,front-.022),.009,.017,.009);
        }
      }
    }
    if(!side){
      rail(oak,0,base+.158,.066,inner,.019,.13);
      rail(gilt,0,base+.164,.135,inner,.009,.01);
      for(let i=-2;i<=2;i++)rail(gilt,i*inner/6,base+.11,.084,.013,.112,.099);
    }
  }
  panel(0);
  for(const side of [-1,1]){
    panel(side);
    for(const y of [base+.18,top-.43]){
      rod(iron,14.918,y,side*1.226,.016,.138);
      for(const h of [-.055,0,.055])rod(baseMetal,14.918,y+h,side*1.226,.018,.012);
    }
  }
  }
  // The predella spans the uprights behind the altar table.
  box(oak,15.085,.965,0,.22,1.93,2.4);
  for(const side of [-1,1]){
    box(shadow,15.104,.96,side*1.155,.275,1.92,.133);
    box(edge,14.956,1.59,side*1.145,.048,.686,.054);
    box(oak,15.103,.069,side*1.155,.31,.138,.152);
  }
  box(edge,15.04,1.911,0,.324,.058,2.45);
  box(shadow,15.042,1.874,0,.292,.018,2.39);
  for(let i=-3;i<=3;i++){
    const z=.299*i;
    box(oak,14.956,1.595,z,.05,.473,.289);
    box(edge,14.922,1.59,z,.027,.41,.26);
    for(const sign of [-1,1])curve([[14.899,1.70,z+sign*.149],[14.899,1.79,z+sign*.113],
      [14.899,1.838,z+sign*.056],[14.899,1.855,z]],.011);
    if(i<3)add('ball',gilt,14.899,1.688,z+.149,.026,.057,.026);
  }
  mesh(root,'Hochaltar · vergoldete Bogenfriese',mergeGeometries(fillets),gilt);
  fillets.forEach(g=>g.dispose());
  // The seven arcades under the shrine share a marbled, ochre-painted
  // wooden backing. Crop inside the two tapers, leaving both candlesticks
  // as freestanding objects. Perspective is corrected at each corner.
  if(photo)relief(root,'Hochaltar · bemalte Predella',photo,
    (u,y,d)=>[14.905-d,1.609+y,u],2.08,.487,
    [[544,431],[774,431],[774,463],[544,463]],108,24,
    (x,y)=>.001+.002*softness((x-544)%33-16,15));
  // Linen with slight vertical folds. The centre band follows the same folds.
  box(linen('#c6baa5'),14.435,.637,0,1.065,1.274,2.14);
  box(cloth,14.40,1.308,0,1.12,.067,2.24);
  const fold=(u,v)=>.009*Math.cos(21*u+v)+.007*Math.sin(39*u-v*.5)+.003*Math.cos(75*u+v*1.5);
  const front=(z,v,d)=>[13.83-fold(z,v)*(.54+v*.85)-d,1.327-1.28*v+.006*v*Math.cos(23*z),z];
  function fabric(name,mat,w,offset){
    const geo=new T.PlaneGeometry(w,1,152,16),pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setXYZ(i,...front(pos.getX(i),.5-pos.getY(i),offset));
    geo.computeVertexNormals();mesh(root,name,geo,mat);
  }
  fabric('Hochaltar · Leinen',cloth,2.205,0);
  fabric('Hochaltar · gewebtes Mittelband',linen('#ebe4d9'),.825,.004);
  for(const side of [-1,1]){
    box(cloth,14.405,.68,side*1.093,1.147,1.285,.022);
  }
  for(const z of [-.40,.40]){
    const trim=new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>new T.Vector3(...front(z,i/16,.008))));
    mesh(root,'Hochaltar · Borte',new T.TubeGeometry(trim,40,.0045,6,false),gilt);
  }
  box(cloth,13.823,1.309,0,.074,.063,2.24);
  for(let i=-76;i<=76;i++){
    const h=.045+.009*Math.sin(i*1.76);
    rod(cloth,13.803,1.28-h/2,i*.0145,.0055,h);
  }
  const xMark=front(0,.29,.011)[0];
  box(gilt,xMark,.945,0,.011,.113,.011);
  box(gilt,xMark,.963,0,.011,.011,.073);
  // Two turned brass candlesticks and wax tapers, as in the chancel view.
  for(const z of [-.812,.812]){
    for(const [y,r,h] of [[1.354,.094,.026],[1.379,.077,.024],[1.404,.05,.03],[1.51,.018,.19],[1.602,.046,.026],[1.627,.07,.024],[1.655,.034,.045]])
      rod(baseMetal,14.325,y,z,r,h);
    for(const y of [1.435,1.573])add('ball',gilt,14.325,y,z,.066,.054,.066);
    rod(wax,14.325,1.882,z,.026,.41);
    rod(shadow,14.325,2.092,z,.003,.018);
  }
}

// Relative depths measured along the viewing direction are estimates.
// Trace the contours in Castor's photograph (524 × 900 reference space).
function throne(x,y){
  const line=(...p)=>ridge(x,y,...p);
  const relief=(...p)=>oval(x,y,...p);
  let d=.009;
  if(y<148){
    // Scrollwork overhead, standing free of the oak backboard.
    d+=.047*softness(y-64,71)*(.76+.24*Math.cos(x*.17+Math.sin(y*.12)));
  }
  for(const s of [-1,1]){
    const a=s===-1?122:367;
    const feather=1+.1*Math.cos((x-a)*.49+y*.027);
    d=Math.max(d,.08*relief(a,314,63,125)*feather,
      .081*line(a+41*s,302,a+66*s,458,22)*feather,
      .10*relief(a,365,45,63),.135*relief(a,310,24,27));
  }
  // Tiara, face, beard, red mantle and folded blue sleeves.
  d=Math.max(d,.146*relief(250,220,57,51),.174*relief(249,272,58,78),
    .15*relief(247,326,46,54),.158*relief(248,434,125,132),
    .172*line(134,472,211,509,44),.172*line(365,462,290,511,44),
    .224*relief(119,439,38,34),.226*relief(380,438,40,36),
    .244*relief(394,405,27,28));
  if(y>500){
    const folds=1+.105*Math.cos(.115*x+.008*y+.86*Math.sin(y*.050));
    d=Math.max(d,.14*relief(245,647,150,154)*folds,
      .19*relief(168,606,62,81)*folds,.19*relief(308,612,62,81)*folds,
      .105*line(110,743,368,743,39)*folds);
  }
  // The cross, the hands carrying it and Christ form the front rank.
  const cross=Math.max(line(240,362,232,781,12),line(109,421,389,432,13));
  const figure=Math.max(relief(240,431,21,24),relief(255,482,29,53),
    line(149,412,235,454,10),line(260,455,366,427,10),
    line(246,528,236,625,12),line(267,528,245,627,12));
  const backing=d+Math.max(0,.222-d)*cross;
  return backing+Math.max(0,.302-backing)*figure;
}
export function gracePanel(group,map){
  const mat=painted(map);
  // Stop before the lower strip. It belongs on the projecting base of
  // the shrine and used to appear a second time directly under the feet.
  relief(group,'Trinitätsaltar · Gnadenstuhl',mat,
    (u,y,d)=>[.995-d*1.38,2.975+y,u],.927,1.656,
    [[45,6],[475,6],[477,787],[30,787]],146,236,throne,[524,900]);
  relief(group,'Trinitätsaltar · Maßwerk am Sockel',mat,
    (u,y,d)=>[.626-d,1.976+y,u],.995,.248,
    [[29,798],[479,798],[479,898],[25,898]],120,28,
    (x,y)=>.004+.014*softness((x-24)%42-21,6)+.012*softness(y-805,8),[524,900]);
}
