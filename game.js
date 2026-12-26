// Atlas game systems + visible agents. Rule engine first; optional user LLM key.
(function(){
const LS='atlasGameV3';
let S;
try{S=JSON.parse(localStorage.getItem(LS))||null}catch(e){S=null}
if(!S)S={skills:{cook:0,lang:0,fit:0,social:0,craft:0},favor:{},stamps:[],collection:[],achievements:[],quests:{},dayCount:{},prefs:{likes:[],budget:60},llm:{key:'',endpoint:'https://api.openai.com/v1/chat/completions',model:'gpt-4o-mini'}};
function save(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}}
const _lang=()=>window.AtlasAgent?AtlasAgent.getLang():'zh-CN';
const _zh=()=>_lang()==='zh-CN';
const SKILL_NAMES_ZH={cook:'做饭省钱',lang:'语言',fit:'健康体能',social:'社交融入',craft:'修缮自给'};
const SKILL_NAMES_EN={cook:'Cooking & saving',lang:'Language',fit:'Health & fitness',social:'Social integration',craft:'Repair & self-sufficiency'};
const SKILL_NAMES=new Proxy({},{get:(t,k)=>_zh()?SKILL_NAMES_ZH[k]:SKILL_NAMES_EN[k]});
const level=xp=>Math.floor(Math.sqrt(xp/20))+1;
const SPOT_DEEP={home:['food','learning'],farm:['nature','community'],market:['food','entertainment'],neighbor:['social','community'],work:['gig','learning'],clinic:['medical','fitness'],nature:['nature','fitness']};
const SPOT_SKILL={home:'cook',farm:'craft',market:'cook',neighbor:'social',work:'lang',clinic:'fit',nature:'fit'};
const CAT_NAMES_ZH={entertainment:'🎭 娱乐',fitness:'🏃 健身',learning:'📚 学习',social:'👋 社交',food:'🍜 美食',nature:'🌄 自然',medical:'🏥 医疗',gig:'💻 零工/自由职业',community:'🤝 社区',festival:'🎉 节庆'};
const CAT_NAMES_EN={entertainment:'🎭 Entertainment',fitness:'🏃 Fitness',learning:'📚 Learning',social:'👋 Social',food:'🍜 Food',nature:'🌄 Nature',medical:'🏥 Medical',gig:'💻 Gigs / freelance',community:'🤝 Community',festival:'🎉 Festivals'};
const CAT_NAMES=new Proxy({},{get:(t,k)=>_zh()?CAT_NAMES_ZH[k]:CAT_NAMES_EN[k],ownKeys:()=>Object.keys(CAT_NAMES_ZH),getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true})});
function parsePrice(s){if(!s)return -20;const m=String(s).replace(/,/g,'').match(/¥?\s*(\d+(?:\.\d+)?)/);if(!m)return -20;let v=+m[1];if(/免费|free/i.test(s))return 0;if(v>500)v=Math.round(v/30);return -Math.min(120,Math.max(0,Math.round(v)));}
function deepItems(p,cat){return (p.deep&&p.deep[cat])||[];}
function choicesFor(p,spotId){
 const cats=SPOT_DEEP[spotId]||['entertainment'];
 let out=[];
 cats.forEach(cat=>deepItems(p,cat).slice(0,2).forEach(it=>{
   out.push({label:it.name,sub:(CAT_NAMES[cat]||cat)+' · '+(it.price||(_zh()?'价格未知':'price unknown'))+(it.note?' · '+it.note:''),money:parsePrice(it.price),mood:7,health:cat==='fitness'||cat==='medical'?6:2,self:spotId==='farm'?10:spotId==='home'?5:2,skill:SPOT_SKILL[spotId],cat,item:it.name});
 }));
 if(!out.length)out=[{label:_zh()?'在附近逛逛':'Explore nearby',sub:_zh()?'本地资料未知，先探索':'Local info unknown — explore first',money:-10,mood:6,health:3,self:0,skill:SPOT_SKILL[spotId],cat:'entertainment',item:_zh()?'探索':'Explore'}];
 return out.slice(0,4);
}
function questsFor(p){
 if(!_zh())return [
  {id:'q-survival',text:'Survival: map markets/clinic/transport, cook one local meal',cat:['fitness','nature','food','medical']},
  {id:'q-income',text:'Income: get one legal income stream running (remote/teaching/work-exchange)',cat:['gig','learning']},
  {id:'q-cost',text:'Cut costs: long-term rent deal / shared flat / market shopping / second-hand',cat:['social','community','food']}];
 return [
  {id:'q-survival',text:'生存技能：摸清集市/医院/交通，做一顿本地饭',cat:['fitness','nature','food','medical']},
  {id:'q-income',text:'收入渠道：跑通一个合规收入来源（远程/教学/义工换宿）',cat:['gig','learning']},
  {id:'q-cost',text:'成本优化：长租谈判/合租/集市采购/二手降本',cat:['social','community','food']}];
}
function checklists(p){
 if(!_zh())return {survival:['Compare 3 channels for a short stay','Get a SIM / broadband','Map markets, clinic, transport','Cook for yourself for a week','Learn 20 local phrases','Emergency food & cash'],
 income:['Get remote freelance / online teaching running','Confirm gig / work-exchange terms in writing','Check rules before crafts / street stalls','No illegal work on a tourist status (red line)'],
 cost:['Negotiate off-season on arrival','Long-term / shared rental','Seasonal market produce','Second-hand kitchen gear','Budget AC electricity separately','Keep a 3-month buffer']};
 return {survival:['短住看房三渠道比价','办电话卡/宽带','摸清集市医院交通','自己做饭一周','学20句本地话','灾害余粮现金'],
 income:['远程自由职业/在线教学跑通','合规零工/义工换宿文字确认条件','手艺/摆摊先核规定','旅游身份不打黑工（红线）'],
 cost:['淡季落地议价','长租/合租','集市当季菜','二手厨具日用品','空调电费单独预算','留3个月缓冲金']};
}
function applyChoice(p,spotId,c,day){
 day.money+=c.money;day.mood=clamp(day.mood+c.mood);day.health=clamp(day.health+c.health);day.self=Math.min(95,day.self+c.self);
 if(c.skill){S.skills[c.skill]+=10;}
 const fk=p.nameEn||p.name;S.favor[fk]=(S.favor[fk]||0)+(spotId==='neighbor'||spotId==='market'?1:0);
 if(!S.stamps.includes(fk))S.stamps.push(fk);
 const col=fk+'·'+c.item;if(!S.collection.includes(col))S.collection.push(col);
 S.quests[fk]=S.quests[fk]||[];
 questsFor(p).forEach(q=>{if(q.cat.includes(c.cat)&&!S.quests[fk].includes(q.id))S.quests[fk].push(q.id);});
 if(c.cat&&!S.prefs.likes.includes(c.cat))S.prefs.likes.push(c.cat);
 checkAchievements(p,day);save();
 return favorLevel(p);
}
function clamp(v){return Math.max(0,Math.min(100,v));}
function favorLevel(p){const f=S.favor[p.nameEn||p.name]||0;const A=window.AtlasAgent;
 if(A&&A.T)return A.T(f>=6?'favorDeep':f>=3?'favorNetwork':f>=1?'favorKnown':'favorNew');
 return f>=6?'深度融入':f>=3?'有本地人脉':f>=1?'混个脸熟':'刚落地';}
