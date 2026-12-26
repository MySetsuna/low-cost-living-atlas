// Real-map immersive mode: Leaflet + OpenStreetMap tiles. Character marker walks on the real map.
(function(){
const PHASES=['清晨','上午','午后','傍晚','夜里'];
const SPOTS=[
 {id:'home',icon:'🏠',name:'你的住所',dLat:0,dLng:0,act:'在家安顿'},
 {id:'farm',icon:'🌱',name:'菜地/院子',dLat:0.0016,dLng:0.0022,act:'种菜浇水'},
 {id:'market',icon:'🧺',name:'集市',dLat:-0.0021,dLng:0.0014,act:'赶集买菜'},
 {id:'neighbor',icon:'👋',name:'邻居家',dLat:0.0011,dLng:-0.0019,act:'串门聊天'},
 {id:'work',icon:'💻',name:'工作点',dLat:-0.0014,dLng:-0.0024,act:'接活赚钱'},
 {id:'clinic',icon:'🏥',name:'诊所',dLat:0.0026,dLng:-0.0006,act:'看病体检'},
 {id:'nature',icon:'🌄',name:'自然景点',dLat:-0.0030,dLng:0.0031,act:'散步看景'}
];
const NPC_NAMES=['阿婆','老陈','小林','阿梅','老周','小吴','阿强','老李','小芳','阿杰'];
function seedOf(s){let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h;}
function npcsOf(p){const s=seedOf(p.name);return{
 neighbor:{name:NPC_NAMES[s%10],role:'邻居',line:'住久了就知道哪家菜便宜，'+((p.guide&&p.guide.food)||'本地家常菜')+'。'},
 vendor:{name:NPC_NAMES[(s+3)%10],role:'集市摊主',line:'早点来，晚了好菜就没了。本地月成本大概 '+(p.cost||'未知')+'。'},
 landlord:{name:NPC_NAMES[(s+6)%10],role:'房东',line:'长租好商量，房租参考 '+(p.rent||'未知')+'。'}};}
const CHOICES={
 home:[['自己做饭','省钱健康',-18,5,4,6],['收拾院子','自给打基础',-10,6,3,8],['读书休息','精神充电',0,8,2,0]],
 farm:[['种当季菜','自给率上升',-15,6,5,12],['堆肥浇水','慢工出细活',-5,5,4,8],['摘菜送邻居','人情投资',0,9,2,4]],
 market:[['买当季菜自己做','便宜新鲜',-35,6,4,5],['小摊吃一顿','尝本地味',-45,9,1,0],['极简采购米面蛋','省到极致',-22,-2,0,4]],
 neighbor:[['带菜去串门','互助社区',-8,10,2,2],['请教本地门道','情报+1',0,7,1,0],['帮邻居修东西','换一顿饭',0,9,3,3]],
 work:[['接一单远程活','补收入',220,-2,-1,0],['做手工/本地零工','现金小补',90,4,0,0],['学新技能','长期投资',-20,6,1,0]],
 clinic:[['常规体检','防患未然',-60,2,8,0],['买常备药','有备无患',-35,1,4,0],['咨询医保/就医路线','情报+1',0,3,2,0]],
 nature:[['散步看景','心情大好',0,11,5,0],['野餐发呆','低欲望快乐',-12,10,3,2],['拍照记录','分享卡素材',0,8,2,0]]
};
let map=null,char=null,anim=null,curPlace=null,onArrive=null;
function spotLatLng(p,sp){return [p.lat+sp.dLat,p.lng+sp.dLng];}
function mount(elId,p,cb){
 unmount();curPlace=p;onArrive=cb;
 map=L.map(elId,{zoomControl:true}).setView([p.lat,p.lng],15);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
 SPOTS.forEach(sp=>{
   const ll=spotLatLng(p,sp);
   const icon=L.divIcon({className:'poi-wrap',html:'<div class="poi">'+sp.icon+'<span>'+sp.name+'</span></div>',iconSize:[90,30],iconAnchor:[45,15]});
   L.marker(ll,{icon}).addTo(map).on('click',()=>walkTo(ll,sp.id));
 });
 const cIcon=L.divIcon({className:'char-wrap',html:'<div class="char" id="charEl">🧑</div>',iconSize:[36,36],iconAnchor:[18,30]});
 char=L.marker([p.lat,p.lng],{icon:cIcon,zIndexOffset:1000}).addTo(map);
 map.on('click',e=>walkTo([e.latlng.lat,e.latlng.lng],null));
 setTimeout(()=>{if(map)map.invalidateSize();},80);
}
function walkTo(target,spotId){
 if(!map||!char)return;
 if(anim)cancelAnimationFrame(anim);
 const from=char.getLatLng(),start=performance.now(),dur=900;
 const el=document.getElementById('charEl');if(el)el.classList.add('walking');
 function step(t){
   const k=Math.min(1,(t-start)/dur);
   char.setLatLng([from.lat+(target[0]-from.lat)*k,from.lng+(target[1]-from.lng)*k]);
   if(k<1)anim=requestAnimationFrame(step);
   else{if(el)el.classList.remove('walking');if(spotId&&onArrive)onArrive(spotId);}
 }
 anim=requestAnimationFrame(step);
}
function goSpot(spotId){const sp=SPOTS.find(s=>s.id===spotId);if(sp&&curPlace)walkTo(spotLatLng(curPlace,sp),spotId);}
function unmount(){if(anim)cancelAnimationFrame(anim);anim=null;if(map){map.remove();map=null;}char=null;}
window.AtlasLive={PHASES,SPOTS,CHOICES,npcsOf,mount,unmount,goSpot};
})();
