// Low-Cost Atlas compute worker: filter / search / sort / freedom / facet counts.
// Main thread only renders. Data sent once (light fields + precomputed facets/search text).
'use strict';
let DATA=[];
function compute(msg){
  const {facet,query,sort,savings}=msg;
  const out=[];
  for(let i=0;i<DATA.length;i++){
    const p=DATA[i];
    if(facet!=='all'&&p.facets.indexOf(facet)<0)continue;
    if(query&&p.search.indexOf(query)<0)continue;
    out.push({i:i,free:Math.floor(savings/(p.costMid||3000))});
  }
  if(sort==='freedom')out.sort((a,b)=>b.free-a.free||DATA[a.i].costMid-DATA[b.i].costMid);
  else if(sort==='name')out.sort((a,b)=>DATA[a.i].name.localeCompare(DATA[b.i].name));
  else out.sort((a,b)=>DATA[a.i].costMid-DATA[b.i].costMid);
  return out;
}
function counts(){
  const c={all:DATA.length};
  for(const p of DATA)for(const f of p.facets)c[f]=(c[f]||0)+1;
  return c;
}
self.onmessage=function(e){
  const m=e.data||{};
  if(m.type==='init'){DATA=m.data||[];self.postMessage({type:'ready',n:DATA.length,counts:counts()});}
  else if(m.type==='compute'){self.postMessage({type:'result',seq:m.seq,list:compute(m)});}
};
