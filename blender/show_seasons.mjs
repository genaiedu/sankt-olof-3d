import {NodeIO} from '@gltf-transform/core';
import {mkdir} from 'node:fs/promises';
const io=new NodeIO();
const doc=await io.read('blender/seasons.raw.glb');
const labels=['Lily','Rose','Cornflower','Daisy','Leaf','Vase','Ribbon','Fir','Bauble','Star','Ear','Apple','Lamp','Ash','Whitebeam','Bud','Fruit','Fall','Corymb','Catkin'];
const titles=['Lilie','Rose','Kornblume','Margerite','Blatt','Vase','Schleife','Tannenzweig','Christbaumkugel','Stern','Ähre','Apfel','Gedenklicht','Esche','Mehlbeere','Knospen','Fruchtstand','Herbstlaub','Blütendolde','Eschenblüten'];
const tints=['ffeddc','d33352','497ae4','fff8eb','97b547','ffffff','b61d36','ffffff','c62636','ffffff','ebb760','ce3929','ffffff','85aa44','95b24b','ffffff','ffffff','d68e3b','ffffff','ffffff'];
const nodes=doc.getRoot().listNodes();
for(const [i,name] of labels.entries()){
  const node=nodes.find(o=>o.getName()==='Year_'+name);
  const prim=node.getMesh().listPrimitives()[0],pos=prim.getAttribute('POSITION');
  const min=pos.getMin([]),max=pos.getMax([]),scale=2.3/Math.max(...max.map((v,k)=>v-min[k]));
  const c=min.map((v,k)=>scale*(v+max[k])*.5);
  const angle=[0,1,2,3,7,13,14,17,18].includes(i)?1.05:0;
  node.setName(titles[i]).setScale([scale,scale,scale]).setRotation([Math.sin(angle/2),0,0,Math.cos(angle/2)]);
  node.setTranslation([(i%5-2)*3-c[0],(1.5-Math.floor(i/5))*3-c[1]*Math.cos(angle)+c[2]*Math.sin(angle),-c[2]*Math.cos(angle)-c[1]*Math.sin(angle)]);
  const rgb=tints[i].match(/../g).map(s=>(parseInt(s,16)/255)**2.2);
  prim.setMaterial(prim.getMaterial().clone().setDoubleSided(true).setBaseColorFactor([...rgb,1]));
}
const cam=doc.createCamera('Modellübersicht').setType('orthographic').setXMag(8.35).setYMag(6.5).setZNear(.1).setZFar(75);
doc.getRoot().listScenes()[0].addChild(doc.createNode('Übersicht').setCamera(cam).setTranslation([0,0,15]));
doc.getRoot().getAsset().copyright='Sankt Olof 3D · genaiedu · Modellübersicht, keine einheitlichen Maßstäbe.';
await mkdir('Vorschau',{recursive:true});
await io.write('Vorschau/Sankt-Olof-Jahreszeiten.glb',doc);
