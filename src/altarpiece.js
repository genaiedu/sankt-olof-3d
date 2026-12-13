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
  // The emissive contribution follows the paint, including all dark recesses.
  return finish(new T.MeshStandardMaterial({
    map:texture,emissiveMap:texture,emissive:new T.Color(.26,.235,.21),
    roughness:.87,color:0xfffdfb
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
  mesh(parent,name,geo,mat);
}
export const oval=(x,y,cx,cy,rx,ry)=>Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2)**1.35;
const softness=(d,r)=>1-T.MathUtils.smoothstep(Math.abs(d),r*.62,r);
function calvary(x,y){
  let depth=.006;
  // Three crosses above the groups of figures on Calvary.
  for(const [cx,cy,rise] of [[548,204,62],[661,219,92],[774,205,60]]){
    const mid=cx===661;
    const beam=softness(y-cy,mid?10:5)*softness(x-cx,mid?54:21);
    const post=softness(x-cx,mid?10:5)*softness(y-cy-rise*.30,rise*.71);
    depth=Math.max(depth,.032*Math.max(beam,post)+.049*oval(x,y,cx,cy+22,12,32)
      +.043*oval(x,y,cx,cy+(mid?5:-5),9,10));
  }
  // Stagger the crowd in two ranks rather than embossing image brightness.
  for(const [cx,cy] of [[496,286],[513,282],[530,274],[548,282],[605,277],[625,284],[686,276],[716,288],[740,276],[760,276],[790,286],[812,284],[830,293],
    [489,309],[508,307],[533,302],[552,295],[571,297],[594,314],[616,316],[644,303],[682,322],[708,301],[730,296],[753,301],[775,292],[798,299],[817,310]]){
    const d=cy>290?.085:.047;
    depth=Math.max(depth,d*oval(x,y,cx,cy+27,15,37)+d*.74*oval(x,y,cx,cy,9,11));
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
  const oak=wood('#72482e'),shadow=wood('#3c281c'),edge=wood('#9a693e');
  const gilt=brass('#d3aa69'),baseMetal=brass('#9b6a36'),iron=brass('#423833');
  const cloth=linen('#ece2cf'),wax=linen('#f9efce'),sky=wood('#465958');
  const add=(shape,m,...args)=>batch.add('Hochaltar · Schreinerarbeit',shape,m,...args);
  const box=(m,...args)=>add('box',m,...args);
  const rod=(m,x,y,z,r,h)=>add('rod',m,x,y,z,2*r,h,2*r);
  const photo=texture?painted(texture):null;
  const fillets=[];
  function curve(points,r){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    fillets.push(new T.TubeGeometry(path,16,r,6,false));
  }
  // The pivot lies on the vertical hinge line. Positive depth faces west.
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
        corners,side?88:182,side?48:112,side?saints:calvary);
      // A projecting cornice above every bay, with a gilded arch and a finial.
      const count=side?4:8,step=inner/count;
      rail(oak,0,upper-.011,front-.032,inner,.028,.064);
      rail(gilt,0,upper-.014,front+.002,inner,.011,.014);
      for(let k=0;k<count;k++){
        const start=-inner/2+k*step;
        curve(Array.from({length:9},(_,j)=>{
          const a=j*Math.PI/8;
          return point(start+.5*step*(1-Math.cos(a)),upper-.145+.087*Math.sin(a),front-.036);
        }),.008);
        if(k)add('ball',gilt,...point(start,upper-.15,front-.036),.021,.04,.021);
      }
    }
    if(!side){
      rail(oak,0,base+.17,.066,inner,.022,.13);
      rail(gilt,0,base+.179,.135,inner,.011,.01);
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
  fabric('Hochaltar · gewebtes Mittelband',linen('#d8c6a9'),.825,.004);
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
    rod(wax,14.325,1.809,z,.027,.264);
    rod(shadow,14.325,1.948,z,.003,.018);
  }
}

export function gracePanel(group,map){
  // The complete figure group stays within the open red canopy.
  relief(group,'Trinitätsaltar · Gnadenstuhl',painted(map),
    (u,y,d)=>[1.041-d,2.975+y,u],.927,1.656,
    [[42,35],[484,35],[484,880],[27,880]],92,155,
    (x,y)=>.012+.085*oval(x,y,249,266,77,104)+.14*oval(x,y,253,478,173,184)
      +.104*oval(x,y,255,488,55,98)+.078*oval(x,y,262,668,157,130)
      +.047*oval(x,y,108,308,57,90)+.047*oval(x,y,377,296,62,90),[524,900]);
}
