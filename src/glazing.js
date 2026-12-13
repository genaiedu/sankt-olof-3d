import * as T from 'three';

// The daylight lamps are a proxy for light entering the room. Lighting the
// panes with those same lamps would turn the aperture into a bright panel.
// The actual landscape renders first, then one thin, angle-dependent film.
export function windowGlass(){
  const m=new T.ShaderMaterial({
    name:'Bleiverglasung',transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{daylight:{value:1},wind:{value:new T.Vector2()},wet:{value:0},elapsed:{value:0}},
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
      uniform float daylight,wet,elapsed;
      uniform vec2 wind;
      float randomCell(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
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
        // Beads sit on the window, with a bias toward the windward face.
        float damp=wet*(1.-smoothstep(3.,10.,length(cameraPosition-site)));
        if(damp>.001){
          float facing=clamp(-dot(wind,n.xz)*.3,0.,1.);
          vec2 uv=vec2(site.x+site.z,site.y)*vec2(11.,6.);
          float lane=randomCell(vec2(floor(uv.x),17.));
          uv.y+=lane*30.+elapsed*.24*pow(lane,3.);
          float seed=randomCell(floor(uv));
          vec2 bead=fract(uv)-vec2(.21+.58*seed,.45+.26*lane);
          bead.y*=1.33;
          float drop=(1.-smoothstep(.032,.118,length(bead)))*smoothstep(.13,.74,seed);
          float strength=damp*(.25+.75*facing)*drop;
          reflection=mix(reflection,vec3(.018+daylight*.94*smoothstep(-.05,.05,-bead.y)),strength);
          alpha+=.52*strength;
        }
        gl_FragColor=vec4(reflection,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  m.forceSinglePass=true;
  return m;
}
