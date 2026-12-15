import * as T from 'three';

// All photographed grid panels have the same topology. Keep a small coarse
// index as a fallback for local builds without the Blender bake, and for
// the other wall-mounted reliefs. Preserve the precise last row and column.
function sampleGrid(geo,[n,m]){
  const indices=[],stride=4;
  for(let y=0;y<m;y+=stride){
    const row=(n+1)*y,next=(n+1)*Math.min(y+stride,m);
    for(let x=0;x<n;x+=stride){
      const end=Math.min(x+stride,n);
      indices.push(row+x,next+x,row+end,next+x,next+end,row+end);
    }
  }
  const smaller=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(geo.attributes))smaller.setAttribute(name,attr);
  smaller.setIndex(indices);return smaller;
}

function bakedGeometry({p,uv,i}){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(i);g.computeVertexNormals();return g;
}

export function interiorDetail(model,baked={}){
  const furnishings=[],panels=[];
  // The GLB uses Blender's category metadata. Additional fittings are
  // separate objects. Never change walls, roofs, window glass or doors.
  const inside=/^(Ausstattung|Barockleuchter|Raum ·|Lampen ·|Bänke im Schiff|Hochaltar|Trinitätsaltar|Kanzel|Marienaltar|Annenaltar|Chorwand mit Olofsfigur|Altarschranke|Sitzpolster|Mårtensson-Orgel|Taufe am Chorbogen)/;
  model.updateMatrixWorld(true);
  model.traverseVisible(o=>{
    const grid=o.userData.reliefGrid;
    if(grid){
      const full=o.geometry;
      full.computeBoundingSphere();
      const centre=full.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      const reduced=baked[o.name]?bakedGeometry(baked[o.name]):sampleGrid(full,grid);
      panels.push({o,centre,full,reduced});
    }
    if(grid||o.userData.category==='interior'||inside.test(o.name))furnishings.push(o);
  });
  let above=false;
  return function update(position,zoom=1){
    const overhead=position.y>(above?11.8:13.6);
    if(above!==overhead){
      above=overhead;
      for(const o of furnishings)o.visible=!above;
    }
    if(!above){
      for(const {o,centre,full,reduced} of panels){
        const distance=position.distanceToSquared(centre)/(zoom*zoom);
        if(distance>9*9)o.geometry=reduced;
        else if(distance<7.5*7.5)o.geometry=full;
      }
    }
    return above;
  };
}
