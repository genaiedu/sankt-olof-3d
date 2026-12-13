// Optional offline step after remixing the score. Only this script needs ffmpeg.
// node tests/derive-dynamics.mjs
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const score=fileURLToPath(new URL('../public/assets/music/licht-ueber-oesterlen.m4a',import.meta.url));
const rate=12000,step=2,radius=3*rate,channels=2;
const samples=execFileSync('ffmpeg',['-v','error','-i',score,'-vn','-ar',String(rate),'-ac','2','-f','f32le','-'],
  {maxBuffer:80*1024*1024});
const duration=Math.round(samples.length/(4*channels*rate));
const levels=[];
// Six-second Hann window. Average the power of both channels, not their amplitudes.
for(let t=0;t<=duration;t+=step){
  let power=0,weight=0;
  for(let i=-radius;i<radius;i++){
    const offset=(t*rate+i)*channels*4;
    if(offset<0||offset+8>samples.length)continue;
    const w=1+Math.cos(Math.PI*i/radius);
    power+=w*(samples.readFloatLE(offset)**2+samples.readFloatLE(offset+4)**2)/2;
    weight+=w;
  }
  levels.push(Math.round(100*Math.log10(Math.max(1e-10,power/weight)))/10);
}
await writeFile(new URL('../src/score-levels.json',import.meta.url),JSON.stringify({step,levels})+'\n');
