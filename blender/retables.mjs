// Export the same measured reliefs that the viewer uses in close-ups.
// The gold panels use exactly the same height field as the interactive scene.
import sharp from 'sharp';
import {readFile} from 'node:fs/promises';
import {Group,Texture} from 'three';
import {writeFileSync} from 'node:fs';
import {buildTriptych,gracePanel} from '../src/altarpiece.js';

const root=new Group(),panels={};
buildTriptych(root,{add(){}},new Texture());
gracePanel(root,new Texture());
const atlas=await readFile(new URL('../public/assets/textures/bildtafeln.webp',import.meta.url));
const {data,info:{width,height}}=await sharp(atlas).ensureAlpha().raw().toBuffer({resolveWithObject:true});
const base=new Texture();
base.userData={schnitzwerk:new Texture(),reliefPixels:{width,height,data}};
buildTriptych(root,{add(){}},base);
root.traverse(o=>{
  if(!o.userData.reliefGrid)return;
  if(Object.hasOwn(panels,o.name))return; // Shared predella.
  const g=o.geometry;
  panels[o.name]={
    p:[...g.attributes.position.array],uv:[...g.attributes.uv.array],i:[...g.index.array]
  };
});
writeFileSync(process.argv[2],JSON.stringify(panels));
