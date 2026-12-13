import {buildPortals} from '../src/portals.js';
import {pointBlocked} from '../src/navigation.js';
import {porchTree} from '../src/porch-tree.js';
import {porchBranches} from '../src/vegetation.js';
import {groundHeight,terrainGeometry} from '../src/grounds.js';
import {Box3,Group,Vector3,Mesh,Raycaster} from 'three';
import {matches} from '../src/matches.js';
import {fittedCollisions} from '../src/fittings.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FLIGHT_STOPS,flightRoute,sampleFlight,flightBlocked,flightCaption,flightClock,FLIGHT_DURATION,FIRST_FLIGHT_DURATION,SECOND_FLIGHT_START,ROOF_START,THIRD_FLIGHT_START} from '../src/flight.js';
const raw=JSON.parse(await readFile(new URL('../public/assets/collisions.json',import.meta.url),'utf8'));
const boxes=fittedCollisions(raw).map(b=>({min:{x:b.min[0],y:b.min[2],z:-b.max[1]},max:{x:b.max[0],y:b.max[2],z:-b.min[1]}}));
test('gravel ends at the edges of all six threshold stones without gaps or overlap',()=>{
  const ground=new Mesh(terrainGeometry());
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1);
  for(const [x,z,width,west] of [[-10,0,1.8,true],[-1,12,2.1,false]]){
    const gravelAt=(u,d)=>{
      ray.ray.origin.set(x+(west?-d:u),.1,z+(west?u:d));
      return ray.intersectObject(ground,false)[0];
    };
    for(const k of [-1,0,1]){
      const u=k*width*.36;
      for(const d of [.001,.4,.8149])assert(!gravelAt(u,d),'no gravel under stone');
      assert(Math.abs(gravelAt(u,.8151).point.y+.003)<1e-6,'flush outer edge');
    }
    for(const s of [-1,1]){
      assert(!gravelAt(s*(width*.54-.0001),.7));
      assert(gravelAt(s*(width*.54+.0001),.7),'gravel abuts stone on both sides');
    }
  }
  ground.geometry.dispose();ground.material.dispose();
});
test('chancel arch stays open below a solid wall and engaged vault console',()=>{
  assert(!flightBlocked({x:8,y:2,z:0},boxes),'walkable opening');
  assert(flightBlocked({x:8,y:5.8,z:0},boxes),'solid wall above the lower arch');
  assert(raw.some(b=>b.name==='Chorbogen · wandgebundene Gewölbekonsole'));
  for(const x of [-4,2])assert(flightBlocked({x,y:2,z:0},boxes),'both central piers remain');
});
test('three flights use opposite portals and cross the roofs without collisions or abrupt spins',()=>{
  const doors=[[],[],[]];let previousDirection;
  for(let t=0;t<=FLIGHT_DURATION;t+=.025){
    const {position:p,look,leg,flight}=sampleFlight(t);assert(!flightBlocked(p,boxes),`Drone collision at ${t}: ${p.toArray()}`);assert(p.distanceTo(look)>1.5);
    const direction=look.clone().sub(p).normalize();if(previousDirection)assert(direction.angleTo(previousDirection)/.025<Math.PI/6,'no abrupt camera spin');previousDirection=direction;
    const door=Math.abs(p.x+10)<.08&&Math.abs(p.z)<.7&&p.y<2.1?'west':Math.abs(p.z-12)<.08&&Math.abs(p.x+1)<.7&&p.y<2.1?'south':null;
    if(door&&doors[flight-1].at(-1)!==door)doors[flight-1].push(door);
    const caption=flightCaption(leg,t);assert(caption.text&&caption.text.length<65);assert(caption.opacity>=0&&caption.opacity<=1);
  }
  assert.deepEqual(doors,[['west','south'],['south','west'],[]]);
  assert(sampleFlight(FIRST_FLIGHT_DURATION-.001).position.distanceTo(sampleFlight(FIRST_FLIGHT_DURATION+.001).position)<.02);
  assert.equal(sampleFlight(FIRST_FLIGHT_DURATION).leg,SECOND_FLIGHT_START);
  assert.equal(ROOF_START,360);
  assert.equal(sampleFlight(ROOF_START).flight,3);
  assert.equal(sampleFlight(ROOF_START).leg,THIRD_FLIGHT_START);
  assert(sampleFlight(ROOF_START-.001).position.distanceTo(sampleFlight(ROOF_START+.001).position)<.01);
  const end=sampleFlight(FLIGHT_DURATION);assert(end.done);for(const [i,n] of [-11.5,1.66,0].entries())assert(Math.abs(end.position.toArray()[i]-n)<1e-8);for(const [i,n] of [-9,1.66,0].entries())assert(Math.abs(end.look.toArray()[i]-n)<1e-8);
  assert(end.position.distanceTo(sampleFlight(FLIGHT_DURATION-.025).position)<.001,'camera decelerates to visitor eye height');
});
test('exactly 24 hours pass during all three flights, ending at 05:00 the next day',()=>{
  assert.deepEqual(flightClock('2026-12-31',0),{date:'2026-12-31',time:300});
  const first=flightClock('2026-12-31',FIRST_FLIGHT_DURATION);
  assert.equal(first.date,'2026-12-31');
  assert(first.time>660&&first.time<840);
  assert.deepEqual(flightClock('2026-12-31',FLIGHT_DURATION),{date:'2027-01-01',time:300});
  assert.deepEqual(flightClock('2026-12-31',FLIGHT_DURATION+10),{date:'2027-01-01',time:300});
});

test('the south porch tree has continuous, renderable wood from the turf into the crown',()=>{
  const group=new Group();
  porchBranches(group);
  const wood=group.children[0],bounds=new Box3().setFromObject(wood);
  assert(wood.isMesh&&wood.visible&&wood.castShadow);
  assert([...bounds.min,...bounds.max].every(Number.isFinite),'invalid trunk or branch transform');
  const {x,y,crownZ,radius}=porchTree;
  const ground=new Vector3(x,groundHeight(x,-y),-y),crown=new Vector3(x,crownZ,-y);
  assert(bounds.containsPoint(ground)&&bounds.containsPoint(crown));
  // Check real vertices along the trunk. A bounding box alone could span
  // a gap between a stump and a detached set of branches.
  const positions=wood.geometry.getAttribute('position'),p=new Vector3(),heights=[];
  for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i).applyMatrix4(wood.matrixWorld);
    if(Math.hypot(p.x-x,p.z+y)<radius*.25)heights.push(p.y);
  }
  heights.sort((a,b)=>a-b);
  assert(heights[0]<=ground.y&&heights.at(-1)>=crown.y);
  assert(heights.every((y,i)=>!i||y-heights[i-1]<.25),'gap along the trunk');
});

test('all three flight curves keep clear of tree crowns including projecting leaves',async()=>{
  const {trees}=JSON.parse(await readFile(new URL('../public/assets/landscape.json',import.meta.url),'utf8'));
  trees.push(porchTree);
  // Leaves extend beyond the crown's sampling ellipsoid. Add two metres for
  // the leaf cards, wind, and a visible camera clearance; inspect the spline.
  for(let t=0;t<=FLIGHT_DURATION;t+=.025){
    const p=sampleFlight(t).position;
    for(const tree of trees){
      const horizontal=tree.radius+2,vertical=tree.radius*.8+2;
      const distance=((p.x-tree.x)/horizontal)**2+((p.z+tree.y)/horizontal)**2+((p.y-tree.crownZ)/vertical)**2;
      assert(distance>=1,`Flight intersects crown clearance at ${t.toFixed(3)} s, tree ${tree.seed}`);
    }
  }
});

