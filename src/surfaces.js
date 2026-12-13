import * as THREE from 'three';
import {tapers} from './taper-light.js';
import {skyField} from './window-light.js';
import {chandelierRange} from './church-lights.js';

export function seeded(seed) {
  return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

// A common, periodic detail map for all procedural surfaces. Red is broad
// mottling, green is aggregate, blue is grain. Generate once, never per frame.
let detail;
export function surfaceMap(){
  if(detail)return detail;
  const n=512, r=seeded(5721), bytes=new Uint8Array(n*n*4);
  const fields=[8,16,32,64,128,256].map(size=>{
    const v=Float32Array.from({length:size*size},r);
    const at=(x,y)=>v[(y%size)*size+x%size];
    return (x,y)=>{
      const u=x*size/n,w=y*size/n,i=Math.floor(u),j=Math.floor(w);
      let a=u-i,b=w-j;a*=a*(3-2*a);b*=b*(3-2*b);
      return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
    };
  });
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x);
    bytes[i]=255*(.45*fields[0](x,y)+.3*fields[1](x,y)+.17*fields[2](x,y)+.08*fields[3](x,y));
    bytes[i+1]=255*(.44*fields[3](x,y)+.34*fields[4](x,y)+.22*fields[5](x,y));
    bytes[i+2]=255*r();bytes[i+3]=255;
  }
  detail=new THREE.DataTexture(bytes,n,n);
  detail.wrapS=detail.wrapT=THREE.RepeatWrapping;
  detail.generateMipmaps=true;detail.magFilter=THREE.LinearFilter;
  detail.minFilter=THREE.LinearMipmapLinearFilter;detail.anisotropy=4;detail.needsUpdate=true;
  return detail;
}

// Opaque walls cannot transmit the interior lamps. Restrict their contribution
// to the actual nave, porch and chancel. The threshold returns still catch light.
const lamps=THREE.ShaderChunk.lights_fragment_begin;
// A ring of flames is not a singularity at the central shaft. Soften
// inverse-square attenuation within its physical radius, also at the wicks.
const roomTest=`((vSite.x > -10.14 && vSite.x < 8.16 && abs(vSite.z)<6.13 && vSite.y<7.68)
    ||(vSite.x > 8.0 && vSite.x < 21.1 && abs(vSite.z)<3.12 && vSite.y<(vSite.x<16.0?5.98:4.39))
    ||(abs(vSite.x+1.0)<3.14 && vSite.z>5.95 && vSite.z<12.14 && vSite.y<7.76))`;
