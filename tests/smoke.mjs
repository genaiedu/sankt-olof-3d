import {Scene} from 'three';
import {seasonalDisplay} from '../src/festive.js';
import {fittedCollisions} from '../src/fittings.js';
import {readFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pointBlocked} from '../src/navigation.js';
const json=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'));
const raw=await json('../public/assets/collisions.json');
const boxes=fittedCollisions(raw).map(b=>({min:{x:b.min[0],y:b.min[2],z:-b.max[1]},max:{x:b.max[0],y:b.max[2],z:-b.min[1]}}));
// Open portals and both side routes around the rail must remain traversable after Blender changes.
for(const [name,x,z] of [['Westportal',-10,0],['Südportal',-1,12],['Vorhallentür',-1,6],['Chorbogen',8,0],['Sakristeitür',16,-2.1]])assert.equal(pointBlocked(x,z,boxes),false,name);
const route=points=>points.slice(1).map((b,i)=>[points[i],b]);
const routes=[
  ...route([[-13,0],[-9.3,0],[-9.3,3],[6,3],[6,0],[10,0]]),
  ...route([[-1,13.5],[-1,3]]),
  ...[-1,1].flatMap(s=>route([[10,0],[10,s*2.35],[13.46,s*2.35],[13.46,0],[12.64,0]])),
  ...route([[13.46,-2.35],[13.46,-2.41],[15.36,-2.41],[15.36,-2.1],[16.4,-2.1]])
];
const decor=seasonalDisplay(new Scene());
decor('2026-12-24');
for(const [a,b] of routes){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.08);
  for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;assert.equal(pointBlocked(x,z,boxes)||decor.blocks(x,z),false,`Durchgehende Portalroute bei ${x},${z}`);}
}
assert(pointBlocked(11.81,0,boxes),'The new rail is solid');
assert.equal(pointBlocked(-10,2.8,boxes),true,'Altes seitlich versetztes Westportal ist nun eine geschlossene Wand');
assert.equal(pointBlocked(-7,6,boxes),true,'Rücksprungwand ist keine offene frühere Vorhallentür');
for(const [name,x,z] of [['Nordwand',5,-6],['Westwand',-10,-3],['Mittelpfeiler',-4,0],['Altar',14.45,0],['Banklehne',-8.87,4.6]])assert.equal(pointBlocked(x,z,boxes),true,name);
// The chancel vault spring must meet masonry rather than cut through a window.
for(const north of [-3,3]){
  const solidAt=(x,z)=>raw.some(b=>[x,north,z].every((v,i)=>v>=b.min[i]&&v<=b.max[i]));
  for(const z of [2.2,2.8,3.5]){
    assert(solidAt(12,z),'Masonry below the central chancel vault spring');
    for(const x of [10.1,14])assert(!solidAt(x,z),'Clear paired chancel window openings');
  }
}
const glb=await readFile(new URL('../public/assets/sankt-olof.glb',import.meta.url));
assert.equal(glb.readUInt32LE(0),0x46546c67);assert.equal(glb.readUInt32LE(4),2);assert.equal(glb.readUInt32LE(8),glb.length);assert(glb.length<8_000_000);
const chunk=glb.readUInt32LE(12);const document=JSON.parse(glb.subarray(20,20+chunk).toString());
assert(document.extensionsUsed.includes('EXT_meshopt_compression'));assert(document.extensionsUsed.includes('EXT_texture_webp'));
assert(document.meshes.length>10&&document.meshes.length<60);assert(document.materials.some(m=>m.name.includes('Foto')));
const credits=await json('../public/assets/references/credits.json');assert.equal(credits.length,14);
for(const row of credits){assert(row.author.trim());assert(row.license);await stat(new URL('../public/'+row.local,import.meta.url));}
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');assert(!/fonts\.google|unpkg|jsdelivr/.test(html));assert(html.includes('Rekonstruktion · angenähert'));assert(html.includes('id="touch-pad"'));assert(html.includes('id="sources-dialog"'));
for(const id of ['time','clock-input','date','time-play','time-speed','flight-title','flight-text','flight-caption','fullscreen','photographs','photo-toggle'])assert(html.includes(`id="${id}"`),id);
for(const id of ['film-dialog','film-date','film-time','film-weather','start-weather','start-local'])assert(html.includes(`id="${id}"`),id);
assert.match(html,/<input id="film-photos" type="checkbox">/);
assert(html.includes('class="tour-view choosing-film"'));
assert(!html.includes('id="flare"'));assert(!(await readFile(new URL('../src/atmosphere.js',import.meta.url),'utf8')).includes('Lensflare'));
const landscape=await json('../public/assets/landscape.json');assert(landscape.trees.length>=12);assert(landscape.paths.length>10);
assert(landscape.trees.every(t=>Number.isFinite(t.crownZ)&&t.radius>1));
const source=await readFile(new URL('../blender/build_church.py',import.meta.url),'utf8');assert(!source.includes("cylinder('Treppentürmchen'"));assert(source.includes('Glockengiebel'));
console.log(`PASS: ${raw.length} colliders, continuous portal–altar route, solid walls/furniture, ${(glb.length/1e6).toFixed(2)} MB GLB, ${document.meshes.length} meshes, ${credits.length} credited photos.`);

// The AAC edit list and movie header include all three movements and their overlap.
const score=html.match(/<meta name="film-score" content="([^"]+)"/)?.[1];
assert(score&&score.startsWith('music/'));
const movie=await readFile(new URL('../public/assets/'+score,import.meta.url));
const mvhd=movie.indexOf('mvhd');
assert(mvhd>0&&movie[mvhd+4]===0);
assert.equal(movie.readUInt32BE(mvhd+20)/movie.readUInt32BE(mvhd+16),540);
for(const photo of ['hochaltar.webp','gnadenstuhl.webp']){
  const data=await readFile(new URL('../public/assets/textures/'+photo,import.meta.url));
  assert.equal(data.toString('ascii',8,12),'WEBP');
}
