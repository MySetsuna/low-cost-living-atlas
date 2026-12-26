// Real-map treasure hunt: real POIs from OpenStreetMap Overpass API.
// No character walking mini-game. Treasures = real markets/food/fitness/
// parks/beaches/temples/stations/hospitals/libraries near the place.
// Fallback: existing deep-dive items, clearly labelled as non-map data.
(function (root) {
'use strict';
const CATS = [
 {key:'market', icon:'🧺', test:t=>t.amenity==='marketplace'},
 {key:'food', icon:'🍜', test:t=>/restaurant|cafe|fast_food|food_court/.test(t.amenity||'')},
 {key:'fitness', icon:'🏃', test:t=>/fitness_centre|sports_centre|pitch|swimming_pool/.test(t.leisure||'')},
 {key:'park', icon:'🌳', test:t=>/park|garden|nature_reserve/.test(t.leisure||'')},
 {key:'beach', icon:'🏖️', test:t=>t.natural==='beach'},
 {key:'temple', icon:'🛕', test:t=>t.amenity==='place_of_worship'},
 {key:'station', icon:'🚉', test:t=>t.public_transport==='station'||/bus_station|ferry_terminal/.test(t.amenity||'')||t.railway==='station'},
 {key:'medical', icon:'🏥', test:t=>/hospital|clinic|pharmacy|doctors/.test(t.amenity||'')},
 {key:'library', icon:'📚', test:t=>t.amenity==='library'||t.amenity==='university'},
 {key:'shop', icon:'🛒', test:t=>!!t.shop},
 {key:'sight', icon:'✨', test:t=>!!t.tourism}
];
function catOf(tags){ for (const c of CATS) if (c.test(tags||{})) return c.key; return 'sight'; }
function iconOf(cat){ const c=CATS.find(x=>x.key===cat); return c?c.icon:'✨'; }
function distM(a,b,c,d){ const R=6371000,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180;
 const h=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;
 return Math.round(2*R*Math.asin(Math.sqrt(h))); }
function fmtDist(m){ return m<1000 ? m+' m' : (m/1000).toFixed(1)+' km'; }

function query(lat,lng,radius){
 radius=radius||3000;
 return '[out:json][timeout:25];('+
 'node(around:'+radius+','+lat+','+lng+')[amenity~"marketplace|restaurant|cafe|fast_food|hospital|clinic|pharmacy|library|place_of_worship|bus_station|ferry_terminal"];'+
 'node(around:'+radius+','+lat+','+lng+')[leisure~"park|garden|fitness_centre|sports_centre|pitch|swimming_pool"];'+
 'node(around:'+radius+','+lat+','+lng+')[tourism~"attraction|museum|viewpoint|gallery"];'+
 'node(around:'+radius+','+lat+','+lng+')[shop~"supermarket|convenience|bakery|mall"];'+
 'node(around:'+radius+','+lat+','+lng+')[public_transport=station];'+
 'node(around:'+radius+','+lat+','+lng+')[railway=station];'+
 'node(around:'+radius+','+lat+','+lng+')[natural=beach];'+
 'way(around:'+radius+','+lat+','+lng+')[leisure~"park|garden"];'+
 ');out center 120;';
}
const cache={};
async function fetchPOIs(p){
 const key=p.nameEn||p.name;
 if(cache[key]) return cache[key];
 try{
  const ck='atlas-poi-'+key;
  const raw=localStorage.getItem(ck);
  if(raw){ const j=JSON.parse(raw); if(Date.now()-j.at<7*864e5){cache[key]=j;return j;} }
 }catch(e){}
 const res={pois:[],source:'OpenStreetMap Overpass',fetchedAt:new Date().toISOString(),error:null};
 try{
  let j=null,lastErr=null;
  for(const ep of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.nchc.org.tw/api/interpreter']){
   try{
    const r=await fetch(ep,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'application/json'},
     body:'data='+encodeURIComponent(query(p.lat,p.lng))});
    if(!r.ok) throw new Error('Overpass HTTP '+r.status);
    j=await r.json();res.source='OpenStreetMap Overpass ('+ep.split('/')[2]+')';break;
   }catch(e){lastErr=e;}
  }
  if(!j) throw lastErr||new Error('Overpass unavailable');
  const seen=new Set();
  (j.elements||[]).forEach(el=>{
   const tags=el.tags||{}; const name=tags.name||tags['name:en'];
   if(!name) return;
   const lat=el.lat||(el.center&&el.center.lat), lng=el.lon||(el.center&&el.center.lon);
   if(lat==null||lng==null) return;
   const id=el.type+'/'+el.id; if(seen.has(name)) return; seen.add(name);
   res.pois.push({id:id,name:name,cat:catOf(tags),lat:lat,lng:lng,
    dist:distM(p.lat,p.lng,lat,lng),
    url:'https://www.openstreetmap.org/'+id,
    website:tags.website||tags['contact:website']||null,
    opening:tags.opening_hours||null, cuisine:tags.cuisine||null});
  });
  res.pois.sort((a,b)=>a.dist-b.dist);
  // keep diversity: max 12 per category, 60 total
  const per={}; res.pois=res.pois.filter(x=>{per[x.cat]=(per[x.cat]||0)+1;return per[x.cat]<=12;}).slice(0,60);
 }catch(e){ res.error=String(e&&e.message||e); }
 if(!res.pois.length){
  // fallback from deep data, clearly flagged
  res.fallback=true;
  const catMap={food:'food',fitness:'fitness',learning:'library',social:'park',entertainment:'sight',nature:'park',festival:'sight',gig:'shop',community:'temple',medical:'medical'};
  Object.keys(catMap).forEach(dc=>{
   ((p.deep&&p.deep[dc])||[]).slice(0,2).forEach((it,i)=>{
    res.pois.push({id:'deep/'+dc+'/'+i,name:it.name,cat:catMap[dc],lat:null,lng:null,dist:null,
     url:it.source||null,price:it.price||it.when||null,fallback:true});
   });
  });
 }
 cache[key]=res;
 try{ if(!res.error) localStorage.setItem('atlas-poi-'+key,JSON.stringify({at:Date.now(),pois:res.pois,source:res.source,fetchedAt:res.fetchedAt})); }catch(e){}
 return res;
}
// Aggregate guide links (public search/guide pages, labelled by type).
function guideLinks(p){
 const q=encodeURIComponent((p.nameEn||p.name)+' low cost living guide');
 const qz=encodeURIComponent(p.name.replace(/^(中国|印度|泰国|越南|老挝|柬埔寨|尼泊尔|斯里兰卡|格鲁吉亚|摩洛哥|埃及|墨西哥|秘鲁|哥伦比亚|厄瓜多尔|玻利维亚|巴拉圭|危地马拉|尼加拉瓜|肯尼亚|坦桑尼亚|乌干达|马拉维|乌兹别克斯坦|哈萨克斯坦|塔吉克斯坦|吉尔吉斯斯坦|阿尔巴尼亚|北马其顿|斐济)/,'')+' 旅居 低成本 攻略');
 return [
  {type:'video',label:'YouTube',url:'https://www.youtube.com/results?search_query='+q},
  {type:'video',label:'Bilibili',url:'https://search.bilibili.com/all?keyword='+qz},
  {type:'social',label:'Xiaohongshu',url:'https://www.xiaohongshu.com/search_result?keyword='+qz},
  {type:'guide',label:'Wikivoyage',url:'https://en.wikivoyage.org/w/index.php?search='+encodeURIComponent(p.nameEn||p.name)},
  {type:'web',label:'Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(p.wikiTitle||p.nameEn||p.name)},
  {type:'news',label:'Google News',url:'https://news.google.com/search?q='+encodeURIComponent(p.nameEn||p.name)},
  {type:'map',label:'OpenStreetMap',url:'https://www.openstreetmap.org/#map=14/'+p.lat+'/'+p.lng}
 ];
}
// Day route over real POIs: market -> fitness/park -> food -> sight/temple -> library/social
function dayRoute(pois){
 const want=['market','fitness','food','sight','temple','library','park','beach'];
 const used=new Set(),route=[];
 want.forEach(cat=>{
  const hit=pois.find(x=>x.cat===cat&&!used.has(x.id));
  if(hit){used.add(hit.id);route.push(hit);}
 });
 return route.slice(0,6);
}
const api={CATS,catOf,iconOf,distM,fmtDist,query,fetchPOIs,guideLinks,dayRoute};
root.AtlasTreasure=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