const taperLight=`
  uniform sampler2D uTapers;
  uniform vec3 uTaperTint;
  float taperFlux(vec4 wick,vec3 site,vec3 surface){
    vec3 ray=wick.xyz-site;
    float d2=dot(ray,ray);
    float fade=max(0.,1.-d2/${tapers.range**2});
    float angle=max(0.,dot(surface,ray))*inversesqrt(max(d2,.00001));
    return wick.w*fade*fade*angle/(d2+.016);
  }
`;
const windowLight=lamps.replace('getPointLightInfo( pointLight, geometryPosition, directLight );',`
    getPointLightInfo( pointLight, geometryPosition, directLight );
    {
      vec3 delta=pointLight.position-geometryPosition;
      float d2=dot(delta,delta);
      float radius2=pointLight.distance==${chandelierRange}?1.35:(pointLight.distance>3.0?.115:.016);
      directLight.color*=max(d2,.01)/(d2+radius2);
    }`).replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',`
    vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
    if(${roomTest}){
      vec3 cell=vSite*uSkyScale+uSkyOffset;
      vec4 field=texture(uSkyMap,cell);
      vec3 direction=(field.xyz*255.-128.)/127.;
      vec3 surface=inverseTransformDirection(geometryNormal,viewMatrix);
      vec2 tile=(vSite.xz+vec2(11.,8.))/vec2(64.,16.);
      irradiance+=uTaperTint*(taperFlux(texture(uTapers,tile),vSite,surface)
        +taperFlux(texture(uTapers,tile+vec2(.5,0.)),vSite,surface));
      irradiance+=uReflected*texture(uVault,cell).r*(.65+.35*surface.y);
      irradiance+=uSkyTint*(5.*field.w)*max(.06,.36+.57*dot(direction,surface));
    }`);
const indoors=windowLight.replace('PointLight pointLight;',`
  if (${roomTest} && vSite.x<16.01) {
  PointLight pointLight;`).replace('#pragma unroll_loop_end','#pragma unroll_loop_end\n  }');
const outdoors=lamps.replace('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )','#if 0');

const stoneUV=`
  vec2 st=vSite.xz+vSite.y*vec2(.61,.83);
  vec3 pat=texture2D(uGrain,st*.28).rgb-.5;
  float large=texture2D(uGrain,st*.048).r-.5;
`;
const finishes={
  lime:stoneUV+`
    float foot=1.-smoothstep(-.05,.72+pat.r*.55,vSite.y);
    float drip=texture2D(uGrain,vec2((vSite.x+vSite.z)*.46,vSite.y*.045)).g-.5;
    diffuseColor.rgb*=vec3(.92,.9,.845)*(1.+large*.16+pat.r*.14+pat.g*.22+pat.b*.065+drip*.065);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.535,.46),foot*(.85+.36*pat.r));
    diffuseColor.rgb*=.79+.21*smoothstep(.0,.13,vSite.y);
  `,
  clay:stoneUV+`
    // UVs in the source sample fragments of a second, differently scaled
    // roof. Keep the mineral variation and let the actual clay pans set scale.
    float lum=dot(diffuseColor.rgb,vec3(.30,.59,.11));
    // The exported tiles each occupy part of one cell of an 18 x 5 UV
    // grid. Use the actual courses, including the rotated porch and valley.
    vec2 grid=vec2(vMapUv.x*18.,(1.-vMapUv.y)*5.)+.009;
    vec2 tile=fract(grid);
    float fired=textureLod(uGrain,(floor(grid)+.5)/8.,0.).r-.5;
    float lip=(1.-smoothstep(.66,.84,tile.y))*(.81+.19*smoothstep(.0,.17,tile.x));
    float chroma=.92+.22*smoothstep(.02,.38,lum)+.26*large+.26*pat.g+.17*pat.r+.13*pat.b;
    vec3 clay=mix(vec3(.284,.055,.022),vec3(.56,.155,.052),clamp(.42+fired*.66,.08,.92));
    diffuseColor.rgb=clay*chroma*(.60+.40*lip);

  `,
  rock:stoneUV+`
    float fleck=smoothstep(.18,.48,pat.g*.82+pat.b*.54);
    diffuseColor.rgb*=vec3(.94,.93,.91)*(.94+pat.r*.64+pat.g*.9+pat.b*.38+large*.51);
    diffuseColor.rgb+=vec3(.13,.12,.10)*fleck;
    diffuseColor.rgb*=.54+.46*smoothstep(-.035,.25,vSite.y);
  `,
  granite:stoneUV+`
    float lichen=smoothstep(.125,.33,pat.g*.78+pat.r*.59+large*.41+pat.b*.31);
    float damp=(1.-smoothstep(.01,.47,vSite.y+.21*pat.r));
    diffuseColor.rgb*=.99+.46*pat.g+.42*pat.b+.26*large;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.19,.095),lichen*.42);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.55,.42),damp);
  `,
  gilding:stoneUV+`
    float leaf=texture2D(uGrain,st*3.).g-.5;
    diffuseColor.rgb*=1.+.11*leaf+.14*pat.r+.21*large;
  `,
  cloth:stoneUV+`
    diffuseColor.rgb*=.95+large*.14+pat.g*.28+pat.b*.16;
  `,
  organMetal:stoneUV+`
    diffuseColor.rgb*=1.+pat.b*.048+pat.g*.06;
  `,
  timber:stoneUV+`
    float growth=texture2D(uGrain,vec2((vSite.x+vSite.z)*1.17,vSite.y*.12)).g-.5;
    diffuseColor.rgb*=1.+growth*.57+pat.b*.12+large*.15;
  `,
  bark:stoneUV+`
    float furrow=texture2D(uGrain,vec2((vSite.x+vSite.z)*1.4,vSite.y*.16)).g-.5;
    diffuseColor.rgb*=vec3(.64,.62,.56)*(.92+furrow*1.35+pat.g*.53+pat.b*.33);
  `,
  brick:stoneUV+`
    diffuseColor.rgb*=vec3(.89,.80,.72)*(1.+.33*large+pat.g*.14);
    // Signed distances from floor fragments to furniture and pier footprints.
    vec2 p=vSite.xz;
    float nearest=min(length(p-vec2(-4.,0.)),length(p-vec2(2.,0.)))-.59;
    nearest=min(nearest,length(max(abs(p-vec2(.51,0.))-vec2(.696,.84),0.)));
    nearest=min(nearest,length(max(abs(p-vec2(14.44,0.))-vec2(.62,1.115),0.)));
    nearest=min(nearest,length(max(abs(p-vec2(11.62,0.))-vec2(.23,1.96),0.)));
    nearest=min(nearest,length(max(abs(vec2(p.x,abs(p.y))-vec2(12.45,1.83))-vec2(.62,.194),0.)));
    nearest=min(nearest,length(p-vec2(6.91,-2.27))-.31);
    float row=clamp(floor((p.x+8.6)/1.32+.5),0.,9.);
    bool organ=row<1.5&&p.y<0.;
    if(row!=5.&&row!=6.&&!organ){
      float dx=max(0.,abs(p.x+8.6-row*1.32)-.34);
      float dz=max(0.,abs(abs(abs(p.y)-3.)-1.63)-1.10);
      if(row!=7.||abs(p.y)>3.)nearest=min(nearest,length(vec2(dx,dz)));
    }
    diffuseColor.rgb*=1.-.41*exp(-max(0.,nearest)*7.5);
  `,
  glass:stoneUV+`
    float pane=texture2D(uGrain,floor(vec2(vSite.x+vSite.z,vSite.y)*2.5)*.117).r;
    diffuseColor.rgb*=.61+.56*pane;
    totalEmissiveRadiance*=.69+.51*pane+.1*pat.r;
  `
};
// Shared by the church tiles, the grounds, headstones and foliage. A change
// of weather updates three floats, without rebuilding meshes or shader programs.
export const surfaceWeather={uSnow:{value:0},uWet:{value:0},uWinter:{value:0}};
const accumulation=`
  vec3 slope=inverseTransformDirection(normalize(vNormal),viewMatrix);
  vec3 drift=texture2D(uGrain,vSite.xz*.094+vSite.y*.032).rgb-.5;
  // The tile strips on opposite roof slopes have opposite winding.
  float catchment=smoothstep(.10,.71,slope.y+drift.r*.47);
  float settled=catchment*smoothstep(.0,.84,uSnow+drift.g*.54)*smoothstep(0.,.16,uSnow);
  diffuseColor.rgb*=1.-uWet*(.16+.2*catchment);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.816,.872)*(1.+drift.g*.13),settled);
