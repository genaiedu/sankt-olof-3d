import {MeshBasicNodeMaterial,LineBasicNodeMaterial,BackSide,AdditiveBlending,Mesh,
  InstancedBufferGeometry,InstancedBufferAttribute,PlaneGeometry} from 'three/webgpu';
import {wgslFn,uniform,positionWorld,cameraPosition,modelWorldMatrix,modelViewMatrix,
  cameraProjectionMatrix,vec3,vec4,attribute,positionGeometry,uv,varying,
  screenSize,smoothstep,pow,max,exp,normalWorld} from 'three/tsl';

// Reference the existing simulation uniforms. Only numeric values need
// updating; vectors and colours are mutated in place by the flight clock.
export function live(source){
  const node=uniform(source.value);
  return typeof source.value==='number'?node.onFrameUpdate(()=>source.value):node;
}
export function liveGroup(group){
  return Object.fromEntries(Object.entries(group).filter(([,v])=>v?.value!=null&&!v.value.isTexture)
    .map(([key,v])=>[key,live(v)]));
}

const noise=wgslFn(`fn cloudNoise(p:vec2f)->f32{
  let i=floor(p);
  let f=fract(p);
  let t=f*f*(3.-2.*f);
  // Hash a shared lattice corner identically from either neighbouring
  // cell. Fractional offsets before sin() produce visible square seams.
  let x=vec4f(i.x)+vec4f(0.,1.,0.,1.);
  let y=vec4f(i.y)+vec4f(0.,0.,1.,1.);
  let h=fract(sin(x*127.1+y*311.7)*43758.5453);
  return mix(mix(h.x,h.y,t.x),mix(h.z,h.w,t.x),t.y);
}`);
const fbm=wgslFn(`fn skyFbm(p:vec2f)->f32{
  var q=p;
  var result=0.;
  var weight=.5;
  for(var i=0;i<4;i++){result+=weight*cloudNoise(q);weight*=.5;q=q*2.04+13.4;}
  return result;
}`,[noise]);
// The sky, moon, star discs and line fragments all sample this field in
// world space. A bank of moving clouds occludes individual line segments.
const clouds=wgslFn(`fn cloudDeck(dir:vec3f,shift:vec2f,cover:f32)->vec4f{
  let p=dir.xz/max(dir.y+.078,.078)*1.25+shift;
  let body=skyFbm(p);
  let wisps=skyFbm(p*4.74+body*.71);
  let mass=body+.28*(wisps-.49);
  let threshold=.444+(.4-cover)*.61;
  let amount=smoothstep(threshold,threshold+.197,mass)*smoothstep(.007,.16,dir.y);
  return vec4f(amount,body,wisps,mass);
}`,[fbm]);
const dome=wgslFn(`fn nordicSky(dir:vec3f,sunDir:vec3f,shift:vec2f,cover:f32,night:f32,mist:f32,haze:vec3f,clearSky:f32)->vec4f{
  let light=clamp(dot(dir,sunDir),0.,1.);
  let dark=mix(vec3f(.026,.039,.068),vec3f(.0018,.004,.013),smoothstep(0.,.75,dir.y));
  let dusk=1.-smoothstep(.03,.26,abs(sunDir.y));
  let twilight=mix(vec3f(.117,.16,.265),vec3f(1.13,.415,.143),pow(light,3.));
  var blue=mix(vec3f(.39,.55,.72),vec3f(.038,.169,.38),pow(clamp(dir.y,0.,1.),.35));
  blue=mix(blue,twilight,dusk*.78);
  blue+=vec3f(.55,.48,.37)*pow(light,46.);
  var rgb=mix(blue,dark,night);
  let deck=cloudDeck(dir,shift,cover);
  let p=dir.xz/max(dir.y+.078,.078)*1.25+shift;
  let silver=pow(light,13.);
  let edge=clamp(3.2*(deck.w-skyFbm(p+sunDir.xz*.19))+.62,0.,1.);
  var cloud=mix(vec3f(.29,.335,.428),vec3f(1.12,1.095,1.035),edge)*(.79+.41*deck.z);
  cloud=mix(cloud,mix(vec3f(.167,.146,.204),vec3f(1.2,.532,.253),.12+silver*.42+edge*.43),dusk);
  cloud+=vec3f(.92,.615,.34)*silver*edge;
  rgb=mix(rgb,mix(cloud,vec3f(.017,.024,.044),night),deck.x*.92);
  let grey=mix(vec3f(.48,.57,.67),vec3f(.006,.011,.021),night);
  rgb=mix(rgb,grey*(.46+.84*deck.y+.39*deck.z+.06*edge),smoothstep(.57,.98,cover));
  rgb=mix(haze,rgb,smoothstep(-.018,.16+mist*.3,dir.y)*(1.-.91*mist));
  let d=distance(dir,sunDir);
  let aa=clamp(.65*fwidth(d),.00007,.002);
  let disc=1.-smoothstep(.00465-aa,.00465+aa,d);
  let sunlight=mix(vec3f(1.,.32,.08),vec3f(1.,.93,.79),smoothstep(0.,.26,sunDir.y));
  rgb+=sunlight*clearSky*(1.-deck.x)*step(0.,dir.y)*(disc*14.+.34*exp(-d*55.));
  return vec4f(rgb,1.);
}`,[clouds]);

