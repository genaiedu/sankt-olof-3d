// Regenerate src/climate.json from an Open-Meteo export, no network in the app.
// See README for the variables and dates. Run: node tests/derive-climate.mjs export.json
import {readFile,writeFile} from 'node:fs/promises';
const {daily:d}=JSON.parse(await readFile(process.argv[2],'utf8'));
if(d.time.length!==10958||d.time[0]!=='1991-01-01'||d.time.at(-1)!=='2020-12-31')
  throw Error('Expected the complete reference period 1991–2020');
const days=Array.from({length:366},()=>[0,0,0,0,0,0]);
for(const [i,t] of d.time.entries()){
  const k=(Date.parse('2000'+t.slice(4))-Date.UTC(2000,0,1))/86400000;
  const values=[d.temperature_2m_mean[i],d.cloud_cover_mean[i],d.wind_speed_10m_max[i],
    d.precipitation_sum[i],d.snowfall_sum[i]];
  if(!values.every(Number.isFinite))throw Error(t);
  for(let j=-7;j<=7;j++){
    const row=days[(k+j+366)%366];
    row[0]+=values[0];row[1]+=values[1];row[2]+=values[2];
    row[3]+=Number(values[3]>=1);row[4]+=Number(values[4]>=.5);row[5]++;
  }
}
const data=days.map(([temp,cloud,wind,wet,snow,n])=>
  [temp*10,cloud,wind*10,wet*100,snow*100].map(v=>Math.round(v/n)));
await writeFile(new URL('../src/climate.json',import.meta.url),'[\n'+data.map(v=>'  '+JSON.stringify(v)).join(',\n')+'\n]\n');
