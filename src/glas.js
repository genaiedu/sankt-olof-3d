import * as T from 'three';
// Clip to the spandrels already cut in the tracery. The diamond lattice,
// transparent lancets and circular light retain their original leadwork.
export function glassInlays(){
  const pos=[],rgb=[],dark=new T.Color('#292625');
  function add(x,y,z,c){pos.push(x,y,z);rgb.push(c.r,c.g,c.b)}
  function face(a,b,c,z,col){for(let p of [a,b,c])add(p.x,p.y,z,col)}
  function line(a,b,z,w=.007){
    const q=b.clone().sub(a).normalize().multiplyScalar(w),off=new T.Vector2(-q.y,q.x);
    const p=a.clone().add(off),r=b.clone().add(off),s=a.clone().sub(off),t=b.clone().sub(off);
    face(p,r,s,z,dark);face(s,r,t,z,dark);
  }
  function window(x,plane,base,R,apex,holes){
    const eye=apex-.68*R;
    const teal=(plane>0&&x>12)||x< -2;
    const colors=(teal?['#3288fb','#149c86','#85d365']:['#1f49d3','#cb205e',x>8?'#6637ba':'#f1ae30']).map(c=>new T.Color(c));
    for(let path of holes.slice(3)){
      const trim=(v,limit,keep)=>{
        const out=[];
        const side=p=>(p.y-eye)/R-.32*(Math.abs(p.x-x)/R-.69)-limit;
        for(let i=0;i<v.length;i++){
          let a=v[i],b=v[(i+1)%v.length],aa=side(a),bb=side(b);
          if(aa*keep>=0)out.push(a);
          if(aa*bb<0)out.push(a.clone().lerp(b,aa/(aa-bb)));
        }
        return out;
      };
      for(let j=0;j<3;j++){
        const top=[1,-.052,-.253][j],bottom=[-.052,-.253,-1][j];
        const poly=trim(trim(path,top,-1),bottom,1);
        for(let tri of T.ShapeUtils.triangulateShape(poly,[])){
          face(...tri.map(i=>poly[i]),plane-.008*Math.sign(plane),colors[j]);
        }
        if(j<2){
          const edges=poly.filter(p=>Math.abs((p.y-eye)/R-.32*(Math.abs(p.x-x)/R-.69)-bottom)<.0001);
          if(edges.length>=2)line(edges[0],edges[1],plane-.011*Math.sign(plane));
        }
      }
    }
    const bar=(u,y,v,h,w)=>line(new T.Vector2(x+u*R,y),new T.Vector2(x+v*R,h),plane-.067*Math.sign(plane),w);
    bar(0,base,0,apex,.018);
    bar(-.99,eye-.436*R,.99,eye-.436*R,.011);
  }
  function finish(group){
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.87,depthWrite:false,toneMapped:false});
    const mesh=new T.Mesh(g,m);mesh.name='Farbglas in den Maßwerkzwickeln';mesh.renderOrder=4;group.add(mesh);
    return m;
  }
  return {window,finish};
}
