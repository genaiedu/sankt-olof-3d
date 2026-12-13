import {markWick} from './taper-light.js';
import * as T from 'three';
import {finish} from './surfaces.js';
import {painted,oval,relief} from './altarpiece.js';

// Guide to the diocese of Lund, S:t Olof. The altar locations are documented.
// Depths and details in the wings are interpreted, as are the wall offsets.
export const sideBounds=[
  {name:'Marienaltar',min:[-8.28,4.76,0],max:[-6.57,5.68,2.1]},
  {name:'Annenaltar',min:[-2.94,-5.68,0],max:[-2.06,-4.78,2.43]},
  {name:'Olofsfigur und Wandvorlage',min:[11.52,2.61,0],max:[12.48,2.98,3.56]}
];
export const shrineViews={
  maria:{label:'Marienaltar',pos:[-7.08,1.66,-3.22],look:[-7.42,1.4,-5.36],tag:'Nordwestecke',title:'Maria mit dem Kind',text:'Die gekrönte Maria trägt das Kind auf ihrem linken Knie. Über ihr breitet eine Taube die Flügel aus. In den vier schmalen Flügeltüren stehen je zwei weibliche Heilige übereinander.'},
  madonna:{label:'Maria mit dem Kind',pos:[-7.12,1.66,-4.33],look:[-7.42,1.43,-5.39],tag:'Marienaltar',title:'Die geschnitzte Madonna',text:'Das Kind greift nach dem Mantel der Mutter. An der Mensa darunter befand sich laut Kirchenführer eine Nische für geweihtes Öl.'},
  olof:{label:'Der heilige Olaf',pos:[11.04,1.66,-.42],look:[12,1.99,-2.72],tag:'Nordseite des Chors',title:'Olaf und seine Axt',text:'Krone, Bart und blauer Mantel kennzeichnen die Figur des norwegischen Königs. Das farbig gefasste Bildwerk ist an der Nordwand des Chors angebracht.'},
  anna:{label:'Annenaltar',pos:[-2.42,1.66,3.21],look:[-2.5,1.39,5.4],tag:'Neben der Vorhalle',title:'Anna selbdritt',text:'Die kleine Figurengruppe am südlichen Durchgang zeigt drei Generationen. Anna sitzt mit ihrer Tochter Maria und dem Jesuskind unter einem geschnitzten Baldachin.'},
  fresken:{label:'Malereien am Chorbogen',pos:[3.03,1.66,0],look:[7.575,5.15,0],tag:'Ostwand des Langhauses',title:'Malerei auf dem Kalkputz',text:'Über dem Bogen sind Figuren, ein geflügelter Engel und kleine Blüten zu erkennen. Die schwer lesbaren Stellen der Malereien bleiben auch im Modell blass.'},
  gewaelbe:{label:'Chorgewölbe',pos:[9.44,1.66,.35],look:[10.35,5.95,0],tag:'Blick nach oben',title:'Ranken und Rippen',text:'Im Chor füllen rotbraune Blattranken die Zwickel zwischen den Rippen. Die Zeichnung folgt den Fotos in freier Nachbildung.'}
};

