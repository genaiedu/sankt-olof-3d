import * as T from 'three';

// The daylight lamps are a proxy for light entering the room. Lighting the
// panes with those same lamps would turn the aperture into a bright panel.
// The actual landscape renders first, then one thin, angle-dependent film.
export function windowGlass(){
  const m=new T.ShaderMaterial({
    name:'Bleiverglasung',transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{daylight:{value:1}},
    vertexShader:`
      varying vec3 site,face;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        site=p.xyz;
        face=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 site,face;
      uniform float daylight;
      void main(){
        vec3 n=normalize(face),eye=normalize(cameraPosition-site);
        float angle=dot(n,eye);
        float outside=step(0.,angle);
        vec2 cell=floor(vec2(site.x+site.z,site.y)*vec2(2.35,2.50));
        float pane=fract(sin(dot(cell,vec2(41.37,58.31)))*523.16);
        float ripple=.018*sin(site.y*16.+site.x*6.+site.z*8.);
        float fresnel=pow(1.-clamp(abs(angle)+ripple,0.,1.),4.);
        vec3 daylightTint=mix(vec3(.128,.165,.178),vec3(.236,.303,.366),outside);
        vec3 nightTint=mix(vec3(.033,.023,.016),vec3(.68,.35,.135),outside);
        vec3 reflection=mix(nightTint,daylightTint,daylight)*(.84+.29*pane);
        float alpha=mix(.063,.165,outside)+.025*pane+.23*fresnel;
        gl_FragColor=vec4(reflection,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  m.forceSinglePass=true;
  return m;
}
