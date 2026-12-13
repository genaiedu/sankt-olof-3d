import * as T from 'three';
import {unpackParts} from './furnishings.js';
import {finish,seeded} from './surfaces.js';
import {treeType} from './phenology.js';
import {groundHeight} from './grounds.js';

const names=['Lily','Rose','Cornflower','Daisy','Leaf','Vase','Ribbon','Fir','Bauble',
  'Star','Ear','Apple','Lamp','Ash','Whitebeam','Bud','Fruit','Fall','Corymb','Catkin'];

export function seasonParts(scene){
  const imported=unpackParts(scene,names.map(name=>'Year_'+name)),out={};
  for(const name of names){
    const piece=imported['Year_'+name];
    piece.material=piece.material.clone();
    piece.material.side=T.DoubleSide;
    piece.material.vertexColors=true;
    out[name]=piece;
  }
  return out;
}

// Each twig starts on an actual branch tip. Stable instance order allows the
// growing season to change without allocating or moving the plants per frame.
export function seasonDetails(group,tips,plan,data,kit){
  if(!kit)return {set(){},detail(){}};
  const trees=[],batches=[],obj=new T.Object3D();
  const leafColors=['#be6c24','#ca9b31','#996028','#b18b40','#d49142'];
  const foliage=()=>finish(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'foliage',true);
  const materials={};
  const avoid=[...data.exclusions,...data.graveAreas];
  for(const [tree,points] of tips){
    if(!points.length)continue;
    const random=seeded(tree.seed*523),kind=treeType(tree);
    const root=new T.Group();
    root.name='Jahreslauf · '+tree.seed;
    root.position.set(tree.x,tree.crownZ,-tree.y);
    root.visible=false;
    trees.push({root,radius:tree.radius});
    group.add(root);
    function make(part,n,field){
      const mat=materials[part]??=foliage();
      const mesh=new T.InstancedMesh(kit[part].geometry,mat,n);
      mesh.name='Jahreslauf · '+part;
      mesh.receiveShadow=true;
      const isLeaf=field==='leaves',offset=Math.floor(random()*points.length);
      let count=0;
      for(let i=0;i<n;i++){
        let color=0xffffff;
        if(part==='Fall'){
          const a=random()*Math.PI*2,r=tree.radius*(.22+1.05*Math.sqrt(random()));
          const x=tree.x+r*Math.cos(a),z=-tree.y+r*Math.sin(a);
          if(plan.isPath(x,z)||avoid.some(q=>Math.abs(x-q.x)<q.width/2+.11&&Math.abs(z+q.y)<q.depth/2+.11))continue;
          obj.position.set(x,groundHeight(x,z)+.006+.002*random(),z).sub(root.position);
          obj.rotation.set(0,random()*2*Math.PI,0);
          color=leafColors[Math.floor(random()*leafColors.length)];
        }else{
          const p=obj.position.copy(points[(offset+i*73)%points.length]).sub(root.position);
          obj.rotation.set(.45*(random()-.5),Math.atan2(-p.z,p.x)+.69*(random()-.5),.71*(random()-.53),'YXZ');
          if(isLeaf)color=random()<.5?'#799442':'#627f33';
        }
        obj.scale.setScalar(.81+.45*random());
        obj.updateMatrix();
        mesh.setMatrixAt(count,obj.matrix);
        if(isLeaf||part==='Fall')mesh.setColorAt(count,new T.Color(color));
        count++;
      }
      mesh.count=count;
      mesh.computeBoundingSphere();
      root.add(mesh);
      batches.push({mesh,kind,field,count});
    }
    make(kind==='ash'?'Ash':'Whitebeam',72,'leaves');
    make('Bud',32,'buds');
    make(kind==='ash'?'Catkin':'Corymb',kind==='ash'?14:24,'flowers');
    if(kind==='whitebeam')make('Fruit',28,'fruit');
    make('Fall',116,'litter');
  }
  let near=13;
  return {
    set(season,low){
      near=low?8:13;
      for(const {mesh,kind,field,count} of batches){
        const crown=season[kind],value=field==='buds'?1-crown.leaves:crown[field];
        if(field==='leaves')mesh.material.color.setRGB(...crown.tint);
        mesh.count=Math.round(count*value*(low?.44:1));
        mesh.visible=mesh.count>0;
      }
    },
    detail(position,indoors,zoom=1){
      for(const {root,radius} of trees){
        const range=radius+near*Math.min(zoom,2.4)+(root.visible?1.5:0);
        root.visible=!indoors&&position.distanceToSquared(root.position)<range*range;
      }
    }
  };
}
