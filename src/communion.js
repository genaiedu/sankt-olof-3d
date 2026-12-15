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

export function buildCommunion(group,batch,seven){
  const paint=(color,type='timber',roughness=.66,metalness=0)=>
    finish(new T.MeshStandardMaterial({color,roughness,metalness}),type);
  const green=paint('#526968'),walnut=paint('#c29659'),rim=paint('#b99865'),
        velvet=paint('#b02c37','cloth',.89),welt=paint('#b64c49','cloth',.67);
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

  for(const s of [-1,1]){
    run((front+end)/2,s*side,s*Math.PI/2,end-front,1);
    // Rounded upholstered corners join both runs without overhanging a void.
    for(const [d,h,r,m,t] of [[0,.47,.105,green,.88],[0,.933,.118,velvet,.08],[.235,.122,.209,green,.244],[.235,.268,.226,velvet,.083]]){
      add('rod',m,front-d,h,s*(side+d),r*2,t,r*2);
    }
  }
  buildCandelabra(group,batch,seven);
}

// Six curved arms and one central shaft, matching the Blender casting.
// Keep the two separate altar tapers independent of both seven-light stands.
export function buildCandelabra(group,batch,seven){
  const branches=[],flames=[];
  const surface=(color,type='',roughness=.74,metalness=0)=>
    finish(new T.MeshStandardMaterial({color,roughness,metalness}),type);
  const marble=surface('#ded7c9','rock',.95),brass=surface('#d7aa5d','',.32,.68),
        wax=surface('#fff1d2','cloth'),dark=surface('#362720');
  const foot=1.345,x=14.49;
  if(seven){
    const pair=new T.InstancedMesh(seven.geometry,seven.material,2);
    pair.name='Chor · Messingleuchter';
    pair.castShadow=pair.receiveShadow=true;
    for(const i of [0,1])pair.setMatrixAt(i,new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(x,foot,i?1.76:-1.76));
    group.add(pair);
  }
  for(const s of [-1,1]){
    const z=s*1.76;
    for(const [y,w,h,d] of [[.646,.82,1.292,.664],[1.312,.86,.066,.70]])
      batch.add('Chor · Leuchtersockel','box',marble,x,y,z,w,h,d);
    const turned=(dx,y,r,h,m=brass)=>batch.add(m===wax?'Chor · Seitenkerzen':m===dark?'Chor · Dochte':'Chor · Leuchterfuß',
      'rod',m,x,y,z+dx,r*2,h,r*2);
    if(!seven)for(const [y,r,h] of [[1.36,.087,.03],[1.389,.056,.032],[1.531,.015,.266],[1.546,.026,.045]])
      turned(0,y,r,h);
    for(let k=-3;k<=3;k++){
      const n=Math.abs(k),dx=k*.104,top=foot+.32-.027*n;
      if(!seven){
        if(k){
          const path=new T.CatmullRomCurve3([[0,1.578-.024*n],[dx*.47,1.562-.042*n],[dx*.92,1.555-.021*n],[dx,top]]
            .map(([u,y])=>new T.Vector3(x,y,z+u)));
          branches.push(new T.TubeGeometry(path,16,.008,7,false));
        }
        turned(dx,top,.042,.012);
        turned(dx,top+.025,.02,.044);
      }
      turned(dx,top+.135,.016,.184,wax);
      turned(dx,top+.232,.0017,.013,dark);
      flames.push([x,top+.26,z+dx]);
    }
  }
  if(branches.length){
    const arms=new T.Mesh(mergeGeometries(branches),brass);
    arms.castShadow=arms.receiveShadow=true;arms.name='Chor · Messingleuchter';group.add(arms);
    branches.forEach(g=>g.dispose());
  }
  for(const z of [-.812,.812])flames.push([14.325,2.127,z]);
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