test('added mouldings, canopy supports and doors clear the camera throughout all tours',async()=>{
  const {Group,Matrix4}=await import('three');
  const {detailChurch}=await import('../src/architecture.js');
  const group=detailChurch(new Group()),obstacles=[],matrix=new Matrix4();
  group.updateMatrixWorld(true);
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.geometry.computeBoundingBox();
    if(!mesh.isInstancedMesh){obstacles.push(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));return;}
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      obstacles.push(mesh.geometry.boundingBox.clone().applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld));
    }
  });
  assert(obstacles.length>100);
  for(let t=0;t<=FLIGHT_DURATION;t+=.025){
    const p=sampleFlight(t).position;
    assert(!flightBlocked(p,obstacles),`Added detail at ${t} s`);
  }
});

test('camera velocity remains continuous at every waypoint',async()=>{
  let t=0;
  for(const stop of FLIGHT_STOPS.slice(0,-2)){
    t+=stop.seconds;
    const here=sampleFlight(t).position;
    const a=here.clone().sub(sampleFlight(t-.001).position).multiplyScalar(1000);
    const b=sampleFlight(t+.001).position.sub(here).multiplyScalar(1000);
    assert(a.distanceTo(b)<.01,`Change of speed at ${t} s`);
  }
});

test('mobile aerial framing clears all crowns, including intermediate aspect ratios',async()=>{
  const {trees}=JSON.parse(await readFile(new URL('../public/assets/landscape.json',import.meta.url),'utf8'));
  trees.push(porchTree);
  for(let t=0;t<=FLIGHT_DURATION;t+=.025){
    const wide=sampleFlight(t).position,phone=sampleFlight(t,.4).position;
    if(wide.equals(phone))continue;
    assert(wide.y>7,'the route through the building stays unchanged');
    // Minimize the ellipsoidal distance along the entire pullback segment.
    for(const tree of trees){
      const h=tree.radius+2,v=tree.radius*.8+2;
      const x=(wide.x-tree.x)/h,y=(wide.y-tree.crownZ)/v,z=(wide.z+tree.y)/h;
      const dx=(phone.x-wide.x)/h,dy=(phone.y-wide.y)/v,dz=(phone.z-wide.z)/h;
      const a=Math.max(0,Math.min(1,-(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz)));
      assert((x+dx*a)**2+(y+dy*a)**2+(z+dz*a)**2>=1,`portrait clearance at ${t}`);
    }
  }
});

