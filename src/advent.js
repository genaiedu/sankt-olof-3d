import * as T from 'three';
import {seeded} from './surfaces.js';

// Metres, Y up. Model one spray, one cone etc. and reuse their vertex data
// for the whole ring. Colours in the buffers are in linear light.
const tau=2*Math.PI,{cos,sin}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const rgb=h=>new T.Color(h);
function surface(){
  const p=[],col=[],indices=[];
  function vertex(point,tint){
    p.push(point.x,point.y,point.z);col.push(tint.r,tint.g,tint.b);
    return p.length/3-1;
  }
  function grid(n,m,point,shade,closed=false){
    const first=p.length/3,stride=n+Number(!closed);
    for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
      const u=i/n,t=j/m;
      const a=vertex(point(u,t),shade(u,t)),b=first+j*stride+(i+1)%stride;
      if(j<m&&i<n)indices.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  return {vertex,grid,finish,indices};
}

// A woody stem and paired lateral shoots. The first triangles give the
// shaded underside of the spray even when individual needles are subpixel.
function spray(){
  const g=surface(),rnd=seeded(7092),shoots=[];
  const base=t=>v(.013*sin(t*3),.015*t-.025*t*t,.208*t);
  for(let i=0;i<10;i++){
    const t=.045+.079*i,sign=i%2?1:-1,start=base(t);
    const reach=.067-.037*t;
    shoots.push(s=>start.clone().add(v(sign*reach*s,.012*s+.008*sin(s*3),(.068-.028*t)*s)));
  }
  shoots.push(base);
  for(const [i,axis] of shoots.entries()){
    const shade=rgb(i===10?'#173624':'#225139');
    g.grid(2,5,(u,t)=>{
      const w=(2*u-1)*(.003+.009*sin(t*3.14));
      return axis(t).add(v(w,-Math.abs(w)*.39,w*(i===10?0:i%2?-.7:.7)));
    },(u,t)=>shade.clone().multiplyScalar((u===.5?.96:.63)*(.66+t*.5)));
  }
  const coarse=g.indices.length;
  for(const [i,axis] of shoots.entries()){
    const mid=i===10,n=mid?52:24;
    for(let j=0;j<n;j++){
      const t=(j+rnd()*.6)/n,root=axis(t);
      const forward=axis(t+.001).sub(root).normalize();
      const side=v(0,1,0).cross(forward).normalize();
      const angle=(j%2?1:-1)*(.99+rnd()*1.09);
      const dir=forward.clone().multiplyScalar(.25+.52*t)
        .addScaledVector(side,sin(angle)).add(v(0,cos(angle)+.18,0)).normalize();
      const edge=dir.clone().cross(forward).normalize().multiplyScalar(.0011+rnd()*.00085);
      const length=(.021+.019*rnd())*(1-.28*t);
      const tint=rgb(['#285c3e','#356542','#305843','#456e49','#296046','#4b7458'][Math.floor(rnd()*6)]);
      const a=g.vertex(root,tint.clone().multiplyScalar(.39));
      const shoulder=root.clone().addScaledVector(dir,.38*length);
      g.vertex(shoulder.clone().add(edge),tint);
      g.vertex(root.clone().addScaledVector(dir,length),tint.clone().multiplyScalar(1.82));
      g.vertex(shoulder.sub(edge),tint.clone().multiplyScalar(.83));
      g.indices.push(a,a+1,a+2,a,a+2,a+3);
    }
  }
  const geo=g.finish();
  geo.userData.distantCount=coarse;
  return geo;
}

function cone(){
  const g=surface(),rnd=seeded(54);
  for(let row=0;row<8;row++){
    const n=10-Math.floor(row*.65);
    for(let k=0;k<n;k++){
      const a=(k+.5*(row%2))*tau/n+row*.43,y=.010*row;
      const radius=.013+.016*sin((.16+row*.106)*Math.PI)-.0011*row;
      const tone=rgb('#95502b').multiplyScalar(.7+rnd()*.65);
      g.grid(3,3,(u,t)=>{
        const angle=a+(u-.5)*tau/n*1.14,r=radius*(.54+.62*t-.19*Math.abs(u-.5));
        return v(r*cos(angle),y+t*(.016+.005*sin(u*Math.PI)),r*sin(angle));
      },(u,t)=>tone.clone().multiplyScalar(.31+1.55*t*t));
    }
  }
  return g.finish();
}

// The knot faces west. The loops fold back behind it and the ribbon ends
// drape past the edge of the linen, with a woven gold edge and a V cut.
function bow(){
  const g=surface();
  const cloth=(u,t)=>{
    if(Math.abs(Math.abs(u-.5)-.4375)<.004)return rgb('#e4b664');
    return rgb('#ae142c').multiplyScalar(.67+.24*cos(u*tau*2+t)+.36*sin(t*Math.PI));
  };
  for(const s of [-1,1]){
    g.grid(32,26,(u,t)=>{
      const f=sin(Math.PI*t),w=(u-.5)*(.043+.081*f);
      return v(.028-.049*sin(t*tau)+.022*cos(u*tau*2)*f,
        .048*f+w+.015*s*f*f+.023*sin(t*tau),s*(.011+.165*f-.22*w+.012*s*f*f));
    },cloth);
    g.grid(32,18,(u,t)=>{
      const d=(u-.5)*(.058+.031*t),drop=t*(.252+.027*s)-.046*(1-2*Math.abs(u-.5))*t**6;
      return v(.018-.033*sin(t*4.8)-.024*t+.015*sin(u*tau+3*t)+.014*sin(t*9+s),
        -drop+d*.15,s*(.02+.077*t+.024*sin(t*4.4)+d));
    },cloth);
  }
  g.grid(20,12,(u,t)=>v(.039*cos(u*tau)-.063,.052*sin(u*tau),.087*(t-.5)),
    (u,t)=>rgb('#aa1021').multiplyScalar(.82+.21*cos(t*13)),true);
  return g.finish();
}
function lathe(profile,n,shade,deform){
  const g=surface();
  g.grid(n,profile.length-1,(u,t)=>{
    const [r,h]=profile[Math.round(t*(profile.length-1))],a=tau*u;
    return v(r*cos(a),h+(deform?.(a,t)??0),-r*sin(a));
  },shade,true);
  return g.finish();
}
// A soft contact shadow under the ring also works with screen-space
// occlusion disabled on phones. Clip it at the front edge of the linen.
function contact(){
  const g=surface();
  g.grid(96,10,(u,t)=>{
    const a=u*tau,r=.214+.334*t;
    return v(Math.max(-.479,r*cos(a)),0,-r*sin(a));
  },()=>rgb('#170f06'),true);
  const geo=g.finish(),rgba=[];
  for(let i=0;i<geo.attributes.position.count;i++){
    const c=geo.attributes.color,t=Math.floor(i/96)/10;
    rgba.push(c.getX(i),c.getY(i),c.getZ(i),.51*Math.sin(Math.PI*t)**2);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  return geo;
}
const cup=()=>lathe([[.012,-.072],[.017,-.068],[.017,-.019],[.049,-.015],[.075,-.01],
  [.081,-.003],[.081,.002],[.078,.005],[.074,.004],[.069,-.002],[.054,-.003],[.001,-.003]],
  32,(u,t)=>rgb(t>.82?'#905725':'#d6a454'));
const rim=()=>lathe([[.058,-.014],[.059,-.004],[.057,.006],[.052,.008],[.041,.003],[.029,.001],[.001,.001]],
  48,(u,t)=>rgb('#ffffff').multiplyScalar(.91+.15*t),
  (a,t)=>(.003*sin(a*3)+.0016*cos(a*7))*sin(t*Math.PI));
const flame=()=>lathe([[.04,-.96],[.58,-.86],[.92,-.62],[.98,-.38],[.81,-.10],[.51,.21],[.23,.57],[.015,1.15]],
  12,(u,t)=>new T.Color(1,.32+.97*sin(Math.PI*t),.15+.93*sin(Math.PI*t)**2))
  .applyMatrix4(new T.Matrix4().makeShear(.0,.0,.135,.045,0,0));
function halo(){
  const g=surface();
  for(let i=0;i<3;i++){
    const a=i*Math.PI/3;
    g.grid(14,7,(u,t)=>v(cos(a)*t*cos(u*tau),t*sin(u*tau)*1.23,sin(a)*t*cos(u*tau)),
      (u,t)=>new T.Color(.48,.16,.034).multiplyScalar((1-t)**3.6),true);
  }
  return g.finish();
}
export const seasonalShapes={spray,cone,bow,cup,contact,rim,light:flame,halo,
  core:()=>new T.TorusGeometry(.376,.078,10,64).rotateX(Math.PI/2)};

export function adventWreath({add,ball,rod,flame},x,table,lit){
  const random=seeded(134),y=table+.079;
  add('contact','#ffffff',x,table+.001,0,1,1,1);
  add('core','#102f22',x,y,0,1,1,1);
  // Four overlapping courses point in the same winding direction.
  for(const [count,rise,radial,slope] of [[25,-.029,.416,.08],[24,.019,.386,.19],[20,.046,.342,.32],[16,-.008,.309,.07]]){
    for(let i=0;i<count;i++){
      const a=tau*(i+random()*.46)/count,r=radial+.027*random(),scale=.83+.36*random();
      const q=new T.Euler(-slope-.15*random(),-a-.32+(radial-.35)*3,.83*(random()-.5),'YXZ');
      add('spray',random()>.55?'#f8ffed':'#d6eddf',x+r*cos(a),y+rise,r*sin(a),
        scale,scale,scale,new T.Quaternion().setFromEuler(q));
    }
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12+.065,r=i%2?.436:.375;
    if(i%3===0||i%3===2){
      const size=.85+random()*.42;
      add('cone','#fff9ec',x+r*cos(a),y+.066,r*sin(a),size,size,size,
        new T.Quaternion().setFromUnitVectors(v(0,1,0),v(cos(a+1.13),.71,sin(a+1.13)).normalize()));
    }
    const b=a+.17;
    for(let j=0;j<7;j++){
      const d=.025*Math.sqrt(j),u=j*2.4,t=b+.052*sin(u),rr=.403+d*cos(u);
      const xx=x+rr*cos(t),zz=rr*sin(t),yy=y+.115-d*.40,rad=.012+random()*.006;
      ball(j%3?'#b61124':'#88121a',xx,yy,zz,rad);
      ball('#48251c',xx,yy+.98*rad,zz,.003,.0019);
    }
  }
  add('bow','#ffffff',x-.554,y+.016,0,1,1,1);
  for(let i=0;i<4;i++){
    const a=.437+tau*i/4,xx=x+.38*cos(a),z=.38*sin(a);
    const h=.298-.031*Math.max(0,lit-i-1),base=y+.12,top=base+h;
    const wax='#a9152c';
    add('cup','#ffffff',xx,base,z,1,1,1);
    rod(wax,xx,base+h/2,z,.058,h);
    add('rim',wax,xx,top,z,1,1,1,[0,i*1.75,0]);
    rod('#30191b',xx,top+.011,z,.0025,.022);
    if(i>=lit)continue;
    for(let k=0;k<3;k++){
      const theta=2.35+k*.63+random(),len=.011+random()*.022;
      ball('#b01b31',xx+.057*cos(theta),top-len+.002,z+.057*sin(theta),.004,len,.004);
    }
    flame(xx,top+.047,z,.0155);
    add('halo','#ffffff',xx,top+.046,z,.118,.118,.118);
  }
}
