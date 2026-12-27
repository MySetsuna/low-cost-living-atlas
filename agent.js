// Low-Cost Living Atlas — Agent entry engine (i18n framework, 14 langs).
// Rule engine + fixed local deep data first (saves tokens); optional user LLM key.
// Framework/template text is localized via agent-i18n.js; deep body text is
// Chinese source material and is labelled as such in the UI.
// Live data: Open-Meteo weather + Wikipedia summary (free, no key).
(function (root) {
'use strict';
let LANG = 'zh-CN';
function setLang(l){ LANG = l || 'zh-CN'; }
function getLang(){ return LANG; }
function T(key, vars){
  const I = root.AtlasAgentI18n;
  if (I && I.t) return I.t(key, LANG, vars);
  return ''; // never surface a bare key
}
function catLabel(cat){
  const D = root.AtlasDataI18n;
  if (D && D.t) return D.t('cat_' + cat, LANG);
  return '';
}
function placeName(p){
  const D = root.AtlasDataI18n;
  if (D && D.displayName) return D.displayName(p, LANG);
  return LANG === 'zh-CN' ? p.name : (p.nameEn || p.name);
}
function money(cny){
  const S = root.AtlasSettings;
  if (S && S.fmt) return S.fmt(cny);
  return '¥' + cny;
}
const SYSTEM_PROMPT = ''; // localized via T('sysBody'); kept for compat
function systemPrompt(){ return T('sysBody'); }

const PREF_RULES = [
 {key:'seaside', words:['海边','海岛','海滩','渔村','冲浪','看海','sea','beach','seaside','island','mar','playa','mer','plage','meer','praia','海辺','바닷가','море','بحر','समुद्र','ทะเล','biển','laut'], match:/海|岛|渔|冲浪|沙滩|红海|海岸/},
 {key:'farm', words:['种地','种菜','自给','农耕','养鸡','田园','farm','garden','cultiv','gärtner','jardim','畑','농사','земледел','زراعة','खेती','ทำสวน','làm vườn','berkebun'], match:/农耕|土地|梯田|自给|菜园|田园|牧场|草原/},
 {key:'fitness', words:['健身','运动','瑜伽','跑步','徒步','潜水','fitness','exercise','yoga','sport','ejercicio','フィットネス','운동','спорт','رياضة','व्यायाम','ออกกำลังกาย','thể dục','olahraga'], match:/健身|瑜伽|潜水|徒步|冲浪|滑雪|登山/},
 {key:'social', words:['社交','交朋友','社区','热闹','social','meet people','socializar','rencontres','leute','convívio','交流','사교','общение','تعارف','मिलना','เจอผู้คน','gặp gỡ','bersosialisasi'], match:/社区|夜市|热闹|游民|聚集|互助/},
 {key:'learning', words:['学习','学语言','读书','课程','learn','study','aprender','apprendre','lernen','学び','배움','учёба','تعلّم','सीखना','เรียนรู้','học','belajar'], match:/大学|学习|语言|修行|艺术/},
 {key:'quiet', words:['安静','慢活','躺平','冥想','退休','quiet','slow living','tranquil','calme','ruhig','calmo','静か','조용','тихо','هادئ','शांत','เงียบ','yên tĩnh','tenang'], match:/安静|修行|退休|慢|圣湖|山村|小镇/},
 {key:'mountain', words:['山里','山村','高原','避暑','mountain','montaña','montagne','berge','montanha','山','산','горы','جبال','पहाड़','ภูเขา','núi','pegunungan'], match:/山|高原|梯田|峡谷|避暑|雪/},
 {key:'warm', words:['暖和','避寒','阳光','warm winter','invierno cálido','hiver doux','暖冬','따뜻한 겨울','тёплая зима','شتاء دافئ','गर्म सर्दी','đông ấm'], match:/避寒|恒温|阳光|海岛|热带|温泉/},
 {key:'cheap', words:['便宜','低成本','省钱','穷游','cheap','barato','bon marché','günstig','barato','安い','저렴','дёшево','رخيص','सस्ता','ถูก','rẻ','murah'], match:/极低|低成本|便宜/},
 {key:'remote', words:['远程','自由职业','数字游民','remote','freelance','teletrabajo','télétravail','リモート','원격','удалён','عن بُعد','रिमोट','ทำงานทางไกล','từ xa','jarak jauh'], match:/游民|网络|远程|枢纽|基础设施/},
 {key:'medical', words:['医疗','看病','医院','养老','healthcare','hospital','salud','santé','医療','의료','медицина','صحة','चिकित्सा','การแพทย์','y tế','kesehatan'], match:/医疗|退休|基础设施/},
 {key:'food', words:['好吃','美食','吃货','集市','food','comida','nourriture','essen','グルメ','음식','еда','طعام','खाना','อาหาร','ẩm thực','kuliner'], match:/美食|夜市|集市|咖啡|茶园/}
];
const REGION_RULES = [
 {key:'hainan', words:['海南','hainan','하이난','хайнань','هاينان','हैनान','ไหหลำ','hải nam'], match:/海南/},
 {key:'guangdong', words:['广东','guangdong','광둥','гуандун','قوانغدونغ','ग्वांगडोंग','กวางตุ้ง','quảng đông'], match:/广东/},
 {key:'china', words:['中国','国内','china','chine','中国','중국','китай','الصين','चीन','จีน','trung quốc','tiongkok'], match:/中国|海南|广东|云南|贵州|广西|四川|湖北|江西|湖南/},
 {key:'abroad', words:['国外','出国','海外','abroad','extranjero','étranger','ausland','estrangeiro','海外','해외','за границей','الخارج','विदेश','ต่างประเทศ','nước ngoài','luar negeri'], match:null},
 {key:'sea', words:['东南亚','southeast asia','sudeste asiático','asie du sud-est','südostasien','東南アジア','동남아시아','юго-восточная азия','جنوب شرق آسيا','दक्षिण-पूर्व','เอเชียตะวันออกเฉียงใต้','đông nam á','asia tenggara'], match:/泰国|越南|老挝|柬埔寨|缅甸|马来|印尼|菲律宾/},
 {key:'europe', words:['欧洲','europe','europa','ヨーロッパ','유럽','европа','أوروبا','यूरोप','ยุโรป','châu âu','eropa'], match:/葡萄牙|西班牙|保加利亚|阿尔巴尼亚|北马其顿|格鲁吉亚|土耳其|塞浦路斯/},
 {key:'americas', words:['美洲','南美','拉美','americas','américa','amériques','amerika','南北アメリカ','아메리카','америка','الأمريكتان','अमेरिका','อเมริกา','châu mỹ'], match:/墨西哥|秘鲁|哥伦比亚|厄瓜多尔|玻利维亚|巴拉圭|危地马拉|尼加拉瓜/},
 {key:'africa', words:['非洲','africa','áfrica','afrique','afrika','アフリカ','아프리카','африка','أفريقيا','अफ़्रीका','แอฟริกา','châu phi'], match:/摩洛哥|埃及|肯尼亚|坦桑尼亚|马拉维|乌干达/}
];

function parseIntent(text, places) {
  const t = String(text || ''), low = t.toLowerCase();
  const intent = {raw:t, place:null, budget:null, duration:'day', prefs:[], regions:[]};
  if (/一个月|1个月|30天|一月|定居|month|mes|mois|monat|mês|か月|개월|месяц|شهر|महीना|เดือน|tháng|sebulan|sebula/.test(low)) intent.duration = 'month';
  else if (/一周|7天|七天|一个星期|week|semana|semaine|woche|週間|일주일|неделю|أسبوع|हफ़्ता|สัปดาห์|tuần|seminggu/.test(low)) intent.duration = 'week';
  const bm = t.match(/(\d{3,5})/);
  if (bm && /预算|每月|元|块|以内|budget|presupuesto|orçamento|予算|예산|бюджет|ميزانية|बजट|งบ|ngân sách|anggaran|2000|2500/.test(low)) intent.budget = +bm[1];
  const sorted = (places||[]).slice().sort((a,b)=>(b.name||'').length-(a.name||'').length);
  for (const p of sorted) {
    const core=(p.name||'').replace(/[（(].*$/,'').replace(/^(中国|印度|泰国|越南|老挝|柬埔寨|尼泊尔|斯里兰卡|格鲁吉亚|摩洛哥|埃及|墨西哥|秘鲁|哥伦比亚|厄瓜多尔|玻利维亚|巴拉圭|危地马拉|尼加拉瓜|肯尼亚|坦桑尼亚|乌干达|马拉维|乌兹别克斯坦|哈萨克斯坦|塔吉克斯坦|吉尔吉斯斯坦|阿尔巴尼亚|北马其顿|斐济|海南|广东)/,'');
    if ((core && core.length>=2 && t.includes(core)) || (p.nameEn && low.includes(String(p.nameEn).toLowerCase()))) { intent.place = p; break; }
  }
  PREF_RULES.forEach(r => { if (r.words.some(w=>low.includes(w.toLowerCase()))) intent.prefs.push(r.key); });
  REGION_RULES.forEach(r => { if (r.words.some(w=>low.includes(w.toLowerCase()))) intent.regions.push(r.key); });
  return intent;
}
function placeHay(p){return [p.name,p.nameEn,p.tag,(p.subTags||[]).join(' ')].join(' ').replace(/无海|不靠海|非海边/g,'');}
function isChina(p){return /中国|海南|广东|云南|贵州|广西|四川|湖北|江西|湖南/.test(p.country||'');}
function scorePlace(p, intent) {
  let s = 0; const reasons = [];
  if (intent.budget) {
    if (p.costMid <= intent.budget) { s += 40; reasons.push(T('reasonBudgetIn',{cost:money(p.costMid),budget:money(intent.budget)})); }
    else if (p.costMid <= intent.budget*1.2) { s += 12; reasons.push(T('reasonBudgetOver',{cost:money(p.costMid)})); }
    else s -= 30;
  } else { s += Math.max(0, 30 - (p.costMid-1500)/80); }
  intent.prefs.forEach(k => {
    const r = PREF_RULES.find(x=>x.key===k);
    if (r && r.match.test(placeHay(p))) { s += 45; reasons.push(T('reasonPref',{pref:T('pref_'+k)})); }
    else if (r) { s -= 18; if (p.deep) {
      const cat = {fitness:'fitness',social:'social',learning:'learning',food:'food',remote:'gig'}[k];
      if (cat && (p.deep[cat]||[]).length) { s += 8; reasons.push(T('reasonHas',{cat:catLabel(cat)})); } } }
  });
  intent.regions.forEach(key => {
    const r = REGION_RULES.find(x=>x.key===key);
    if (key==='abroad') { if (!isChina(p)) s += 25; else s -= 40; }
    else if (r && r.match && r.match.test(p.country||'')) { s += 25; reasons.push(T('reasonRegion',{region:T('region_'+key)})); }
    else if (r) s -= 15;
  });
  if (p.deep) s += Math.min(10, Object.keys(p.deep).length);
  return {score:s, reasons};
}
function recommend(intent, places, savings, n) {
  n = n || 3;
  if (intent.place) return [{place:intent.place, score:999, reasons:[T('reasonSpecified')],
    freedomMonths: Math.floor((savings||50000)/(intent.place.costMid||3000)), income:incomeAssessment(intent.place), survival:survivalDifficulty(intent.place)}];
  return (places||[]).map(p => {
      const r = scorePlace(p, intent);
      const inc=incomeAssessment(p),sur=survivalDifficulty(p);
      return {place:p, score:r.score, reasons:r.reasons.slice(0,3).concat([T('incomeFeas')+': '+inc.level, T('survivalDiff')+': '+sur.label+(sur.notes.length?' ('+sur.notes.join(', ')+')':'')]),
        freedomMonths: Math.floor((savings||50000)/(p.costMid||3000)), income:inc, survival:sur};
    }).sort((a,b)=>b.score-a.score || a.place.costMid-b.place.costMid).slice(0,n);
}
function incomeAssessment(p){
  const gig=(p.deep&&p.deep.gig)||[];
  const china=isChina(p);
  const net=/好|快|光纤|5G|宽带/.test(p.internet||'');
  let level,detail;
  if(china){level=T('incChina');detail=T('incChinaDetail');}
  else if(gig.length&&net){level=T('incRemote');detail=T('incRemoteDetail');}
  else if(gig.length){level=T('incLimited');detail=T('incLimitedDetail');}
  else{level=T('incUnknown');detail=T('incUnknownDetail');}
  return {level:level,detail:detail,redline:china?T('redChina'):T('redAbroad')};
}
function survivalDifficulty(p){
  let score=0;const notes=[];
  if(p.costMid<=2200){score+=2;notes.push(T('noteLowCost'));}else if(p.costMid>3000){score-=1;notes.push(T('noteCostEdge'));}
  if(/有限|弱|去.*(市|省会|海口|Ajmer)|limited|weak|go to/i.test(p.medical||'')){score-=2;notes.push(T('noteMedWeak'));}else if(p.medical){score+=1;notes.push(T('noteMedOk'));}
  if(/未知|估算|无coworking|有限|unknown|estimate|no coworking|limited/i.test(p.internet||'')){score-=1;notes.push(T('noteNet'));}else score+=1;
  if(!isChina(p)){score-=1;notes.push(T('noteVisa'));}
  const label=score>=3?T('surEasy'):score>=1?T('surMid'):T('surHard');
  return {label:label,score:score,notes:notes};
}
function deepItem(p, cat, idx) {
  const items = (p.deep && p.deep[cat]) || [];
  return items.length ? items[(idx||0) % items.length] : null;
}
const PHOTO_BY_CAT = {food:3,fitness:2,learning:1,social:1,entertainment:0,nature:2,gig:1,community:1,festival:0,medical:1,survival:0,cost:3,farm:2,risk:0};
const POI_CAT={fitness:['fitness','park','beach'],learning:['library'],social:['park','temple','food'],gig:['shop','market'],community:['temple','park'],food:['food','market'],entertainment:['sight','beach','park'],nature:['park','beach'],festival:['sight','temple'],medical:['medical']};
function poiFor(pois,cat,idx){if(!pois||!pois.length)return null;
 const cats=POI_CAT[cat]||[];const hits=pois.filter(x=>cats.includes(x.cat)&&!x.fallback);
 return hits.length?hits[(idx||0)%hits.length]:null;}
function sceneFor(p, phaseLabel, cat, idx, live, pois) {
  const poi=poiFor(pois,cat,idx);
  const it = deepItem(p, cat, idx);
  const weatherLine = live && live.weather ? T('weatherLive',{time:live.fetchedAt,weather:live.weather})+' ' : '';
  const poiLine = poi ? T('simPoi',{name:poi.name,cat:T('poi_'+poi.cat),d:(root.AtlasTreasure?root.AtlasTreasure.fmtDist(poi.dist):poi.dist+' m')})+' ' : '';
  const base = weatherLine + poiLine + (it
    ? T('sceneItem',{place:placeName(p),item:it.name,price:(it.price||it.when||T('priceUnknown'))}) + (it.detail?' '+it.detail:'')
    : T('sceneNoData',{place:placeName(p),cat:catLabel(cat)}));
  const choices = (poi ? [{label:T('choicePoi',{name:poi.name}),sub:T('poi_'+poi.cat),cat:cat,item:poi.name,money:-10,mood:9,health:cat==='fitness'?7:3,self:3}] : []).concat(it ? [
    {label:T('choiceGo',{item:it.name}), sub:(it.price||T('priceUnknown')), cat:cat, item:it.name, money:parseMoney(it.price), mood:8, health:cat==='fitness'?7:2, self:cat==='community'?4:2},
    {label:T('choiceDIY'), sub:T('choiceDIYSub'), cat:cat, item:'DIY·'+catLabel(cat), money:-5, mood:5, health:3, self:8},
    {label:T('choiceRest'), sub:T('choiceRestSub'), cat:'entertainment', item:T('choiceRest'), money:0, mood:6, health:4, self:0}
  ] : [
    {label:T('choiceExplore'), sub:money(10), cat:'entertainment', item:T('choiceExplore'), money:-10, mood:6, health:3, self:0},
    {label:T('choiceCook'), sub:T('selfPlus'), cat:'food', item:T('choiceCook'), money:-8, mood:5, health:3, self:8}
  ]);
  return {title:phaseLabel+' · '+catLabel(cat), cat:cat, text:base, choices:choices, wikiTitle:p.wikiTitle||'', photoIdx:PHOTO_BY_CAT[cat]||0};
}
function parseMoney(s){
  if(!s) return -15;
  if(/免费|free/i.test(s)) return 0;
  const m=String(s).replace(/,/g,'').match(/(\d+(?:\.\d+)?)/);
  if(!m) return -15;
  let v=+m[1]; if(v>500) v=Math.round(v/30);
  return -Math.min(120, Math.max(0, Math.round(v)));
}
function mkScene(p,title,text,choices,cat){return {title:title,cat:cat||'survival',text:text,choices:choices,wikiTitle:p.wikiTitle||'',photoIdx:PHOTO_BY_CAT[cat]||0};}
function ch(label,sub,moneyV,mood,health,self,cat,item){return {label:label,sub:sub,money:moneyV,mood:mood,health:health,self:self,cat:cat,item:item||label};}
function landingScenes(p,live){
  const inc=incomeAssessment(p);
  const weather=live&&live.weather?T('weatherLive',{time:live.fetchedAt,weather:live.weather})+' ':'';
  return [
   mkScene(p,T('L1t'),weather+T('L1x',{place:placeName(p),rent:p.rent||''}),
    [ch(T('L1a'),T('L1as'),-120,4,2,0,'survival'),ch(T('L1b'),T('L1bs'),-60,-6,0,0,'survival'),ch(T('L1c'),T('L1cs'),0,6,2,4,'gig')],'survival'),
   mkScene(p,T('L2t'),T('L2x'),
    [ch(T('L2a'),T('L2as'),-50,5,3,4,'survival'),ch(T('L2b'),T('L2bs'),-20,-2,0,0,'survival'),ch(T('L2c'),T('L2cs'),-80,5,2,8,'cost')],'survival'),
   mkScene(p,T('L3t'),T('L3x'),
    [ch(T('L3a'),T('L3as'),30,7,2,6,'cost'),ch(T('L3b'),T('L3bs'),50,6,2,4,'cost'),ch(T('L3c'),T('L3cs'),-40,2,2,0,'cost')],'cost'),
   mkScene(p,T('L4t'),T('L4x',{level:inc.level,detail:inc.detail,redline:inc.redline}),
    [ch(T('L4a'),T('L4as'),80,6,2,2,'gig'),ch(T('L4b'),T('L4bs'),40,6,3,4,'gig'),ch(T('L4c'),''+T('L4cs'),-100,-10,-4,0,'gig')],'gig'),
   mkScene(p,T('L5t'),T('L5x'),
    [ch(T('L5a'),T('L5as'),60,7,6,12,'food'),ch(T('L5b'),T('L5bs'),-90,5,2,0,'food'),ch(T('L5c'),T('L5cs'),-40,8,5,15,'farm')],'food')
  ];
}
function dailyScenes(p,dayLabel,idx,live,pois){
  const cats=['fitness','learning','social','gig','community'];
  const cat=cats[idx%cats.length];
  const base=sceneFor(p,dayLabel,cat,idx,live,pois);
  base.choices.push(ch(T('remoteGig'),T('remoteGigSub'),90,2,-2,0,'gig'));
  return base;
}
function riskScene(p,idx){
  const R=[[1,-150],[2,-15],[3,-200],[4,70],[5,-150],[6,-110]];
  const moneyA=[20,-120,-100,-60,0,-50], moodA=[4,-4,2,0,6,2], healthA=[2,8,2,2,2,4], selfA=[4,0,0,6,4,6];
  const moodB=[-6,-8,-4,2,-10,-8], healthB=[-3,-10,2,-3,0,-4];
  const n=(idx%6)+1;
  return mkScene(p,T('riskTitle',{name:T('R'+n+'t')}),T('R'+n+'x'),
    [ch(T('R'+n+'a'),T('R'+n+'as'),moneyA[n-1],moodA[n-1],healthA[n-1],selfA[n-1],'risk'),
     ch(T('R'+n+'b'),T('R'+n+'bs'),R[n-1][1],moodB[n-1],healthB[n-1],0,'risk')],'risk');
}
function buildSimulation(p, duration, live, pois) {
  const scenes = landingScenes(p,live);
  if (duration === 'week') {
    scenes.push(dailyScenes(p,T('dayLabel',{n:6}),5,live,pois));
    scenes.push(riskScene(p,0));
  } else if (duration === 'month') {
    for(let w=2;w<=4;w++){
      scenes.push(dailyScenes(p,T('weekDaily',{n:w}),w,live,pois));
      scenes.push(dailyScenes(p,T('weekIncome',{n:w}),w+2,live,pois));
      scenes.push(riskScene(p,w));
    }
    scenes.push(mkScene(p,T('MEt'),T('MEx'),
      [ch(T('MEa'),T('MEas'),30,6,3,8,'cost'),ch(T('MEb'),T('MEbs'),-30,-2,0,0,'cost')],'cost'));
  } else {
    scenes.splice(2,3);
    scenes.push(dailyScenes(p,T('dayLabel',{n:1}),1,live,pois));
  }
  return {place:p, duration:duration||'day', scenes:scenes, idx:0,
    state:{money:0,mood:60,health:70,self:20,log:[]}, live:live||null};
}
function applySimChoice(sim, choice) {
  const st = sim.state;
  st.money += choice.money||0;
  st.mood = Math.max(0,Math.min(100,st.mood+(choice.mood||0)));
  st.health = Math.max(0,Math.min(100,st.health+(choice.health||0)));
  st.self = Math.min(95, st.self+(choice.self||0));
  st.log.push(sim.scenes[sim.idx].title+': '+choice.label+' ('+((choice.money||0)>=0?'+':'')+money(choice.money||0)+')');
  if (root.AtlasGame && root.AtlasGame.applyChoice) {
    try { root.AtlasGame.applyChoice(sim.place,'neighbor',
      {label:choice.label,money:0,mood:0,health:0,self:0,skill:null,cat:choice.cat,item:choice.item},
      {money:0,mood:st.mood,health:st.health,self:st.self,log:[]}); } catch(e){}
  }
  sim.idx++;
  return sim;
}
function simSummary(sim, savings) {
  const p = sim.place, st = sim.state;
  const days = sim.duration==='month'?30:sim.duration==='week'?7:1;
  const rentShare = Math.round(p.costMid/30*0.4*days);
  const net = st.money - rentShare;
  const freedom = Math.floor((savings||50000)/(p.costMid||3000));
  const inc=incomeAssessment(p), sur=survivalDifficulty(p);
  const dur=T(sim.duration==='month'?'durMonth':sim.duration==='week'?'durWeek':'durDay');
  const report={
    runway:T('runway',{savings:money(savings||50000),cost:money(p.costMid),months:freedom}),
    income:T('incomePlan',{level:inc.level,detail:inc.detail}),
    costCut:[T('cc1'),T('cc2'),T('cc3'),T('cc4')],
    skillGaps:[T('sk1'),T('sk2'),T('sk3'),T('sk4')],
    risks:[T('riskT')+': '+inc.redline, T('survivalDiff')+': '+sur.label+' ('+sur.notes.join(', ')+')'],
    next:[T('nx1'),T('nx2'),T('nx3'),T('nx4'),T('nx5')]};
  const prep=report.costCut.concat(report.next);
  const text=T('repHead',{place:placeName(p),dur:dur,net:(net>=0?'+':'')+money(net),rent:money(rentShare),self:st.self,mood:st.mood,health:st.health})
    +' '+report.runway+'. '+report.income+'. '
    +T('costCutT')+': '+report.costCut.join('; ')+'. '
    +T('skillT')+': '+report.skillGaps.join('; ')+'. '
    +report.risks.join('; ')+'. '+T('nextT')+': '+report.next.join('; ')+'.';
  return {place:placeName(p), duration:sim.duration, days:days, net:net, rentShare:rentShare,
    mood:st.mood, health:st.health, self:st.self, freedomMonths:freedom,
    costMid:p.costMid, log:st.log, prep:prep, report:report, income:inc, survival:sur, text:text};
}
function askAgent(p, q, live) {
  q = String(q||''); const low=q.toLowerCase();
  if (/照片|图片|photo|picture|foto|写真|사진|фото|صور|फ़ोटो|รูป|ảnh|gambar/.test(low)) {
    const photos=(root.AtlasPhotos&&root.AtlasPhotos[p.nameEn||p.name])||[];
    return T('askPhotos',{n:photos.length});
  }
  if (/来源|攻略|社媒|新闻|source|guide|fuente|quelle|出典|출처|источник|مصدر|स्रोत|แหล่ง|nguồn|sumber/.test(low)) return T('askSources');
  if (/天气|下雨|温度|weather|clima|météo|wetter|天気|날씨|погода|طقس|मौसम|อากาศ|thời tiết|cuaca/.test(low) && live && live.weather)
    return T('askWeather',{weather:live.weather,climate:p.climate||''});
  if (LANG==='zh-CN' && root.AtlasGame && root.AtlasGame.askGuide) {
    const a = root.AtlasGame.askGuide(p,q);
    if (a) return a;
  }
  const catMap={fitness:/健身|运动|瑜伽|fitness|exercise|yoga|sport|運動|운동|спорт|رياضة|व्यायाम|ออกกำลังกาย|thể dục|olahraga/,
    learning:/学习|语言|读书|learn|study|aprender|学び|배움|учёба|تعلّم|सीखना|เรียนรู้|học|belajar/,
    social:/社交|朋友|社区|social|meet|社交|사교|общение|تعارف|मिलना|สังคม|xã hội|sosial/,
    food:/吃|美食|集市|food|comida|グルメ|음식|еда|طعام|खाना|อาหาร|ẩm thực|kuliner/,
    entertainment:/娱乐|玩|夜市|entertainment|ocio|エンタメ|즐길|развлеч|ترفيه|मनोरंजन|บันเทิง|giải trí|hiburan/,
    nature:/自然|山|海|湖|徒步|nature|自然|자연|природа|طبيعة|प्रकृति|ธรรมชาติ|thiên nhiên|alam/,
    festival:/节庆|节日|festival|fiesta|祭り|축제|фестивал|مهرجان|त्योहार|เทศกาล|lễ hội/,
    gig:/零工|工作|赚钱|收入|gig|work|income|trabajo|仕事|일거리|подработка|عمل|काम|งาน|việc|kerja/,
    community:/社区|互助|community|comunidad|コミュニティ|커뮤니티|сообщество|مجتمع|समुदाय|ชุมชน|cộng đồng|komunitas/,
    medical:/healthcare|医疗|医院|看病|medical|hospital|salud|医療|의료|медицина|صحة|चिकित्सा|การแพทย์|y tế|kesehatan/};
  for (const cat in catMap) if (catMap[cat].test(low)) {
    const items=(p.deep&&p.deep[cat])||[];
    if (items.length) return T('askCat',{place:placeName(p),cat:catLabel(cat)})
      + items.map(i=>i.name+' ('+(i.price||i.when||T('priceUnknown'))+')').join('; ')
;
    return T('askUnknown');
  }
  if (/租|房|rent|alquiler|loyer|miete|家賃|월세|аренда|إيجار|किराया|เช่า|thuê|sewa/.test(low)) return T('askRent',{rent:p.rent||''});
  if (/成本|花|钱|预算|cost|budget|coste|coût|kosten|コスト|비용|стоимость|تكلفة|लागत|ค่าใช้จ่าย|chi phí|biaya/.test(low)) return T('askCost',{cost:money(p.costMid)});
  if (/签证|居留|visa|visado|ビザ|비자|виза|تأشيرة|वीज़ा|วีซ่า|thị thực/.test(low)) return T('askVisa',{visa:p.visa||''});
  return T('askFallback');
}
async function fetchLive(p) {
  const out = {weather:null, wiki:null, fetchedAt:new Date().toLocaleString(LANG), sources:[]};
  try {
    const u = 'https://api.open-meteo.com/v1/forecast?latitude='+p.lat+'&longitude='+p.lng+
      '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto';
    const r = await fetch(u); const j = await r.json();
    if (j && j.current) {
      out.weather = T('weatherNow',{t:j.current.temperature_2m,h:j.current.relative_humidity_2m,w:j.current.wind_speed_10m});
      out.sources.push('Open-Meteo '+u);
    }
  } catch(e) { out.weatherError = String(e && e.message || e); }
  try {
    if (p.wikiTitle) {
      const u = 'https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(p.wikiTitle);
      const r = await fetch(u); const j = await r.json();
      if (j && j.extract) { out.wiki = j.extract.slice(0,220); out.sources.push('Wikipedia '+u); }
    }
  } catch(e) { out.wikiError = String(e && e.message || e); }
  return out;
}
async function llmNarrate(p, scene) {
  // User-configured provider/protocol via AtlasLLM (llm.js); null = local template.
  if (!root.AtlasLLM || !root.AtlasLLM.hasKey()) return null;
  const r = await root.AtlasLLM.chat([
    {role:'system',content:systemPrompt()},
    {role:'user',content:placeName(p)+' ('+p.country+'). '+scene.title+'. '+scene.text+' Rewrite in <=80 words in language '+LANG+', do not invent prices or places.'}],
    {temperature:0.7,maxTokens:300});
  return r.ok ? r.text : null;
}
// Model decision directive: when an LLM is connected the model decides
// whether/what/how to render; the frontend only executes this structure.
// Returns a normalized directive, or null when the reply is not usable
// JSON (caller then shows the plain text only — never the keyword template).
const DIRECTIVE_MODES = ['chat','answer','clarify','recommend','simulate'];
const DIRECTIVE_MEDIA = ['photos','map','video'];
// Tolerant JSON recovery for model output: code fences, prose before/after,
// literal control chars inside strings, trailing commas, and truncated
// output (token cap cut the JSON mid-reply) must never surface as bare JSON.
function scanJsonString(txt, i) {
  // txt[i] === '"'; returns {value, end} or null. Tolerates truncation:
  // an unterminated string yields what was written so far.
  let out = '', j = i + 1;
  while (j < txt.length) {
    const c = txt[j];
    if (c === '"') return {value: out, end: j + 1, closed: true};
    if (c === '\\') {
      const n = txt[j + 1];
      if (n === undefined) break;
      if (n === 'n') { out += '\n'; j += 2; }
      else if (n === 't') { out += '\t'; j += 2; }
      else if (n === 'r') { j += 2; }
      else if (n === 'b' || n === 'f') { j += 2; }
      else if (n === 'u') {
        const hex = txt.slice(j + 2, j + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) { out += String.fromCharCode(parseInt(hex, 16)); j += 6; }
        else break; // truncated \u escape: stop, keep what we have
      }
      else { out += n; j += 2; }
    } else { out += c; j++; }
  }
  return out ? {value: out, end: j, closed: false} : null;
}
function extractJsonField(txt, field) {
  const re = new RegExp('"' + field + '"\\s*:\\s*"');
  const m = re.exec(txt);
  if (!m) return null;
  const r = scanJsonString(txt, m.index + m[0].length - 1);
  return r ? r.value : null;
}
function repairJson(txt) {
  // Escape literal control chars inside strings; drop trailing commas.
  let out = '', inStr = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (inStr) {
      if (c === '\\') { out += c + (txt[i + 1] || ''); i++; continue; }
      if (c === '"') { inStr = false; out += c; continue; }
      if (c === '\n') { out += '\\n'; continue; }
      if (c === '\r') continue;
      if (c === '\t') { out += '\\t'; continue; }
      out += c;
    } else {
      if (c === '"') inStr = true;
      out += c;
    }
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}
function tryParseJsonObject(txt) {
  const a = txt.indexOf('{');
  if (a < 0) return null;
  // Try progressively: whole tail, balanced prefixes ending at each '}',
  // then repaired variants of each.
  const candidates = [txt.slice(a)];
  let depth = 0, inStr = false;
  for (let i = a; i < txt.length; i++) {
    const c = txt[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) candidates.push(txt.slice(a, i + 1)); }
  }
  for (const cand of candidates) {
    for (const variant of [cand, repairJson(cand)]) {
      try { const j = JSON.parse(variant); if (j && typeof j === 'object') return j; } catch (e) {}
    }
  }
  return null;
}
function cleanReplyText(t) {
  return String(t || '')
    .replace(/�/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .trim();
}
// If raw model output is (or contains) a directive-like JSON object, return
// just its reply text; otherwise null. Callers must never show raw JSON.
function extractReplyText(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const txt = raw.replace(/```(?:json)?/gi, '').trim();
  if (!txt.includes('"reply"')) return null;
  const j = tryParseJsonObject(txt);
  if (j && typeof j.reply === 'string' && j.reply.trim()) return cleanReplyText(j.reply);
  const field = extractJsonField(txt, 'reply');
  return field && field.trim() ? cleanReplyText(field) : null;
}
function parseDirective(raw, validSlugs) {
  if (!raw || typeof raw !== 'string') return null;
  const txt = raw.replace(/```(?:json)?/gi, '').trim();
  let j = tryParseJsonObject(txt);
  if (!j || typeof j.reply !== 'string' || !j.reply.trim()) {
    // Truncated / malformed JSON: recover mode + reply by field scan so a
    // long answer cut off by the token cap still renders as the answer.
    const reply = extractJsonField(txt, 'reply');
    if (!reply || !reply.trim()) return null;
    const modeM = /"mode"\s*:\s*"([a-z]+)"/.exec(txt);
    const slugs = [];
    const slugRe = /"slug"\s*:\s*"([a-z0-9-]+)"/g; let sm;
    while ((sm = slugRe.exec(txt)) && slugs.length < 4) slugs.push({slug: sm[1], media: [], reason: ''});
    j = {mode: modeM ? modeM[1] : 'answer', reply: reply, places: slugs,
      options: [], followups: [], sources: /"sources"\s*:\s*true/.test(txt),
      duration: (/"duration"\s*:\s*"(day|week|month)"/.exec(txt) || [])[1] || 'day'};
  }
  // A reply that is itself a stringified directive: unwrap one level.
  if (typeof j.reply === 'string' && j.reply.includes('"reply"')) {
    const inner = extractReplyText(j.reply);
    if (inner) j.reply = inner;
  }
  const valid = new Set(validSlugs || []);
  const mode = DIRECTIVE_MODES.includes(j.mode) ? j.mode : 'answer';
  const places = (Array.isArray(j.places) ? j.places : [])
    .filter(x => x && typeof x.slug === 'string' && valid.has(x.slug))
    .slice(0, 4)
    .map(x => ({slug: x.slug,
      media: (Array.isArray(x.media) ? x.media : []).filter(m => DIRECTIVE_MEDIA.includes(m)),
      reason: String(x.reason || '').slice(0, 160)}));
  const options = (Array.isArray(j.options) ? j.options : [])
    .filter(x => x && typeof x.label === 'string' && x.label.trim())
    .slice(0, 4)
    .map(x => ({label: String(x.label).slice(0, 60), sub: String(x.sub || '').slice(0, 60),
      value: String(x.value || x.label).slice(0, 200)}));
  const followups = (Array.isArray(j.followups) ? j.followups : [])
    .filter(x => typeof x === 'string' && x.trim()).slice(0, 3).map(x => x.slice(0, 80));
  return {mode: mode, reply: cleanReplyText(j.reply),
    // Guardrails: cards/media only when the model chose recommend/simulate,
    // option buttons only when it chose clarify.
    places: (mode === 'recommend' || mode === 'simulate') ? places : [],
    options: mode === 'clarify' ? options : [],
    optionsQuestion: String(j.optionsQuestion || '').slice(0, 120),
    followups: followups,
    sources: j.sources === true && (mode === 'recommend' || mode === 'answer'),
    duration: ['day','week','month'].includes(j.duration) ? j.duration : 'day'};
}
const api = {SYSTEM_PROMPT,systemPrompt,setLang,getLang,T,PREF_RULES,parseIntent,recommend,scorePlace,incomeAssessment,survivalDifficulty,buildSimulation,
  applySimChoice,simSummary,askAgent,fetchLive,llmNarrate,sceneFor,placeName,parseDirective,extractReplyText};
root.AtlasAgent = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
