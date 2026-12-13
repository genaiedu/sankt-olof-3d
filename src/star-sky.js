import * as THREE from 'three';
import catalog from './stars.json' with {type:'json'};
import {SITE,celestialDirection} from './daylight.js';

const rad=Math.PI/180, latitude=SITE.latitude*rad;
const axis=(azimuth,altitude)=>new THREE.Vector3(...celestialDirection({azimuth,altitude}));
// Hour angle zero on the equator, east, and the north celestial pole.
// celestialDirection includes the orientation of the church in the model.
const horizon=new THREE.Matrix4().makeBasis(
  axis(0,Math.PI/2-latitude),axis(-Math.PI/2,0),axis(Math.PI,latitude)
);
const turn=new THREE.Matrix4();
export function skyRotation(instant,out=new THREE.Matrix4()){
  // Mean local sidereal angle, using UTC as an approximation to UT1.
  const days=+instant/86400000-10957.5,t=days/36525;
  const sidereal=(280.46061837+360.98564736629*days+.000387933*t*t-t*t*t/38710000+SITE.longitude)%360;
  // Precess J2000 coordinates to the mean equator of date (IAU 1976).
  const arcsec=t*rad/3600;
  const zeta=(2306.2181+.30188*t+.017998*t*t)*arcsec;
  const z=(2306.2181+1.09468*t+.018203*t*t)*arcsec;
  const theta=(2004.3109-.42665*t-.041833*t*t)*arcsec;
  return out.copy(horizon).multiply(turn.makeRotationZ(z-sidereal*rad))
    .multiply(turn.makeRotationY(-theta)).multiply(turn.makeRotationZ(zeta));
}

function geometry(){
  const points=new THREE.BufferGeometry(),lines=new THREE.BufferGeometry(),edges=[];
  const positions=[],colors=[],magnitudes=[],nodes=new Float32Array(catalog.stars.length);
  for(const paths of Object.values(catalog.figures)){
    for(const path of paths){
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j];
        nodes[a]=nodes[b]=1;
        edges.push(a,b);
      }
    }
  }
  // Each row contains HIP, RA and Dec (degrees), visual magnitude and B−V.
  for(const [,ra,dec,mag,bv] of catalog.stars){
    const r=850*Math.cos(dec*rad);
    positions.push(r*Math.cos(ra*rad),r*Math.sin(ra*rad),850*Math.sin(dec*rad));
    magnitudes.push(mag);
    const warm=THREE.MathUtils.smoothstep(bv??.5,-.3,1.8);
    colors.push(.63+.37*Math.min(1,2*warm),.81+.16*Math.sin(warm*Math.PI)-.20*warm,1-.66*warm);
  }
  const position=new THREE.Float32BufferAttribute(positions,3);
  points.setAttribute('position',position);
  points.setAttribute('magnitude',new THREE.Float32BufferAttribute(magnitudes,1));
  points.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  points.setAttribute('node',new THREE.BufferAttribute(nodes,1));
  lines.setAttribute('position',position);
  lines.setIndex(edges);
  return {points,lines};
}

const project=`
  direction=mat3(modelMatrix)*position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);`;
const uniformsGLSL=`
  uniform float darkness,figures,transmission,pixelRatio;
  varying vec3 direction;`;
const pointGLSL=`
  varying vec3 tint;
  varying float intensity;`;

// Sample the same moving cloud deck on the dome, points and connecting lines.
const visibility=`
  float visibility(){
    vec3 ray=normalize(direction);
    if(ray.y<=0.)discard;
    vec2 p;
    float body,wisps,mass;
    float clouds=cloudField(ray,p,body,wisps,mass);
    return transmission*smoothstep(0.,.16,ray.y)*(1.-clouds);
  }`;

export class StarSky extends THREE.Group {
  constructor(sky,cloudGLSL){
    super();
    this.name='Sternenhimmel · Sankt Olof';
    this.userData.noOcclusion=true;
    this.rotationMatrix=new THREE.Matrix4();
    const uniforms=this.uniforms={
      cloudCover:sky.cloudCover,cloudShift:sky.cloudShift,
      darkness:{value:0},figures:{value:0},transmission:{value:1},pixelRatio:{value:1}
    };
    const shared={uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false};
    const mask=uniformsGLSL+cloudGLSL+visibility;
    const geo=geometry();
    this.points=new THREE.Points(geo.points,new THREE.ShaderMaterial({
      ...shared,vertexColors:true,
      vertexShader:uniformsGLSL+pointGLSL+`
        attribute float magnitude,node;
        void main(){
          ${project}
          // Compress the magnitude range for displays. As twilight ends,
          // fainter stars become visible and line endpoints brighten gently.
          float m=magnitude;
          float bright=pow(clamp((6.6-m)/8.1,0.,1.),1.55);
          float reveal=darkness*smoothstep(m-1.6,m+.2,6.8*darkness);
          float anchor=node*figures;
          intensity=max(reveal*(.13+1.9*bright),.52*anchor);
          gl_PointSize=pixelRatio*max(1.65+5.9*bright,3.2*anchor);
          tint=color;
        }`,
      fragmentShader:mask+pointGLSL+`
        void main(){
          vec2 offset=2.*gl_PointCoord-1.;
          float r2=dot(offset,offset);
          if(r2>=1.||intensity<=0.)discard;
          float glow=exp(-4.2*r2)*(1.-smoothstep(.65,1.,r2));
          gl_FragColor=vec4(tint,intensity*glow*visibility());
        }`
    }));
    this.lines=new THREE.LineSegments(geo.lines,new THREE.ShaderMaterial({
      ...shared,
      vertexShader:uniformsGLSL+`void main(){${project}}`,
      fragmentShader:mask+`
        void main(){
          gl_FragColor=vec4(.37,.65,1.,.13*pixelRatio*figures*visibility());
        }`
    }));
    this.points.name='Sterne · Hipparcos';
    this.lines.name='Sternbilder · Verbindungslinien';
    this.lines.frustumCulled=this.points.frustumCulled=false;
    this.renderOrder=-2;
    this.add(this.lines,this.points);
    this.setTransmission(1);
  }
  setTime(instant,sunAltitude){
    this.quaternion.setFromRotationMatrix(skyRotation(instant,this.rotationMatrix));
    this.uniforms.darkness.value=THREE.MathUtils.smoothstep(-sunAltitude,4,18);
    this.uniforms.figures.value=THREE.MathUtils.smoothstep(-sunAltitude,18,24);
    this.setTransmission(this.uniforms.transmission.value);
  }
  get lineStrength(){
    return this.uniforms.figures.value*this.uniforms.transmission.value;
  }
  setTransmission(transmission){
    this.uniforms.transmission.value=transmission;
    this.visible=this.uniforms.darkness.value*transmission>0;
    this.lines.visible=this.lineStrength>0;
  }
}
