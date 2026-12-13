// Limit total work on large Retina displays as well as small high-DPI screens.
// Manual choices keep a fixed resolution, independent of recent frame times.
const scales=[1,.84,.70,.58];
export function pixelRatio(quality,width,height,dpr,level=0){
  if(quality!=='auto')return Math.min(dpr,quality==='high'?1.8:1.25);
  return Math.min(dpr,1.25,Math.sqrt(1_600_000/(width*height)))*scales[level];
}

export class ResolutionBudget {
  constructor(){
    this.level=0;
    this.reset();
  }
  reset(){
    this.elapsed=0;
    this.frames=0;
    this.slow=0;
    this.fast=0;
  }
  sample(dt){
    if(dt<=0||dt>1){this.reset();return false;}
    // Two slow windows to step down, twelve fast ones to restore detail.
    // Cap the weight of an isolated hitch such as shader compilation.
    this.elapsed+=Math.min(dt,.15);
    this.frames++;
    if(this.elapsed<1)return false;
    const fps=this.frames/this.elapsed;
    this.elapsed=this.frames=0;
    this.slow=fps<29?this.slow+1:0;
    this.fast=fps>50?this.fast+1:0;
    if(this.slow>=2&&this.level<scales.length-1)this.level++;
    else if(this.fast>=12&&this.level>0)this.level--;
    else return false;
    this.reset();
    return true;
  }
}