test('reconstructed GLB with portals, vaults, furnishings and bell gable',async t=>{
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
  const {Vector3,Box3,Raycaster,Texture}=await import('three');
  const {detailChurch}=await import('../src/architecture.js');
  const bytes=await readFile(new URL('../public/assets/sankt-olof.glb',import.meta.url));
  // Decode the actual Meshopt geometry. Only image decoding needs a browser.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:512,height:512,close(){}});
  let model;
  try{
    model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
  }finally{delete globalThis.self;delete globalThis.createImageBitmap;}
  const added=detailChurch(model,[908,908,908,900,2111,1921,1920,853,1920,1553].map(height=>new Texture({width:height===1553?1771:1280,height})));
  model.updateMatrixWorld(true);
  const ray=new Raycaster();
  await t.test('distance meshes retain their images and overhead passes skip hidden furnishings',async()=>{
    const {interiorDetail}=await import('../src/interior-detail.js');
    let baked;
    try{
      baked=JSON.parse(await readFile(new URL('../src/generated/retables-lod.json',import.meta.url),'utf8'));
    }catch(error){if(error.code!=='ENOENT')throw error;}
    const panels=[];
    model.traverseVisible(o=>{if(o.userData.reliefGrid)panels.push([o,o.geometry]);});
    assert(panels.length>8);
    const count=()=>{let n=0;model.traverseVisible(o=>{
      if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);
    });return n;};
    const near=count(),update=interiorDetail(model,baked);
    update(new Vector3(-24,5,0));
    const far=count();
    assert(near-far>150000);
    for(const [o,full] of panels){
      assert(o.geometry.index.count<full.index.count*.2);
      assert(o.geometry.attributes.uv.array.every(Number.isFinite));
      if(baked?.[o.name])assert.equal(o.geometry.index.count,baked[o.name].i.length);
    }
    assert(update(new Vector3(-4,17,0)));
    const roof=count();
    assert(roof<far&&added.getObjectByName('Gewölbte Fensteröffnungen').visible);
    assert(update(new Vector3(-4,12.5,0)));
    assert(!update(new Vector3(12.6,1.66,0)));
    assert(added.getObjectByName('Hochaltar · Kreuzigung').visible);
    console.log('Church triangle budget: full',near,'distant',far,'overhead',roof);
    // Restore every panel to its original resolution for the detailed ray tests.
    for(const [o,g] of panels)o.geometry=g;
    assert.equal(count(),near);
  });
  await t.test('side altars and painted details face the accessible visitor positions',async()=>{
    const {shrineViews}=await import('../src/side-altars.js');
    for(const [id,view] of Object.entries(shrineViews)){
      const [x,,z]=view.pos;
      assert(!pointBlocked(x,z,boxes),id+' is clear of the furniture');
    }
    for(const [id,name] of [['maria','Maria mit dem Kind'],['madonna','Maria mit dem Kind'],
        ['olof','Olaf mit Krone und Axt'],['anna','Anna selbdritt']]){
      const view=shrineViews[id],piece=added.getObjectByName(name);
      const eye=new Vector3(...view.pos);
      const centre=new Box3().setFromObject(piece);
      assert(centre.max.z-centre.min.z>.06,name+' projects from its backing');
      ray.set(eye,centre.getCenter(new Vector3()).sub(eye).normalize());
      ray.far=3.5;
      const hit=ray.intersectObject(added,true)[0];
      assert(hit?.object===piece,id+' seen through '+hit?.object?.name);
    }
    ray.far=3;
  });
  await t.test('the four hinged doors show all eight saints and the dove above Mary',async()=>{
    const {shrineViews}=await import('../src/side-altars.js');
    const eye=new Vector3(...shrineViews.maria.pos);
    for(const label of ['Flügel 1','Flügel 2','Flügel 3','Flügel 4','Taube']){
      const piece=added.getObjectByName('Marienaltar · '+label);
      const center=new Box3().setFromObject(piece).getCenter(new Vector3());
      for(const dy of label==='Taube'?[0]:[-.238,.238]){
        ray.set(eye,center.clone().add(new Vector3(0,dy,0)).sub(eye).normalize());
        ray.far=3;
        const hit=ray.intersectObject(added,true)[0];
        assert(hit?.object===piece,label+' at '+dy+' behind '+hit?.object?.name);
      }
    }
  });
  await t.test('the third flight really passes over each roof, clearing tiles, steps and cross',()=>{
    for(const aspect of [16/9,.4]){
      const seen=new Set();
      for(const t of [374.28,380.4,386.52,396,415.36,436.28,440,445,447,450.36,451,494.48,502.92,509.80]){
        const {position:p}=sampleFlight(t,aspect);
        if(p.x < -11 || p.x>22 || p.z < -7 || p.z>13)continue;
        ray.set(new Vector3(p.x,60,p.z),new Vector3(0,-1,0));ray.far=60;
        const top=ray.intersectObject(model,true).find(h=>h.object.visible);
        if(!top||top.point.y<5)continue;
        assert(p.y>top.point.y+1.5,'roof clearance at '+t+' s');
        seen.add(p.z>6.3?'porch':p.x<8?'nave':p.x<16?'choir':'sacristy');
      }
      assert.deepEqual([...seen].sort(),['choir','nave','porch','sacristy']);
    }
  });
  function firstHit(x,y,z,dx,dz){
    ray.set(new Vector3(x,y,z),new Vector3(dx,0,dz));ray.far=3;
    return ray.intersectObject(model,true).find(h=>h.object.visible);
  }
  await t.test('west facade has eight recessed lights, paired heads, a left window and six levels',()=>{
    const gable=added.getObjectByName('Westgiebel');
    const body=gable.getObjectByName('Westgiebel · acht Blendnischen');
    const depth=(z,y)=>-10-firstHit(-12,y,z,1,0).point.x;
    const near=(z,y,d)=>assert(Math.abs(depth(z,y)-d)<.002,'depth at '+[z,y]);
    // Probe the assembled model, including the original GLB, so an old
    // filling, socket or central vent in front of the new work fails here.
    near(0,9.25,.325);
    for(const s of [-1,1]){
      for(const x of [4.1,3.12,2.13])near(s*x,8.48,.166);
      for(const x of [3.62,2.66,1.56,.125])near(s*x,8.48,.325);
      near(s*.78,8.48,.059);
      near(s*.78,10.79,.166);
      for(const x of [.545,1.015])near(s*x,10.79,.059);
      near(s*.78,11.485,.059);
      near(s*1.865,11.445,.166);
      near(s*4.77,9.3,.166);
      for(const [x,level] of [[5.24,8.94],[4.51,10.10],[3.5,11.23],[2.43,12.37],[1.37,13.50],[.15,14.39]]){
        ray.set(new Vector3(-10.30,16,s*x),new Vector3(0,-1,0));ray.far=9;
        const top=ray.intersectObject(body,false)[0];
        assert(top&&Math.abs(top.point.y-level)<.002,'step at '+s*x);
      }
    }
    near(0,12.88,.166);
    near(-.69,9.18,-.045);near(.69,9.18,.059);
    near(-.695,9.605,-.045);near(-.57,9.605,.059);
    near(6.39,8.9,.65);near(6.02,10.14,.603);
    near(6.02,4.62,.603);near(5.775,5.87,.603);
    assert(gable.getObjectByName('Westgiebel · Ziegelabdeckungen').castShadow);
  });
  await t.test('the bell roundel meets the crown and both louvred heads in solid timber',()=>{
    const gable=added.getObjectByName('Glockengiebel');
    const wood=gable.getObjectByName('Rundornament und Doppellanzette');
    const probe=new Raycaster(new Vector3(),new Vector3(0,0,-1),0,1.1);
    const depths=(x,y)=>{
      probe.ray.origin.set(-1+x,y,13);
      return probe.intersectObject(wood,false).map(hit=>hit.point.z);
    };
    for(const s of [-1,1]){
      // At each joint, the near face of the ring and the frame behind it
      // must both cover the same point. The dark backing alone is no join.
      for(const [x,y,z] of [[.003,10.36,12.062],[.162,10.305,12.062],[.206,9.733,12.08]]){
        const hits=depths(s*x,y);
        for(const depth of [12.086,z])assert(hits.some(v=>Math.abs(v-depth)<.0001),
          'open joint at '+[s*x,y,depth]);
      }
      assert.equal(depths(s*.24,10.014).length,0,'keep the round centre clear');
      probe.ray.origin.set(-1+s*.302,9.67,13);
      assert(probe.intersectObject(gable.getObjectByName('Eichenlamellen'),false).length);
    }
  });
  await t.test('clear paved thresholds across the full route, including the former 36 cm plinth',()=>{
    const surfaces=[];
    model.traverseVisible(o=>{if(o.isMesh&&o.userData.category!=='landscape')surfaces.push(o);});
    for(const [x,z,axis,sign] of [[-1,6,'z',1],[-1,12,'z',1],[-10,0,'x',-1]]){
      const cross=axis==='x'?'z':'x';
      for(const offset of [-.67,0,.67]){
        const p=new Vector3(x,.006,z);p[cross]+=offset;p[axis]-=sign*.86;
        const dir=new Vector3();dir[axis]=sign;
        ray.set(p,dir);ray.far=1.72;
        assert(!ray.intersectObjects(surfaces,false).length,'no above-floor obstruction at '+p.toArray());
      }
      for(const d of [-.42,-.01,.01,.28,.33,.52,.81]){
        const p=new Vector3(x,.48,z);p[axis]+=d*sign;
        ray.set(p,new Vector3(0,-1,0));ray.far=.5;
        const floor=ray.intersectObjects(surfaces,false)[0];
        const expected=z===6||d<0?.00028:.00028-.00328*d/.815;
        assert(floor&&Math.abs(floor.point.y-expected)<.0002,'continuous paving at '+p.toArray());
      }
    }
  });
  await t.test('the installed soffits follow both circular arcs all the way to the spring',()=>{
    const wall=added.getObjectByName('Mauerwerk und Bogenlaibungen');
    // The jambs stay vertical up to the same spring line at all depths.
    // Probe the interior splay, the throat and both exterior rebates.
    const windows=[];
    for(const [x,z,axis,r,top,sign,throat] of [[5,6,'z',1.21,5.9,1,.84],[14,-3,'z',.94,4.8,-1,.84],
      [-10,-3,'x',.73,6.8,-1,.71],[-4,10.3,'x',1.06,5.5,-1,.84],[2,8,'x',.86,5.1,1,.84],[21,0,'x',.55,3.5,1,.84]]){
      const step=(1-throat)/3;
      for(const [d,scale] of [[-.20,(1+throat)/2],[0,throat],[.15,throat+step],[.24,1-step]]){
        windows.push([x+(axis==='x'?sign*d:0),z+(axis==='z'?sign*d:0),axis,r*scale,top-1.3*r*(1-scale)]);
      }
    }
    for(const [x,z,axis,r,top] of [[-1,6,'z',1,3.2],[-1,12,'z',1.05,3.5],[-10,0,'x',.9,3.15],
        [8,0,'x',2.4,4.7],[16,-2.1,'x',.60,2.3],...windows]){
      for(const f of [-.998,-.979,-.96,-.77,-.32,-.01,.05,.44,.84,.97,.99,.998]){
        const p=new Vector3(x,top-1.3*r-.03,z);p[axis==='x'?'z':'x']+=r*f;
        ray.set(p,new Vector3(0,1,0));ray.far=4;
        const hit=ray.intersectObject(wall,false)[0];
        const radius=1.345*r,dx=(Math.abs(f)+.345)*r;
        assert(hit&&Math.abs(Math.hypot(dx,hit.point.y-top+1.3*r)-radius)<.0006,'radius at '+p.toArray());
      }
    }
    ray.far=3;
  });
  await t.test('continuous vaulted ceilings and smoothly shaded masonry ribs',()=>{
    for(const name of ['Bemalte Gewölbekappen','Kreuzrippen und Schildbögen','Gurtbögen und helle Fugen','Bogenprofile und Maßwerk',
      'Mauerwerk und Bogenlaibungen','Fenster · Steinmaßwerk','Fenster · Bleiruten']){
      const mesh=added.getObjectByName(name),v=new Vector3();
      const {normal,position}=mesh.geometry.attributes;
      assert(position.count>1000);
      for(let i=0;i<normal.count;i++)assert(Math.abs(v.fromBufferAttribute(normal,i).lengthSq()-1)<.0001);
      const idx=mesh.geometry.index.array,a=new Vector3(),b=new Vector3(),c=new Vector3();
      for(let i=0;i<idx.length;i+=3){
        a.fromBufferAttribute(position,idx[i]);
        b.fromBufferAttribute(position,idx[i+1]).sub(a);
        c.fromBufferAttribute(position,idx[i+2]).sub(a);
        assert(b.cross(c).dot(v.fromBufferAttribute(normal,idx[i]))>0,'no folds on '+name);
      }
    }
    for(const x of [-7,-1,5,10,14])for(const z of x>8?[0]:[-3,3]){
      ray.set(new Vector3(x,1,z),new Vector3(0,1,0));ray.far=7;
      const apex=ray.intersectObject(added.getObjectByName('Bemalte Gewölbekappen'),false)[0];
      assert(apex&&Math.abs(apex.point.y-(x>8?6:7.3))<.001);
    }
    ray.far=3;
  });
  await t.test('clear views of the Crucifixion and all four tiers of saints in the assembled chancel',()=>{
    const surfaces=[];
    model.traverseVisible(o=>{if(o.isMesh&&o.userData.category!=='landscape')surfaces.push(o);});
    const centre=added.getObjectByName('Hochaltar · Kreuzigung');
    const card=new Box3().setFromObject(centre);
    assert(card.max.x-card.min.x>.06,'raised relief on the central panel');
    const hit=(eye,point)=>{
      ray.set(eye,point.sub(eye).normalize());ray.far=6;
      return ray.intersectObjects(surfaces,false)[0]?.object;
    };
    for(const eye of [new Vector3(10.94,1.66,0),new Vector3(12.64,1.66,0),sampleFlight(123).position,sampleFlight(281).position]){
      for(const z of [-.72,0,.72]){
        for(const y of [2.26,2.52,2.98,3.15]){
          assert.equal(hit(eye,new Vector3(15.05,y,z))?.name,centre.name,'unobstructed centre at '+[y,z]);
        }
      }
      for(const side of ['linker','rechter'])for(const row of [1,2]){
        const wing=added.getObjectByName('Hochaltar · '+side+' Flügel '+row);
        const box=new Box3().setFromObject(wing);
        assert(box.max.x-box.min.x>.32,'each wing turns towards the nave');
        const pos=wing.geometry.attributes.position;
        for(const u of [11,33,55,77]){
          // Aim into a triangle, avoiding the shared vertex of six faces.
          const index=89*24+u;
          const point=new Vector3().fromBufferAttribute(pos,index).multiplyScalar(.5)
            .addScaledVector(new Vector3().fromBufferAttribute(pos,index+1),.25)
            .addScaledVector(new Vector3().fromBufferAttribute(pos,index+89),.25);
          assert.equal(hit(eye,point)?.name,wing.name);
        }
      }
    }
    ray.far=3;
  });
  const front=(height,offset=.13)=>firstHit(-1+offset,height,13,0,-1);
  assert(front(7.10).point.z>12.2,'the old low opening is filled');
  assert(front(7.43).point.z>12.4,'projecting sill');
  assert(front(8.43).point.z<12.11,'recessed oak');
  assert(front(10.36,.015).point.z<12.11,'pointed apex');
  assert(front(10.49,.015).point.z>12.2,'masonry above');
  assert(front(12.78).point.z<front(12.78,.355).point.z-.08,'top blind arch');
  const panels=added.getObjectByName('Trinitätsaltar · Bildfelder');
  const bounds=new Box3().setFromObject(panels);
  assert(bounds.max.x<1.20&&bounds.min.z<-.4&&Math.abs(bounds.min.z+bounds.max.z)<.001);
  assert(added.getObjectByName('Trinitätsaltar · Bogen des Baldachins'));
  assert.equal(firstHit(-.82,2.7,.1,1,0).object.name,'Trinitätsaltar · Gnadenstuhl','clear face of the retable');
  assert(firstHit(-.82,.74,.15,1,0).point.x<0,'altar table');
  assert(firstHit(-.82,1.30,.15,1,0).point.x>.50,'raised plinth');
  assert(firstHit(1.23,2.7,0,1,0).point.x>1.40,'clearance behind the shrine');
  const pier=firstHit(2,2.7,2.12,0,-1);
  assert(pier.point.z<.60&&pier.object.material.name.startsWith('Kalkputz'),'unobstructed pier');
  assert.equal(firstHit(1.55,2.7,.98,1,0),undefined,'old panel removed');
  assert(firstHit(5.2,.35,4.6,1,0).point.x>7.5,'no post below the bowl');
  assert(firstHit(5.2,.54,4.6,1,0).point.x<6.7,'pendant');
  assert(firstHit(5.2,3.65,4.6,1,0).point.x>7.5,'open air below the sounding board');
  assert(firstHit(5.2,4.55,4.6,1,0).point.x<5.9,'projecting canopy');
  const {pulpitView}=await import('../src/pulpit.js');
  const {PerspectiveCamera}=await import('three');
  const visitor=new Vector3(...pulpitView.pos);
  const lens=new PerspectiveCamera(58,1.57,.09,1800);
  lens.position.copy(visitor);lens.lookAt(...pulpitView.look);lens.updateMatrixWorld();
  for(const [x,z] of [[6.154,3.994],[5.903,4.6],[6.76,3.743]]){
    const finial=new Vector3(x,5.345,z);
    assert(finial.clone().project(lens).y<.91,'keep the crest below the top edge');
    ray.set(visitor,finial.sub(visitor).normalize());ray.far=7;
    const hit=ray.intersectObject(model,true).find(h=>h.object.visible);
    assert(hit.object.name.startsWith('Kanzel'),'chandelier clears the finials');
  }
  assert(!flightBlocked(visitor,boxes,.24));
  for(const [x,y,z] of [[6.16,2.1,4],[5.93,2.1,4.6],[6.1,4.895,3.94]]){
    ray.set(visitor,new Vector3(x,y,z).sub(visitor).normalize());ray.far=7;
    const hit=ray.intersectObject(model,true).find(h=>h.object.visible);
    assert.equal(hit.object.name,'Kanzel · Bildfelder','open sightline to a figure or medallion');
  }
  const view=new Vector3(-3.04,1.66,-.16);
  assert(!flightBlocked(view,boxes,.24));
  for(const z of [-.18,0,.18]){
    ray.set(view,new Vector3(1.043,2.77,z).sub(view).normalize());ray.far=7;
    const hit=ray.intersectObject(model,true).find(h=>h.object.visible);
    assert.equal(hit.object.name,'Trinitätsaltar · Gnadenstuhl','the view of the central figure is open');
  }
  await t.test('clear north aisle, accessible console and relocated font',async()=>{
    const {pointBlocked}=await import('../src/navigation.js');
    const {organView,deskView,fontView}=await import('../src/instruments.js');
    const free=(x,z)=>!pointBlocked(x,z,boxes);
    for(const {pos:[x,,z]} of [organView,deskView,fontView])assert(free(x,z));
    for(let i=0;i<=260;i++){
      const u=i/260;
      assert(free(6-12.65*u,-3),'free route to the organ bench');
      assert(free(6,-3*u),'walk past the font to the choir');
    }
    assert(free(-8.87,-4.6)&&free(-7.8,-1.34),'removed pew pairs leave no invisible barriers');
    assert(!free(-8.87,4.6)&&!free(-7.28,1.34),'south pews undisturbed');
    assert(!free(-7.70,-3)&&!free(-8.4,-3),'bench and console are solid');
    assert(!free(6.91,-2.27)&&!free(6.91,-3),'font and candle are solid');
    const all=[];
    model.traverseVisible(o=>{if(o.isMesh&&o.userData.category==='interior')all.push(o);});
    for(const z of [-1.4,-3,-4.55]){
      ray.set(new Vector3(-9.57,.82,z),new Vector3(1,0,0));ray.far=3;
      assert(!ray.intersectObjects(all,false).length,'no original case, font or pew in the organ bay');
    }
    for(const z of [-3,3])for(const sign of [-1,1]){
      const hit=firstHit(-5.96,.5,z,0,sign);
      assert(hit.object.material.name.startsWith('Bankmalerei'),'painted face towards the aisle');
    }
    const basin=added.getObjectByName('Taufstein · ausgehöhlte Kuppa');
    function height(x){
      ray.set(new Vector3(x,1.6,-2.27),new Vector3(0,-1,0));ray.far=2;
      return ray.intersectObject(basin)[0].point.y;
    }
    assert(height(7.21)-height(6.95)>.22,'hollow bowl');
    const time=FLIGHT_STOPS.slice(0,15).reduce((a,p)=>a+p.seconds,0);
    const {position,look}=sampleFlight(time);
    for(const pos of [position,new Vector3(...fontView.pos)]){
      const rim=new Vector3(6.91,.93,-2.27);
      ray.set(pos,rim.sub(pos).normalize());ray.far=6;
      assert.equal(ray.intersectObject(model,true).find(h=>h.object.visible).object,basin);
    }
    assert(look.sub(position).angleTo(new Vector3(6.91,.93,-2.27).sub(position))<.04);
    ray.far=3;
  });
  await t.test('the organ fits below the vault and the chandelier clears both views',async()=>{
    const {organView}=await import('../src/instruments.js');
    const organ=added.getObjectByName('Mårtensson-Orgel');
    const bounds=new Box3().setFromObject(organ);
    assert(bounds.min.x> -9.56&&bounds.max.x< -7.38);
    assert(bounds.max.z< -1.12&&bounds.min.z> -5);
    for(const z of [-3.8,-3,-2.2]){
      ray.set(new Vector3(-9.43,5.4,z),new Vector3(0,1,0));ray.far=3;
      const ceiling=ray.intersectObject(added.getObjectByName('Bemalte Gewölbekappen'))[0];
      assert(ceiling.point.y>bounds.max.y+.18);
    }
    const time=FLIGHT_STOPS.slice(0,SECOND_FLIGHT_START+19).reduce((a,p)=>a+p.seconds,0);
    const frames=[{position:new Vector3(...organView.pos),look:new Vector3(...organView.look)}];
    for(let dt=-1.5;dt<=.50;dt+=.5)frames.push(sampleFlight(time+dt));
    for(const {position,look} of frames){
      lens.position.copy(position);lens.lookAt(look);lens.updateMatrixWorld();
      for(const [x,y,z] of [[-8.51,6.06,-3],[-8.51,5.70,-3.69],[-8.51,5.70,-2.31],
                            [-8.51,4.15,-3],[-8.51,1.26,-3],[-7.72,.617,-3]]){
        const aim=new Vector3(x,y,z),screen=aim.clone().project(lens);
        assert(Math.abs(screen.y)<.96&&Math.abs(screen.x)<.8,'full organ in frame');
        ray.set(position,aim.sub(position).normalize());ray.far=10;
        const hit=ray.intersectObject(model,true).find(h=>h.object.visible);
        assert(hit?.object.parent===organ,'unobstructed organ at '+[x,y,z]+' from '+position.toArray()+' hit '+hit?.object.name);
      }
    }
    ray.far=3;
  });
  await t.test('all fourteen apertures have a single clear pane facing the churchyard',()=>{
    const glass=added.getObjectByName('Gewölbte Fensteröffnungen');
    assert(glass.material.transparent&&!glass.material.depthWrite&&glass.userData.noOcclusion);
    assert(!glass.castShadow&&!glass.receiveShadow);
    const windows=[[-10,3,4.2,-1,0],[-10,-3,4.2,-1,0],[-4,10.3,1.9,-1,0],
      [2,8,2.2,1,0],[21,0,1.6,1,0]];
    for(const x of [-7,-1,5,10.1,14])for(const s of [-1,1]){
      if(x!==-1||s<0)windows.push([x,s*(x<8?6:3),x<8?2.1:1.7,0,s]);
    }
    assert.equal(windows.length,14);
    assert.equal(glass.userData.windows.length,14);
    for(const [x,z,base,dx,dz] of windows){
      const out=new Vector3(dx,0,dz);
      assert(glass.userData.windows.some(({centre,normal})=>
        new Vector3(...centre).addScaledVector(out,.325).distanceTo(new Vector3(x,base,z))<1e-5&&
        out.dot(new Vector3(...normal))>.999),'pane and shaft share their inside edge');
      // Start inside the reveal to avoid the organ behind the west window.
      const p=new Vector3(x-.43*dx+.223*Math.abs(dz),base+.57,z-.43*dz+.223*Math.abs(dx));
      ray.set(p,out);ray.far=.86;
      const hits=ray.intersectObject(model,true).filter(h=>h.object.visible);
      assert.equal(hits.length,1,'no opaque infill at '+[x,z]);
      assert.equal(hits[0].object,glass);
      assert(hits[0].face.normal.dot(out)>.999);
    }
    ray.far=3;
  });
  await t.test('one divided arch at the west end and twin lancets, roundel and side lights elsewhere',()=>{
    const glass=added.getObjectByName('Gewölbte Fensteröffnungen');
    const stone=added.getObjectByName('Fenster · Steinmaßwerk');
    const lead=added.getObjectByName('Fenster · Bleiruten');
    assert(stone.castShadow&&lead.castShadow);
    assert.equal(added.getObjectByName('Fensterbänke').count,38);
    for(const {centre,normal,r,height,profile,lights} of glass.userData.windows){
      const out=new Vector3(...normal),across=new Vector3(-out.z,0,out.x);
      const west=normal[0]===-1&&centre[0]<-9;
      assert.equal(profile,west?'west':'tracery');
      assert.equal(lights,west?2:5);
      const hit=(object,u,y)=>{
        const p=new Vector3(...centre).addScaledVector(out,-.07).addScaledVector(across,u*r);
        p.y+=height-y*r;
        ray.set(p,out);ray.far=.8;
        return ray.intersectObject(object,false).length>0;
      };
      for(const sign of [-1,1]){
        // In the upper third, a straight west post separates the two lights.
        // On the sides the centre is open and the spandrels are pierced.
        for(const [x,y] of west?[[.18,.69],[.45,1.26]]:[[.18,.72],[.58,.88],[.40,1.38]]){
          assert(hit(glass,sign*x,y));
          assert(!hit(stone,sign*x,y),'clear light '+centre+' '+[x,y]);
        }
        assert(hit(stone,sign*.01,1.63),'mullion at '+centre);
        assert.equal(hit(stone,sign*.012,.78),west);
        if(!west){
          assert(hit(stone,sign*.407,.75),'stone ring at '+centre);
          assert(hit(lead,0,.68),'vertical bar in roundel');
        }
      }
    }
    ray.far=3;
  });
  await t.test('clear sunlight can only reach the chancel through an open section of the tracery',async()=>{
    const {celestial,celestialDirection,apparentAltitude}=await import('../src/daylight.js');
    const {sun}=celestial('2026-03-20',720);
    const dir=new Vector3(...celestialDirection({...sun,altitude:apparentAltitude(sun.altitude)}));
    const masonry=added.getObjectByName('Mauerwerk und Bogenlaibungen');
    const trim=added.getObjectByName('Bogenprofile und Maßwerk');
    const stone=added.getObjectByName('Fenster · Steinmaßwerk');
    const lead=added.getObjectByName('Fenster · Bleiruten');
    const panes=added.getObjectByName('Gewölbte Fensteröffnungen');
    function cast(x,y){
      const target=new Vector3(x,y,3);
      ray.set(target.clone().addScaledVector(dir,-y/dir.y),dir);
      ray.far=9;
      return ray.intersectObjects([masonry,trim,stone,lead,panes],false).map(h=>h.object);
    }
    assert.deepEqual(cast(10.39,2.84),[panes]);
    assert(cast(10.1,2.84).includes(stone),'the centre post casts a shadow');
    assert(cast(11.56,2.84).includes(masonry));
    assert(cast(10.39,1.76).includes(masonry),'sill occludes low part at oblique incidence');
    ray.far=3;
  });
  const doors=buildPortals(added);
  const gates=[['Westportal',.9,3.15,80.25,344],['Vorhalle',1,3.2,151.6,245.5],['Südportal',1.05,3.5,158.3,238.9]];
  await t.test('closed leaves, stops and plaster seal the pointed heads from both sides',()=>{
    doors.flight(0);
    model.updateMatrixWorld(true);
    for(const [id,r,top,...passes] of gates){
      const gate=added.getObjectByName(id);
      for(const side of [-1,1]){
        const dir=new Vector3(0,0,-side).applyQuaternion(gate.quaternion);
        function through(u,y){
          ray.set(gate.localToWorld(new Vector3(u,y,side*1.35)),dir);
          return ray.intersectObject(gate,true)[0];
        }
        for(const f of [-.97,-.86,-.72,-.44,-.13,0,.13,.44,.72,.86,.97]){
          const crown=top-1.3*r+r*Math.sqrt(1.345**2-(Math.abs(f)+.345)**2);
          for(let y=.04;y<crown;y+=.071)assert(through(f*r,y),id+' leaks at '+[f*r,y]);
          assert(through(f*r,crown-.01),id+' leaks at the top');
        }
        assert.equal(through(0,top-.10).object.name,'Verputztes Bogenfeld');
        for(const time of passes){
          doors.flight(time);gate.updateMatrixWorld(true);
          for(const u of [-.42,0,.42])assert(!through(u,1.85),id+' clear at '+time);
          assert(through(0,top-.10));
        }
        doors.flight(0);gate.updateMatrixWorld(true);
      }
    }
  });
  await t.test('all six passages stay clear, time jumps and pauses preserve the door angles',()=>{
    const west=added.getObjectByName('Westportal').getObjectByName('Linker Flügel');
    doors.flight(77);
    const angle=west.rotation.y;
    assert(angle<0&&angle>-Math.PI/2);
    for(const time of [77,78,79,240,77,77])doors.flight(time);
    assert.equal(west.rotation.y,angle);
    for(let i=0;i<=FLIGHT_DURATION*40;i++){
      const time=i/40,{position:p}=sampleFlight(time);
      doors.flight(time);
      if(p.y<3)assert(!doors.blocks(p.x,p.z),'camera hits leaf at '+time);
    }
    for(const [id] of gates)assert(Math.abs(added.getObjectByName(id).getObjectByName('Rechter Flügel').rotation.y)<1e-8);
  });
  await t.test('walking opens the nearest door on approach, holds it and closes after exit',()=>{
    for(const [id] of gates)for(const side of [-1,1]){
      doors.flight(0);
      const gate=added.getObjectByName(id);
      const at=d=>gate.localToWorld(new Vector3(0,1.66,.26+side*d));
      const blocked=p=>doors.blocks(p.x,p.z);
      const drive=new Vector3(0,0,-side*.105).applyQuaternion(gate.quaternion);
      const idle=new Vector3();
      doors.walk(at(1.2),idle,1.8);
      assert(blocked(at(0)),id+' stays closed at rest');
      for(let i=0;i<32;i++)doors.walk(at(4-i*.105),drive,.05);
      for(let i=0;i<45;i++)doors.walk(at(0),idle,.05);
      assert(!blocked(at(0)),id+' holds while standing in doorway');
      for(let i=0;i<40;i++)doors.walk(at(-3),idle,.05);
      assert(blocked(at(0)),id+' closes after passage');
    }
    const p=sampleFlight(FLIGHT_DURATION).position,step=new Vector3(.105,0,0);
    for(let i=0;i<30;i++){
      doors.walk(p,step,.05);
      if(!doors.blocks(p.x+step.x,p.z)&&!pointBlocked(p.x+step.x,p.z,boxes))p.add(step);
    }
    assert(p.x>-10,'walk straight into the nave from the last film frame');
  });
  assert(flightBlocked(new Vector3(.1,.8,0),boxes));
});

