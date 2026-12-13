import {MeshBasicNodeMaterial,PointsNodeMaterial,DoubleSide,AdditiveBlending} from 'three/webgpu';
import {attribute,wgslFn,vec2,vec3,vec4,positionGeometry,positionWorld,cameraPosition,
  cameraViewMatrix,cameraProjectionMatrix,normalWorldGeometry,varying,smoothstep,sin,cos,positionView,shadow} from 'three/tsl';
import {roofs} from '../precipitation.js';
import {liveGroup} from './sky.js';

const paneColor=wgslFn(`fn churchPane(site:vec3f,n:vec3f,eye:vec3f,day:f32,rain:f32,wind:vec2f,elapsed:f32)->vec4f{
  let angle=dot(n,normalize(eye-site));
  let outside=step(0.,angle);
  let cell=floor(vec2f(site.x+site.z,site.y)*vec2f(2.35,2.50));
  let pane=fract(sin(dot(cell,vec2f(41.37,58.31)))*523.16);
  let ripple=.018*sin(site.y*16.+site.x*6.+site.z*8.);
  let fresnel=pow(1.-clamp(abs(angle)+ripple,0.,1.),4.);
  let sky=mix(vec3f(.128,.165,.178),vec3f(.236,.303,.366),outside);
  let night=mix(vec3f(.033,.023,.016),vec3f(.68,.35,.135),outside);
  var reflection=mix(night,sky,day)*(.84+.29*pane);
  var alpha=mix(.063,.165,outside)+.025*pane+.23*fresnel;
  let damp=rain*(1.-smoothstep(3.,10.,distance(eye,site)));
  if(damp>.001){
    let facing=clamp(-dot(wind,n.xz)*.3,0.,1.);
    var p=vec2f(site.x+site.z,site.y)*vec2f(11.,6.);
    let lane=fract(sin(floor(p.x)*31.13)*471.09);
    p.y+=lane*30.+elapsed*.24*pow(lane,3.);
    let seed=fract(sin(dot(floor(p),vec2f(34.56,99.87)))*8312.6);
    let bead=(fract(p)-vec2f(.21+.58*seed,.45+.26*lane))*vec2f(1.,1.33);
    let drop=(1.-smoothstep(.032,.118,length(bead)))*smoothstep(.13,.74,seed);
    let strength=damp*(.25+.75*facing)*drop;
    reflection=mix(reflection,vec3f(.018+day*.94*smoothstep(-.05,.05,-bead.y)),strength);
    alpha+=.52*strength;
  }
  return vec4f(reflection,alpha);
}`);
export function glazing(source){
  const u=liveGroup(source.uniforms);
  const m=new MeshBasicNodeMaterial({side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,fog:false});
  m.uniforms=source.uniforms;m.name=source.name;
  m.fragmentNode=paneColor(positionWorld,normalWorldGeometry,cameraPosition,u.daylight,u.wet,u.wind,u.elapsed);
  return m;
}

