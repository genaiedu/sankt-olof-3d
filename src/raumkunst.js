import * as T from 'three';
import {Batch} from './architecture.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from './surfaces.js';
export function raumkunst(model,details,painting){

 model.updateMatrixWorld(true);
 model.traverse(o=>{
   if(!o.isMesh)return;
   if(o.name.startsWith('Kronleuchter ·')||/^interior_\|_(Kerzenflamme|Messing|Kerzenwachs|Schmiedeeisen)/.test(o.name))o.visible=false;
   if(painting&&o.name==='Bemalte Gewölbekappen')o.material=new T.MeshStandardMaterial({map:painting,side:T.DoubleSide});
   if(o.name.startsWith('Kanzel ·')&&o.material.metalness>.38){
     o.material=o.material.clone();o.material.metalness=.31;o.material.color.set('#dcc599');
   }
   if(o.name==='Trinitätsaltar · Gnadenstuhl'||o.name==='Anna selbdritt'||o.name==='Olaf mit Krone und Axt'||o.name.startsWith('Marienaltar · Flügel')||o.name==='Maria mit dem Kind'){
     o.material=o.material.clone();o.material.color.multiplyScalar(o.name.startsWith('Olaf')?1.32:1.04);
   }
 });
 const B=new Batch(details),mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.48,side:T.DoubleSide});
 const brass=mat('#ceaa71',.83),shade=mat('#906735',.63),black=mat('#292422'),wax=mat('#fff6de'),glow=new T.MeshStandardMaterial({color:0xfff1b7,emissive:0xffcd6e,emissiveIntensity:2.6,name:'Kerzenflamme'}),clay=mat('#c0876d'),wood=mat('#5d4031'),ivory=mat('#ede6da'),plate=mat('#474950'),velvet=mat('#4b1824');
 function add(m,shape,...p){B.add(m===glow?'Lampen · light':'Raum · Ausstattung',shape,m,...p)}
 const box=(m,...p)=>add(m,'box',...p),ball=(m,...p)=>add(m,'ball',...p),rod=(m,x,y,z,d,h)=>add(m,'rod',x,y,z,d,h,d);
 const grouped=new Map();
 function solid(m,g){if(!grouped.has(m))grouped.set(m,[]);grouped.get(m).push(g)}
 function stem(m,ps,r,n=16){solid(m,new T.TubeGeometry(new T.CatmullRomCurve3(ps.map(p=>new T.Vector3(...p))),n,r,5,false))}
 function turning(m,x,y,z,profile,scale=1){solid(m,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r*scale,h*scale)),20).translate(x,y,z))}
 // Baroque brass chandeliers: turned central spindle, lower globe, separate
 // S-curves, two ranks of drip pans and central lamps. Outer tapers are unlit.
 const ta=2*Math.PI;
 model.userData.lightCentres=[];
 for(let [x,y,z]of [[-4.25,4.12,-3],[-6,3.8,3],[0,3.8,-3],[0,3.8,3],[5,3.8,-3],[5,3.8,3],[10.05,3.75,0]]){
   model.userData.lightCentres.push([x,y,z]);
   const top=x>8?6:7.3;
   rod(black,x,(top+y+.5)/2,z,.018,top-y-.5);
   for(let i=0;i<4;i++){let h=y+.78+i*.34;rod(black,x,h,z,.027,.072);ball(shade,x,h+.048,z,.036,.048,.036)}
   for(let s of [-1,1]){
     add(black,'rod',x+s*.047,y+1.44,z,.073,.131,.073,0,0,.98*s);
     ball(glow,x+s*.101,y+1.399,z,.056,.054,.056);
   }
   turning(brass,x,y,z,[[0,-.806],[.039,-.782],[.046,-.749],[.027,-.73],[.043,-.712],[.025,-.69],[.091,-.671],[.133,-.639],[.168,-.585],[.179,-.53],[.191,-.528],[.191,-.517],[.18,-.512],[.17,-.457],[.131,-.4],[.078,-.372],[.07,-.35],[.129,-.33],[.137,-.307],[.089,-.296],[.08,-.199],[.108,-.175],[.068,-.157],[.042,-.094],[.09,-.054],[.096,-.009],[.034,.058],[.034,.127],[.096,.154],[.103,.181],[.077,.203],[.07,.258],[.095,.272],[.061,.297],[.026,.338],[.061,.402],[.065,.468],[.088,.483],[.045,.517],[.033,.588],[.07,.625],[.029,.66],[.028,.727],[0,.744]]);
   for(let i=0;i<2;i++){
     let h=y-.261+i*.463,S=i?.71:1,N=i?8:12;
     for(let j=0;j<N;j++){
       const a=ta*(j+.45*i)/N,c=Math.cos(a),s=Math.sin(a);
       const P=(d,v,k=0)=>[x+S*(d*c-k*s),h+v*S,z+S*(d*s+k*c)];
       stem(brass,[[.048,.025],[.219,.088],[.315,.026],[.454,-.085],[.587,-.076],[.696,-.015],[.721,.082]].map(t=>P(...t)),.012*S);
       stem(brass,[[.085,-.046],[.2,-.134],[.327,-.121],[.452,.068],[.416,.165],[.337,.122],[.39,.075]].map(t=>P(...t)),.008*S);
       stem(brass,[[.715,.045],[.658,.05],[.619,.003],[.737,-.085],[.775,-.057]].map(t=>P(...t)),.007*S);
       let [u,v,w]=P(.72,.072);
       turning(brass,u,v,w,[[.018,-.015],[.028,.008],[.048,.025],[.086,.034],[.093,.045],[.091,.052],[.056,.048],[.027,.049],[.027,.084],[.034,.087],[.032,.098],[0,.099]],.91);
       rod(wax,u,v+.193,w,.031,.208);rod(black,u,v+.304,w,.0028,.012);
       if(j%2===0){let [bx,by,bz]=P(.175,.129);rod(shade,bx,by,bz,.038,.086);ball(glow,bx,by+.063,bz,.048,.072,.048)}
     }
   }
 }
 // The grille above the Trinity includes dark openwork instead of a
 // heavy gold band. The little lappets in the linen have separate shadows.
 box(ivory,.157,.997,0,.722,.018,1.697);
 box(ivory,-.191,.936,0,.014,.126,1.695);
 for(let i=-21;i<=21;i++)box(ivory,-.191,.873,i*.039,.011,.029,.029,0,.785);
 for(let i=-5;i<=5;i++){
   let z=i*.084;
   for(let j=0;j<3;j++){
     let h=3.751+.053*j-.43*z*z;
     for(let s of [-1,1])stem(j%2?wood:black,[[.553,h,z],[.557,h+.034,z+.031*s],[.552,h+.009,z+.039*s],[.551,h+.015,z+.022*s]],.0048,9)
   }
 }
 // Small devotional vessels on the side altars, oak crest on St Anne.
 const leaves=mat('#59613b'),ceramic=mat('#788272'),rose=mat('#e1c287');
 function posy(x,y,z,sz=1){
   turning(ceramic,x,y,z,[[.032,0],[.045,.014],[.042,.065],[.029,.085],[.032,.094]],sz);
   for(let j=0;j<17;j++){
    const a=ta*j/17,d=(.058+.028*Math.sin(8*j))*sz,h=(.146+.051*Math.sin(j*3.71))*sz;
    let u=x+d*Math.sin(a),v=z+d*Math.cos(a);
    stem(leaves,[[x,y+.065*sz,z],[x+.57*(u-x),y+.113*sz,z+.57*(v-z)],[u,y+h,v]],.0019,5);
    add(leaves,'ball',u,y+h-.018,v,.021*sz,.068*sz,.011*sz,a,1.14);
    if(j%3===0)for(let k=0;k<5;k++)ball(k?ivory:rose,u+.011*Math.sin(1.6*k),y+h+.012,v+.011*Math.cos(1.6*k),.015,.019,.016);
   }
 }
 posy(.155,1.01,0);posy(-2.87,.928,5.08,.87);posy(5.979,.854,-5.195,.91);
 for(let i=-2;i<=2;i++){
   box(wood,-2.5+i*.128,2.214,5.344,.076,.076,.058,0,0,.7854);
   ball(clay,-2.5+i*.128,2.267,5.344,.029,.034,.029);
 }
 // Dark board with a gilt shell by the font and its counterpart in the choir.
 function board(x,y,z,yaw,w,h){
   const f=(m,u,v,d,a,b,t)=>box(m,x+u*Math.cos(yaw)+d*Math.sin(yaw),y+v,z-u*Math.sin(yaw)+d*Math.cos(yaw),a,b,t,yaw);
   f(wood,0,0,0,w,h,.051);f(plate,0,0,.029,w-.066,h-.057,.012);
   for(let s of [-1,1]){f(brass,0,s*(h/2-.022),.041,w-.022,.016,.014);f(brass,s*(w/2-.021),0,.041,.016,h-.025,.014)}
   for(let j=-4;j<=4;j++){let u=j*.033;add(brass,'ball',x+u*Math.cos(yaw),y+h/2+.011+.035*Math.cos(.54*j),z-u*Math.sin(yaw),.043,.114,.048,yaw,0,-.165*j)}
 }
 board(7.498,2.09,-3.18,-Math.PI/2,.757,.972);board(12.04,2.152,2.668,Math.PI,.655,1.107);
 for(let s of [-1,1]){
   box(ivory,13.935,.494,s*2.554,1.61,.64,.084);
   for(let j=-23;j<=23;j++)box(ivory,13.935+.034*j,.501,s*2.503,.026,.594,.021);
   for(let x of [10.286]){
     let z=2.335*s;
     for(let k of [-1,1])for(let t of [-1,1])box(wood,x+k*.178,t===1?.433:.209,z+t*.171*s,.033,t===1?.856:.414,.033);
     box(wood,x,.413,z,.404,.061,.407);box(black,x,.453,z,.408,.022,.407);
     for(let y of [.516,.827])box(wood,x,y,z+.168*s,.394,.033,.026);
     for(let k of [-1,1])box(wood,x+k*.085,.686,z+.17*s,.209,.017,.024,0,0,k*.25);
     solid(wood,new T.TorusGeometry(.049,.009,6,16).translate(x,.689,z+.169*s));
   }
 }
 // Closed black baby grand, positioned between pulpit and south window.
 const ebony=mat('#171725',.22);
 let outline=new T.Shape();outline.moveTo(-.64,-.56);outline.lineTo(.65,-.56);outline.lineTo(.65,-.23);
 outline.bezierCurveTo(.65,.3,.04,.14,.006,.74);outline.bezierCurveTo(-.03,1.18,-.64,1.18,-.64,.74);outline.closePath();
 const lid=new T.ExtrudeGeometry(outline,{depth:.208,bevelThickness:.009,bevelSize:.011,bevelSegments:2});
 lid.rotateX(-Math.PI/2);lid.rotateY(-Math.PI/2);lid.translate(5.31,.627,4.837);solid(ebony,lid);
 for(let [x,z]of [[4.83,4.27],[4.83,5.397],[6.04,4.447]]){
   box(ebony,x,.337,z,.055,.593,.055);ball(shade,x,.044,z,.074,.068,.071);
 }
 box(ebony,4.69,.693,4.841,.182,.062,1.283);
 for(let j=0;j<52;j++){
   box(ivory,4.67,.731,4.26+j*.0226,.14,.023,.0219);
   if(![2,6].includes(j%7))box(black,4.689,.747,4.273+j*.0226,.076,.024,.011);
 }
 // Stepped pier capitals. Narrow original bands remain visible behind.
 for(let s of [1])for(let y of [2.78,3.012]){
    box(clay,12,y,2.645*s,.794,.059,.175);
    box(ivory,12,y-.053,2.647*s,.815,.044,.162);
 }
 for(let [m,gs] of grouped){
   const part=new T.Mesh(mergeGeometries(gs),m);part.name=m===brass?'Barockleuchter · Messing':'Ausstattung · Formarbeit';details.add(part);
 }
 B.build();
}