test('the night flight frames the pulpit as it reaches the eastern pier',async()=>{
  const {Vector3}=await import('three');
  const leg=SECOND_FLIGHT_START+12;
  const t=FLIGHT_STOPS.slice(0,leg).reduce((a,p)=>a+p.seconds,0)+FLIGHT_STOPS[leg].seconds/2;
  const {position,look}=sampleFlight(t);
  const towards=look.sub(position);
  assert(towards.angleTo(new Vector3(6.7,2.72,4.36).sub(position))<.055);
  assert(flightBlocked(new Vector3(7.11,.61,2.82),boxes),'stairs have a collider');
  assert(!flightBlocked(new Vector3(6.7,.32,4.9),boxes),'old support was removed');
});

test('explanatory titles track the camera, including both new views',()=>{
  const keys=new Set();
  for(let second=0;second<FLIGHT_DURATION;second+=.1){
    const {leg}=sampleFlight(second);
    const {title,text,opacity}=flightCaption(leg,second);
    assert(title&&text&&title!==text);
    assert(text.length<65&&title.length<30);
    assert(opacity>=0&&opacity<=1);
    keys.add(title);
  }
  assert(keys.size>=47);
  assert.equal(flightCaption(0,0).opacity,1);
  assert.equal(flightCaption(0,0).title,'Sankt Olof');
  for(const [leg,name] of [[15,'Taufstein'],[SECOND_FLIGHT_START+12,'Kanzel'],[SECOND_FLIGHT_START+19,'Orgel']]){
    const t=FLIGHT_STOPS.slice(0,leg).reduce((a,p)=>a+p.seconds,0);
    const caption=flightCaption(leg,t);
    assert(caption.title.includes(name)&&caption.opacity>.5);
  }
});

