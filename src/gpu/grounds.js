import {wgslFn,vec2,vec3,positionWorld,texture,materialColor,materialEmissive,exp} from 'three/tsl';
import {live} from './sky.js';

// All masks use the same metre grid as the Blender export, so the gravel,
// gravestones and access roads still meet the model at the same locations.
const soil=wgslFn(`fn yard(p:vec2f,fine:vec3f,mottle:vec3f,broad:vec3f,crop:f32,base:f32,
  paths:f32,drive:f32,contact:f32,wood:f32,entry:f32,winter:f32,wet:f32,snow:f32)->vec3f{
  let outer=max(abs(p.x),abs(p.y));
  let limit=1.-smoothstep(54.,56.,outer);
  let path=paths*limit;
  let grain=clamp(.44+mottle.r*.8+mottle.g*.58+broad.r*.5,0.,1.);
  var grass=mix(vec3f(.051,.080,.023),vec3f(.20,.224,.069),grain);
  let patches=smoothstep(.04,.43,mottle.g+broad.r*.65+fine.r*.09);
  grass=mix(grass,vec3f(.269,.225,.092),patches*.48);
  grass*=mix(vec3f(1.),vec3f(.78,1.08,.94),smoothstep(.15,.43,broad.b+mottle.r*.6));
  grass*=.76+.32*base+.044*sin(p.x*.62+p.y*1.76+.15*mottle.g)+fine.g*.24+fine.b*.19;
  let north=abs(p.y+45.+2.6*sin(.027*p.x));
  let west=abs(p.x+48.+1.8*sin(.038*p.y));
  let road=min(min(north,west),1.52*min(abs(p.x-54.5-2.*sin(.037*p.y)),abs(p.y-46.5-1.6*sin(.052*p.x))));
  let field=mix(vec3f(.057,.107,.041),vec3f(.32,.23,.093),smoothstep(.24,.81,crop));
  grass=mix(grass,field*(.93+broad.g*.48+mottle.r*.45+fine.g*.3),smoothstep(51.,76.,outer));
  let verge=1.-smoothstep(2.9,3.65,road+.26*fine.g);
  var gravel=vec3f(.425,.353,.262)*(1.+mottle.g*.23+fine.r*.22+fine.g*.62+fine.b*.63);
  gravel*=1.-.25*smoothstep(.35,.47,fine.b+.4*fine.g);
  grass=mix(grass,vec3f(.87,.75,.54)*dot(grass,vec3f(.36,.63,.18)),winter*.58);
  grass=mix(grass,gravel*.69,drive);
  let shoulder=smoothstep(2.48,3.24,road+fine.g*.25);
  var asphalt=mix(vec3f(.091,.094,.093),gravel*.57,shoulder);
  asphalt*=1.+.42*fine.g+.24*mottle.g;
  let stripe=1.-smoothstep(.041,.107+fwidth(p.x),north);
  let dash=1.-smoothstep(2.45,2.63,fract((p.x+1000.)/6.)*6.);
  asphalt+=vec3f(.34)*stripe*dash*step(4.,west)*smoothstep(-52.,-28.,p.x)*smoothstep(-56.,-37.,-p.x);
  grass=mix(grass,asphalt,verge);
  grass=mix(grass,gravel*(.98+.15*fine.b),smoothstep(.05,.96,path+fine.b*.12));
  let traffic=clamp(path*.74+verge*.86+entry*.43+drive*.6,0.,1.);
  grass*=1.-wet*(.24+.24*traffic+.19*mottle.g);
  let depth=snow-.665*traffic+.62*mottle.g+.26*broad.r+.31*fine.r;
  let powder=smoothstep(.04,.77,depth)*smoothstep(0.,.20,snow);
  grass=mix(grass,vec3f(.73,.805,.89)*(.96+.15*mottle.r+.08*fine.g),powder);
  return grass*mix(1.,contact,limit)*mix(wood,1.,smoothstep(134.,159.,outer));
}`);

export function terrain(m,u,grain,weather){
  const p=positionWorld.xz;
  const fine=grain(p.mul(.31)),mottle=grain(p.mul(.041).add(fine.r.mul(.0015))),broad=grain(p.mul(.006));
  const field=vec2(p.dot(vec2(.91,-.412)),p.dot(vec2(.412,.91)));
  const crop=grain(field.div(vec2(65,42)).floor().add(.5).div(8)).r.add(.5);
  const a=p.add(vec2(10.2,0)).mul(vec2(.79,.95)),b=p.add(vec2(1,-12.18)).mul(vec2(1,.86));
  const entry=exp(a.lengthSq().negate()).add(exp(b.lengthSq().negate()));
  const path=texture(u.uPath.value,p.add(fine.rg.mul(.18)).add(fine.gb.mul(.062)).div(112).add(.5));
  const drive=texture(u.uDrive.value,p.add(fine.rg.mul(.26)).div(320).add(.5));
  const contact=texture(u.uContact.value,p.div(112).add(.5));
  const grove=texture(u.uGrove.value,p.div(320).add(.5));
  m.colorNode=soil(p,fine,mottle,broad,crop,materialColor.g,path.r,drive.r,contact.r,grove.r,entry,
    weather.uWinter,weather.uWet,weather.uSnow);
  m.emissiveNode=materialEmissive.add(vec3(.225,.111,.038).mul(entry).mul(live(u.uDusk)));
}
