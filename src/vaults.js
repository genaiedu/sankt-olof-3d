import * as T from 'three';
import {Surface,filterParts} from './arches.js';
import {paintedCaps} from './lime-paint.js';
import {finish} from './surfaces.js';

// Same eight vaults and mural coordinates as the Blender model. Angular
// spacing concentrates vertices at the steep springs of the ellipses.
const sine=t=>Math.sin(t*Math.PI/2);
function height(x,z,u,v){
  const choir=x>8;
  // Four curved webs meet along the diagonal ribs. Retain the springing
  // heights and the keystone over each lamp, but give each web its own crown.
  const arch=Math.sqrt(Math.max(0,1-(u*u+v*v)*.5));
  const web=Math.sqrt((u*u-v*v)**2+.0064)-.08;
  const dome=(choir?3:3.5)+(choir?3:3.8)*arch+.38*web*arch;
  if(x!==5)return dome;
  // The eastern bays rise together to a console above the chancel arch.
  const blend=T.MathUtils.smoothstep(x+3*u,6.6,7.55)*((1-Math.sign(z)*v)/2)**4;
  return T.MathUtils.lerp(dome,5.25,blend);
}

function shell(surface,x,z,a){
  const n=48,eps=.0001;
  for(let j=0;j<=n;j++){
    const v=sine(2*j/n-1);
    for(let i=0;i<=n;i++){
      const u=sine(2*i/n-1);
      const du=height(x,z,u+eps,v)-height(x,z,u-eps,v);
      const dv=height(x,z,u,v+eps)-height(x,z,u,v-eps);
      const normal=new T.Vector3(du/a,-2*eps,dv/3).normalize();
      const p=surface.vertex(x+a*u,height(x,z,u,v),z+3*v,...normal,(x>8?.5:0)+(u+1)*.25,(v+1)/2);
      if(j&&i)surface.quad(p-n-2,p-n-1,p,p-1);
    }
  }
}

// Cut the joints by arc length. Their boundary normals are interpolated
// from the *uncut* sweep, so a thin joint never introduces a kink.
function samples(point,n,striped){
  const nodes=[];
  for(let i=0;i<=n;i++){
    const t=2*i/n-1,p=point(t);
    const tangent=point(Math.min(1,t+.0001)).sub(point(Math.max(-1,t-.0001))).normalize();
    const distance=i?nodes[i-1].distance+nodes[i-1].p.distanceTo(p):0;
    nodes.push({p,tangent,distance});
  }
  if(!striped)return nodes;
  const rows=[nodes[0]];
  let cut=.024,boundary=1;
  for(let i=1;i<=n;i++){
    const a=nodes[i-1],b=nodes[i];
    while(cut<b.distance){
      if(cut>a.distance+.00001&&cut<b.distance-.00001){
        const f=(cut-a.distance)/(b.distance-a.distance);
        rows.push({p:a.p.clone().lerp(b.p,f),tangent:a.tangent.clone().lerp(b.tangent,f).normalize(),distance:cut});
      }
      boundary++;
      cut=Math.floor(boundary/2)*.68+(boundary%2)*.024;
    }
    rows.push(b);
  }
  return rows;
}

function rib(point,width,depth,red,pale){
  const rows=samples(point,width===.23?96:72,!!red);
  const profile=[[-.5,-1.25],[.5,-1.25],[.5,.25],[.30,.55],[-.30,.55],[-.5,.25]];
  const across=new T.Vector3(-rows[0].tangent.z,0,rows[0].tangent.x).normalize();
  for(const row of rows){
    row.down=new T.Vector3().crossVectors(row.tangent,across).normalize();
    // Stop the sweep inside the solid wall above the choir. Continuing it
    // around the hidden tight bend would fold the back of the profile.
    row.embedded=Math.abs(row.p.x-8)<.2&&row.p.y>5.02;
  }
  for(let j=0;j<profile.length;j++){
    const [u,v]=profile[j],[s,t]=profile[(j+1)%profile.length];
    const du=(s-u)*width,dv=(t-v)*depth;
    let last,a,b;
    function edge(surface,row){
      const p=row.p,n=across.clone().multiplyScalar(dv).addScaledVector(row.down,-du).normalize();
      const vertex=(l,h)=>surface.vertex(...p.clone().addScaledVector(across,l*width)
        .addScaledVector(row.down,h*depth),...n,row.distance,l*width+h*depth);
      return [vertex(u,v),vertex(s,t)];
    }
    for(let i=1;i<rows.length;i++){
      const p=rows[i-1],q=rows[i];
      if(p.embedded&&q.embedded){last=null;continue;}
      const surface=red&&((p.distance+q.distance)/2)%.68>=.024?red:pale;
      if(surface!==last)[a,b]=edge(surface,p);
      const [c,d]=edge(surface,q);
      surface.quad(a,b,d,c);
      last=surface;a=c;b=d;
    }
  }
}

export function rebuildVaults(model,group){
  let red,pale,painting;
  model.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.material.name;
    if(name.includes('Gewölbemalerei')){painting=o.material;o.visible=false;}
    if(name.startsWith('Rippen · helle')){pale=o.material;o.visible=false;}
    if(name.startsWith('Rippen · rekonstruierte')){
      red=o.material;
      // Retain the original red bands on both pillars and the wall console.
      filterParts(o,(lo,hi,size,c)=>!(size.x>.8&&size.y<.07&&Math.abs(c.z)<.01));
    }
  });
  if(!painting||!red||!pale)return;
  const caps=new Surface(),brick=new Surface(),lime=new Surface(),grey=new Surface();
  const edges=new Set();
  for(const x of [-7,-1,5,10,14])for(const z of x>8?[0]:[-3,3]){
    const a=x>8?2:3;
    shell(caps,x,z,a);
    const at=(u,v,d)=>new T.Vector3(x+a*u,height(x,z,u,v)-d,z+3*v);
    for(const s of [-1,1]){
      rib(t=>at(sine(t),s*sine(t),.045),.23,.21,s<0&&x<8?grey:brick,lime);
      const along=x+':'+(z+3*s),across=(x+a*s)+':'+z;
      if(!edges.has(along))rib(t=>at(sine(t),s,.055),.34,.26,grey,lime);
      if(!edges.has(across))rib(t=>at(s,sine(t),.055),.31,.25,brick,lime);
      edges.add(along);edges.add(across);
    }
    if(x===10){
      // Eight rays in the first choir bay, visible from the nave.
      rib(t=>at(sine(t),0,.064),.154,.186,brick,lime);
      rib(t=>at(0,sine(t),.064),.154,.186,grey,lime);
    }
  }
  caps.finish(group,'Bemalte Gewölbekappen',paintedCaps(painting));
  const wash=color=>finish(new T.MeshStandardMaterial({color,roughness:.95,side:red.side}),'lime');
  brick.finish(group,'Kreuzrippen und Schildbögen',wash('#b06450'));
  grey.finish(group,'Graublaue Gewölberippen',wash('#999993'));
  lime.finish(group,'Gurtbögen und helle Fugen',pale);
}
