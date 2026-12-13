import * as T from 'three';

// Front elevations measured proportionally from 01, 03–05, 09. All
// horizontal and vertical offsets below refer to the recessed frame radius.
export function stonePattern(cx,r,base,top,simple,arch){
  const R=(simple?.72:.85)*r,apex=top-1.3*(r-R)+.025*r,b=base+.025;
  function outline(x,w,y,head,rise){
    const rows=arch(x,w,y,head,rise,18),points=[];
    for(const p of rows){
      const v=new T.Vector2(p.x,p.y);
      if(!points.length||v.distanceToSquared(points.at(-1))>1e-10)points.push(v);
    }
    return points;
  }
  const border=outline(cx,R,b-.014,apex,R*1.3);
  const holes=[];
  if(simple){
    // One uninterrupted west arch divided by a straight upright. Its two
    // glazed halves share the same crown, with no secondary pointed heads.
    const inset=outline(cx,.914*R,b+.027,apex-.091*R,1.3*.914*R);
    for(const sign of [-1,1]){
      const x=cx+sign*.073*R;
      const half=inset.filter(p=>(p.x-x)*sign>0);
      if(sign===1)half.reverse();
      const p=half.at(-1),q=inset[inset.indexOf(p)-sign];
      half.push(new T.Vector2(x,p.y+(q.y-p.y)*(x-p.x)/(q.x-p.x)),new T.Vector2(x,b+.027));
      holes.push(half);
    }
  }else{
    const eye=apex-.68*R;
    for(const s of [-1,1])holes.push(outline(cx+s*.476*R,.407*R,b+.027,eye-.474*R,.55*R));
    holes.push(Array.from({length:48},(_,i)=>{
      const angle=Math.PI*i/24;
      return new T.Vector2(cx+.423*R*Math.cos(angle),eye+.423*R*Math.sin(angle));
    }));
    for(const s of [-1,1]){
      const p=new T.Path();
      p.moveTo(.536,.221);
      p.bezierCurveTo(.707,.062,.833,-.201,.865,-.568);
      p.quadraticCurveTo(.707,-.369,.478,-.313);
      p.bezierCurveTo(.561,-.179,.588,.059,.536,.221);
      holes.push(p.getPoints(8).slice(0,-1).map(v=>new T.Vector2(cx+s*v.x*R,eye+v.y*R)));
    }
  }
  const shape=new T.Shape(border);
  for(const path of holes)shape.holes.push(new T.Path(path));
  const stone=new T.ExtrudeGeometry(shape,{depth:.125,bevelEnabled:false,steps:1});
  return {stone,holes,apex,R};
}

// Intersect each lead line with its own light, so neither the roundel nor
// the two tracery spandrels inherit the lattice of the tall lower lights.
export function leadLines(holes,simple,draw){
  function clip(poly,dx,dy,pitch){
    const project=p=>dx*p.x+dy*p.y,along=p=>-dy*p.x+dx*p.y;
    const values=poly.map(project),lo=Math.min(...values),hi=Math.max(...values);
    const n=Math.max(2,Math.round((hi-lo)/pitch));
    for(let i=1;i<n;i++){
      const cut=lo+i*(hi-lo)/n,hits=[];
      for(let j=0;j<poly.length;j++){
        const k=(j+1)%poly.length,a=values[j],b=values[k];
        if((a<=cut)===(b<=cut))continue;
        hits.push(T.MathUtils.lerp(along(poly[j]),along(poly[k]),(cut-a)/(b-a)));
      }
      hits.sort((a,b)=>a-b);
      for(let j=0;j+1<hits.length;j+=2){
        const a=hits[j],b=hits[j+1];
        if(b-a>.018)draw(dx*cut-dy*a,dy*cut+dx*a,dx*cut-dy*b,dy*cut+dx*b);
      }
    }
  }
  for(const light of holes.slice(0,2)){
    if(simple){clip(light,1,0,.146);clip(light,0,1,.20);}
    else for(const s of [-1,1])clip(light,.8,s*.6,.31);
  }
  if(!simple){clip(holes[2],1,0,2);clip(holes[2],0,1,2);}
}