function checkAchievements(p,day){
 const add=(id)=>{if(!S.achievements.includes(id))S.achievements.push(id);};
 if(S.stamps.length>=1)add('已探索1地');if(S.stamps.length>=5)add('已探索5地');if(S.stamps.length>=10)add('已探索10地');
 if(day.self>=50)add('自给率过半');if(Object.values(S.skills).some(v=>level(v)>=3))add('生存技能进阶');
 if(S.collection.length>=20)add('本地经验积累20项');if(p.costMid<=2000)add('月成本两千内');
}
function weeklyEvent(p){
 const n=(S.dayCount[p.nameEn||p.name]||0)+1;S.dayCount[p.nameEn||p.name]=n;save();
 const fest=deepItems(p,'festival')[0];
 if(!_zh()){const evsEn=[
  {title:'Rent day / hike talk',text:'The landlord collects rent or proposes a hike. Long-term reference: '+(p.rent||'unknown')+'. A contract and off-season lock-in are your moat.',choices:[['Pay per contract, negotiate a long-term deal',0,3],['Forced to move',-150,-6]]},
  {title:'Big market day',text:'Seasonal market produce is cheapest; cooking is the cost ceiling.',choices:[['Stock a week of ingredients, cook at home',-60,6],['Buy only essentials',-25,2]]},
  {title:fest?('Festival: '+fest.name):'Community day',text:fest?((fest.when||'')+' '+(fest.note||'')):'A free community event — a good way in.',choices:[['Join and help out',-10,12],['Rest at home, take gigs',40,2]]},
  {title:'Real risks: illness / scams / disaster',text:'Illness, info-fee scams and outages happen; insurance, buffer cash and supplies first. Medical: '+(p.medical||'unknown'),choices:[['Use insurance / buffer',-80,2],['Unprepared, take the hit',-160,-10]]}];
  return evsEn[(n-1)%evsEn.length];}
 const evs=[
  {title:'房租日/涨租谈判',text:'房东收租或提出涨租。长租参考：'+(p.rent||'未知')+'。合同与淡季锁定是护城河。',choices:[['按合同交租并谈长租优惠',0,3],['被迫换房搬家',-150,-6]]},
  {title:'集市大日',text:'集市当季菜最便宜，自己做饭是降本上限。',choices:[['囤一周食材自己做饭',-60,6],['只买必需品',-25,2]]},
  {title:fest?('节庆：'+fest.name):'社区活动日',text:fest?((fest.when||'')+' '+(fest.note||'')):'社区有免费活动，融入本地的好机会。',choices:[['参加并帮忙',-10,12],['在家休息接活',40,2]]},
  {title:'真实风险：生病/诈骗/灾害',text:'生病、信息费诈骗、灾害停水电都可能发生；保险、缓冲金、余粮现金提前准备。医疗：'+(p.medical||'未知'),choices:[['用保险/缓冲金应对',-80,2],['没准备硬扛',-160,-10]]}];
 return evs[(n-1)%evs.length];
}
function agentPlan(p,day,savings){
 const A=window.AtlasAgent,D=window.AtlasDataI18n,lang=A?A.getLang():'zh-CN';
 const T=(k,v)=>A?A.T(k,v):k;
 const cat=c=>D?D.t('cat_'+c,lang):c;
 const likes=S.prefs.likes.slice(-2).map(cat).join(', ')||T('noneYet');
 const fit=deepItems(p,'fitness')[0],learn=deepItems(p,'learning')[0],soc=deepItems(p,'social')[0]||deepItems(p,'community')[0],gig=deepItems(p,'gig')[0],food=deepItems(p,'food')[0];
 const daily=Math.round(p.costMid/30);
 const place=D?D.displayName(p,lang):p.name;
 const lines=[
  {agent:'🧭 '+T('planner'),text:T('planToday',{place:place,daily:'¥'+daily,likes:likes})},
  {agent:'🗺️ '+T('localGuide'),text:T('planGuide',{fit:fit?fit.name:'—',learn:learn?learn.name:'—',soc:soc?soc.name:'—'})},
  {agent:'🧾 '+T('ledgerMgr'),text:T('planLedger',{net:(day.money>=0?'+':'')+day.money,self:day.self})},
  {agent:'💬 '+T('socialCoach'),text:T('planSocial',{favor:favorLevel(p)})}];
 const plan=[
  {spot:'nature',label:cat('fitness')+': '+(fit?fit.name:'—')},
  {spot:'work',label:cat('learning')+'/'+cat('gig')+': '+(learn?learn.name:(gig?gig.name:'—'))},
  {spot:'neighbor',label:cat('social')+': '+(soc?soc.name:'—')},
  {spot:'market',label:cat('food')+': '+(food?food.name:'—')}];
 return {lines,plan};
}
function askGuide(p,q){
 q=String(q||'');
 if(!_zh()){const ql=q.toLowerCase();
  for(const cat of Object.keys(CAT_NAMES_EN)){if(ql.includes(cat)){const items=deepItems(p,cat);
   if(items.length)return (p.nameEn||p.name)+' — '+CAT_NAMES_EN[cat]+': '+items.map(i=>i.name+' ('+(i.price||'price unknown')+')'+(i.note?' — '+i.note:'')).join('; ');
   return 'No data on that here yet — I will not make it up.';}}
  if(/rent|housing|flat|room/.test(ql))return 'Rent estimate: '+p.rent;
  if(/cost|budget|money|price/.test(ql))return 'Monthly cost estimate: '+p.cost+' (mid ¥'+p.costMid+')';
  if(/visa|stay|residence/.test(ql))return p.visa;
  if(/climate|weather|hot|cold/.test(ql))return p.climate;
  if(/medical|doctor|hospital|sick/.test(ql))return p.medical+'. Specifically: '+deepItems(p,'medical').map(i=>i.name).join(', ');
  if(/internet|wifi|broadband/.test(ql))return p.internet;
  if(/festival|event/.test(ql)){const f=deepItems(p,'festival');return f.length?f.map(i=>i.name+' ('+(i.when||'time unknown')+')').join('; '):'Festival data unknown';}
  if(/food|eat|restaurant/.test(ql))return deepItems(p,'food').map(i=>i.name+' ('+(i.price||'')+')').join('; ')||(p.guide&&p.guide.food);
  if(/gig|work|income|job|earn/.test(ql))return deepItems(p,'gig').map(i=>i.name+' ('+(i.price||'')+')').join('; ')||'Gig data unknown';
  return p.feature+' Ask me about: fitness, learning, social, food, festivals, rent, visa, gigs.';}
 const cats=Object.keys(CAT_NAMES);
 for(const cat of cats){if(q.includes(CAT_NAMES[cat].slice(2))||q.includes(cat)){
   const items=deepItems(p,cat);if(items.length)return p.name+'的'+CAT_NAMES[cat]+'：'+items.map(i=>i.name+'（'+(i.price||'价格未知')+'）'+(i.note?'—'+i.note:'')).join('；');
   return p.name+'这方面资料未知，我不编。';}}
 if(/租|房/.test(q))return '月租估算：'+p.rent;
 if(/成本|花|钱|预算/.test(q))return '月成本估算：'+p.cost+'（中值 ¥'+p.costMid+'）';
 if(/签证|居留/.test(q))return p.visa;
 if(/气候|冷|热|天气/.test(q))return p.climate;
 if(/医|病/.test(q))return p.medical+'。具体：'+deepItems(p,'medical').map(i=>i.name).join('、');
 if(/网/.test(q))return p.internet;
 if(/节|活动|庆/.test(q)){const f=deepItems(p,'festival');return f.length?f.map(i=>i.name+'（'+(i.when||'时间未知')+'）').join('；'):'节庆资料未知';}
 if(/吃|美食|菜/.test(q))return deepItems(p,'food').map(i=>i.name+'（'+(i.price||'')+'）').join('；')||p.guide.food;
 if(/赚|零工|工作|收入/.test(q))return deepItems(p,'gig').map(i=>i.name+'（'+(i.price||'')+'）').join('；')||'零工资料未知';
 return p.feature+' 你可以问我：健身、学习、社交、美食、节庆、房租、签证、零工。';
}
async function llmEvent(p){
 if(!S.llm.key)return null;
 try{
  const r=await fetch(S.llm.endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+S.llm.key},
   body:JSON.stringify({model:S.llm.model,messages:[{role:'user',content:'Create a daily-life mini event in '+(p.nameEn||p.name)+' ('+p.country+') for a low-cost living game, with 2 choices, in language '+_lang()+', under 80 words. Local flavor: '+p.feature}],temperature:0.8})});
  const j=await r.json();return j.choices&&j.choices[0]&&j.choices[0].message.content;
 }catch(e){return (_zh()?'LLM 调用失败，已回退规则引擎：':'LLM call failed, fell back to rules: ')+e.message;}
}
const ACH_EN={'已探索1地':'Explored 1 place','已探索5地':'Explored 5 places','已探索10地':'Explored 10 places','自给率过半':'Over 50% self-sufficient','生存技能进阶':'Survival skill level up','本地经验积累20项':'20 local tips collected','月成本两千内':'Under ¥2,000/month'};
const achName=a=>_zh()?a:(ACH_EN[a]||a);
window.AtlasGame={S,save,SKILL_NAMES,CAT_NAMES,achName,level,choicesFor,questsFor,checklists,applyChoice,favorLevel,weeklyEvent,agentPlan,askGuide,llmEvent,deepItems};
})();
