import * as T from 'three';
import {Batch} from './architecture.js';
import {finish} from './surfaces.js';
export function bankwerk(model,details,images){
 
 model.traverse(o=>{
   if(o.userData.category==='interior'&&o.isMesh&&/^(Bankmalerei|Bankfassung|Bankprofile|Dunkles Eichenholz)/.test(o.material.name)){
     o.visible=false;
   }
   if(o.name==='Detail · Gestühl')o.visible=false;
 });
 
 const root=new T.Group();root.name='Bänke im Schiff und Chor';details.add(root);
 const B=new Batch(root);
 const wood=color=>finish(new T.MeshStandardMaterial({color}),'timber');
 const ivory=wood('#e3d9c4'),iv2=wood('#c8bda5'),green=wood('#44666a'),dark=wood('#263e41'),red=wood('#9a4632'),ink=wood('#242225');
 const cushion=new T.MeshStandardMaterial({color:'#aa2635',roughness:.98});
 const panels=images.map(map=>finish(new T.MeshStandardMaterial({map,side:T.DoubleSide,color:map?0xffffff:0x67807a}),map?"":"timber"));
 const box=(m,x,y,z,w,h,d,yaw=0,roll=0)=>B.add('Bankwerk','box',m,x,y,z,w,h,d,yaw,0,roll);
 let id=0;
 function face(x,z,yaw,w,choir,post,hinges){
   const f=(m,u,y,s,a,b,c,r=0)=>box(m,x+u*Math.cos(yaw)+s*Math.sin(yaw),y,z-u*Math.sin(yaw)+s*Math.cos(yaw),a,b,c,yaw,r);
   f(green,0,.49,0,w-.008,.854,.064);
   f(dark,0,.055,0,w+.001,.108,.098);
   for(const [y,m,h,d]of [[.116,green,.029,.092],[.865,red,.013,.081],[.886,iv2,.027,.093],[.916,green,.034,.105],[.943,ivory,.021,.113]])f(m,0,y,0,w,h,d);
   const mesh=new T.Mesh(new T.PlaneGeometry(w-.127,.683),panels[(choir?3:0)+(id++%3)]);
   mesh.name='Marmorierte Kassetten';mesh.position.set(x+.034*Math.sin(yaw),.494,z+.034*Math.cos(yaw));mesh.rotation.y=yaw;root.add(mesh);
   for(let s of [-1,1]){
     f(dark,s*(w/2-.06),.492,.036,.012,.697,.013);
     f(iv2,0,.493+s*.35,.035,w-.11,.014,.013);
     if(hinges){
      f(ink,-w/2+.088,.483+s*.264,.049,.112,.018,.016);
      f(ink,-w/2+.051,.483+s*.264,.051,.021,.054,.022);
     }
     if(s>0&&!post)continue;
     const u=s*w/2;
     f(ivory,u,.488,.023,.082,.745,.062);
     for(const du of [-.018,0,.018])f(iv2,u+du,.526,.054,.008,.497,.009);
     for(const y of [.242,.796,.844])f(iv2,u,y,.027,.098,.025,.079);
     f(red,u,.182,.056,.049,.049,.009,.7854);
     f(ivory,u,.182,.063,.021,.021,.008,.7854);
   }
   if(hinges)B.add('Schmiedeknauf','ball',ink,x+(w/2-.077)*Math.cos(yaw)+.066*Math.sin(yaw),.784,z-(w/2-.077)*Math.sin(yaw)+.066*Math.cos(yaw),.041,.041,.041);
 }
 function block(a,b,n,side,choir=false){
   const pitch=(b-a)/n;
   for(let j=0;j<n;j++){
     let start=a+j*pitch,end=start+pitch,x=(start+end)/2;
     let ext=choir?(j===0?1.82:j===1?2.29:2.57):5.61;
     let lo=choir?.99:3.71;
     let spans;
     if(!side){
       ext=a<0?2.15:2.08;
       let cut=a<0?(start< -3.29&&end> -4.71?.74:0):start<1.27?.95:start<2.73?.75:0;
       spans=cut?[[-ext,-cut],[cut,ext]]:[[-ext,ext]];
     }else spans=side<0?[[-ext,-lo]]:[[lo,ext]];
     for(const dir of side?[-side]:[-1,1]){
       face(x,side?side*lo:dir*ext,dir===1?0:Math.PI,pitch,choir,dir===1?j===n-1:j===0,true);
     }
     for(const [l,r]of spans){
       let z=(l+r)/2,d=r-l;
       box(dark,x,.039,z,pitch,.078,d);
       box(iv2,start+.075,.48,z,.049,.83,d-.06,0,.097);
       box(ivory,start+.035,.903,z,.11,.041,d-.044);
       box(ivory,start+.27,.429,z,.421,.048,d-.081);
       B.add('Weinrote Sitzkissen','cushion',cushion,start+.291,.478,z,.398,.055,d-.121,0,0,0,j%2?0xf9ebe4:0xffffff);
       for(const y of [.525,.816])box(ivory,start+.077-(y-.49)*.095,y,z,.073,.028,d-.041);
       for(let k=0;k<=Math.ceil(d/.92);k++){
        let zz=l+.079+(d-.158)*k/Math.ceil(d/.92);
        box(iv2,start+.227,.235,zz,.326,.361,.036);
        box(ivory,start+.058,.677,zz,.075,.29,.034,0,.097);
       }
       if(side)box(iv2,x,.481,side*ext,pitch,.884,.04);
       if(spans.length>1)box(green,x,.461,l<0?r:l,pitch,.841,.033);
       for(let e of [-1,1])if((e<0&&j===0)||(e>0&&j===n-1)){
         let m=Math.max(2,Math.round(d/.72)),width=d/m;
         for(let q=0;q<m;q++)face(e<0?start-.008:end,z+e*(d/2-(q+.5)*width),e*Math.PI/2,width,false,q===m-1,false);
       }
     }
   }
 }
 block(-7.93,-1.98,7,0);block(.245,4.76,5,0);
 block(-8.14,-3.18,6,1);block(.28,4.52,5,1);
 block(-6.12,4.53,12,-1);
 for(let side of [-1,1])block(6.96,10.008,4,side,true);
 B.build();
}
