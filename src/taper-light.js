import {AdditiveBlending,BufferGeometry,Color,DataTexture,DoubleSide,Float32BufferAttribute,
  FloatType,InstancedMesh,Matrix4,MeshBasicMaterial,RGBAFormat,Vector3} from 'three';

// Register each wick as its holder is built, in the coordinates of the church.
export function markWick(group,name,x,y,z){
  (group.userData.tapers??=[]).push({name,position:new Vector3(x,y+.031,z)});
}

export const tapers={
  map:{value:null},
  tint:{value:new Color()},
  range:2.15
};

// Each half-metre tile only needs the two local tapers. Store their precise
// positions, not a sampled brightness: the shading stays smooth at tile edges.
// Tiles start at (-11,-8). The right half of the texture holds the second wick.
function indexTapers(sources){
  const cols=64,rows=32;
  const data=new Float32Array(cols*2*rows*4);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=(i+.5)/2-11,z=(j+.5)/2-8;
    // Keep the side altar light in the nave, outside the adjacent porch.
    if(Math.abs(z)>6||x>16)continue;
    let n=0;
    // The font and the Marian altar now share cells. Keep the two nearest
    // wicks in each cell, prioritising the actual flame over a distant one.
    const distance=({position:p})=>(p.x-x)**2+(p.z-z)**2;
    for(const {position:p} of [...sources].sort((a,b)=>distance(a)-distance(b))){
      const dx=Math.max(0,Math.abs(p.x-x)-.25),dz=Math.max(0,Math.abs(p.z-z)-.25);
      if(Math.hypot(dx,dz)>=tapers.range)continue;
      if(n===2)break;
      const offset=4*(j*2*cols+i+n++*cols);
      data.set([p.x,p.y,p.z,.135],offset);
    }
  }
  const map=new DataTexture(data,2*cols,rows,RGBAFormat,FloatType);
  map.needsUpdate=true;
  return map;
}

// Three crossed, fading discs give the flame a small glow even without bloom.
// The depth test hides the glow behind screens, pillars and altar wings.
function glowGeometry(){
  const vertices=[],colors=[],indices=[];
  for(let a=0;a<3;a++){
    const angle=Math.PI*a/3;
    for(let j=0;j<=5;j++)for(let k=0;k<=12;k++){
      const radius=.093*j/5,theta=Math.PI*k/6,r=radius*Math.cos(theta);
      const i=vertices.length/3,brightness=(1-j/5)**3.6;
      vertices.push(r*Math.cos(angle),1.25*radius*Math.sin(theta),r*Math.sin(angle));
      colors.push(.4*brightness,.137*brightness,.026*brightness);
      if(j&&k)indices.push(i-14,i-13,i,i-14,i,i-1);
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function installTapers(altar){
  const group=altar.parent,sites=group.userData.tapers;
  const flames=new InstancedMesh(altar.geometry,altar.material,sites.length);
  flames.name='Langhaus · Kerzenschein';
  const matrix=new Matrix4();
  sites.forEach(({position},i)=>flames.setMatrixAt(i,matrix.makeTranslation(...position)));
  group.add(flames);
  // The choir mesh contains fourteen flames on the brass stands, then
  // two individual altar tapers. All remain lit throughout the church year.
  const sources=sites.slice();
  const glow=new InstancedMesh(glowGeometry(),new MeshBasicMaterial({
    transparent:true,blending:AdditiveBlending,vertexColors:true,depthWrite:false,
    side:DoubleSide,forceSinglePass:true
  }),altar.count+sites.length);
  glow.name='Kerzen · Lichtschein';
  for(let i=0;i<altar.count;i++){
    altar.getMatrixAt(i,matrix);
    glow.setMatrixAt(i,matrix);
    if(i>=14)sources.push({position:new Vector3().setFromMatrixPosition(matrix)});
  }
  sites.forEach(({position},i)=>glow.setMatrixAt(altar.count+i,matrix.makeTranslation(...position)));
  group.add(glow);
  tapers.map.value=indexTapers(sources);
  return glow;
}