import {createScore} from '../src/score.js';
import {motionTime} from '../src/score-motion.js';
import {photoFrame,shots} from '../src/photo-film.js';

test('devices without WebGL use a timed film with local photo sources',async()=>{
  const files=new Set();
  for(let t=0;t<=FLIGHT_DURATION;t+=.25){
    const shot=photoFrame(t,FLIGHT_DURATION);
    assert(shot.title&&shot.text&&shot.at>=0&&shot.at<shots.length);
    assert(shot.progress>=0&&shot.progress<=1);
    files.add(shot.file);
  }
  assert(files.size>=14);
  for(const name of files){
    const data=await readFile(new URL('../public/assets/'+name,import.meta.url));
    assert(data[0]===255&&data[1]===216);
  }
});

test('a blocked score starts at the current shot, follows pauses and ends with the camera',async()=>{
  const button={label:{},classList:{toggle(){}},querySelector(){return this.label;},setAttribute(name,val){this[name]=val;}};
  const audio={paused:true,readyState:2,currentTime:0,attempts:0,addEventListener(){},
    async play(){if(this.attempts++===0)throw new DOMException('Gesture required','NotAllowedError');this.paused=false;},
    pause(){this.paused=true;}};
  const score=createScore(audio,button,FLIGHT_DURATION);
  score.sync(0,true);
  await new Promise(resolve=>setImmediate(resolve));
  score.sync(16,true);assert.equal(audio.attempts,1);
  assert.equal(button.label.textContent,'Musik an');
  score.unlock();await Promise.resolve();
  assert.equal(audio.currentTime,16);assert.equal(audio.paused,false);
  score.sync(21,true);assert.equal(audio.currentTime,21);
  score.sync(21,false);assert.equal(audio.paused,true);
  score.sync(21,true);await Promise.resolve();assert.equal(audio.paused,false);
  score.toggle();score.sync(84,true);assert.equal(audio.paused,true);
  score.toggle();await Promise.resolve();assert.equal(audio.currentTime,84);
  score.sync(FLIGHT_DURATION,true);assert.equal(audio.paused,true);
  score.sync(0,true);await Promise.resolve();assert.equal(audio.currentTime,0);
});