function replace(mesh,material,fragment){
  material.uniforms=mesh.material.uniforms;
  material.fog=false;
  material.fragmentNode=fragment;
  mesh.material=material;
}
export function installSky(atmosphere){
  const {sky,moon,stars}=atmosphere;
  const u=liveGroup(sky.material.uniforms);
  const dir=positionWorld.sub(cameraPosition).normalize();
  const open=ray=>clouds(ray,u.cloudShift,u.cloudCover).x.oneMinus();
  replace(sky,new MeshBasicNodeMaterial({side:BackSide,depthWrite:false}),
    dome(dir,u.sunPosition.normalize(),u.cloudShift,u.cloudCover,u.nightAmount,u.mist,u.hazeColor,u.transmission));
  const m=liveGroup(moon.material.uniforms);
  const lit=smoothstep(-.025,.16,normalWorld.dot(m.sunlight));
  const rock=fbm(uv().mul(12)).mul(.54).add(.33).mul(fbm(uv().mul(82)).mul(.27).add(.82));
  replace(moon,new MeshBasicNodeMaterial({transparent:true,depthWrite:false}),
    vec4(vec3(.96,.98,1).mul(rock).mul(lit.mul(1.65).add(.018)).mul(m.visibleStrength),open(dir)));

  const s=liveGroup(stars.uniforms);
  const visible=ray=>s.transmission.mul(smoothstep(0,.16,ray.y)).mul(open(ray));
  const shared={transparent:true,depthWrite:false,blending:AdditiveBlending,fog:false};
  replace(stars.lines,new LineBasicNodeMaterial(shared),
    vec4(.37,.65,1,s.figures.mul(s.pixelRatio).mul(.13).mul(visible(dir))));

  // WebGPU point primitives have a fixed width. Instance one tiny camera
  // facing quad per catalogue entry to preserve apparent stellar magnitude.
  const source=stars.points.geometry;
  const geo=new InstancedBufferGeometry();
  const quad=new PlaneGeometry(1,1);
  geo.setIndex(quad.index);
  geo.setAttribute('position',quad.attributes.position);
  for(const key of ['position','color','magnitude','node']){
    const a=source.attributes[key];
    geo.setAttribute('star_'+key,new InstancedBufferAttribute(a.array,a.itemSize));
  }
  geo.instanceCount=source.attributes.position.count;
  const material=new MeshBasicNodeMaterial(shared);
  const pos=attribute('star_position','vec3'),mag=attribute('star_magnitude','float');
  const strength=pow(mag.negate().add(6.6).div(8.1).clamp(),1.55);
  const anchor=attribute('star_node','float').mul(s.figures);
  const size=max(strength.mul(5.9).add(1.65),anchor.mul(3.2)).mul(s.pixelRatio);
  const clip=cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(pos,1)));
  const shift=positionGeometry.xy.mul(size).mul(2).div(screenSize).mul(clip.w);
  material.vertexNode=vec4(clip.xy.add(shift),clip.zw);
  const ray=varying(modelWorldMatrix.mul(vec4(pos,0)).xyz).normalize();
  const reveal=s.darkness.mul(smoothstep(mag.sub(1.6),mag.add(.2),s.darkness.mul(6.8)));
  const intensity=max(reveal.mul(strength.mul(1.9).add(.13)),anchor.mul(.52));
  const r2=varying(positionGeometry.xy.mul(2)).lengthSq();
  const glow=exp(r2.mul(-4.2)).mul(smoothstep(.65,1,r2).oneMinus());
  material.fragmentNode=vec4(attribute('star_color','vec3'),intensity.mul(glow).mul(visible(ray)));
  const points=new Mesh(geo,material);
  points.frustumCulled=false;points.name=stars.points.name;
  stars.remove(stars.points);stars.points=points;stars.add(points);
}
