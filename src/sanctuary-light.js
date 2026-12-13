import * as T from 'three';
import {seeded} from './surfaces.js';

// Thin overlapping slices of each window volume, drawn in one call. The ray
// follows the sun rather than the eye. Local y measures height in the opening,
// z is the distance from the window. Dust uses the same clipped light volume.
const common=`
  attribute vec4 opening;
  uniform vec3 sunlight;
  uniform float weight;
  varying float glow;
  vec3 beam(vec3 q){
    float facing=sign(opening.y)*sunlight.z;
    vec3 travel=vec3(sunlight.x,sunlight.y,sign(opening.y)*max(.18,abs(sunlight.z)));
    vec3 site=vec3(opening.x+q.x,opening.z+q.y,opening.y)-travel*q.z;
    float width=opening.w;
    float height=(width>.8?1.86:1.50);
    float arch=height-.85*pow(abs(q.x/width),1.6);
    float mask=(1.-smoothstep(width-.18,width,abs(q.x)))
          *(1.-smoothstep(arch-.35,arch,q.y))*smoothstep(-height,.35-height,q.y);
    float bounds=min(site.x-(width>.8?-9.62:8.45),(width>.8?7.56:15.53)-site.x);
    bounds=min(bounds,(width>.8?5.67:2.65)-abs(site.z));
    glow=weight*mask*smoothstep(.15,.55,facing)*smoothstep(.06,.32,sunlight.y)
       *smoothstep(.01,.50,bounds)*smoothstep(.06,.95,site.y)
       *(1.-smoothstep(1.,6.5,q.z));
    return site;
  }`;
export function sanctuaryLight(scene,model,lights){
  const volume=new T.Group();volume.name='Fensterlicht im Kirchenraum';scene.add(volume);
  const uniforms={sunlight:{value:new T.Vector3()},weight:{value:0},elapsed:{value:0}};
  const random=seeded(610062);
  function mount(dust){
    const xyz=[],openings=[],index=[];
    for(const s of [-1,1])for(const x of [-7,-1,5,10.1,14]){
      if(x===-1&&s>0)continue;
      const nave=x<8,w=nave?.88:.75;
      const vertex=(u,y,v)=>{
        openings.push(x,(nave?5.67:2.65)*s,nave?3.96:3.26,w);
        xyz.push(u,y,v);
      };
      if(dust){
        for(let i=0;i<165;i++)vertex((random()*2-1)*w,random()*3.5-1.75,random()*5.4+.22);
      }else{
        for(let j=0;j<21;j++){
          const u=w*((j+.5)/10.5-1),offset=xyz.length/3,ny=10,nz=13;
          for(let a=0;a<=ny;a++)for(let b=0;b<=nz;b++){
            const start=offset+a*(nz+1)+b,next=start+nz+1;
            vertex(u,4*(a/ny-.5),6.5*b/nz);
            if(a<ny&&b<nz)index.push(start,start+1,next,next,next+1,start+1);
          }
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('opening',new T.Float32BufferAttribute(openings,4));
    if(!dust)geo.setIndex(index);
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
      vertexShader:common+`
        uniform float elapsed;
        void main(){
          vec3 q=position;
          ${dust?`q.xy+=.123*vec2(sin(elapsed*.39+q.z*7.),cos(elapsed*.24+q.x*12.));`:''}
          vec4 eye=viewMatrix*vec4(beam(q),1.);
          glow*=smoothstep(.38,1.3,-eye.z);
          gl_Position=projectionMatrix*eye;
          ${dust?'gl_PointSize=clamp(5./max(.3,-eye.z),1.,3.);':''}
        }`,
      fragmentShader:`varying float glow;
        void main(){
          float strength=${dust?'0.46*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)))':'.0052'};
          gl_FragColor=vec4(1.,.865,.65,glow*strength);
        }`});
    const mesh=dust?new T.Points(geo,mat):new T.Mesh(geo,mat);
    mesh.name=dust?'Staub im Gegenlicht':'Streulicht';mesh.frustumCulled=false;
    mesh.userData.noOcclusion=true;mesh.renderOrder=3;volume.add(mesh);
  }
  mount(false);mount(true);
  const flame=model.getObjectByName('Chor · Kerzenschein');
  const candleLights=lights.filter(l=>l.userData.candle);
  return (dt,sky,blend,low)=>{
    const t=uniforms.elapsed.value+=dt,night=1-sky.day;
    const flicker=i=>Math.sin(t*7.37+i*1.7)*.034+Math.sin(t*11.83+i*4.5)*.021+Math.sin(t*3.13+i)*.023;
    // applyInteriorLighting restores the reference powers immediately before this call.
    candleLights.forEach((light,i)=>{light.intensity*=1+flicker(i);});
    flame.visible=night>.015;
    flame.material.color.setRGB(3.55,1.49,.31).multiplyScalar((1+flicker(4))*night);
    volume.visible=blend>.006&&sky.sunDirection.y>.06;
    if(!volume.visible)return;
    volume.children[1].visible=!low;
    uniforms.sunlight.value.copy(sky.sunDirection);
    uniforms.weight.value=blend*sky.day*sky.direct;
  };
}
