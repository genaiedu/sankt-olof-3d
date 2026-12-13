import * as T from 'three';
import {finish,seeded,surfaceInputs} from './surfaces.js';

// The pigment follows the real east wall and its pointed opening. Keep light,
// contact shadows, stone grain and the weathering of the underlying plaster.
// Rosbach, St Olofs kyrka 20090622-04, CC BY-SA 3.0. Coordinates in 10.jpg.
export function eastWall(group,photo){
  const wall=group.getObjectByName('Mauerwerk und Bogenlaibungen');
  if(!wall||!photo)return;
  const mat=wall.material=finish(wall.material.clone(),'lime');
  if(surfaceInputs.has(mat))surfaceInputs.get(mat).uniforms.uEastWall={value:photo};
  const prepare=mat.onBeforeCompile;
  mat.onBeforeCompile=(shader,renderer)=>{
    prepare(shader,renderer);
    shader.uniforms.uFresco={value:photo};
    shader.fragmentShader='uniform sampler2D uFresco;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      if(abs(vSite.x-7.575)<.005 && vSite.y>3.32 && abs(vSite.z)<5.76){
        bool north=vSite.z<0.;
        float u=632.+vSite.z*(north?102.:99.);
        float v=north?100.+(5.83-vSite.y)*129.:178.+(5.57-vSite.y)*125.;
        float field=abs(vSite.z-(north?-3.0:3.0))/2.83;
        float arch=(north?13.:95.)+(north?186.:163.)*field*field;
        float mask=smoothstep(arch-12.,arch+8.,v)*(1.-smoothstep(.88,1.,field));
        float bottom=north?369.:mix(343.,488.,smoothstep(973.,1012.,u));
        mask*=1.-smoothstep(bottom-24.,bottom,v);
        // The photographed suspension chain obscures a narrow strip. Reflect
        // neighbouring paint across the figure and exclude the chandelier.
        if(north){
          float cable=304.-.078*v;
          float width=8.+19.*smoothstep(132.,145.,v)*(1.-smoothstep(174.,194.,v));
          if(abs(u-cable)<width)u=618.-u;
          mask*=1.-smoothstep(314.,340.,v)*(1.-smoothstep(44.,78.,abs(u-286.)));
        }
        vec3 pigment=texture2D(uFresco,vec2(u/1280.,1.-v/853.)).rgb;
        float paper=north?.082+.00025*v+.000075*u:.165+.00047*v+.00018*(u-940.);
        vec3 glaze=clamp(pigment/max(.06,paper),vec3(.11),vec3(1.05));
        diffuseColor.rgb*=mix(vec3(1.),glaze,mask*.94);
      }
      #include <normal_fragment_begin>`);
  };
  mat.customProgramCacheKey=()=> 'olof:ostwand';
}

// Two independent paintings in one atlas. The choir has dense red curled
// fronds, the nave much finer grey-green stems and scattered rosettes.
export function paintedCaps(original){
  if(typeof document==='undefined')return original;
  const canvas=document.createElement('canvas'),n=1024;
  canvas.width=n*2;canvas.height=n;
  const c=canvas.getContext('2d'),random=seeded(549),tau=2*Math.PI;
  c.fillStyle='#efe7d6';c.fillRect(0,0,n*2,n);
  c.lineCap=c.lineJoin='round';
  function stroke(points,width){
    c.lineWidth=width;c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1))c.bezierCurveTo(...p);
    c.stroke();
  }
  function leaf(x,y,angle,l,w){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(l,w);
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(.26,-.04,.39,-.76,.7,-.6);
    c.bezierCurveTo(.56,-.39,.96,-.54,1,-1.03);
    c.bezierCurveTo(1.18,-.21,.86,.04,.62,-.09);
    c.bezierCurveTo(.55,.21,.23,.17,0,0);
    c.fill();c.restore();
  }
  function frond(x,y,angle,scale,sign,choir){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,sign*scale);
    const line=choir?4.7:2.6;
    stroke([[0,0],[69,18,159,-75,208,-24],[255,25,178,68,158,29],[141,0,181,-13,189,7],[200,26,169,32,171,13]],line);
    for(let i=0;i<8;i++){
      const u=i/8;
      const ex=14+u*177,ey=-34*Math.sin(u*1.72)**2;
      for(const s of [-1,1]){
        if(s===1&&i>4)continue;
        const h=35+Math.sin(u*Math.PI)*39+random()*11;
        c.save();c.translate(ex,ey);c.scale(1,s);
        stroke([[0,0],[19,4,11,h*.56,37,h*.69]],line*.69);
        leaf(29,h*.63,.07,21,-24);
        leaf(17,h*.39,.79,22,18);
        if(choir)leaf(16,h*.35,1.42,24,-15);
        c.restore();
      }
    }
    leaf(208,-22,-.65,33,24);leaf(212,29,-.23,31,-22);c.restore();
  }
  for(const choir of [false,true]){
    c.save();c.translate(n*(choir?1.5:.5),n*.5);
    for(let side=0;side<4;side++){
      c.save();c.rotate(side*Math.PI/2);
      c.beginPath();c.moveTo(0,-29);c.lineTo(478,-505);c.lineTo(-478,-505);c.closePath();c.clip();
      const colors=choir?['#a04e37','#964535','#aa5742']:['#737263','#85665a','#845c4a'];
      c.fillStyle=c.strokeStyle=colors[side%3];c.globalAlpha=choir?.82:.61;
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        stroke([[6,-49],[77,-137,255,-282,445,-503]],choir?5:3.2);
        for(let i=0;i<4;i++){
          const a=55+i*92;
          frond(a,-a-49,-1.95+random()*.2,.51+i*.098,1,choir);
        }
        if(choir){
          frond(12,-476,.19,.85,1,true);
          frond(230,-474,.23,.8,1,true);
          frond(29,-318,-.24,.64,-1,true);
        }else{
          stroke([[0,-496],[140,-462,274,-524,484,-487]],3.5);
          for(let j=0;j<12;j++)leaf(j*40,-490+8*Math.sin(.52*j),.61,23,-28);
        }
        c.restore();
      }
      for(let i=0;i<24;i++){
        const y=-80-406*random(),x=(random()-.5)*Math.abs(y)*1.8;
        c.save();c.translate(x,y);c.rotate(random()*tau);
        c.fillStyle=choir?'#ad5339':'#8c4637';
        for(let j=0;j<5;j++){
          c.rotate(tau/5);c.beginPath();c.ellipse(0,6,2.1,3.8,0,0,tau);c.fill();
        }
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  // Patchy surviving limewash softens the painted edges.
  for(let i=0;i<15000;i++){
    c.fillStyle='rgba(241,234,217,'+(random()*.35)+')';
    c.beginPath();c.ellipse(random()*n*2,random()*n,1+random()*6,1+random()*8,random()*tau,0,tau);c.fill();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return finish(new T.MeshStandardMaterial({map,roughness:.96,side:original.side}),'lime');
}
