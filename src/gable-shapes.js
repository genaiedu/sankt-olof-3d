import * as T from 'three';
import {archPath} from './arches.js';

// Pointed two-centre arch. With rise=radius this is a round-headed niche.
function arch(cx,r,bottom,top,rise=r*1.3){
  return archPath(cx,r,bottom,top,rise).filter((row,i,rows)=>!row.tip||!rows[i-1].tip)
    .map(({x,y})=>[x,y]);
}
function solid(outline,holes,back,front){
  const poly=points=>points.map(([x,y])=>new T.Vector2(x,y));
  const shape=new T.Shape(poly(outline));
  for(const hole of holes)shape.holes.push(new T.Path(poly(hole)));
  return new T.ExtrudeGeometry(shape,{depth:front-back,bevelEnabled:false}).translate(0,0,back);
}
function ring(outer,inner,back,front){
  return solid([...outer,...inner.slice().reverse()],[],back,front);
}
const circle=(x,y,r)=>Array.from({length:72},(_,i)=>{
  const t=i*Math.PI/36;return [x+r*Math.cos(t),y+r*Math.sin(t)];
});

export {arch,solid,circle,ring};
