import * as T from 'three';
import {finish} from './surfaces.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Estimated from David Castor's 2012 choir view. All coordinates y-up,
// including the short returns. The open ends allow access from either aisle.
const front=11.81,side=1.66,end=13.08;
export function railBounds(){
  const box=(name,x1,x2,z1,z2,h)=>({name,min:[x1,-z2,0],max:[x2,-z1,h]});
  return [box('Altarschranke',front-.11,front+.11,-side,side,.97),
    box('Kniebank',front-.46,front-.09,-side-.32,side+.32,.31),
    ...[-1,1].flatMap(s=>[
      box('Seitliche Altarschranke',front,end,s*side-.105,s*side+.105,.97),
      box('Seitliche Kniebank',front-.26,end,s*1.92-.18,s*1.92+.18,.31),
      box('Leuchtersockel',14.06,14.92,s*1.76-.35,s*1.76+.35,1.35)
    ])];
}

export function buildCommunion(group,batch){
  const paint=(color,type='timber',roughness=.66,metalness=0)=>
    finish(new T.MeshStandardMaterial({color,roughness,metalness}),type);
  const green=paint('#203735'),walnut=paint('#74432a'),rim=paint('#b99865'),
        velvet=paint('#892434','cloth',.89),welt=paint('#b64c49','cloth',.67),
        marble=paint('#cdc2ad','rock',.95),brass=paint('#d7aa5d','',.32,.68),
        wax=paint('#fff1d2','cloth'),dark=paint('#362720');
  const add=(shape,m,...args)=>batch.add('Altarschranke · Täfelung',shape,m,...args);
  function run(x,z,yaw,length,n){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    // u runs along the rail, d points outwards towards the kneeler.
    const element=(m,u,y,d,w,h,b,shape='box')=>
      add(shape,m,x-c*d+s*u,y,z+s*d+c*u,b,h,w,yaw);
    element(green,0,.49,0,length,.87,.144);
    for(const y of [.09,.27,.87])element(green,0,y,0,length,.055,.183);
    element(velvet,0,.934,0,length,.079,.218,'cushion');
    element(welt,0,.925,.109,length,.009,.006);
    element(green,0,.123,.269,length,.246,.34);
    element(velvet,0,.268,.268,length,.082,.376,'cushion');
    element(welt,0,.258,.456,length,.008,.006);
    const step=length/n;
    for(let i=0;i<n;i++){
      const centre=(i+.5)*step-length/2,w=step-.132;
      for(const face of [-1,1]){
        element(walnut,centre,.57,face*.074,w,.423,.009);
        for(const [inset,thick] of [[0,.019],[.035,.006]])for(const sign of [-1,1]){
          element(rim,centre,.57+sign*(.211-inset),face*.082,w-2*inset,thick,.012);
          element(rim,centre+sign*(w/2-inset),.57,face*.082,thick,.422-2*inset,.012);
        }
      }
    }
  }
  run(front,0,0,2*side,3);
  const branches=[],flames=[];
  for(const s of [-1,1]){
    run((front+end)/2,s*side,s*Math.PI/2,end-front,1);
    // Rounded upholstered corners join both runs without overhanging a void.
    for(const [d,h,r,m,t] of [[0,.47,.105,green,.88],[0,.933,.118,velvet,.08],[.235,.122,.209,green,.244],[.235,.268,.226,velvet,.083]]){
      add('rod',m,front-d,h,s*(side+d),r*2,t,r*2);
    }
    const x=14.49,z=s*1.76;
    add('box',marble,x,.646,z,.82,1.292,.664);
    add('box',marble,x,1.312,z,.86,.066,.70);
    function turned(dx,y,r,h,m=brass){add('rod',m,x,y,z+dx,r*2,h,r*2);}
    for(const [y,r,h] of [[1.36,.127,.03],[1.389,.094,.032],[1.519,.021,.236],[1.546,.045,.045]])turned(0,y,r,h);
    for(let k=-2;k<=2;k++){
      const dx=k*.135,top=1.68-.038*Math.abs(k);
      if(k){
        const path=new T.CatmullRomCurve3([[0,1.56],[dx*.46,1.522],[dx*.92,1.534],[dx,top]].map(([u,y])=>new T.Vector3(x,y,z+u)));
        branches.push(new T.TubeGeometry(path,16,.011,7,false));
      }else turned(0,1.65,.012,.12);
      turned(dx,top,.054,.016);turned(dx,top+.03,.031,.053);
      turned(dx,top+.145,.021,.19,wax);turned(dx,top+.245,.002,.014,dark);
      flames.push([x,top+.277,z+dx]);
    }
  }
  const arms=new T.Mesh(mergeGeometries(branches),brass);
  arms.castShadow=arms.receiveShadow=true;arms.name='Chor · Messingleuchter';group.add(arms);
  branches.forEach(g=>g.dispose());
  for(const z of [-.812,.812])flames.push([14.325,1.985,z]);
  const flame=new T.MeshBasicMaterial({color:new T.Color(3.2,1.53,.39)});
  const geo=new T.SphereGeometry(1,10,10),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),r=.014*(1-.64*y);
    p.setXYZ(i,p.getX(i)*r+.004*y*y,.036*y,p.getZ(i)*r);
  }
  const candles=new T.InstancedMesh(geo,flame,flames.length);
  candles.name='Chor · Kerzenschein';
  flames.forEach((v,i)=>candles.setMatrixAt(i,new T.Matrix4().makeTranslation(...v)));
  group.add(candles);
}
