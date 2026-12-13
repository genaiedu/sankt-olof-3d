import {WebGPURenderer,PMREMGenerator} from 'three/webgpu';
import {installSky} from './sky.js';
import {rainMaterial,sunbeams} from './weather.js';
import {installMaterials} from './materials.js';
export async function createGPU(){
  const renderer=new WebGPURenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
  await renderer.init();
  if(!renderer.backend.isWebGPUBackend){renderer.dispose();return;}
  async function convert(scene,camera,atmosphere,vegetation){
    installSky(atmosphere);
    sunbeams(scene,atmosphere.sun);
    installMaterials(renderer,scene,atmosphere,vegetation);
    await renderer.compileAsync(scene,camera);
  }
  return {renderer,environment:()=>new PMREMGenerator(renderer),convert,rainMaterial};
}
