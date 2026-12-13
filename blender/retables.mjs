// Export the same measured reliefs that the viewer uses in close-ups.
// No image pixels are needed for simplification, just UVs in the two photos.
import {Group,Texture} from 'three';
import {writeFileSync} from 'node:fs';
import {buildTriptych,gracePanel} from '../src/altarpiece.js';

const root=new Group(),panels={};
buildTriptych(root,{add(){}},new Texture());
gracePanel(root,new Texture());
root.traverse(o=>{
  if(!o.userData.reliefGrid)return;
  const g=o.geometry;
  panels[o.name]={
    p:[...g.attributes.position.array],uv:[...g.attributes.uv.array],i:[...g.index.array]
  };
});
writeFileSync(process.argv[2],JSON.stringify(panels));
