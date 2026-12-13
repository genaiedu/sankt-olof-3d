import * as T from 'three';
import {seeded} from './surfaces.js';

// Rectangles in world X/Z, eaves, ridge and the ridge axis. Keep the
// particles *outside* even while looking through glass or an open door.
export const roofs=[
  [-10.45,8.4,-6.45,6.45,7.85,13.18,'x'],
  [-4.45,2.45,5.75,12.45,7.85,12.45,'z'],
  [7.6,16.4,-3.43,3.43,6.1,9.78,'x'],
  [15.65,21.42,-3.43,3.43,4.52,7.6,'x'],
  [28.85,35.15,-10.85,-7.15,2.65,3.78,'x']
];
const shelters=roofs.map(([x0,x1,z0,z1,eave,ridge,axis])=>{
  const [a,b]=axis==='x'?[z0,z1]:[x0,x1];
  return `if(p.x>${x0}&&p.x<${x1}&&p.z>${z0}&&p.z<${z1}&&
    p.y<${ridge}-${(ridge-eave)/((b-a)/2)}*abs(p.${axis==='x'?'z':'x'}-(${((a+b)/2).toFixed(3)})))return true;`;
}).join('\n');
const vertex=`
  attribute vec4 seed;
  uniform float seconds,rain,snow;
  uniform vec2 drift,wind;
  varying float alpha,flake;
  varying vec2 coord;
  bool sheltered(vec3 p){
    ${shelters}
    return false;
  }
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);alpha=0.;
    flake=step(.66,seed.w);
    float amount=mix(rain,snow,flake);
    float choice=flake>.5?(seed.w-.66)/.34:seed.w/.66;
    if(amount<=choice)return;
    vec3 span=vec3(48.,38.,48.);
    vec3 p=seed.xyz*span;
    float phase=seed.x*27.+seed.z*90.;
    float gust=sin(seconds*1.6+phase);
    float speed=mix(7.5+seed.z*3.,.74+.78*seed.x,flake);
    p.y-=seconds*speed;
    p.xz+=drift*(.49+seed.y*.21);
    p.xz+=vec2(gust,cos(seconds+phase))*(.026+.31*flake);
    // Periodic world coordinates give correct parallax even in a moving shot.
    vec3 center=vec3(cameraPosition.x,max(17.5,cameraPosition.y),cameraPosition.z);
    p=center+mod(p-center+span*.5,span)-span*.5;
    if(p.y<.03||sheltered(p))return;
    vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
    float depth=-eye.z,dist=length(eye);
    if(depth<.5||dist>=25.)return;
    vec3 motion=mat3(viewMatrix)*vec3(wind.x*.57,-speed,wind.y*.57);
    vec2 dir=normalize(motion.xy+eye.xy*motion.z/depth+vec2(.0001));
    float size=clamp(.014+.014*seed.y,.0013*depth,.009*depth);
    float width=mix(max(.0045,depth*.0012),size,flake);
    float len=mix(min(.108+.068*seed.x,.055*depth),size,flake);
    coord=position.xy;
    eye.xy+=dir*len*coord.y+vec2(dir.y,-dir.x)*width*coord.x;
    alpha=smoothstep(.55,2.7,depth)*(1.-smoothstep(12.,23.5,dist))*
      (1.-smoothstep(16.,19.,abs(p.y-center.y)))*(1.-smoothstep(amount-.085,amount,choice));
    alpha*=mix(.45,.94,flake)*(.64+.36*seed.y);
    gl_Position=projectionMatrix*vec4(eye,1.);
  }`;
const fragment=`
  varying float alpha,flake;
  varying vec2 coord;
  uniform float daylight;
  void main(){
    float a=alpha*(1.-smoothstep(.06,1.,dot(coord,coord)));
    vec3 color=mix(vec3(.57,.69,.79),vec3(1.43,1.52,1.59),flake);
    gl_FragColor=vec4(color*(.12+.88*daylight),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// One instanced draw call, built only the first time precipitation is needed.
export function precipitation(scene,materialFactory){
  let mesh;
  const u={seconds:{value:0},wind:{value:new T.Vector2()},drift:{value:new T.Vector2()},
    daylight:{value:1},rain:{value:0},snow:{value:0}};
  return (dt,state,day,low)=>{
    if(!state.rain&&!state.snow){if(mesh)mesh.visible=false;return;}
    if(!mesh){
      const geo=new T.InstancedBufferGeometry();
      geo.setIndex([0,1,2,2,3,0]);
      geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
      const random=seeded(18147),seeds=Float32Array.from({length:46000*4},random);
      geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
      mesh=new T.Mesh(geo,materialFactory?materialFactory(u):new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
        vertexShader:vertex,fragmentShader:fragment}));
      mesh.name='Niederschlag im Freien';mesh.frustumCulled=false;
      mesh.userData.noOcclusion=true;scene.add(mesh);
    }
    mesh.visible=true;mesh.geometry.instanceCount=low?24000:46000;
    u.seconds.value+=dt;u.wind.value.set(state.windX,state.windZ);
    u.drift.value.addScaledVector(u.wind.value,dt);
    u.rain.value=state.rain;u.snow.value=state.snow;u.daylight.value=day;
  };
}
