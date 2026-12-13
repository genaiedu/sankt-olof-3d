import * as T from 'three';
import {seeded} from './surfaces.js';

// The open patch between the southwest footpath and the porch. Coordinates
// are in metres, in the same frame as the church, graves and visitor.
const X=-6.22,Z=13.69;
const {sin,cos,PI}=Math,tau=2*PI;
export function yardBlocks(ids,x,z){
  return !!ids&&((ids.has('christmas')||ids.has('advent'))&&Math.hypot(x-X,z-Z)<2.06||
    ids.has('sweden')&&Math.hypot(x-X,z-Z)<.38);
}
export function courtyardGroup({ids,label}){
  const root=new T.Group(),random=seeded(16748),bulbs=[];
  root.name='Kirchhof · '+label;
  const up=new T.Vector3(0,1,0),V=(...v)=>new T.Vector3(...v);
  const items=new Map();
  function add(shape,tint,x,y,z,w,h,d,q){
    if(!items.has(shape))items.set(shape,[]);
    const obj=new T.Object3D();
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    if(q)obj.quaternion.copy(q);
    obj.updateMatrix();items.get(shape).push([obj.matrix,tint]);
  }
  function stem(a,b,r,color,shape='rod',width=r){
    const dir=V(...b).sub(V(...a)),length=dir.length();
    const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize());
    add(shape,color,...a.map((v,i)=>(v+b[i])/2),r,length,width,q);
  }
  const lamp=(x,y,z,r)=>{
    add('light','#ffdfa0',x,y,z,r,r*1.24,r);bulbs.push([x,y,z,r]);
  };
  function surface(name,points,colors,unlit=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const options={vertexColors:true,side:T.DoubleSide};
    const m=unlit?new T.MeshBasicMaterial({...options,toneMapped:false}):new T.MeshStandardMaterial({...options,roughness:.89});
    const mesh=new T.Mesh(g,m);mesh.name=name;mesh.receiveShadow=mesh.castShadow=!unlit;
    root.add(mesh);return mesh;
  }
  const xyz=[],rgb=[],color=new T.Color();
  function tri(a,b,c,tint,k=1){
    xyz.push(...a,...b,...c);
    color.set(tint).multiplyScalar(k);
    for(let i=0;i<3;i++)rgb.push(color.r,color.g,color.b);
  }
  if(ids.has('christmas')||ids.has('advent')){
    // Each bough has a woody spine, hanging lateral shoots, shorter new
    // growth and an upturned tip. The fairy lights follow actual branch tips.
    add('trunk','#583b27',X,4.14,Z,.17,8.28,.17);
    const green=['#154636','#1d503f','#2b6049','#40735b','#38644c'];
    for(let tier=0;tier<30;tier++){
      const u=tier/30,y=1.38+6.84*u;
      const n=Math.floor(17-u*9),L=2.19*(1-u)**.75+.04;
      for(let j=0;j<n;j++){
        const a=tau*(j+.26*random())/n+tier*2.39,l=L*(.77+.28*random());
        const sag=.27+.24*l+random()*.2,base=y+.2*random();
        function p(t,w=0,h=0){
          const d=l*t;
          return [X+cos(a)*d-sin(a)*w,base-sag*(t*1.48-.56*t*t)+.18*t**8+h,Z+sin(a)*d+cos(a)*w];
        }
        // Faceted branch fans, both faces visible even from beneath.
        function sprig(A,B,width,height,c,k){
          const mid=A.map((x,i)=>.42*x+.58*B[i]);
          const left=[mid[0]-sin(a)*width,mid[1]-.32*height,mid[2]+cos(a)*width];
          const right=[mid[0]+sin(a)*width,mid[1]-.32*height,mid[2]-cos(a)*width];
          const crest=[mid[0],mid[1]+height,mid[2]];
          tri(A,left,crest,c,k);tri(A,crest,right,c,k*.83);
          tri(left,B,crest,c,k*1.14);tri(crest,B,right,c,k);
          tri(A,B,left,c,k*.62);tri(A,right,B,c,k*.68);
        }
        const w=.051+.069*l;
        sprig(p(0),p(1),w*1.16,.19,green[0],.83);
        for(let i=0;i<7;i++){
          const t=.09+.115*i;
          for(let side of [-1,1]){
            const length=(1-t)*(.53+.33*random()),v=side*length*w*2.85;
            const B=p(t+.22,v,-(.045+.17*random())*(1-t*.54));
            const C=p(t+.12,v*.63,.042);
            sprig(p(t),B,w*(.5+.32*random()),w*.83,green[(j+i+tier)%4],.72+.35*random());
            sprig(C,p(t+.26,v*1.11,-.04-.14*random()),w*.36,w*.54,green[2+(j+i)%3],.86+.25*random());
          }
        }
        sprig(p(.7),p(1.05,0,.048),w*.61,w*.7,green[3],1);
        if((tier+j)%2===0)lamp(...p(1.035,0,.029),.025+.009*random());
        else if((tier+j*3)%5===0)add('round',j%3?'#ac2c29':'#c6a05a',...p(.99,0,-.076),.059,.063,.059);
      }
    }
    surface('Fichte vor dem Südportal',xyz,rgb);
    xyz.length=rgb.length=0;
    add('rod','#b3904f',X,8.185,Z,.018,.5,.018);
    const rim=i=>{
      const a=i*PI/8,r=i%2?.125:i%4?.285:.435;
      return [X+r*sin(a),8.56+r*cos(a),Z];
    };
    for(let j=0;j<16;j++)for(const dz of [-.123,.123])
      tri(rim(j),rim(j+1),[X,8.56,Z+dz],j%2?'#ffbf57':'#fff3ca');
    surface('Stern der Fichte · light',xyz,rgb,true);
    lamp(X,8.56,Z+.13,.049);
  }else if(ids.has('sweden')){
    add('rod','#dfd8cc',X,3.8,Z,.05,7.6,.05);
    add('round','#e9ba62',X,7.64,Z,.086,.086,.086);
    const point=(i,j)=>[X-.053-i*.18,7.31-j*.18-.002*i*i+.075*sin(i*.58)*i/16,Z+i*.036*sin(.58*i+.047*j)];
    for(let i=0;i<16;i++)for(let j=0;j<10;j++){
      const c=(i===5||i===6||j===4||j===5)?'#ffcd00':'#006aa7';
      const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
      tri(a,b,d,c);tri(d,b,e,c);
    }
    const cloth=surface('Schwedische Flagge',xyz,rgb),pos=cloth.geometry.attributes.position;
    const origin=pos.array.slice();
    root.userData.wave=t=>{
      for(let i=0;i<pos.count;i++){
        const u=(X-.053-origin[3*i])/2.88;
        pos.setZ(i,origin[i*3+2]+.16*u*(sin(9*u-2.95*t+origin[3*i+1]*.6)-sin(9*u+origin[3*i+1]*.6)));
      }
      pos.needsUpdate=true;cloth.geometry.computeVertexNormals();
    };
  }else if(ids.has('memorial')){
    // Grave lights on the east ledges, leaving the central path open.
    for(const [x,z]of [[-9.45,15.83],[-9.4,19.15],[-6.78,19.02],[-3.77,19.16],[-6.4,22.02],[-3.53,22.1],[2.55,19.02],[5.24,18.89],[-12.44,19.12]]){
      for(const sign of [-1,1]){
        const a=x+.2+sign*.168,b=z+.59;
        add('rod','#651c1a',a,.108,b,.081,.21,.081);
        add('rod','#caa066',a,.222,b,.086,.023,.086);
        lamp(a,.27,b,.042);
      }
    }
  }else{
    // A matched pair on the stone apron, beyond the swing of the door.
    const harvest=ids.has('harvest'),summer=ids.has('summer')||ids.has('john');
    const flowers=ids.has('pentecost')?['#ba1c38','#db3324','#ff7a56']:
      ids.has('easter')?['#fbeeda','#ffcc36','#ffffff']:ids.has('olof')?['#b4212e','#fff3ef','#edbe4a']:
      ['#fdf7e4','#4e74d6','#fef1de','#de7393','#ffe263'];
    for(const side of [-1,1]){
      const x=-1+1.65*side,z=12.74;
      const stone='#9b9284';
      add('pot',stone,x,.24,z,.34,.47,.34);
      add('rod','#c4b8a7',x,.475,z,.357,.076,.357);
      add('rod','#48331d',x,.522,z,.319,.025,.319);
      add('rod','#776958',x,.04,z,.305,.08,.305);
      if(harvest){
        for(let j=0;j<88;j++){
          const a=j*2.4,r=.305*Math.sqrt(random());
          const t=[x+r*cos(a),1.27+.29*random()-.42*r,z+r*sin(a)];
          const middle=[x+.29*r*cos(a),.84,z+.29*r*sin(a)];
          stem([t[0],.5,t[2]],middle,.009,'#b78736');
          stem(middle,t,.009,'#ddbc62');
          stem(t,[t[0]+r*cos(a)*.23,t[1]+.164,t[2]+r*sin(a)*.23],.022,j%2?'#edbf66':'#e4a241','leaf');
        }
        add('rod','#9e2924',x,.85,z,.096,.125,.096);
        for(let j=0;j<12;j++){
          const a=j*tau/12;
          add('round',j%3?'#aa3326':'#df9f3c',x+.245*cos(a),.58,z+.245*sin(a),.072,.068,.072);
        }
        continue;
      }
      for(let j=0;j<48;j++){
        const a=j*2.4,r=.438*Math.sqrt(random()),dx=r*cos(a),dz=r*sin(a);
        const t=[x+dx,.83+random()*.37-r*.55,z+dz];
        stem([x+dx*.38,.528,z+dz*.38],t,.006,'#465a29');
        stem([x+dx*.31,.53,z+dz*.31],[x+dx*1.3,t[1]-.052,z+dz*1.3],.052,j%2?'#3e642b':'#6d8b42','leaf',.023);
        const c=flowers[j%flowers.length],sz=.03+random()*.02;
        for(let i=0;i<6;i++){
          const b=i*tau/6;
          add('petal',c,t[0]+cos(b)*sz,t[1]+sin(b)*sz*.81,t[2]+sin(b)*sz*.55,sz*.7,sz*.69,sz*.6);
        }
        add('petal','#efab26',...t,sz*.58,sz*.56,sz*.72);
      }
      if(summer||ids.has('olof')){
        // Birch twigs tied with two narrow bands beside the doors.
        for(let j=0;j<9;j++){
          const a=j*2.4,r=random()*.48,tip=[x+cos(a)*r,1.56+random()*.69,z+sin(a)*r];
          stem([x,.53,z],tip,.013,'#77674a');
          for(let k=0;k<15;k++){
            const t=.37+k*.041,p=[x+t*r*cos(a),.53+t*(tip[1]-.53),z+t*r*sin(a)];
            stem(p,[p[0]+.149*cos(k*2.4),p[1]+random()*.18,p[2]+.151*sin(k*2.4)],.068,k%2?'#6c943e':'#8ba74c','leaf',.027);
          }
        }
        for(const s of [-1,1])stem([x,1.32,z+.196],[x+s*.24,.72,z+.38],.038,s===1?'#e4b93b':summer?'#3664b7':'#bd242a','ribbon',.004);
      }
    }
  }
  const forms={rod:()=>new T.CylinderGeometry(1,1,1,12),trunk:()=>new T.CylinderGeometry(.13,1,1,10),
    pot:()=>new T.CylinderGeometry(1,.7,1,18),round:()=>new T.IcosahedronGeometry(1,1),
    leaf:()=>new T.OctahedronGeometry(1).scale(1,.5,1),petal:()=>new T.IcosahedronGeometry(1,0),ribbon:()=>new T.BoxGeometry(2,1,2),
    light:()=>new T.IcosahedronGeometry(1,0)};
  for(const [shape,list]of items){
    const light=shape==='light';
    const m=light?new T.MeshBasicMaterial({toneMapped:false}):new T.MeshStandardMaterial({roughness:.74});
    const mesh=new T.InstancedMesh(forms[shape](),m,list.length);
    list.forEach(([mt,c],i)=>{mesh.setMatrixAt(i,mt);mesh.setColorAt(i,new T.Color(c));});
    mesh.name=root.name+' · '+shape;
    mesh.receiveShadow=!light;mesh.castShadow=!light&&shape!=='petal'&&shape!=='leaf';
    root.add(mesh);
  }
  if(bulbs.length){
    const g=new T.IcosahedronGeometry(1,0);
    const m=new T.MeshBasicMaterial({color:'#ffad55',opacity:.072,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const glow=new T.InstancedMesh(g,m,bulbs.length);
    bulbs.forEach(([x,y,z,r],i)=>glow.setMatrixAt(i,new T.Matrix4().makeScale(3*r,3*r,3*r).setPosition(x,y,z)));
    glow.name=root.name+' · halo';root.add(glow);
  }
  return root;
}

