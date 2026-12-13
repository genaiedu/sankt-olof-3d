import {IrradianceNode,PointLight,PointLightNode} from 'three/webgpu';
import {wgslFn,uniform,vec2,vec3,vec4,positionWorld,positionLocal,positionGeometry,positionView,normalWorldGeometry,normalView,cameraViewMatrix,
  cameraPosition,texture,texture3D,uv,materialColor,normalWorld,materialRoughness,lights,abs,mix,max,exp,fog,sin,smoothstep} from 'three/tsl';
import {tapers} from '../taper-light.js';
import {skyField} from '../window-light.js';
import {chandelierRange} from '../church-lights.js';
import {surfaceInputs,surfaceWeather,surfaceMap} from '../surfaces.js';
import {live,liveGroup} from './sky.js';
import {terrain} from './grounds.js';
import {glazing} from './weather.js';

// Keep the diffuse sky inside the same three volumes as in the original
// renderer. The doors themselves are allowed to catch light on either side.
const roomMask=wgslFn(`fn churchRoom(p:vec3f)->f32{
  let nave=p.x > -10.14 && p.x<8.16 && abs(p.z)<6.13 && p.y<7.68;
  let choir=p.x>8. && p.x<21.1 && abs(p.z)<3.12 && p.y<select(4.39,5.98,p.x<16.);
  let porch=abs(p.x+1.)<3.14 && p.z>5.95 && p.z<12.14 && p.y<7.76;
  return select(0.,1.,nave||choir||porch);
}`)(positionWorld);
class ChurchLight extends PointLightNode{
  setupDirect(builder){
    const data=super.setupDirect(builder);
    if(!builder.material.userData.isDoor)
      data.lightColor=data.lightColor.mul(roomMask).mul(positionWorld.x.lessThan(16.01).select(1,0));
    const d2=this.getLightVector(builder).lengthSq();
    const radius2=this.light.distance===chandelierRange?1.35:
      this.cutoffDistanceNode.greaterThan(3).select(.115,.016);
    data.lightColor=data.lightColor.mul(max(d2,.01).div(d2.add(radius2)));
    return data;
  }
}

