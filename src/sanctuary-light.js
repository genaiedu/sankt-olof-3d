import * as T from 'three';
import {seeded} from './surfaces.js';

// Scatter a little light in airborne dust. The opaque surfaces already
// receive the directional light via Three's shadow map. Sample that very
// same map in the air so the jambs, tracery, foliage, pillars etc. occlude
// the shaft, too. The glass itself never casts an opaque shadow.
export function sanctuaryLight(scene,model,lights){
  const volume=new T.Group();volume.name='Fensterlicht im Kirchenraum';scene.add(volume);
  const windows=model.getObjectByName('Gewölbte Fensteröffnungen').userData.windows;
  const uniforms={
    sunlight:{value:new T.Vector3()},radiance:{value:new T.Color()},elapsed:{value:0},
    depthFromSun:{value:null},toSun:{value:new T.Matrix4()}
  };
  const random=seeded(610062);
  function mount(dust){
    const xyz=[],centres=[],normals=[],index=[];
    for(const {centre,normal,r,height} of windows){
      const vertex=(x,y,d)=>{
        centres.push(...centre);normals.push(...normal);
        xyz.push(x*r,y*height,d);
      };
      if(dust){
        for(let i=0;i<165;i++)vertex(random()*2-1,random(),random()*7.8+.15);
      }else{
        // Slices parallel to the panes, perpendicular to wall depth.
        // Closer spacing near the opening where scattering is brightest.
        for(let j=0;j<42;j++){
          const start=xyz.length/3,t=(j+.5)/42,d=9*t*(.52+.48*t);
          vertex(-1,0,d);vertex(1,0,d);vertex(1,1,d);vertex(-1,1,d);
          index.push(start,start+1,start+2,start,start+2,start+3);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('origin',new T.Float32BufferAttribute(centres,3));
    geo.setAttribute('outward',new T.Float32BufferAttribute(normals,3));
    if(!dust)geo.setIndex(index);
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,
      vertexShader:`
        attribute vec3 origin,outward;
        uniform vec3 sunlight;
        uniform mat4 toSun;
        uniform float elapsed;
        varying vec3 shadowPoint,site;
        varying float glow;
        void main(){
          float facing=dot(sunlight,outward);
          if(facing<=0.){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          vec3 q=position;
          ${dust?'q.xy+=.064*vec2(sin(elapsed*.39+q.z*7.),cos(elapsed*.24+q.x*12.));':''}
          vec3 horizontal=vec3(outward.z,0.,-outward.x);
          site=origin+horizontal*q.x+vec3(0.,q.y,0.)-sunlight*q.z;
          shadowPoint=(toSun*vec4(site,1.)).xyz;
          vec4 eye=viewMatrix*vec4(site,1.);
          glow=smoothstep(.03,.46,facing)*smoothstep(.0,.32,q.z)
            *(1.-smoothstep(.4,9.,q.z))*smoothstep(.24,1.1,-eye.z);
          gl_Position=projectionMatrix*eye;
          ${dust?'gl_PointSize=clamp(5./max(.3,-eye.z),1.,3.);':''}
        }`,
      fragmentShader:`
        #include <packing>
        uniform sampler2D depthFromSun;
        uniform vec3 radiance;
        varying vec3 shadowPoint,site;
        varying float glow;
        void main(){
          if(site.y<.02||glow<.0005)discard;
          float blocker=unpackRGBAToDepth(texture2D(depthFromSun,shadowPoint.xy));
          if(blocker<shadowPoint.z)discard;
          float strength=${dust?'0.46*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)))':'.0056'};
          gl_FragColor=vec4(radiance,glow*strength*smoothstep(.02,.24,site.y));
        }`});
    const mesh=dust?new T.Points(geo,mat):new T.Mesh(geo,mat);
    mesh.name=dust?'Staub im Gegenlicht':'Streulicht';mesh.frustumCulled=false;
    // The renderer allocates or replaces the shadow texture immediately
    // before the colour pass, including after a quality change.
    mesh.onBeforeRender=()=>{uniforms.depthFromSun.value=shadow?.map?.texture;};
    mesh.userData.noOcclusion=true;mesh.renderOrder=3;volume.add(mesh);
  }
  let shadow;
  mount(false);mount(true);
  const flame=model.getObjectByName('Chor · Kerzenschein');
  const candleLights=lights.filter(l=>l.userData.candle);
  return (dt,sky,blend,low,advent)=>{
    const t=uniforms.elapsed.value+=dt,night=1-sky.day;
    const flicker=i=>Math.sin(t*7.37+i*1.7)*.034+Math.sin(t*11.83+i*4.5)*.021+Math.sin(t*3.13+i)*.023;
    candleLights.forEach((light,i)=>{light.intensity*=1+flicker(i);});
    flame.visible=!advent&&night>.015;
    flame.material.color.setRGB(3.55,1.49,.31).multiplyScalar((1+flicker(4))*night);
    const power=sky.sunPower*sky.direct*blend;
    volume.visible=power>.003&&sky.sunDirection.y>0;
    if(!volume.visible)return;
    volume.children[1].visible=!low;
    shadow=sky.sun.shadow;
    uniforms.toSun.value=shadow.matrix;
    uniforms.sunlight.value.copy(sky.sunDirection);
    uniforms.radiance.value.copy(sky.sun.color).multiplyScalar(power/3.55);
  };
}
