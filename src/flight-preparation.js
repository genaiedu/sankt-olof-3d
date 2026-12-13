import {Vector4} from 'three';

// The interior returns on the descent at 62.6 s. The moving door hardware
// and organ share only a short interval before the leaves swing out of sight.
// The next views cover the chandeliers, aisle, side altars and full reliefs.
export const entranceFrames=[63,76.85,79.8,81.9,86.4,117.95];

export async function prepareEntrance({renderer,scene,camera,route,target,portals,updateDetail,display,vegetation,
  frameReady=()=>new Promise(resolve=>requestAnimationFrame(resolve))}){
  const before=renderer.getRenderTarget(),pos=camera.position.clone(),rotation=camera.quaternion.clone();
  const viewport=target?target.viewport.clone():renderer.getViewport(new Vector4());
  const volume=scene.getObjectByName('Fensterlicht im Kirchenraum');
  const previous=volume.visible;
  const {fov,aspect}=camera;
  const width=Math.min(160,viewport.z),height=Math.max(1,Math.round(width/camera.aspect));
  function details(treeZoom=1){
    const overhead=updateDetail(camera.position);
    display.detail(camera.position,overhead);
    vegetation.detail(camera.position,false,treeZoom);
  }
  try{
    // Use the composer's real linear target in WebGL. WebGPU compiles its
    // presentation pipelines against the canvas, covered by the loading screen.
    if(target){
      target.viewport.set(0,0,width,Math.min(height,viewport.w));
      renderer.setRenderTarget(target);
    }else renderer.setViewport(0,0,width,Math.min(height,viewport.w));
    // A wide, hidden view includes the edges swept by the pan even on a
    // portrait screen. Keep the actual route, lens and film clock untouched.
    camera.fov=78;
    camera.aspect=Math.max(1.9,aspect);
    camera.updateProjectionMatrix();
    volume.visible=true;
    for(const seconds of entranceFrames){
      await frameReady();
      const frame=route(seconds,aspect);
      camera.position.copy(frame.position);
      camera.lookAt(frame.look);
      camera.updateMatrixWorld(true);
      portals.flight(seconds);
      details(1.45); // include the trees on the approach to the gable
      // Projected GPU pipelines depend on the view. A WebGL compile traverses
      // *all* materials, but a real draw still has to upload textures and buffers.
      if(!target||seconds===entranceFrames[0])await renderer.compileAsync(scene,camera);
      renderer.render(scene,camera);
    }
    await frameReady();
  }finally{
    camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();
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