test('measured musical accents stay attached to landmarks with and without photographs',()=>{
  for(const shots of [[],matches]){
    const route=flightRoute(shots);
    for(const [t,i] of [[17.28,1],[28.16,2],[66.88,6],[108.92,13],[138.08,16],
      [187.28,25],[219.4,29],[292.08,41],[333.8,47],[357.4,52],
      [374.28,55],[400.36,59],[436.28,63],[450.36,65],[494.48,70],[531.72,75]]){
      const f=route(t);
      assert.equal(f.leg,i);
      assert(f.position.distanceTo(new Vector3(...FLIGHT_STOPS[i].p))<1e-6);
    }
    assert.equal(route(180).flight,2);
    assert.equal(route(360).flight,3);
    assert.equal(route(540).done,true);
  }
});

test('the recorded dynamics shape each flight without adding pulses or shifting cues',()=>{
  const rate=t=>(motionTime(t+.001)-motionTime(t-.001))/.002;
  // Three measured contrasts in the final mix, including the closing swell.
  for(const [soft,loud] of [[18,54],[330,342],[524,510]])assert(rate(loud)>rate(soft)+.15);
  let previous;
  for(let n=0;n<FLIGHT_DURATION*40;n++){
    const t=n/40,speed=(motionTime(t+.025)-motionTime(t))*40;
    assert(speed>.7999&&speed<1.1601,'invalid local rate at '+t);
    if(n)assert(Math.abs(speed-previous)<.006,'sudden speed change at '+t);
    previous=speed;
  }
  for(const photos of [[],matches]){
    const route=flightRoute(photos);
    let at=0;
    for(const {p,seconds} of FLIGHT_STOPS){
      assert(route(at).position.distanceTo(new Vector3(...p))<1e-6,'missed music cue at '+at);
      at+=seconds;
    }
  }
});

