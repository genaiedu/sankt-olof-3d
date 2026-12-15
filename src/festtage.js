// Botanical studies for the four close passes. Each organ has its own local
// frame and curvature. No camera-facing billboards or sampled photographs.
import * as T from 'three';
import {seeded} from './surfaces.js';
const {sin,cos,sqrt,PI,pow}=Math,tau=2*PI;
const v=(...p)=>new T.Vector3(...p),Y=v(0,1,0),X=v(1,0,0),C=c=>new T.Color(c);
const offset=(p,...args)=>{let r=p.clone();for(let i=0;i<args.length;i+=2)r.addScaledVector(args[i],args[i+1]);return r};
function axes(n){
  const u=n.clone().cross(Math.abs(n.y)>.92?X:Y).normalize(),w=n.clone().cross(u).normalize();
  return a=>offset(v(),u,cos(a),w,sin(a));
}
export function festtage(root,ids,outside){
 const spring=ids.has('easter');
 if(!spring&&!ids.has('harvest'))return root;
 const rand=seeded(spring?7811:5527),rnd=(a,b)=>a+(b-a)*rand(),pick=l=>l[Math.floor(rand()*l.length)];
 const pos=[],rgb=[],idx=[],skins=[];
 const scale=(c,k)=>C(c).multiplyScalar(k);
 function grid(h,w,f){
   let count=pos.length/3;
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
     let [p,c]=f(j/h,i/w);pos.push(p.x,p.y,p.z);rgb.push(c.r,c.g,c.b);
     const k=count+j*(w+1)+i;
     if(i&&j)idx.push(k-w-2,k-w-1,k,k-w-2,k,k-1)
   }
 }
 function stem(p,q,r,color,end=r*.8,sides=5){
   const n=q.clone().sub(p).normalize(),axis=axes(n);
   grid(1,sides,(t,a)=>[offset(t?q:p,axis(tau*a),t?end:r),scale(color,t?1:.74)])
 }
 function oval(p,normal,r,h,color,detail=4){
   const n=normal.clone().normalize(),axis=axes(n);
   grid(detail,detail*2,(t,a)=>[offset(p,n,-h*cos(PI*t),axis(a*tau),r*sin(PI*t)),scale(color,.69+.38*t)])
 }
 const greens=[0x3c5a2a,0x59712e,0x779242,0x446132,0x809952,0x526d28];
 function leaf(p,q,width,color=pick(greens),rise=.053,roll=rnd(-.8,.8),pleat=0){
   const n=q.clone().sub(p).normalize(),side=axes(n)(roll),phase=rand()*6;
   grid(7,4,(t,s)=>{
     const u=s*2-1,w=width*pow(sin(PI*t),.69)*(1+pleat*sin(t*24));
     const r=p.clone().lerp(q,t);
     r.y+=rise*sin(PI*t)+w*(.29*Math.abs(u)+.14*u*sin(6*t+phase));
     return [offset(r,side,w*u,n,.009*sin(PI*t)*u),scale(color,(.58+.47*t)*(u===0?1.32:1)+.09*u)]
   });
 }
 function twig(o,p,berries=false){
   stem(o,p,.0037,0x6a542d,.0015);
   const d=p.clone().sub(o).normalize(),basis=axes(d);
   for(let i=0;i<9;i++){
     let a=2.4*i,b=o.clone().lerp(p,.2+.095*i),k=1.15-.055*i;
     let end=offset(b,basis(a),rnd(.038,.061)*k,d,.047*k);
     if(berries&&i>1){
       stem(b,end,.0016,0x654425,.0008);
       for(let j=0;j<4;j++)oval(offset(end,basis(j*2.39),.010,d,j*.003),d,rnd(.006,.009),.010,pick([0xa82a19,0xc84819,0xd95619,0x851c22]),3);
     }else leaf(b,end,.017*k,pick(greens),.008,a*.41);
   }
 }
 // Recurved perianth segments, crinkled corona and separate pollen-bearing filaments.
 function flower(p,n,r,kind,cream=false){
   n=n.clone().normalize();const axis=axes(n),lily=kind==='lily',sun=kind==='sun',small=kind==='small';
   const cnt=sun?22:small?8:6,phi=tau*rand(),width=sun?.143:small?.29:lily?.34:.401;
   for(let i=0;i<cnt;i++){
     const a=phi+tau*i/cnt+rnd(-.08,.08),d=axis(a),s=axis(a+PI/2);
     const len=r*rnd(.88,1.08),angle=rnd(-.18,.15),outer=i%2;
     const shade=pick(sun?[0xef8f0c,0xffbd19,0xe68b0d,0xf6a621]:cream||lily?[0xfff8e5,0xfffeed,0xfffdfc]:[0xffda28,0xffed68,0xffdc27,0xffc620]);
     grid(sun||small?5:9,4,(t,x)=>{
       let u=2*x-1,bulge=pow(sin(PI*t),.67),w=len*width*bulge*(.66+.73*t);
       let bend=lily?.64*sin(t*2.08)+.23*t-.19*t**5:.18*sin(PI*t)+.06*t;
       let rise=bend+(angle-.12*outer)*t+.12*u*u*bulge+.022*sin(7*t+i)*u;
       const q=offset(p,d,len*((sun?.29:.034)+(sun?.71:.96)*t),s,w*u,n,len*rise);
       let col=C(lily?0xb7bd60:sun?0xaa3e0a:0xe8930f).lerp(C(shade),Math.min(1,t*2.3));
       return [q,col.multiplyScalar((.76+.30*t+.061*Math.abs(u))*(u===0?.955:1))];
     })
   }
   if(sun){
    oval(p,n,r*.395,r*.162,0x532810,7);
    for(let i=0;i<54;i++){
      const u=sqrt(i/54);oval(offset(p,axis(i*2.39996),r*.375*u,n,r*(.068+.096*sqrt(1-u*u))),n,r*.047,r*.045,i>42?0xc47114:pick([0x8c4a15,0x552610,0x67330f]),3);
    }
    return;
   }
   if(small){oval(offset(p,n,r*.131),n,r*.24,r*.155,0xf2ab1a);return}
   if(!lily){
    grid(6,24,(t,u)=>{
      const a=u*tau,z=t*t*t,w=.159+.144*t+.143*z+.032*z*cos(a*8)+.018*sin(6*a);
      return [offset(p,n,r*(.029+.631*t+.043*z*sin(8*a)),axis(a),r*w),
       C(0x9d4405).lerp(C(cream?0xffbe1e:0xff9f09),sqrt(t)).multiplyScalar(.95+.125*cos(a*6))];
    })
   }
   for(let i=0;i<6;i++){
     let dir=axis(i*tau/6),tip=offset(p,n,r*(lily?rnd(.78,1.02):.45),dir,r*(lily?.21:.099));
     stem(p,tip,.00136,0xe4c971,.0009);oval(tip,dir,r*.032,r*.092,lily?0xab5019:0xefaf17,3)
   }
 }
 function easter(o,front,right){
   let w=outside?.36:.243,foot=o.clone();foot.y+=outside?.004:.171;
   for(let i=0;i<(outside?124:40);i++){
     let a=i*2.4,r=rnd(.53,1.29),dir=offset(v(),right,cos(a),front,sin(a));
     let start=offset(foot,dir,outside?rnd(.03,.257):.043);
     let end=offset(foot,dir,w*r,Y,rnd(.14,outside?.59:.378)-.18*r);
     leaf(start,end,outside?rnd(.012,.024):rnd(.016,.039),pick(greens),rnd(.054,.14),rnd(-1.3,1.3));
   }
   for(let i=0;i<(outside?41:15);i++){
     const a=2.399*i,rad=sqrt((i+.6)/(outside?41:15)),dx=cos(a)*rad,dz=sin(a)*rad;
     const hi=(outside?.696:.502)-rad*(outside?.31:.23)+rnd(-.082,.071)+dx*.06;
     let p=offset(foot,right,dx*w,front,dz*w*.81,Y,hi);
     let start=offset(foot,right,dx*w*(outside?.65:.14),front,dz*w*(outside?.65:.14));
     const dir=offset(v(),front,rnd(.46,1)+dz*.57,right,dx*1.25+rnd(-.43,.43),Y,rnd(-.08,.64)+.4*(1-rad)).normalize();
     const hook=offset(p,dir,-.042,Y,.022);
     stem(start,hook,.0046,0x658032,.0037);stem(hook,p,.0039,0x809142,.0034);
     let lily=!outside&&i%3!==2;
     flower(p,dir,lily?rnd(.081,.11):rnd(.052,.073),lily?'lily':'daffodil',i%4===0||i%5===3);
   }
   for(let j=0;j<(outside?10:7);j++){
     let a=j*2.4,r=rnd(.3,.96),dir=offset(v(),right,cos(a),front,sin(a)),top=offset(foot,dir,r*w,Y,rnd(.31,outside?.64:.52));
     let n=offset(dir,Y,2).normalize();stem(foot,top,.0033,0x628234);
     oval(offset(top,n,.034),n,.016,.051,pick([0xe5e998,0xe4df69,0xf7e4a5]),6);
     leaf(top,offset(top,n,.074,front,.015),.013,0x91a158,.004);
   }
   if(!outside)for(let s of [-1,1]){
     let top=offset(foot,right,s*.234,front,-.054,Y,s===1?.559:.442);
     twig(foot,top);
     for(let j=0;j<15;j++){
       let p=foot.clone().lerp(top,.42+.042*j),q=offset(p,front,rnd(-.04,.04),right,rnd(-.07,.07),Y,rnd(.012,.042));
       stem(p,q,.0014,0x6b833f);flower(q,front,.018,'small',true)
     }
   }
 }
 // Recessed stalks, irregular lobes and a blush over the ground colour.
 function fruit(p,r,k){
   let pumpkin=k===2,rot=rnd(0,6),n=v(rnd(-.19,.19),1,rnd(-.14,.14)).normalize(),axis=axes(n);
   const main=[0xd3321b,0xacc141,0xd66a18,0xed9b23][k],sunny=[0xf59a37,0xf5c951,0xf9aa25,0xffdb60][k];
   const from=idx.length;
   grid(16,32,(t,x)=>{
     const a=tau*x+rot,ang=t*PI,lobe=cos((pumpkin?10:5)*a),s=sin(ang);
     let w=s*(1+(pumpkin?.09:.022)*lobe+(t-.5)*.242);
     const y=-cos(ang)*(pumpkin?.85:1)+(pumpkin?.10:.20)*Math.exp(-t*t*145)-(pumpkin?.09:.25)*Math.exp(-160*(t-1)**2)+lobe*.023;
     let light=.22+.20*sin(a+1.6)+.057*sin(a*16+t*9)+.1*s;
     return [offset(p,n,r*y,axis(a),r*w),C(main).lerp(C(sunny),light).multiplyScalar((.54+.53*t)*(.95+(pumpkin?.185:.04)*lobe))];
   });
   skins.push(...idx.splice(from));
   const tip=offset(p,n,r*1.22,X,.009);
   stem(offset(p,n,r*.62),tip,pumpkin?.011:.0031,pumpkin?0x70662f:0x5d3719,.003);
   if(!pumpkin)leaf(offset(tip,n,-.007),offset(tip,axis(rot),r*1.09,Y,-.009),.014,pick(greens),.009);
 }
 function wheat(p,dir,size){
   const axis=axes(dir),k=size,shade=pick([0xdcb464,0xe3aa4a,0xf0cf7e,0xd09b46,0xf1c373]);
   stem(p,offset(p,dir,k*.128),.0025,shade,.0009);
   for(let j=0;j<14;j++){
     let a=j*2.88,d=axis(a),q=offset(p,d,k*.006,dir,k*j*.0085),n=offset(dir,d,.59).normalize();
     const w=1-.28*(j/14)**3;
     oval(q,n,k*.0056*w,k*.015*w,scale(shade,j%3===0?.85:1.04),3);
     if(j%2===0)stem(q,offset(q,dir,k*rnd(.032,.077),d,k*.012),.00092,0xffde90,.00012,3);
   }
 }
 function tie(p,r,right,front){
   for(let k=0;k<6;k++){
     const a=k===0||k===5?0xd4a248:0x972332;
     grid(1,28,(t,s)=>[offset(p,Y,r*(k+t-3)*.116,right,r*(1+.044*cos(6*s*tau))*cos(s*tau),front,r*(1+.044*cos(6*s*tau))*sin(s*tau)),C(a)]);
   }
   const q=offset(p,front,r*1.09);oval(q,Y,.027,.02,0xad2633,5);
   for(let k of [-1,1]){
     grid(16,4,(t,s)=>[offset(q,right,r*k*(1.9*sin(PI*t)+.06),front,r*.46*sin(2*PI*t),Y,r*(.39*sin(t*tau)+(s-.5)*.45)),C(s===0||s===1?0xddad57:0xa92633)]);
     grid(10,4,(t,s)=>[offset(q,right,r*k*(1.24*t+.24*sin(t*4)+(s-.5)*.59),front,r*(.34*sin(9*t)+1.62*t),Y,-t*r*(k===1?2.54:2.08)+.01*Math.abs(2*s-1)),C(s===0||s===1?0xdfb363:0x8c1c29)]);
   }
 }
 function harvest(o,front,right,s){
   let size=outside?1.44:1,base=offset(o,Y,.002),waist=offset(base,Y,size*.265);
   let count=outside?87:49;
   for(let j=0;j<count;j++){
     let a=j*2.39996,rad=sqrt((j+.56)/count),d=offset(v(),right,cos(a),front,sin(a));
     const h=size*((s>0?.723:.684)-.218*rad**1.8+rnd(-.088,.054));
     let start=offset(base,d,size*rad*.105),knot=offset(waist,d,.057*rad*size),top=offset(base,d,rad*size*.218,Y,h,right,.033*s);
     let bend=offset(knot.clone().lerp(top,.58),Y,.034,d,-.016);
     let tint=pick([0xb88132,0xdbae51,0xb99746,0xca9f48,0xe2bc6e]);
     stem(start,knot,.0044*size,tint,.0036*size);stem(knot,bend,.0037*size,tint,.0031*size);stem(bend,top,.0031*size,tint,.0024*size);
     wheat(top,top.clone().sub(bend).normalize(),rnd(.82,1.1)*size**.43);
     if(j%3===0)leaf(knot,offset(bend,d,.107*size,Y,-.044),.011,tint,.042);
   }
   // A leafy collar and a hand-tied band, with rowan sprigs between the ears.
   tie(waist,.064*size,right,front);
   for(let j=0;j<23;j++){
     let a=j*2.4,d=offset(v(),right,cos(a),front,sin(a)),q=offset(base,d,(outside?.38:.23)*rnd(.79,1.17),Y,rnd(.03,.17));
     twig(base,q,j%3===1);
     if(j%2===0)twig(offset(base,Y,.12),offset(q,Y,rnd(.18,.37),front,-.06),j%4===0);
     leaf(base,offset(q,d,.04,Y,-.051),.052,pick([0x586428,0x997631,0x565c21,0x934120,0xa65f24]),.087,a,.12);
   }
   // Deliberately unequal clusters on the two sides of the altar.
   for(let [x,h,z,r] of [[-.121,.354,.058,.081],[.144,.412,.035,.092],[.226,.298,.117,.059]]){
     if(x>.2&&s<0&&!outside)continue;
     let p=offset(base,right,x*s*size,Y,(h+rnd(-.043,.044)+(s<0?.024:0))*size,front,z*size);
     let n=offset(front,right,x*3.1*s,Y,rnd(.04,.31)).normalize();
     stem(base,p,.006,0x5c6929);flower(p,n,r*size**.58*(s<0?1.18:1.04),'sun');
   }
   if(outside){
     for(let j=0;j<11;j++){
       let a=j*tau/11,q=offset(base,right,.239*cos(a),front,.239*sin(a));
       let r=j===3||j===6?.084:rnd(.054,.066);
       fruit(offset(q,Y,r*.87),r,j===3||j===6?2:[0,1,0,3][j%4]);
     }
   }else{
     const group=s>0?
       [[-.268,.114,.057,1],[-.172,.202,.064,0],[-.049,.227,.068,0],[-.102,.154,.059,3,.091],[.134,.124,.088,2],[.244,.20,.052,0]]:
       [[-.172,.115,.065,0],[-.216,.223,.058,3],[-.072,.19,.075,2],[.103,.195,.066,1],[.229,.147,.067,0],[.176,.063,.056,0,.068]];
     for(let [dx,dz,r,k,y=0] of group){
       fruit(offset(base,right,dx*s,front,dz,Y,r*(k===2?.79:.87)+y-.003),r,k);
     }
     for(let i=0;i<12;i++){
       let d=offset(v(),right,cos(i*2.39),front,sin(i*2.39));
       leaf(offset(base,Y,.088),offset(base,d,rnd(.216,.318),Y,rnd(.002,.059)),rnd(.021,.036),pick(greens),.031)
     }
   }
 }
 function planter(x,z){
   const o=v(x,0,z),axis=axes(Y);
   let last=[.0,.22];
   for(let [height,r,col,groove]of [[.046,.243,0x857363],[.076,.248,0xb8a690],[.104,.219,0x91806d],[.15,.202,0x726155],[.194,.254,0x9a8b7b],[.384,.325,0xb5a490,.015],[.412,.327,0x807364],[.435,.347,0x9b8a78],[.451,.343,0x594e43],[.492,.354,0xb7a58d],[.507,.334,0xcbbb9e],[.507,.292,0xb3a282],[.476,.292,0x705e4d],[.477,.00001,0x392919]]){
     let [y0,r0]=last;
     grid(2,120,(t,u)=>[offset(o,Y,y0+(height-y0)*t,axis(tau*u),r0+(r-r0)*t+(groove||0)*sin(PI*t)*cos(24*tau*u)),scale(col,(1+.034*sin(u*83))*(groove?.91+.14*cos(24*tau*u):1))]);
     last=[height,r];
   }
   return offset(o,Y,.481);
 }
 for(let s of [-1,1]){
   if(!outside&&spring&&s<0)continue;
   const o=outside?planter(-1+1.65*s,12.74):spring?v(14.14,1.342,.396):v(14.29,1.342,s*.46);
   const front=outside?v(0,0,1):v(-1,0,0),right=outside?v(1,0,0):v(0,0,1);
   if(spring)easter(o,front,right);else harvest(o,front,right,s);
 }
 let g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(idx);g.computeVertexNormals();
 const detail=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
 detail.name=spring?'Lilien und Narzissen':'Ähren, Eberesche und Erntegaben';
 root.add(detail);
 if(skins.length){
  // Separate material only on fruit skin, leaving the stalks matte.
  const peel=new T.BufferGeometry();
  peel.setAttribute('position',g.attributes.position);peel.setAttribute('color',g.attributes.color);
  peel.setIndex(skins);peel.computeVertexNormals();
  const fruit=new T.Mesh(peel,detail.material);fruit.name='Fruchtschale';root.add(fruit);
 }
 return root;
}
