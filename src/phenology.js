// Approximate growth in southern Sweden, not observations for a particular year.
// The clock is already in Swedish civil time. Interpolate through midnight and
// use real month lengths so a leap year doesn't shift the rest of the seasons.
export function phenology(date,minutes=0){
  const [year,month,day]=date.split('-').map(Number);
  const t=month+(day-1+minutes/1440)/new Date(Date.UTC(year,month,0)).getUTCDate();
  const ramp=(a,b)=>{
    const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return u*u*(3-2*u);
  };
  const season=(a,b,c,d)=>ramp(a,b)*(1-ramp(c,d));
  // Multipliers for the green leaf texture, in linear RGB.
  function crown(leaves,fresh,autumn,gold){
    fresh*=ramp(3,4);
    autumn*=1-ramp(11.6,12.88);
    return {leaves,tint:gold.map((tone,i)=>1+fresh*[.46,.32,-.12][i]+autumn*(tone-1))};
  }
  const ash=crown(season(5.43,6.32,9.15,10.36),1-ramp(5.8,7),ramp(9.1,10.25),[2.15,1.02,.68]);
  // Ash flowers on bare wood, before its unusually late leaf emergence.
  ash.flowers=season(4.44,4.81,5.05,5.41);
  const whitebeam=crown(season(4.51,5.44,10.13,11.46),1-ramp(5.2,6.6),ramp(9.4,10.72),[3.65,.78,.38]);
  whitebeam.flowers=season(5.65,5.94,6.33,6.76);
  // A few fruits can persist on leafless shoots across the new year.
  whitebeam.fruit=ramp(8.7,9.45)*(1-.84*ramp(10.49,12.95))+.16*(1-ramp(1,2.55));
  ash.litter=season(9.26,10.36,10.85,12.41);
  whitebeam.litter=season(10.16,11.38,11.61,12.98);
  const woodland=crown(season(4.32,5.6,10.05,11.53),1-ramp(5,6.7),ramp(9.32,10.78),[3.28,.66,.42]);
  return {ash,whitebeam,woodland,winter:1-season(2.84,5.21,9.25,12.04),
    beds:season(3.49,5.25,9.2,10.8)};
}

// Model groups only. No present-day survey identifies each individual tree.
export const treeType=tree=>tree.y>24||tree.x<-29?'ash':'whitebeam';