test('the glide to the west door slows continuously as the last chord fades',()=>{
  let speed=Infinity;
  for(let n=0;n<240;n++){
    const t=FLIGHT_DURATION-6+n/40;
    const step=sampleFlight(t).position.distanceTo(sampleFlight(t+.025).position)*40;
    assert(step<speed,'renewed acceleration at '+t);
    speed=step;
  }
  assert(speed<.01);
});

function measuredScore(readyState=4){
  const events={},seeks=[];
  const audio={paused:true,readyState,position:0,
    get currentTime(){return this.position;},
    set currentTime(t){seeks.push(t);this.position=t;},
    async play(){this.paused=false;},pause(){this.paused=true;},
    addEventListener(name,fn){events[name]=fn;}};
  const button={classList:{toggle(){}},querySelector:()=>({}),setAttribute(){}};
  return {audio,events,seeks,score:createScore(audio,button,FLIGHT_DURATION)};
}

test('a full flight with a coarse phone clock and slow frames never seeks the playing music',async()=>{
  const {audio,events,seeks,score}=measuredScore();
  score.sync(0,true);await Promise.resolve();events.playing();
  let t=0,wall=0;
  for(let i=0;i<35000&&t<FLIGHT_DURATION;i++){
    const dt=i%241===0?.34:1/60;
    wall+=dt;
    audio.position=Math.floor(wall*4)/4;
    const next=score.advance(t,dt);
    assert(next>t&&Math.abs(next-t-dt)<=.035*dt+1e-10);
    t=Math.min(next,FLIGHT_DURATION);
    score.sync(t,true);
  }
  assert.equal(t,FLIGHT_DURATION);
  assert(Math.abs(t-wall)<.35);
  assert.equal(audio.paused,true);
  assert.deepEqual(seeks,[]);
});

