import * as T from 'three';
import {finish,seeded} from './surfaces.js';
// This tile repeats in metres on the existing floor mesh. No overlaid
// coplanar surface at the threshold. Stone slabs are in the same UV field.
export function paving(model){
 const canvas=document.createElement('canvas'),density=window.matchMedia('(max-width: 800px)').matches?64:128;
 canvas.width=32*density;canvas.height=16*density;
 const c=canvas.getContext('2d'),rnd=seeded(717);
 c.scale(density,density);c.translate(11,7);
 c.fillStyle='#bcaa92';c.fillRect(-11,-7,32,16);
 for(let j=-28;j<36;j++)for(let i=-37;i<72;i++){
   const k=rnd();
   c.fillStyle='rgb('+[135+k*53,72+k*41,46+k*35].map(Math.round).join(',')+')';
   c.fillRect((i+(j%2)*.5)*.315+.004,j*.259+.004,.307,.251);
 }
 for(let j=0;j<4;j++){
   c.save();c.translate(-1.19,-3.62+j*1.745);c.fillStyle=j%2?'#4e4540':'#554d49';
   c.fillRect(-.892,.006,1.784,1.733);c.lineWidth=.009;c.strokeStyle='#998675';
   for(let d of [.052,.082,.296,.321])c.strokeRect(-.9+d,d,1.8-2*d,1.745-2*d);
   for(let s of [-1,1])for(let t of [.20,1.545]){
     c.save();c.translate(s*.692,t);
     c.beginPath();c.arc(0,0,.098,0,Math.PI*2);c.stroke();
     for(let i=0;i<6;i++){c.rotate(Math.PI/3);c.beginPath();c.ellipse(0,.039,.017,.041,0,0,2*Math.PI);c.stroke()}
     c.restore();
   }
   c.restore();
 }
 c.fillStyle='#574d47';c.fillRect(6.91,-2.253,.971,4.506);c.fillStyle='#dfd3b8';
 for(let i=-17;i<=17;i++){c.beginPath();c.arc(7.15,i*.128,.018,0,Math.PI*2);c.fill()}
 c.fillStyle='#c9b9a2';c.fillRect(12.078,-1.13,1.749,2.26);
 c.strokeStyle='#76866b';c.lineWidth=.027;c.strokeRect(12.14,-1.07,1.62,2.14);
 for(let s of [-1,1])for(let k=0;k<8;k++){
   let x=12.95+s*.585+.05*Math.sin(k*2),z=(k-3.5)*.25;
   c.fillStyle='#9d6261';
   for(let j=0;j<5;j++){c.beginPath();c.arc(x+.033*Math.sin(j*1.257),z+.033*Math.cos(j*1.257),.024,0,Math.PI*2);c.fill()}
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 const p=new T.Vector3();
 model.traverse(o=>{
   if(!o.isMesh||!o.material.name.includes('Ziegelboden'))return;
   const g=o.geometry,ps=g.attributes.position,uv=[];
   for(let k=0;k<ps.count;k++){
     p.fromBufferAttribute(ps,k).applyMatrix4(o.matrixWorld);uv.push((p.x+11)/32,(p.z+7)/16)
   }
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   o.material=finish(new T.MeshStandardMaterial({name:'Backstein und Grabplatten',map:tex,side:T.DoubleSide,roughness:.83}));
 });
}