`;
const wetFoliage=`
  vec2 upright=vec2(vSite.x+.54*vSite.z,.89*vSite.y-.38*vSite.z);
  vec3 fleck=texture2D(uGrain,upright*.19).rgb-.5;
  float branches=texture2D(uGrain,vec2(vSite.x+vSite.z,vSite.y)*.47).b-.5;
  diffuseColor.rgb*=1.-.21*uWet;
  float dust=uSnow*smoothstep(-.19,.33,fleck.r*.6+fleck.b*.64+branches);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.55,.615),dust*.78);
`;
// Count only the portion of a sight line outside the three occupied volumes.
// This keeps the nave clear while fog is still visible through the glazing.
const roomLengths=`
  float indoorsFraction(vec3 ray,vec3 lower,vec3 upper){
    vec3 inv=1./(ray+mix(vec3(-.00001),vec3(.00001),step(vec3(0.),ray)));
    vec3 a=(lower-cameraPosition)*inv,b=(upper-cameraPosition)*inv;
    vec3 lo=min(a,b),hi=max(a,b);
    return max(0.,min(1.,min(hi.x,min(hi.y,hi.z)))-max(0.,max(lo.x,max(lo.y,lo.z))));
  }
`;
const roomFog=THREE.ShaderChunk.fog_fragment.replace('float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',`
    float optical=fogDensity*vFogDepth;
    if(fogDensity>.005){
      vec3 ray=vSite-cameraPosition;
      float clear=indoorsFraction(ray,vec3(-10.,0.,-6.),vec3(8.,7.8,6.))
        +indoorsFraction(ray,vec3(8.,0.,-3.),vec3(21.,6.,3.))
        +indoorsFraction(ray,vec3(-4.,0.,6.),vec3(2.,7.8,12.));
      optical-=min(1.,clear)*vFogDepth*(fogDensity-.00485);
    }
    float fogFactor=1.-exp(-optical*optical);`);

// Retain the declarative inputs for the alternate renderer. A WeakMap
// keeps texture references out of GLTF serialization and material.clone().
export const surfaceInputs=new WeakMap();
export function finish(material,kind='',outside=false,uniforms={},code=''){
  const exposed=kind==='clay'||kind==='farmRoof'||kind==='granite'||(outside&&kind==='rock');
  const deposit=kind==='clay'?accumulation.replace('slope.y','abs(slope.y)'):accumulation;
  const weathered=exposed||kind==='grounds'||kind==='foliage';
  const pattern=(finishes[kind]||code)+(exposed?deposit:kind==='foliage'?wetFoliage:'');
  if(weathered)uniforms={...uniforms,...surfaceWeather};
  if(import.meta.env?.WEBGPU_TEST)surfaceInputs.set(material,{kind,outside,uniforms});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uGrain={value:surfaceMap()};
    if(!outside){
      Object.assign(shader.uniforms,{uTapers:tapers.map,uTaperTint:tapers.tint,
        uSkyMap:skyField.map,uVault:skyField.bounce,
        uReflected:skyField.reflected,uSkyScale:skyField.scale,
        uSkyOffset:skyField.offset,uSkyTint:skyField.tint});
      shader.fragmentShader=taperLight+'uniform highp sampler3D uSkyMap,uVault;\nuniform vec3 uSkyScale,uSkyOffset,uSkyTint,uReflected;\n'+shader.fragmentShader;
    }
    Object.assign(shader.uniforms,uniforms);
    const vary='varying vec3 vSite;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 sitePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        sitePoint=instanceMatrix*sitePoint;
      #endif
      vSite=(modelMatrix*sitePoint).xyz;
      #include <project_vertex>`);
    shader.fragmentShader=vary+roomLengths+'uniform sampler2D uGrain;\n'+
      Object.keys(uniforms).map(key=>'uniform '+(uniforms[key].value?.isTexture?'sampler2D':'float')+' '+key+';\n').join('')+
      shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+pattern)
        .replace('#include <fog_fragment>',roomFog)
        .replace('#include <lights_fragment_begin>',outside?outdoors:kind==='door'?windowLight:indoors);
    if(exposed||kind==='grounds')shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.34,uWet*(1.-uSnow)*.78);`);
  };
  material.customProgramCacheKey=()=>`olof:${kind}:${outside}`;
  return material;
}

export function restoreMaterials(model,renderer){
  const done=new Map();
  model.traverse(o=>{
    if(!o.isMesh)return;
    const landscape=o.userData.category==='landscape';
    o.castShadow=true;o.receiveShadow=true;
    const original=o.material, name=original.name;
    // The exported rectangular strips and sloping turf become a single
    // continuous surface. Keep their source masks in landscape.json.
    if(landscape&&/Gras ·|Kieswege/.test(name)){o.visible=false;return;}
    const key=original.uuid+landscape;
    if(done.has(key)){o.material=done.get(key);return;}
    const m=original.clone();o.material=m;done.set(key,m);
    for(const slot of ['map','normalMap','roughnessMap','metalnessMap']){
      if(m[slot])m[slot].anisotropy=Math.min((renderer.capabilities??renderer).getMaxAnisotropy(),8);
    }
    let kind='';
    if(name.includes('Kalkputz')){
      kind='lime';
      if(m.normalMap)m.normalScale.set(.96,-.96);
      else m.color.set('#aa9f8c');
    }else if(name.includes('Dachziegel')){
      kind='clay';
      m.normalScale.set(.20,-.20);m.roughness=.92;
    }else if(name.includes('Naturstein')){
      kind=landscape?'granite':'rock';m.color.set(landscape?'#78756e':'#8c8172');
    }else if(/Eichen|Bankfassung|Bankprofile/.test(name)){
      kind='timber';
      if(name.includes('Lamellen'))m.color.set('#956139');
      if(name.includes('Bankfassung'))m.color.set('#354f50');
      if(name.includes('Bankprofile'))m.color.set('#b1ad96');
    }else if(name.includes('Baumrinde'))kind='bark';
    else if(name.includes('Ziegelboden'))kind='brick';
    else if(name.includes('Fensterglas')){
      kind='glass';m.color.set('#344748');m.roughness=.18;
      m.transparent=true;m.opacity=.71;m.depthWrite=false;o.castShadow=false;
    }else if(name.includes('Gewölbemalerei'))m.color.setRGB(1.37,1.31,1.23);
    else if(name.includes('Rotfassung'))m.roughness=.9;
    else if(name.includes('Foto')){m.emissive.setRGB(0,0,0);m.roughness=1;}
    finish(m,kind,landscape||kind==='clay');
  });
}