const interiorLength=wgslFn(`fn insidePart(eye:vec3f,ray:vec3f,lower:vec3f,upper:vec3f)->f32{
  let inv=vec3f(1.)/(ray+select(vec3f(-.00001),vec3f(.00001),ray>=vec3f(0.)));
  let a=(lower-eye)*inv;
  let b=(upper-eye)*inv;
  let lo=min(a,b);
  let hi=max(a,b);
  return max(0.,min(1.,min(hi.x,min(hi.y,hi.z)))-max(0.,max(lo.x,max(lo.y,lo.z))));
}`);
function installFog(scene){
  const ray=positionWorld.sub(cameraPosition);
  const fraction=(a,b)=>interiorLength(cameraPosition,ray,vec3(...a),vec3(...b));
  const inside=fraction([-10,0,-6],[8,7.8,6]).add(fraction([8,0,-3],[21,6,3]))
    .add(fraction([-4,0,6],[2,7.8,12])).clamp();
  const density=uniform(scene.fog.density).onFrameUpdate(()=>scene.fog.density);
  const depth=density.sub(inside.mul(max(0,density.sub(.00485)))).mul(positionView.z);
  scene.fogNode=fog(uniform(scene.fog.color),exp(depth.mul(depth).negate()).oneMinus());
}
const mural=wgslFn(`fn eastMural(p:vec3f)->vec4f{
  let north=p.z<0.;
  var x=632.+p.z*select(99.,102.,north);
  let y=select(178.+(5.57-p.y)*125.,100.+(5.83-p.y)*129.,north);
  let field=abs(p.z-select(3.,-3.,north))/2.83;
  let arch=select(95.,13.,north)+select(163.,186.,north)*field*field;
  var mask=smoothstep(arch-12.,arch+8.,y)*(1.-smoothstep(.88,1.,field));
  let bottom=select(mix(343.,488.,smoothstep(973.,1012.,x)),369.,north);
  mask*=1.-smoothstep(bottom-24.,bottom,y);
  if(north){
    let width=8.+19.*smoothstep(132.,145.,y)*(1.-smoothstep(174.,194.,y));
    if(abs(x-(304.-.078*y))<width){x=618.-x;}
    mask*=1.-smoothstep(314.,340.,y)*(1.-smoothstep(44.,78.,abs(x-286.)));
  }
  if(abs(p.x-7.575)>.005||p.y<3.32||abs(p.z)>5.76){mask=0.;}
  let paper=select(.165+.00047*y+.00018*(x-940.),.082+.00025*y+.000075*x,north);
  return vec4f(x/1280.,1.-y/853.,mask*.94,max(.06,paper));
}`);
const floorShade=wgslFn(`fn nearFurniture(p:vec2f)->f32{
  var d=min(length(p-vec2f(-4.,0.)),length(p-vec2f(2.,0.)))-.59;
  d=min(d,length(max(abs(p-vec2f(.51,0.))-vec2f(.696,.84),vec2f(0.))));
  d=min(d,length(max(abs(p-vec2f(14.44,0.))-vec2f(.62,1.115),vec2f(0.))));
  d=min(d,length(max(abs(p-vec2f(11.62,0.))-vec2f(.23,1.96),vec2f(0.))));
  d=min(d,length(max(abs(vec2f(p.x,abs(p.y))-vec2f(12.45,1.83))-vec2f(.62,.194),vec2f(0.))));
  let row=clamp(floor((p.x+8.6)/1.32+.5),0.,9.);
  if(row!=5. && row!=6. && !(row<1.5 && p.y<0.) && (row!=7.||abs(p.y)>3.)){
    let dx=max(0.,abs(p.x+8.6-row*1.32)-.34);
    let dz=max(0.,abs(abs(abs(p.y)-3.)-1.63)-1.10);
    d=min(d,length(vec2f(dx,dz)));
  }
  return 1.-.41*exp(-max(0.,d)*7.5);
}`);
const clay=wgslFn(`fn firedTiles(tile:vec2f,base:vec3f,pat:vec3f,large:f32,fired:f32)->vec3f{
  let lum=dot(base,vec3f(.30,.59,.11));
  let lip=(1.-smoothstep(.66,.84,tile.y))*(.81+.19*smoothstep(.0,.17,tile.x));
  let chroma=.92+.22*smoothstep(.02,.38,lum)+.26*large+.26*pat.g+.17*pat.r+.13*pat.b;
  let rgb=mix(vec3f(.284,.055,.022),vec3f(.56,.155,.052),clamp(.42+fired*.66,.08,.92));
  return rgb*chroma*(.60+.40*lip);
}`);
const pos=positionWorld;
const grain=coord=>texture(surfaceMap(),coord).rgb.sub(.5);
function finishNode(m,kind,outside,u,w){
  if(kind==='grounds'){terrain(m,u,grain,w);return;}
  const st=pos.xz.add(vec2(.61,.83).mul(pos.y));
  const pat=grain(st.mul(.28)),large=grain(st.mul(.048)).r;
  let c=materialColor.rgb,alpha=materialColor.a;
  const vertical=vec2(pos.x.add(pos.z),pos.y);
  if(kind==='lime'){
    const foot=smoothstep(-.05,pat.r.mul(.55).add(.72),pos.y).oneMinus();
    const drip=grain(vertical.mul(vec2(.46,.045))).g;
    c=c.mul(vec3(.92,.9,.845)).mul(large.mul(.16).add(pat.dot(vec3(.14,.22,.065))).add(drip.mul(.065)).add(1))
      .mul(mix(vec3(1),vec3(.56,.535,.46),foot.mul(pat.r.mul(.36).add(.85))))
      .mul(smoothstep(0,.13,pos.y).mul(.21).add(.79));
    if(u.uEastWall){
      const xy=mural(pos);
      const glaze=texture(u.uEastWall.value,xy.xy).rgb.div(xy.w).clamp(.11,1.05);
      c=c.mul(mix(vec3(1),glaze,xy.z));
    }
  }else if(kind==='clay'){
    const grid=vec2(uv().x.mul(18),uv().y.oneMinus().mul(5)).add(.009);
    c=clay(grid.fract(),c,pat,large,grain(grid.floor().add(.5).div(8)).r);
  }else if(kind==='rock'||kind==='granite'){
    const lichen=smoothstep(.125,.33,pat.dot(vec3(.59,.78,.31)).add(large.mul(.41)));
    c=c.mul(pat.dot(vec3(.26,.65,.38)).add(large.mul(.39)).add(.96));
    if(kind==='granite')c=mix(c,vec3(.18,.19,.095),lichen.mul(.42));
    c=c.mul(smoothstep(-.035,.33,pos.y).mul(.46).add(.54));
  }else if(kind==='timber'||kind==='bark'){
    const wood=grain(vertical.mul(vec2(1.17,.12))).g;
    c=c.mul(wood.mul(kind==='bark'?1.25:.57).add(pat.b.mul(.12)).add(large.mul(.15)).add(1));
    if(kind==='bark')c=c.mul(vec3(.64,.62,.56));
  }else if(kind==='gilding'||kind==='organMetal'){
    c=c.mul(pat.r.mul(.14).add(large.mul(.21)).add(1));
  }else if(kind==='brick'){
    c=c.mul(vec3(.89,.8,.72)).mul(large.mul(.33).add(pat.g.mul(.14)).add(1)).mul(floorShade(pos.xz));
  }else if(kind==='cloth'){
    c=c.mul(pat.g.mul(.28).add(pat.b.mul(.16)).add(large.mul(.14)).add(.95));
  }else if(kind==='glass'){
    c=c.mul(grain(vertical.mul(2.5).floor().mul(.117)).r.mul(.56).add(.89));
  }else if(kind==='foliage'){
    if(u.uWood){
      const wood=texture(u.uWood.value,uv());
      const amount=live(u.uCover).mul(1.14).sub(grain(uv().mul(1.35)).g.add(.5));
      const cover=alpha.mul(smoothstep(0,.13,amount));
      c=mix(wood.rgb,c,cover);alpha=max(cover,wood.a);
    }
    const dust=w.uSnow.mul(smoothstep(-.19,.33,pat.r.mul(.60).add(pat.b.mul(.64))));
    c=mix(c.mul(w.uWet.mul(.21).oneMinus()),vec3(.48,.55,.615),dust.mul(.78));
  }
  if(['clay','farmRoof','granite'].includes(kind)||(outside&&kind==='rock')){
    const drift=grain(pos.xz.mul(.094).add(pos.y.mul(.032)));
    const slope=kind==='clay'?abs(normalWorldGeometry.y):normalWorldGeometry.y;
    const catchment=smoothstep(.1,.71,slope.add(drift.r.mul(.47)));
    const settled=catchment.mul(smoothstep(0,.84,w.uSnow.add(drift.g.mul(.54)))).mul(smoothstep(0,.16,w.uSnow));
    c=mix(c.mul(w.uWet.mul(catchment.mul(.20).add(.16)).oneMinus()),
      vec3(.75,.816,.872).mul(drift.g.mul(.13).add(1)),settled);
    m.roughnessNode=mix(materialRoughness,.34,w.uWet.mul(w.uSnow.oneMinus()).mul(.78));
  }
  m.colorNode=vec4(c,alpha);
}

