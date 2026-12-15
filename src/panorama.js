// Build the same relief surfaces used for the moving camera. Pixel data is
// used once on load to shape the carvings, never read back during rendering.
export function prepareReliefs(base,atlas){
  const {width,height}=atlas.image;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  if(!c)return;
  c.drawImage(atlas.image,0,0);
  base.userData.reliefPixels=c.getImageData(0,0,width,height);
  base.userData.schnitzwerk=atlas;
}

// Collision rows use the original Blender convention (X, -Z, height).
export function panoramaCollisions(source){
  const rows=source.filter(({name})=>!['Sitzbank','Banklehne','Bankwange'].includes(name));
  const box=(name,a,b,l,r,h=1)=>rows.push({name,min:[a,-r,0],max:[b,-l,h]});
  for(const [a,b,l,r] of [
    [-7.93,-1.98,-2.15,2.15],[.245,4.76,-2.08,2.08],
    [-8.14,-3.18,3.71,5.61],[.28,4.52,3.71,5.61],[-6.12,4.53,-5.61,-3.71]
  ])box('Bankblock',a,b,l,r);
  for(const s of [1,-1]){
    for(let i=0;i<4;i++){
      const end=[1.82,2.29,2.57,2.57,2.57][i];
      box('Chorgestühl',6.96+i*.762,6.96+(i+1)*.762,s>0?.99:-end,s>0?end:-.99);
    }
    box('Stuhl',10.082,10.49,s*2.335-.202,s*2.335+.202);
  }
  box('Flügel',4.58,5.51,4.17,5.508,.866);
  box('Flügel · Rundung',5.51,6.42,4.17,4.91,.866);
  return rows;
}
