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
  maria:{label:'Marienaltar',pos:[-7.08,1.66,-3.22],look:[-7.42,1.33,-5.36],tag:'Nordwestecke',title:'Maria mit dem Kind',text:'Die gekrönte Maria trägt das Kind auf ihrem linken Knie. Die beiden Flügel zeigen acht weibliche Heilige. Die Mitte folgt der Fotografie von David Castor, die kleinen Figuren sind angedeutet.'},
  madonna:{label:'Maria mit dem Kind',pos:[-7.12,1.66,-4.33],look:[-7.42,1.43,-5.39],tag:'Marienaltar',title:'Die geschnitzte Madonna',text:'Das Kind greift nach dem Mantel der Mutter. An der Mensa darunter befand sich laut Kirchenführer eine Nische für geweihtes Öl.'},
  olof:{label:'Der heilige Olaf',pos:[11.04,1.66,-.42],look:[12,1.99,-2.72],tag:'Nordseite des Chors',title:'Olaf und seine Axt',text:'Krone, Bart und blauer Mantel kennzeichnen die Figur des norwegischen Königs. Das farbig gefasste Bildwerk ist an der Nordwand des Chors angebracht.'},
  anna:{label:'Annenaltar',pos:[-2.42,1.66,3.21],look:[-2.5,1.39,5.4],tag:'Neben der Vorhalle',title:'Anna selbdritt',text:'Die kleine Figurengruppe am südlichen Durchgang zeigt drei Generationen. Anna sitzt mit ihrer Tochter Maria und dem Jesuskind unter einem geschnitzten Baldachin.'},
  fresken:{label:'Malereien am Chorbogen',pos:[3.03,1.66,0],look:[7.575,5.15,0],tag:'Ostwand des Langhauses',title:'Malerei auf dem Kalkputz',text:'Über dem Bogen sind Figuren, ein geflügelter Engel und kleine Blüten zu erkennen. Die schwer lesbaren Stellen der Malereien bleiben auch im Modell blass.'},
  gewaelbe:{label:'Chorgewölbe',pos:[9.44,1.66,.35],look:[10.35,5.95,0],tag:'Blick nach oben',title:'Ranken und Rippen',text:'Im Chor füllen rotbraune Blattranken die Zwickel zwischen den Rippen. Die Zeichnung folgt den Fotos in freier Nachbildung.'}
};

export function sideAltars(group,batch,photos){
  const [maria,anna,olof,,cross]=photos.slice(4);
  const surface=(color,type='timber',metalness=0)=>finish(new T.MeshStandardMaterial({
    color,roughness:metalness?.44:.83,metalness}),type);
  const oak=surface('#5a3224'),red=surface('#81372f'),gold=surface('#cea451','gilding',.4);
  const slate=surface('#38595b'),chalk=surface('#e0d4bc','lime'),cream=surface('#f1e4cd','cloth');
  const paint=surface('#ffffff',''),dark=surface('#241916');
  // Local coordinates face the viewer, with positive depth toward the aisle.
  function shrine(name,x,z,sign){
    function add(shape,mat,u,y,v,w,h,d,yaw=0,tilt=0,roll=0,tint){
      batch.add(name,shape,mat,x+sign*u,y,z+sign*v,w,h,d,(sign<0?Math.PI:0)+yaw,tilt,roll,tint);
    }
    function image(title,map,u,y,v,w,h,corners,depth,brightness=1){
      if(!map)return;
      const mat=painted(map);mat.emissive.multiplyScalar(brightness);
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
    const {add,box,ball,rod,candle,table,image}=shrine('Marienaltar',-7.42,-5.665,1);
    table(1.63,.756);
    box(oak,0,.89,.173,1.59,.094,.315);
    box(oak,0,1.434,.088,.64,1.015,.15);
    image('Maria mit dem Kind',maria,0,1.438,.165,.57,1.002,
      [[32,7],[1202,7],[1202,2032],[32,2032]],(x,y)=>
        .007+.134*oval(x,y,375,291,168,240)+.092*oval(x,y,388,835,283,449)
        +.126*oval(x,y,763,535,114,124)+.088*oval(x,y,827,803,164,304)
        +.061*oval(x,y,563,699,211,45)+.073*oval(x,y,193,802,64,130)
        +.12*oval(x,y,535,1364,461,421)+.072*oval(x,y,765,1431,134,442));
    for(const s of [-1,1]){
      box(red,s*.31,1.438,.218,.048,1.02,.246);
      box(gold,s*.306,1.438,.346,.016,1.02,.014);
      candle(.662*s,.849,.69);
      // Two hinged leaves, two registers of two small polychrome saints each.
      const angle=-s*.32;
      function piece(shape,m,u,y,v,w,h,d,tint,roll=0){
        add(shape,m,s*(.339+u*Math.cos(angle))+v*Math.sin(angle),y,
          .262-s*u*Math.sin(angle)+v*Math.cos(angle),w,h,d,angle,0,roll,tint);
      }
      piece('box',oak,.23,1.439,0,.464,1,.05);
      piece('box',slate,.23,1.44,.029,.423,.96,.012);
      for(const u of [.012,.23,.448])piece('box',red,u,1.44,.065,.028,1,.092);
      for(const y of [.954,1.44,1.924]){
        piece('box',red,.23,y,.068,.47,.036,.105);
        piece('box',gold,.23,y,.124,.467,.009,.009);
      }
      for(let j=0;j<4;j++){
        const u=.12+j%2*.218,y=1.001+.486*Math.floor(j/2);
        const mantle=[0x8e4840,0x829c88,0x435f83,0x995834][s===1?j:3-j];
        piece('ball',gold,u,y+.329,.054,.14,.145,.024);
        piece('ball',oak,u,y+.316,.075,.105,.12,.064);
        piece('ball',paint,u,y+.31,.097,.074,.092,.073,0xe3bd98);
        piece('ball',paint,u,y+.194,.085,.134,.198,.085,mantle);
        for(let k=-2;k<=2;k++)piece('ball',paint,u+k*.025,y+.113,.098,.047,.224,.056,mantle,-k*.063);
        for(const k of [-1,1]){
          piece('ball',paint,u+k*.044,y+.209,.121,.043,.115,.045,mantle,k*.54);
          piece('ball',paint,u+k*.019,y+.192,.136,.024,.036,.025,0xe7be96);
          piece('box',gold,u+.035*k,y+.402,.10,.118,.012,.046,undefined,-s*k*.55);
        }
      }
    }
    for(const [y,w,h,m] of [[1.94,.69,.052,red],[1.975,.73,.02,gold],[2.013,.715,.061,slate],[2.053,.759,.022,oak]])
      box(m,0,y,.178,w,h,.347);
    for(let i=-4;i<=4;i++)rod(gold,i*.074,2.012,.358,.023,.049,.024);
  }
  {
    const {box,ball,candle,table,image}=shrine('Annenaltar',-2.50,5.665,-1);
    table(.863,.836);
    box(oak,0,1.006,.195,.606,.142,.368);
    box(oak,0,1.556,.07,.533,.965,.126);
    image('Anna selbdritt',anna,0,1.534,.136,.494,.913,
      [[676,571],[1124,530],[1128,1303],[675,1291]],(x,y)=>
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