export function installMaterials(renderer,scene,sky,vegetation){
  renderer.library.lightNodes.set(PointLight,ChurchLight);
  installFog(scene);
  const exterior=lights([sky.sun,sky.hemi]);
  const cell=positionWorld.mul(uniform(skyField.scale.value)).add(uniform(skyField.offset.value));
  const field=texture3D(skyField.map.value,cell);
  const bounce=texture3D(skyField.bounce.value,cell).r.mul(normalWorld.y.mul(.35).add(.65));
  const direction=field.xyz.mul(255).sub(128).div(127);
  const energy=field.w.mul(5).mul(max(.06,direction.dot(normalWorld).mul(.57).add(.36)));
  const indirect=uniform(skyField.tint.value).mul(energy).add(uniform(skyField.reflected.value).mul(bounce));
  const tile=positionWorld.xz.add(vec2(11,8)).div(vec2(64,16));
  function taperFlux(uv){
    const wick=texture(tapers.map.value,uv),ray=wick.xyz.sub(positionWorld);
    const d2=ray.lengthSq(),fade=max(0,d2.div(tapers.range**2).oneMinus());
    const angle=max(0,normalWorld.dot(ray)).div(max(d2,.00001).sqrt());
    return wick.w.mul(fade).mul(fade).mul(angle).div(d2.add(.016));
  }
  const warm=uniform(tapers.tint.value).mul(taperFlux(tile).add(taperFlux(tile.add(vec2(.5,0)))));
  const skyLight=new IrradianceNode(indirect.add(warm).mul(roomMask));
  const weather=liveGroup(surfaceWeather),wind=live(vegetation.wind);
  const done=new Map();
  function convert(source){
    if(source.isNodeMaterial)return source;
    if(done.has(source))return done.get(source);
    if(source.name==='Bleiverglasung'){
      const m=glazing(source);done.set(source,m);return m;
    }
    if(source.isShaderMaterial)throw new Error('Unbekanntes Grafikmaterial '+source.name);
    const inputs=surfaceInputs.get(source);
    const key=source.customProgramCacheKey();
    if(!inputs&&key!=='olof:wind')return source;
    const m=renderer.library.fromMaterial(source);
    if(!m)return source;
    done.set(source,m);
    const {kind,outside,uniforms}=inputs??{kind:'foliage',outside:true,uniforms:{}};
    if(outside)m.lightsNode=exterior;
    else m.setupLightMap=()=>skyLight;
    if(kind==='door')m.userData.isDoor=true;
    if(key.startsWith('olof:woodland')||key==='olof:conifer'){
      const up=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz;
      m.normalNode=normalView.mul(.36).add(up.mul(.86)).normalize();
    }
    if(key==='olof:wind'||key==='olof:grass-wind'){
      const grass=key==='olof:grass-wind';
      const phase=positionLocal.xz.dot(grass?vec2(.73,.38):vec2(.58,.69));
      const tip=positionGeometry.y.add(.5).clamp();
      const sway=sin(phase.add(wind.mul(grass?1.46:.74))).mul(grass?.081:.044)
        .add(sin(phase.mul(2.5).add(wind.mul(2.11))).mul(grass?.033:.015));
      m.positionNode=positionLocal.add(vec3(sway.mul(grass?tip.mul(tip):tip),0,0));
    }
    if(kind)finishNode(m,kind,outside,uniforms,weather);
    return m;
  }
  scene.traverse(o=>{
    if(o.material)o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);
  });
}
