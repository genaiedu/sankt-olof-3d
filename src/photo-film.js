// Access for projection systems without WebGL 2. Existing local, credited
// photographs only. Never fetch the optional external gallery here.
export const shots=[
  [2,'Sankt Olof','Eine mittelalterliche Kirche in Österlen, Südschweden.'],
  [0,'Der Kirchhof','Die Wege zwischen den Gräbern laufen auf die Kirche zu.'],
  [5,'Chor und Sakristei','Die ältesten Teile sind an den niedrigeren Dächern zu erkennen.'],
  [1,'Die Treppengiebel','Die weißen Stufen heben sich vom roten Ziegeldach ab.'],
  [3,'Die Südseite','Der hohe Giebel über der Vorhalle trägt ein Kreuz.'],
  [4,'Das Westportal','Der spitze Bogen liegt mittig zwischen den hohen Fenstern.'],
  [9,'Zwei Kirchenschiffe','Ein Pfeiler teilt den Blick zum Chor und zum Seitenaltar.'],
  [8,'Das Gewölbe','Bemalte Rippen führen den Blick von den Pfeilern nach oben.'],
  [6,'Der Trinitätsaltar','Im Schrein vor dem Pfeiler hält Gottvater den gekreuzigten Christus.'],
  [7,'Das Langhaus','Die Leuchter hängen über dem Gang zwischen den Bankreihen.'],
  [10,'Der Chorbogen','Die Kanzel steht rechts am Übergang vom Langhaus in den Chor.'],
  ['kanzel-1','Die Kanzel','Über dem Kanzelkorb hängt der vergoldete Schalldeckel.'],
  ['kanzel-2','Die Schnitzereien','Kleine Säulen und Bögen rahmen die einzelnen Figuren.'],
  [11,'Der Hochaltar','Der große Flügelaltar entstand um die Mitte des 15. Jahrhunderts.'],
  [12,'Farben am Gewölbe','Die roten und weißen Bänder folgen dem Schwung der Rippen.'],
  [13,'Das Kruzifix','Das dunkle Holz des Kreuzes hebt sich von der hellen Wand ab.'],
  [2,'Die Schallöffnung','Hinter den Holzlamellen über dem Südportal hängen die Glocken.'],
  [0,'Über Sankt Olof','Von oben sieht man die Mauer, die den Kirchhof umschließt.']
];
export function photoFrame(seconds,duration){
  const at=Math.min(shots.length-1,Math.floor(seconds*shots.length/duration));
  const progress=(seconds-at*duration/shots.length)/(duration/shots.length);
  const [id,title,text]=shots[at];
  const file=typeof id==='number'?'references/'+String(id).padStart(2,'0')+'.jpg':'textures/'+id+'.jpg';
  return {at,progress,file,title,text,tall:typeof id==='string'||[7,8,11,12,13].includes(id)};
}
export function photoFilm(viewport,asset,duration){
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const layers=Array.from({length:2},()=>{
    const img=new Image();
    img.alt='';img.className='film-still';viewport.append(img);return img;
  });
  let current=-1;
  return seconds=>{
    const f=photoFrame(seconds,duration),img=layers[f.at%2];
    if(f.at!==current){
      current=f.at;
      const outgoing=layers[1-f.at%2];
      if(f.at===0)outgoing.hidden=true;
      img.hidden=false;
      img.src=asset(f.file);
      img.classList.toggle('tall',f.tall);
      viewport.append(img);
      if(f.at+1<shots.length){
        const next=new Image();next.src=asset(photoFrame((f.at+1.01)*duration/shots.length,duration).file);
      }
    }
    const fade=Math.min(1,f.progress*duration/shots.length/1.35);
    img.style.opacity=f.at===0||reduced?1:fade;
    if(!reduced)img.style.transform='scale('+(1+.052*f.progress)+')';
    return {...f,opacity:Math.min(f.at===0?1:fade,f.at===shots.length-1?1:(1-f.progress)*18)};
  };
}
