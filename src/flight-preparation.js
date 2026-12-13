import {Vector4} from 'three';

// Sample the actual route on both sides of the height cut, the west door
// and the interior threshold. The close view uploads the full reliefs, too.
export const entranceFrames=[63.5,77.7,81.9,86.4,117.95];

export async function prepareEntrance({renderer,scene,camera,route,target,portals,updateDetail,display,vegetation,
  frameReady=()=>new Promise(resolve=>requestAnimationFrame(resolve))}){
  const before=renderer.getRenderTarget(),pos=camera.position.clone(),rotation=camera.quaternion.clone();
  const viewport=target?target.viewport.clone():renderer.getViewport(new Vector4());
  const volume=scene.getObjectByName('Fensterlicht im Kirchenraum');
  const previous=volume.visible;
  const width=Math.min(160,viewport.z),height=Math.max(1,Math.round(width/camera.aspect));
  function details(){
    const overhead=updateDetail(camera.position);
    display.detail(camera.position,overhead);
    vegetation.detail(camera.position,false,1);
  }
  try{
    // Use the composer's real linear target in WebGL. WebGPU compiles its
    // presentation pipelines against the canvas, covered by the loading screen.
    if(target){
      target.viewport.set(0,0,width,Math.min(height,viewport.w));
      renderer.setRenderTarget(target);
    }else renderer.setViewport(0,0,width,Math.min(height,viewport.w));
    volume.visible=true;
    for(const seconds of entranceFrames){
      await frameReady();
      const frame=route(seconds,camera.aspect);
      camera.position.copy(frame.position);
      camera.lookAt(frame.look);
      camera.updateMatrixWorld(true);
      portals.flight(seconds);
      details();
      // Projected GPU pipelines depend on the view. A WebGL compile traverses
      // *all* materials, but a real draw still has to upload textures and buffers.
      if(!target||seconds===entranceFrames[0])await renderer.compileAsync(scene,camera);
      renderer.render(scene,camera);
    }
    await frameReady();
  }finally{
    camera.position.copy(pos);
    camera.quaternion.copy(rotation);
    camera.updateMatrixWorld(true);
    portals.flight(0);
    volume.visible=previous;
    if(target){
      target.viewport.copy(viewport);
      renderer.setRenderTarget(before);
    }else renderer.setViewport(viewport.x,viewport.y,viewport.z,viewport.w);
    details();
  }
}
