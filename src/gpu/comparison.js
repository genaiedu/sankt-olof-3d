import {localDate,localMinutes,clockText} from '../daylight.js';

// Repeat the same take, including an optional offset and Swedish start time.
// The other page asks separately for permission to load external weather.
export function comparisonUrl(href,engine,options){
  const url=new URL(href);
  if(engine==='WebGPU')url.searchParams.set('grafik','webgl');
  else url.searchParams.delete('grafik');
  if(options){
    const {start,weather,photos}=options;
    url.searchParams.set('datum',localDate(start));
    url.searchParams.set('zeit',clockText(localMinutes(start)));
    url.searchParams.set('wetter',weather);
    if(photos)url.searchParams.set('fotos','1');
    else url.searchParams.delete('fotos');
  }
  return url;
}

export class FrameMeter {
  // Track hitches as well as mean frame rate. Exclude loading and pauses.
  measure(now,reset=false){
    if(reset||this.last===undefined||now-this.last>1000){
      this.start=this.last=now;
      this.frames=this.longest=0;
      return;
    }
    this.longest=Math.max(this.longest,now-this.last);
    this.last=now;
    this.frames++;
    const elapsed=now-this.start;
    if(elapsed<1500)return;
    const result={fps:Math.round(1000*this.frames/elapsed),longest:Math.round(this.longest)};
    this.frames=this.longest=0;
    this.start=now;
    return result;
  }
}