// Reuse the exact eaves, axes and ridge heights that keep the nave dry in
// the WebGL renderer. The vertex function only runs once per particle corner.
const shelters=roofs.map(([x0,x1,z0,z1,low,high,axis])=>{
  const [a,b]=axis==='x'?[z0,z1]:[x0,x1];
  return `if(p.x>${x0} && p.x<${x1} && p.z>${z0} && p.z<${z1} &&
    p.y<${high}-${2*(high-low)/(b-a)}*abs(p.${axis==='x'?'z':'x'}-(${(a+b)/2}))){return hidden;}`;
}).join('\n');
const particle=wgslFn(`fn weatherVertex(seed:vec4f,quad:vec2f,seconds:f32,rain:f32,snow:f32,drift:vec2f,wind:vec2f,cam:vec3f,view:mat4x4f)->vec4f{
  let hidden=vec4f(0.,0.,1.,0.);
  let flake=step(.66,seed.w);
  let amount=mix(rain,snow,flake);
  let choice=select(seed.w/.66,(seed.w-.66)/.34,flake>.5);
  if(amount<=choice){return hidden;}
  let span=vec3f(48.,38.,48.);
  let phase=seed.x*27.+seed.z*90.;
  let gust=sin(seconds*1.6+phase);
  let speed=mix(7.5+seed.z*3.,.74+.78*seed.x,flake);
  let offset=drift*(.49+seed.y*.21)+vec2f(gust,cos(seconds+phase))*(.026+.31*flake);
  let world=seed.xyz*span+vec3f(offset.x,-seconds*speed,offset.y);
  let center=vec3f(cam.x,max(17.5,cam.y),cam.z);
  let p=center+(fract((world-center)/span+.5)-.5)*span;
  if(p.y<.03){return hidden;}
  ${shelters}
  let eye=(view*vec4f(p,1.)).xyz;
  let depth=-eye.z;
  let dist=length(eye);
  if(depth<.5||dist>=25.){return hidden;}
  let motion=(view*vec4f(wind.x*.57,-speed,wind.y*.57,0.)).xyz;
  let dir=normalize(motion.xy+eye.xy*motion.z/depth+vec2f(.0001));
  let size=clamp(.014+.014*seed.y,.0013*depth,.009*depth);
  let width=mix(max(.0045,depth*.0012),size,flake);
  let len=mix(min(.108+.068*seed.x,.055*depth),size,flake);
  let xy=eye.xy+dir*len*quad.y+vec2f(dir.y,-dir.x)*width*quad.x;
  let fade=smoothstep(.55,2.7,depth)*(1.-smoothstep(12.,23.5,dist))*
    (1.-smoothstep(16.,19.,abs(p.y-center.y)))*(1.-smoothstep(amount-.085,amount,choice));
  return vec4f(xy,eye.z,fade*mix(.45,.94,flake)*(.64+.36*seed.y));
}`);

export function rainMaterial(uniforms){
  const u=liveGroup(uniforms),seed=attribute('seed','vec4');
  const eye=particle(seed,positionGeometry.xy,u.seconds,u.rain,u.snow,u.drift,u.wind,cameraPosition,cameraViewMatrix);
  const m=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false});
  m.vertexNode=cameraProjectionMatrix.mul(vec4(eye.xyz,1));
  const color=seed.w.step(.66).mix(vec3(.57,.69,.79),vec3(1.43,1.52,1.59));
  const edge=smoothstep(.06,1,varying(positionGeometry.xy).lengthSq()).oneMinus();
  m.fragmentNode=vec4(color.mul(u.daylight.mul(.88).add(.12)),varying(eye.w).mul(edge));
  return m;
}
export function sunbeams(scene,sun){
  const volume=scene.getObjectByName('Fensterlicht im Kirchenraum');
  const mask=shadow(sun);
  sun.shadow.shadowNode=mask;
  for(const mesh of volume.children){
    const u=liveGroup(mesh.material.uniforms),dust=mesh.isPoints;
    const m=dust?new PointsNodeMaterial():new MeshBasicNodeMaterial();
    Object.assign(m,{side:DoubleSide,blending:AdditiveBlending,transparent:true,depthWrite:false,forceSinglePass:true,fog:false});
    const origin=attribute('origin','vec3'),n=attribute('outward','vec3');
    const q=positionGeometry;
    const drift=vec2(sin(u.elapsed.mul(.39).add(q.z.mul(7))),cos(u.elapsed.mul(.24).add(q.x.mul(12)))).mul(.064);
    const xy=dust?q.xy.add(drift):q.xy;
    const horizontal=vec3(n.z,0,n.x.negate());
    m.positionNode=origin.add(horizontal.mul(xy.x)).add(vec3(0,xy.y,0)).sub(u.sunlight.mul(q.z));
    const glow=smoothstep(.03,.46,u.sunlight.dot(n)).mul(smoothstep(0,.32,q.z))
      .mul(smoothstep(.4,9,q.z).oneMinus()).mul(smoothstep(.24,1.1,positionView.z.negate()));
    mesh.geometry.setAttribute('normal',mesh.geometry.getAttribute('outward'));
    m.colorNode=u.radiance.mul(mask);
    m.opacityNode=glow.mul(dust?.46:.0056).mul(smoothstep(.02,.24,positionWorld.y));
    m.name=mesh.name;
    mesh.onBeforeRender=()=>{};
    mesh.material=m;
  }
}
