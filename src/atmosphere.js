import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { celestialAt, celestialDirection, apparentAltitude, SITE, HORIZON } from './daylight.js';
import { interiorLightValues } from './interior-lighting.js';

const smooth=(a,b,v)=>THREE.MathUtils.smoothstep(v,a,b);
const deg=180/Math.PI;
const polarAxis=new THREE.Vector3(...celestialDirection({azimuth:Math.PI,altitude:SITE.latitude/deg}));
const noonTint=new THREE.Color('#fff3dd'),daySky=new THREE.Color('#d4e6f3'),earth=new THREE.Color('#aca081');
const nightFog=new THREE.Color('#172239'),sunsetFog=new THREE.Color('#df9e7a');
const vertex=`varying vec3 worldNormal;varying vec2 texUV;void main(){texUV=uv;worldNormal=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const noise=`float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float f=0.;f+=.5*noise(p);p=p*2.07+13.4;f+=.25*noise(p);p=p*2.01+8.4;f+=.125*noise(p);p=p*2.04;f+=.0625*noise(p);return f;}`;

export class Atmosphere {
  constructor(scene,renderer) {
    this.clearHaze=new THREE.Color();this.mistColor=new THREE.Color();
    this.dayMist=new THREE.Color('#bec6c8');this.nightMist=new THREE.Color('#263141');
    this.direct=1;this.overcast=0;this.cloudDrift=new THREE.Vector2();
    this.scene=scene;this.renderer=renderer;this.inside=false;this.elapsed=0;this.day=1;this.sunDirection=new THREE.Vector3();this.moonDirection=new THREE.Vector3();
    this.sky=new Sky();this.sky.scale.setScalar(1100);this.sky.name='Atmosphäre · Tag, Dämmerung, Nacht';this.sky.material.toneMapped=true;this.sky.renderOrder=10;
    Object.assign(this.sky.material.uniforms,{nightAmount:{value:0},transmission:{value:0},cloudShift:{value:this.cloudDrift},cloudCover:{value:.4},mist:{value:0},hazeColor:{value:scene.fog.color}});
    this.sky.material.fragmentShader='uniform vec3 hazeColor;uniform float nightAmount,transmission;uniform vec2 cloudShift;uniform float cloudCover,mist;'+noise+this.sky.material.fragmentShader;
    // Draw the solar disc separately from scattered skylight. Angular
    // radius ≈16 arcminutes. Neither haze nor the Three.js sky dome
    // should create an oversized second sun below the horizon.
    this.sky.material.fragmentShader=this.sky.material.fragmentShader
      .replace('L0 += ( vSunE * 19000.0 * Fex ) * sundisk;', '')
      .replace('gl_FragColor = vec4( retColor, 1.0 );',`
      vec3 nightSky=mix(vec3(.026,.039,.068),vec3(.0018,.004,.013),smoothstep(0.,.75,direction.y));
      vec3 blueSky=mix(vec3(.39,.55,.72),vec3(.038,.169,.38),pow(clamp(direction.y,0.,1.),.35));
      float twilightStrength=1.-smoothstep(.03,.26,abs(vSunDirection.y));
      vec3 twilight=mix(vec3(.117,.16,.265),vec3(1.13,.415,.143),pow(max(0.,cosTheta),3.));
      blueSky=mix(blueSky,twilight,twilightStrength*.78);
      retColor=mix(retColor*.5,blueSky,.82*(1.-smoothstep(.97,.9996,cosTheta)));
      retColor=mix(retColor,nightSky,nightAmount);
      vec2 plane=direction.xz/max(direction.y+.078,.078);
      vec2 cloudP=plane*1.25+cloudShift;
      float body=fbm(cloudP), wisps=fbm(cloudP*4.74+body*.71);
      float mass=body+.28*(wisps-.49);
      float threshold=.444+(.4-cloudCover)*.61;
      float clouds=smoothstep(threshold,threshold+.197,mass)*smoothstep(.007,.16,direction.y);
      float silver=pow(max(0.,cosTheta),13.);
      float edge=clamp(3.2*(mass-fbm(cloudP+vSunDirection.xz*.19))+.62,0.,1.);
      vec3 cloudLight=mix(vec3(.29,.335,.428),vec3(1.12,1.095,1.035),edge);
      cloudLight*=.79+.41*wisps;
      vec3 ember=mix(vec3(.167,.146,.204),vec3(1.2,.532,.253),.12+silver*.42+edge*.43);
      cloudLight=mix(cloudLight,ember,twilightStrength);
      cloudLight+=vec3(.92,.615,.34)*silver*edge;
      cloudLight=mix(cloudLight,vec3(.017,.024,.044),nightAmount);
      retColor=mix(retColor,cloudLight,clouds*.92);
      float sheet=smoothstep(.57,.98,cloudCover);
      vec3 grey=mix(vec3(.48,.57,.67),vec3(.006,.011,.021),nightAmount);
      vec3 stratus=grey*(.46+.84*body+.39*wisps+.06*edge);
      retColor=mix(retColor,stratus,sheet);
      retColor=mix(hazeColor,retColor,smoothstep(-.018,.16+mist*.3,direction.y)*(1.-.91*mist));
      float distanceToSun=length(direction-vSunDirection);
      float aa=clamp(.65*fwidth(distanceToSun),.00007,.002);
      float disc=1.-smoothstep(.00465-aa,.00465+aa,distanceToSun);
      float clear=transmission*(1.-clouds);
      vec3 sunlight=mix(vec3(1.,.32,.08),vec3(1.,.93,.79),smoothstep(0.,.26,vSunDirection.y));
      retColor+=sunlight*clear*step(0.,direction.y)*(disc*14.+.34*exp(-distanceToSun*55.));
      gl_FragColor=vec4(retColor,1.);
    `);
    this.sky.material.uniforms.turbidity.value=3.1;this.sky.material.uniforms.rayleigh.value=2.1;this.sky.material.uniforms.mieCoefficient.value=.005;this.sky.material.uniforms.mieDirectionalG.value=.82;
    scene.add(this.sky);scene.background=null;
    this.sun=new THREE.DirectionalLight('#fff1db',3.6);this.sun.name='Sonne · berechneter Ortsstand';this.sun.castShadow=true;
    this.sun.shadow.camera.left=-43;this.sun.shadow.camera.right=43;this.sun.shadow.camera.top=43;this.sun.shadow.camera.bottom=-43;this.sun.shadow.camera.near=.5;this.sun.shadow.camera.far=190;
    this.sun.shadow.normalBias=.015;this.sun.shadow.bias=-.000035;this.sun.shadow.radius=2;scene.add(this.sun,this.sun.target);
    // Sun and moon have non-overlapping direct illumination intervals.
    // Share one shadow map so twilight never changes the shader light count.
    this.sun.shadow.autoUpdate=false;
    this.hemi=new THREE.HemisphereLight('#b9d6f0','#72705d',1);scene.add(this.hemi);
    this.moon=new THREE.Mesh(new THREE.SphereGeometry(3.8,32,20),new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:`varying vec3 worldNormal;varying vec2 texUV;uniform vec3 sunlight;uniform float visibleStrength;${noise}void main(){float grain=fbm(texUV*82.);float maria=smoothstep(.35,.65,fbm(texUV*12.));float lit=smoothstep(-.025,.16,dot(normalize(worldNormal),sunlight));vec3 rock=mix(vec3(.37,.4,.44),vec3(.86,.88,.84),maria)*(.82+.27*grain);gl_FragColor=vec4(rock*(.018+lit*1.65)*visibleStrength,1.);}`,uniforms:{sunlight:{value:new THREE.Vector3()},visibleStrength:{value:1}},toneMapped:false}));
    this.moon.name='Mond · Position und beleuchtete Hälfte';this.moon.renderOrder=-1;scene.add(this.moon);
    const count=4200,positions=new Float32Array(count*3),sizes=new Float32Array(count);let seed=0x53a10;
    const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<count;i++){const y=random()*2-1,a=random()*Math.PI*2,r=Math.sqrt(1-y*y);positions.set([Math.cos(a)*r*850,y*850,Math.sin(a)*r*850],i*3);sizes[i]=.65+random()**5*2.0;}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('size',new THREE.BufferAttribute(sizes,1));
    this.stars=new THREE.Points(geo,new THREE.ShaderMaterial({vertexShader:`attribute float size;varying float elevation;uniform float pixelRatio;void main(){vec4 p=modelMatrix*vec4(position,1.);elevation=normalize(p.xyz-cameraPosition).y;gl_PointSize=size*pixelRatio;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:`uniform float night;varying float elevation;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.05,1.,r))*night*smoothstep(0.,.15,elevation);gl_FragColor=vec4(.77,.85,1.,a);}`,uniforms:{night:{value:0},pixelRatio:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    this.stars.name='Illustrativer Sternenhimmel, kein Sternkatalog';this.stars.renderOrder=1;scene.add(this.stars);
  }
  setTime(instant) {
    const v=this.values=celestialAt(instant);
    const h=v.sun.altitude*deg;
    const visibleAltitude=apparentAltitude(v.sun.altitude);
    this.sunDirection.fromArray(celestialDirection({...v.sun,altitude:visibleAltitude}));
    this.moonDirection.fromArray(celestialDirection(v.moon));
    // Keep distinct levels of skylight through all three twilights.
    // In June the sky never reaches full astronomical darkness here.
    this.day=.035*smooth(-18,-6,h)+.30*smooth(-7,1,h)+.665*smooth(-.83,13,h);
    this.night=1-smooth(-18,-4,h);
    const u=this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDirection).multiplyScalar(1000);
    u.nightAmount.value=1-.12*smooth(-18,-6,h)-.88*smooth(-8,1,h);
    this.sun.position.copy(this.sunDirection).multiplyScalar(85);
    this.disc=smooth(HORIZON*deg,-.18,h);
    this.sunPower=this.disc*(.1+3.45*smooth(-.83,11,h));
    this.sun.intensity=this.sunPower;
    this.sun.color.set('#ffa263').lerp(noonTint,smooth(0,24,h));
    if(h<-2){
      this.sun.position.copy(this.moonDirection).multiplyScalar(85);
      this.sun.color.set('#a6c4ef');
      this.sun.intensity=this.night*.24*v.illumination.fraction*smooth(-.01,.2,this.moonDirection.y);
    }
    this.clearPower=this.sun.intensity;
    if(this.sun.intensity>0||!this.sun.shadow.map)this.sun.shadow.needsUpdate=true;
    this.moon.material.uniforms.sunlight.value.copy(this.sunDirection);this.moon.material.uniforms.visibleStrength.value=.45+.55*(1-this.day);
    this.moon.visible=this.moonDirection.y>-.015;
    this.stars.material.uniforms.night.value=this.night*.9;
    this.stars.quaternion.setFromAxisAngle(polarAxis,v.instant.valueOf()/86164090.5*Math.PI*2);
    this.scene.fog.color.set('#adc1cc').lerp(nightFog,1-this.day);
    if(this.sunDirection.y<.12&&this.sunDirection.y>-.18)this.scene.fog.color.lerp(sunsetFog,smooth(-.18,-.02,this.sunDirection.y)*(1-smooth(-.02,.12,this.sunDirection.y))*.55);
    this.clearHaze.copy(this.scene.fog.color);
    return v;
  }
  applyWeather(w,dt) {
    const u=this.sky.material.uniforms;
    u.cloudCover.value=w.cloud;u.mist.value=w.fog;
    this.cloudDrift.x-=w.windX*dt*.0022;this.cloudDrift.y-=w.windZ*dt*.0022;
    this.overcast=smooth(.42,.99,w.cloud);
    // Only diffuse light remains under a solid cloud deck or in fog.
    this.direct=(1-smooth(.40,.92,w.cloud))*(1-smooth(.04,.77,w.fog))*(1-smooth(0,.35,w.rain+w.snow));
    u.transmission.value=this.direct*this.disc;
    this.sun.intensity=this.clearPower*this.direct;
    this.stars.material.uniforms.night.value=this.night*.9*this.direct;
    this.moon.visible=this.moonDirection.y>-.015&&this.direct>.12;
    this.moon.material.uniforms.visibleStrength.value=(.45+.55*(1-this.day))*this.direct;
    this.mistColor.copy(this.nightMist).lerp(this.dayMist,this.day);
    this.scene.fog.color.copy(this.clearHaze).lerp(this.mistColor,Math.max(w.fog,this.overcast*.74));
  }
  applyInterior(inside) {
    this.inside=inside;const d=this.day,light=interiorLightValues(d,Number(inside));
    this.scene.environmentIntensity=light.environment;
    this.hemi.intensity=light.hemisphere*(1+this.overcast*d*.48);
    this.hemi.color.set('#7292bd').lerp(daySky,d);this.hemi.groundColor.set('#1b2430').lerp(earth,d);
    this.hemi.color.lerp(this.mistColor,this.overcast*.52);
    this.renderer.toneMappingExposure=light.exposure;
  }
  tick(dt,camera) {
    this.elapsed+=dt;this.sky.position.copy(camera.position);
    this.moon.position.copy(camera.position).addScaledVector(this.moonDirection,800);this.stars.position.copy(camera.position);
    this.stars.material.uniforms.pixelRatio.value=this.renderer.getPixelRatio();
  }
}