test('late metadata, short buffering and a prolonged interruption only cue when needed',async()=>{
  const {audio,events,seeks,score}=measuredScore(0);
  let t=108;
  function step(dt){t=score.advance(t,dt);score.sync(t,true);}
  score.sync(t,true);await Promise.resolve();
  step(.27);
  assert.deepEqual(seeks,[]);
  audio.readyState=4;events.loadedmetadata();events.playing();
  assert.deepEqual(seeks,[t]);
  audio.readyState=2;events.waiting();step(.33);
  audio.readyState=4;events.playing();
  assert.equal(seeks.length,1);
  for(let i=0;i<600;i++){audio.position+=.02;step(.02);}
  assert(Math.abs(audio.position-t)<.02);
  audio.readyState=2;events.waiting();step(1);events.waiting();step(1);
  assert.equal(seeks.length,1);
  audio.readyState=4;events.playing();events.playing();
  assert.equal(seeks.length,2);
  assert.equal(seeks[1],t);
  score.sync(t,false);score.sync(t,true);await Promise.resolve();
  assert.equal(seeks.length,2);
});

test('music clock pulls the camera gently without blocking it during loading, mute or a seek',async()=>{
  const audio={paused:true,readyState:4,currentTime:0,addEventListener(){},
    async play(){this.paused=false;},pause(){this.paused=true;}};
  const button={classList:{toggle(){}},querySelector:()=>({}),setAttribute(){}};
  const score=createScore(audio,button,FLIGHT_DURATION);
  score.sync(390,true);await Promise.resolve();
  assert.equal(audio.currentTime,390);
  const target=390.02;
  audio.currentTime=target+.08;
  assert(score.advance(390,.02)>target&&score.advance(390,.02)<target+.001);
  audio.currentTime=target-.08;
  assert(score.advance(390,.02)<target&&score.advance(390,.02)>target-.001);
  audio.seeking=true;assert.equal(score.advance(390,.02),target);
  audio.seeking=false;audio.readyState=1;assert.equal(score.advance(390,.02),target);
  audio.readyState=4;score.toggle();assert.equal(score.advance(390,.02),target);
  score.sync(510,true);score.toggle();await Promise.resolve();assert.equal(audio.currentTime,510);
});

test('five registered photographs share the lens and keep a fixed centre through each dissolve',async()=>{
  const {Vector3}=await import('three');
  assert.equal(matches.length,5);
  const registeredFlight=flightRoute(matches);
  for(const shot of matches){
    const file=await readFile(new URL('../public/assets/'+shot.file,import.meta.url));
    assert(file.length>10_000);
    const centre=FLIGHT_STOPS.slice(0,shot.leg).reduce((n,s)=>n+s.seconds,0)+(shot.leg===0?3.5:0);
    for(const aspect of [21/9,16/9,4/3,1,9/16,.4]){
      let last=0;
      for(let j=-210;j<=210;j++){
        const frame=registeredFlight(centre+j*.01,aspect);
        const {lens,mix,weight}=frame.comparison;
        assert(Math.abs(mix-last)<.012);
        if(!j)assert.equal(mix,1);
        if(Math.abs(j)===210)assert.equal(mix,0);
        last=mix;
        if(!mix)continue;
        assert.equal(weight,1);
        assert(frame.position.distanceTo(new Vector3(...shot.camera))<1e-6);
        assert(frame.look.sub(frame.position).angleTo(new Vector3(...shot.aim).sub(frame.position))<1e-6);
        assert(Math.min(lens.x,1-lens.x)*lens.width>=.5);
        assert(Math.min(lens.y,1-lens.y)*lens.height>=.5);
        const [w,h,,,focal]=shot.lens;
        assert(Math.abs(lens.width*aspect/lens.height-w/h)<1e-6);
        assert(Math.abs(2*focal*Math.tan(lens.fov*Math.PI/360)-h/lens.height)<1e-6);
      }
    }
  }
});

test('titles cover the new holds and the transition to the Trinity altar',async()=>{
  const {PerspectiveCamera,Vector3}=await import('three');
  const cam=new PerspectiveCamera(58,16/9,.09,1800);
  for(const [name,point,minTime] of [['Der Taufstein',[6.91,1,-2.27],4],['Der Flügelaltar',[15,2.77,0],7],['Der Trinitätsaltar',[1.04,2.85,0],4]]){
    let shown=0,miss=0;
    for(let i=0;i<FLIGHT_DURATION*10;i++){
      const t=i*.1,frame=sampleFlight(t),caption=flightCaption(frame.leg,t);
      if(caption.title!==name||caption.opacity<.5)continue;
      cam.position.copy(frame.position);cam.lookAt(frame.look);cam.updateMatrixWorld();
      const p=new Vector3(...point).project(cam);
      if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1)shown+=.1;
      else miss+=.1;
    }
    assert(shown>=minTime,name+' held in frame for '+shown);
    assert(miss<.65,name+' outside while titled for '+miss);
  }
});

test('pans across the wall paintings and side altars stay smooth with or without photographs',()=>{
  for(const shots of [[],matches]){
    const route=flightRoute(shots);
    for(const [from,to] of [[95,106],[119,130],[141,150],[297,306]]){
      let prev;
      for(let i=from*40;i<=to*40;i++){
        const {look,position}=route(i/40),direction=look.sub(position);
        if(prev)assert(direction.angleTo(prev)*40<Math.PI/6,'continuous pan at '+i/40);
        prev=direction;
      }
    }
  }
});

test('night views keep the route, the plan view, the final landing and all photo matches',()=>{
  for(const aspect of [.52,16/9]){
    const route=flightRoute(matches,'2026-12-13');
    const liftAt=new Set();
    for(let i=0;i<=FLIGHT_DURATION*4;i++){
      const t=i/4,day=route(t,aspect),night=route(t,aspect,1);
      assert(night.position.equals(day.position));
      if(day.look.equals(night.look))continue;
      assert(!night.comparison?.weight);
      assert(t>51&&t<73.43||t>212.2&&t<230||t>360&&t<443.37||
        t>450.36&&t<494.48||t>509.8&&t<536.19);
      const a=day.look.sub(day.position).normalize(),b=night.look.sub(night.position).normalize();
      assert(b.y>a.y&&a.angleTo(b)<(night.flight===3?.85:.41));
      if(a.angleTo(b)>.3)liftAt.add(night.flight);
    }
    assert.deepEqual([...liftAt],[1,2,3]);
  }
});


test('the clear night roof panorama includes the pole above the cross and holds the sky in frame',()=>{
  const route=flightRoute();
  for(const aspect of [.45,16/9]){
    let skySeconds=0,previous;
    for(let i=360*40;i<=540*40;i++){
      const {position,look,skyWeight}=route(i/40,aspect,1);
      const d=look.sub(position).normalize();
      assert(skyWeight>=0&&skyWeight<=1);
      if(previous)assert(d.angleTo(previous)*40<Math.PI/6,'continuous night pan');
      previous=d;
      const elevation=Math.asin(d.y)*180/Math.PI;
      // The minimum vertical field is 46° by day, rising to 74° at night.
      if(elevation+23+14*skyWeight>25)skySeconds+=.025;
    }
    assert(skySeconds>95);
    const cross=route(415.36,aspect,1);
    const dir=cross.look.sub(cross.position).normalize();
    assert.equal(cross.skyWeight,1);
    assert(Math.abs(Math.atan2(dir.x,-dir.z))<.01);
    const centre=Math.asin(dir.y)*180/Math.PI;
    assert(centre+37>58&&centre-37<0);
  }
});
