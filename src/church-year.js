// Civil calendar for Skåne. Do date arithmetic at UTC midnight so the
// length of the local Sunday does not affect a festival's date.
const day=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
const weekday=(t,w)=>t+(w-new Date(t).getUTCDay()+7)%7*day;
function easter(y){
  // Gregorian computus (Meeus/Jones/Butcher).
  const f=Math.floor,a=y%19,b=f(y/100),c=y%100,
    h=(19*a+b-f(b/4)-f((b-f((b+8)/25)+1)/3)+15)%30,
    l=(32+2*(b%4)+2*f(c/4)-h-c%4)%7,
    n=h+l-7*f((a+11*h+22*l)/451)+114;
  return Date.UTC(y,f(n/31)-1,n%31+1);
}
export function churchYear(y){
  const at=(m,d)=>Date.UTC(y,m-1,d);
  const resurrection=easter(y),advent=weekday(at(11,27),0);
  const summer=weekday(at(6,20),6),memorial=weekday(at(10,31),6);
  const feasts=[
    ['christmas','Weihnachtszeit',at(1,1),at(1,6)],
    ['easter','Osterzeit',resurrection,resurrection+48*day],
    ['pentecost','Pfingsten',resurrection+49*day,resurrection+50*day],
    ['sweden','Schwedischer Nationaltag',at(6,6)],
    ['summer','Midsommar',summer-day,summer],
    ['john','Johannistag',at(6,24)],
    ['john','Johannissonntag',summer+day],
    ['olof','Olofstag',at(7,29)],
    ['harvest','Erntedank',weekday(at(10,8),0)],
    ['memorial','Allerheiligen und Allerseelen',memorial,memorial+day],
    ...[1,2,3,4].map(n=>['advent',n+'. Advent',advent+(n-1)*7*day,
      Math.max(advent+(n-1)*7*day,Math.min(advent+(n*7-1)*day,at(12,23))),n]),
    ['lucia','Lucia',at(12,13)],
    ['christmas','Weihnachten',at(12,24),at(12,31)]
  ];
  return feasts.map(([id,label,start,end=start,candles])=>({id,label,start:iso(start),end:iso(end),candles}))
    .sort((a,b)=>a.start.localeCompare(b.start));
}
export function festival(date){
  const active=churchYear(+date.slice(0,4)).filter(f=>f.start<=date&&date<=f.end);
  const ids=new Set(active.map(f=>f.id));
  const candles=active.find(f=>f.candles)?.candles||0;
  return {ids,candles,label:active.map(f=>f.label).join(' · ')};
}

// A 24-hour film may run past midnight before the altar comes into view.
// Distinguish the shooting date from the clock in the weather panel.
export function decorationLabel(occasion,date,decorationDate){
  if(!occasion||date===decorationDate)return occasion;
  return 'Schmuck vom '+decorationDate.slice(8)+'.'+decorationDate.slice(5,7)+'. ('+occasion+')';
}