export function sideAltars(group,batch,photos){
  const [maria,anna,olof,,cross,wings]=photos.slice(4);
  const surface=(color,type='timber',metalness=0)=>finish(new T.MeshStandardMaterial({
    color,roughness:metalness?.44:.83,metalness}),type);
  const oak=surface('#5a3224'),red=surface('#81372f'),gold=surface('#cea451','gilding',.4);
  const frame=surface('#a9a092'),chalk=surface('#e0d4bc','lime'),cream=surface('#f1e4cd','cloth');
  const dark=surface('#241916');
  // Local coordinates face the viewer, with positive depth toward the aisle.
  function shrine(name,x,z,sign){
    function add(shape,mat,u,y,v,w,h,d,yaw=0,tilt=0,roll=0,tint){
      batch.add(name,shape,mat,x+sign*u,y,z+sign*v,w,h,d,(sign<0?Math.PI:0)+yaw,tilt,roll,tint);
    }
    function image(title,map,u,y,v,w,h,corners,depth,brightness=1){
      if(!map)return;
      const mat=painted(map);mat.color.multiplyScalar(brightness);
      relief(group,title,mat,(a,b,c)=>[x+sign*(u+a),y+b,z+sign*(v+c)],w,h,corners,88,148,depth,
        [map.image.width,map.image.height]);
    }
    const box=(...args)=>add('box',...args);
    const ball=(...args)=>add('ball',...args);
    const rod=(...args)=>add('rod',...args);
    function candle(u,y,v){
      for(const [dy,w,h] of [[.013,.115,.026],[.036,.081,.02],[.092,.024,.105],[.146,.074,.014]]){
        rod(gold,u,y+dy,v,w,h,w);
      }
      ball(gold,u,y+.094,v,.048,.045,.048);
      rod(cream,u,y+.247,v,.032,.19,.032);
      rod(dark,u,y+.346,v,.004,.014,.004);
      markWick(group,name,x+sign*u,y+.346,z+sign*v);
    }
    function table(width,height){
      // A recessed opening in the front of the masonry, below the stone slab.
      box(chalk,0,height*.5,.34,width-.09,height,.66);
      box(chalk,0,.24,.723,width-.09,.48,.12);
      const side=(width-.29)/2;
      for(const s of [-1,1])box(chalk,s*(.1+side/2),(height+.48)/2,.723,side,height-.48,.12);
      box(dark,0,(height+.48)/2,.671,.202,height-.48,.018);
      box(chalk,0,height-.032,.723,width-.09,.064,.12);
      box(chalk,0,height+.046,.445,width,.092,.89);
    }
    return {add,box,ball,rod,candle,table,image};
  }
  {
    const {box,ball,rod,candle,table,image}=shrine('Marienaltar',-7.42,-5.665,1);
    table(1.63,.756);
    box(oak,0,.906,.17,.655,.116,.324);
    box(oak,0,.97,.178,.69,.018,.35);
    box(oak,0,1.486,.088,.548,1.023,.15);
    image('Maria mit dem Kind',maria,0,1.393,.165,.51,.832,
      [[14,1],[1183,1],[1228,2032],[14,2032]],(x,y)=>
        .007+.134*oval(x,y,375,291,168,240)+.092*oval(x,y,388,835,283,449)
        +.126*oval(x,y,763,535,114,124)+.088*oval(x,y,827,803,164,304)
        +.061*oval(x,y,563,699,211,45)+.073*oval(x,y,193,802,64,130)
        +.12*oval(x,y,535,1364,461,421)+.072*oval(x,y,765,1431,134,442));
    // Pedersen, July 2007. Rectify the four doors independently so the
    // outer saints keep their proportions even at different hinge angles.
    const panels=[
      [[198,198],[366,256],[367,1170],[177,1194]],
      [[376,251],[616,243],[625,1173],[373,1177]],
      [[1120,253],[1348,259],[1371,1149],[1133,1153]],
      [[1360,251],[1459,190],[1493,1156],[1378,1144]]
    ];
    const saints=wings&&painted(wings);
    if(saints)saints.color.multiplyScalar(1.35);
    for(const s of [-1,1]){
      box(frame,s*.263,1.49,.18,.019,1.025,.255);
      candle(.64*s,.849,.69);
      let pivot=.277*s,front=.23;
      for(let leaf=0;leaf<2;leaf++){
        const index=s<0?1-leaf:2+leaf;
        const w=.265,angle=-s*(leaf?.87:.065),c=Math.cos(angle),sn=Math.sin(angle);
        const point=(u,v)=>[pivot+c*(u+s*w/2)+sn*v,front-sn*(u+s*w/2)+c*v];
        const [cx,cz]=point(0,-.023);
        box(frame,cx,1.451,cz,w,.949,.044,angle);
        for(const y of [1.052,1.837])rod(dark,pivot,y,front,.011,.062,.011);
        if(saints)relief(group,'Marienaltar · Flügel '+(index+1),saints,(u,y,v)=>{
          const [x,z]=point(u,v);
          return [-7.42+x,1.451+y,-5.665+z];
        },w,.949,panels[index],40,112,(_x,_y,u,v)=>{
          const row=v*2%1,head=[.49,.5,.46,.54][index];
          const dress=oval(u,row,.5,.665,.34,.36);
          const face=oval(u,row,head,.315,.17,.136);
          const moulding=Math.min(u,1-u,v,1-v,Math.abs(v-.5));
          const arch=.134+.095*((u-.5)/.43)**2;
          return .003+Math.max(.052*dress,.047*face,.034*oval(u,row,.5,.48,.34,.17),
            .026*(1-T.MathUtils.smoothstep(moulding,.014,.028)),
            .032*(1-T.MathUtils.smoothstep(row,arch-.025,arch+.015)));
        },[wings.image.width,wings.image.height]);
        [pivot,front]=point(s*w/2,0);
      }
    }
    // Painted canopy with a projecting dove, below a pierced crest.
    box(frame,0,1.941,.193,.556,.132,.308);
    image('Marienaltar · Taube',wings,0,1.911,.348,.558,.205,
      [[622,144],[1156,153],[1143,351],[631,349]],(x,y)=>
        .004+.055*oval(x,y,882,300,42,45)+.027*oval(x,y,881,293,124,20),1.42);
    box(frame,0,2.014,.193,.592,.018,.326);
    for(let i=-2;i<=2;i++){
      const x=i*.112;
      box(red,x,2.073,.345,.034,.034,.023,0,0,Math.PI/4);
      for(const s of [-1,1]){
        box(frame,x+s*.026,2.043,.344,.072,.012,.016,0,0,-s*.63);
        ball(red,x+s*.026,2.077,.345,.021,.022,.021);
      }
    }
  }
  {
    const {box,ball,candle,table,image}=shrine('Annenaltar',-2.50,5.665,-1);
    table(.863,.836);
    box(oak,0,1.006,.195,.606,.142,.368);
    box(oak,0,1.556,.07,.533,.965,.126);
    // The right-hand taper also appears in the foreground of the photo.
    // Fit the painted panel inside it, leaving the two live candles in 3D.
    image('Anna selbdritt',anna,0,1.534,.136,.375,.913,
      [[695,571],[1041,540],[1002,1300],[683,1291]],(x,y)=>
        .008+.079*oval(x,y,821,727,81,104)+.066*oval(x,y,942,764,66,79)
        +.102*oval(x,y,893,886,149,150)+.075*oval(x,y,912,1137,125,175));
    for(const s of [-1,1])candle(.315*s,.928,.646);
    box(oak,0,2.046,.202,.616,.093,.376);
    box(red,0,2.126,.20,.64,.075,.405);
    box(gold,0,2.18,.20,.662,.025,.423);
    for(let i=-5;i<=5;i++){
      ball(gold,i*.052,1.947+.067*Math.cos(i*.32),.39,.026,.067,.027);
      if(i%2===0)box(red,.059*i,2.244,.376,.083,.083,.044,0,0,.785);
    }
    box(oak,0,.944,.636,.223,.031,.298,.21);
    box(cream,0,.976,.636,.207,.043,.279,.21);
    box(oak,0,1.005,.636,.223,.017,.298,.21);
  }
  {
    const {box,rod,image}=shrine('Chorwand mit Olofsfigur',12,-2.98,1);
    for(let i=-2;i<=2;i++){
      const depth=.11-.019*Math.abs(i);
      rod(chalk,i*.158,1.533,.016,.205,3.066,depth*2);
      for(const y of [2.91,3.09])rod(red,i*.158,y,.024,.222,.064,depth*2+.06);
    }
    box(oak,0,1.654,.139,.648,1.105,.075);
    box(oak,0,1.105,.224,.733,.072,.287);
    image('Olaf mit Krone und Axt',olof,0,1.799,.185,.674,1.367,
      [[572,878],[959,878],[965,1736],[547,1736]],(x,y)=>
        .009+.116*oval(x,y,771,998,92,139)+.094*oval(x,y,766,1209,167,163)
        +.089*oval(x,y,651,1144,43,78)+.084*oval(x,y,887,1203,47,105)
        +.144*oval(x,y,757,1425,172,154)+.081*oval(x,y,744,1608,188,100),1.63);
    box(dark,0,2.783,.168,.703,.614,.069);
    image('Schrifttafel über Olaf',olof,0,2.783,.205,.664,.576,
      [[591,534],[993,561],[969,901],[576,877]],()=>.002,1.3);
  }
  if(cross){
    // The crucifix is on the nave's east wall north of the opening.
    const mat=painted(cross);
    const parts=[[598,424,730,1573],[249,640,1094,778],[344,665,1014,786],[569,752,744,1315],[486,1555,819,1656]];
    for(const [i,[l,t,r,b]] of parts.entries()){
      relief(group,'Kruzifix an der Ostwand',mat,(a,h,d)=>[7.552-i*.008-d,2.24+(1030-(t+b)/2)*.00127+h,-4.34+((l+r)/2-660)*.00127+a],
        (r-l)*.00127,(b-t)*.00127,[[l,t],[r,t],[r,b],[l,b]],30,46,(x,y)=>.07*oval(x,y,640,967,86,347),[1280,1920]);
    }
  }
}
