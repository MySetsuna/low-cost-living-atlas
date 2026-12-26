// Low-Cost Living Atlas — immersive living mode
// Every place: you live there. Walk a character around a local 2.5D map,
// talk to NPCs, act at spots, costs go into the ledger. Pure static, no API.
(function (global) {
  'use strict';

  // ---------- seeded rng ----------
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- biome classification from tags ----------
  const BIOMES = {
    seaside:  { img: 'assets/seaside.webp',  ground: '#e8d9a8', ground2: '#dfc98f', water: '#3d9db8', accent: '#2e7d9b', label: '海边' },
    terrace:  { img: 'assets/terrace.webp',  ground: '#8fbf6f', ground2: '#7cae5c', water: '#7fc4c9', accent: '#4e7d3a', label: '山地梯田' },
    oasis:    { img: 'assets/oasis.webp',    ground: '#ecd29a', ground2: '#e2c07e', water: '#4fb3a9', accent: '#b07d2b', label: '沙漠绿洲' },
    snow:     { img: 'assets/terrace.webp',  ground: '#eef3f2', ground2: '#dde8e6', water: '#a8cdd8', accent: '#5b7d8c', label: '雪山' },
    jungle:   { img: 'assets/town.webp',     ground: '#5da463', ground2: '#4c8f52', water: '#5aa9a0', accent: '#2f6b3c', label: '雨林' },
    grass:    { img: 'assets/town.webp',     ground: '#a9c96e', ground2: '#97b95c', water: '#7fc4c9', accent: '#6b8c3a', label: '草原' },
    lake:     { img: 'assets/terrace.webp',  ground: '#93c47d', ground2: '#7fb06a', water: '#4f9db8', accent: '#3a6b7d', label: '湖边' },
    oldtown:  { img: 'assets/town.webp',     ground: '#d9c39a', ground2: '#cbb184', water: '#7fc4c9', accent: '#9b6b3a', label: '古镇' },
    town:     { img: 'assets/town.webp',     ground: '#9cc47a', ground2: '#88b068', water: '#7fc4c9', accent: '#4e7d3a', label: '小镇' }
  };
  function biomeOf(p) {
    const s = (p.tag || '') + ' ' + (p.subTags || []).join(' ') + ' ' + (p.name || '');
    if (/沙漠|绿洲/.test(s)) return 'oasis';
    if (/滑雪|雪/.test(s)) return 'snow';
    if (/雨林|热带|夜市/.test(s)) return 'jungle';
    if (/海|岛|渔|冲浪|避寒阳光/.test(s)) return 'seaside';
    if (/梯田|山村|高原|峡谷|火山|山城|避暑/.test(s)) return 'terrace';
    if (/湖/.test(s)) return 'lake';
    if (/草原|牧场/.test(s)) return 'grass';
    if (/古镇|古城|历史|老街|艺术家|大学城/.test(s)) return 'oldtown';
    return 'town';
  }

  // ---------- NPC generation (seeded by place) ----------
  const NPC_NAMES = ['阿婆', '老陈', '玛丽亚', '阿明', '苏珊', '卡洛斯', '小玉', '伊万', '法蒂玛', '阿强', '露西', '穆罕默德', '阿珍', '迭戈', '娜塔莎', '阿海', '梅姨', '胡安', '阿丽', '彼得'];
  const NPC_TRAITS = {
    neighbor: ['热心肠，总多做一碗饭', '话不多，但修什么都行', '消息灵通，镇上事都知道', '爱种花，院子是全镇最美的', '养了三只猫，见人就笑'],
    vendor: ['记性好，老客自动抹零', '嗓门大，菜最新鲜', '会留当季最好的给你', '爱聊天，买菜送故事', '价格公道，从不缺斤少两'],
    landlord: ['住在隔壁，水电坏了随叫随到', '话少事少，租金从不乱涨', '爱喝茶，偶尔送自家水果', '规矩多但人实在', '把院子借给你种菜']
  };
  function npcsOf(p) {
    const r = rng(hashStr(p.name));
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const used = new Set();
    const name = () => { let n; do { n = pick(NPC_NAMES); } while (used.has(n)); used.add(n); return n; };
    return {
      neighbor: { name: name(), role: '邻居', trait: pick(NPC_TRAITS.neighbor) },
      vendor:   { name: name(), role: '集市摊主', trait: pick(NPC_TRAITS.vendor) },
      landlord: { name: name(), role: '房东', trait: pick(NPC_TRAITS.landlord) }
    };
  }

  // ---------- spots on the local map (logical 960x600) ----------
  const SPOTS = [
    { id: 'home',     label: '我的住所', icon: '🏠', x: 210, y: 400 },
    { id: 'garden',   label: '菜地',     icon: '🥬', x: 120, y: 300 },
    { id: 'market',   label: '集市',     icon: '🧺', x: 500, y: 330 },
    { id: 'neighbor', label: '邻居家',   icon: '👋', x: 330, y: 470 },
    { id: 'work',     label: '工作点',   icon: '💻', x: 660, y: 430 },
    { id: 'clinic',   label: '诊所',     icon: '🩺', x: 760, y: 300 },
    { id: 'sight',    label: '自然景点', icon: '🌄', x: 820, y: 150 }
  ];
  const PHASES = [
    { name: '清晨', sky: 'rgba(255,183,120,0.16)', sun: [90, 70] },
    { name: '上午', sky: 'rgba(255,240,180,0.05)', sun: [300, 45] },
    { name: '午后', sky: 'rgba(255,220,150,0.10)', sun: [620, 50] },
    { name: '傍晚', sky: 'rgba(255,140,90,0.22)',  sun: [860, 90] },
    { name: '夜里', sky: 'rgba(16,24,64,0.45)',    sun: [840, 60] }
  ];

  // ---------- interaction choices per spot ----------
  function choicesOf(p, spotId, npcs) {
    const day = Math.max(20, Math.round((p.costMid || 3000) / 30));
    const g = p.guide || {};
    const C = {
      home: { npc: npcs.landlord, lines: [
          '「住得还习惯吗？院子里的地你随便种，水电有问题喊我。」',
          '「' + (p.rent || '').split('（')[0] + '，这价在这一带算实在的。」'],
        choices: [
          { t: '自己做饭，院子里的菜下锅', s: '几乎零成本', money: -Math.round(day * 0.08), mood: 8, health: 5, self: 10 },
          { t: '修整住所，补漏刷墙', s: '住得舒服才住得久', money: -Math.round(day * 0.5), mood: 6, health: 3, self: 4 },
          { t: '早点休息，养精蓄锐', s: '低欲望也是生活', money: 0, mood: 5, health: 7, self: 0 }] },
      garden: { npc: npcs.neighbor, lines: [
          '「这块地阳光好，种点本地菜，省钱又好吃。」',
          '「我家多育了苗，分你一些，记得浇水。」'],
        choices: [
          { t: '种菜浇水两小时', s: '自给率慢慢涨', money: 0, mood: 7, health: 5, self: 12 },
          { t: '扩一块地，养几只鸡', s: '前期投入，长期回本', money: -Math.round(day * 1.2), mood: 6, health: 3, self: 16 },
          { t: '摘菜送邻居，换鸡蛋', s: '人情也是货币', money: 0, mood: 9, health: 2, self: 6 }] },
      market: { npc: npcs.vendor, lines: [
          '「今天的菜刚到，都是当季的，你看看。」',
          '「' + (g.food || '本地家常菜最划算') + '，自己做最省。」'],
        choices: [
          { t: '买当季菜，自己做饭', s: '便宜新鲜', money: -Math.round(day * 0.35), mood: 6, health: 4, self: 6 },
          { t: '小摊吃现成的', s: g.food || '本地小吃', money: -Math.round(day * 0.55), mood: 8, health: 1, self: 0 },
          { t: '极简采购米面蛋', s: '省到极致', money: -Math.round(day * 0.2), mood: -3, health: 0, self: 4 }] },
      neighbor: { npc: npcs.neighbor, lines: [
          '「进来坐，刚煮了茶。最近镇上' + (g.free ? '有不少免费活动' : '挺安静') + '。」',
          '「一个人住别闷着，有事招呼一声。」'],
        choices: [
          { t: '串门聊天，拼一顿饭', s: '热闹又省钱', money: -Math.round(day * 0.2), mood: 11, health: 3, self: 3 },
          { t: '帮邻居修东西换食材', s: '以工换物', money: 0, mood: 9, health: 2, self: 7 },
          { t: '打听本地情报和零工', s: '信息就是钱', money: Math.round(day * 0.4), mood: 5, health: 0, self: 0 }] },
      work: { npc: null, lines: [
          (p.internet ? '网络：' + p.internet : '找个有网有电的角落，开工。'),
          '自由职业补收入：不用赚大钱，每月补上一两千，账就平了。'],
        choices: [
          { t: '接一单远程活', s: '补收入', money: Math.round(day * 1.8), mood: 2, health: -2, self: 0 },
          { t: '学新技能/做作品集', s: '长期投资', money: 0, mood: 5, health: 0, self: 0 },
          { t: '帮本地小店做个小活', s: '融入社区', money: Math.round(day * 0.9), mood: 8, health: 1, self: 0 }] },
      clinic: { npc: null, lines: [
          (p.medical || '医疗情况未知'),
          '身体是安身的本钱，小毛病别拖。'],
        choices: [
          { t: '做个体检/看小毛病', s: '花钱买安心', money: -Math.round(day * 1.5), mood: 3, health: 12, self: 0 },
          { t: '买常用药备着', s: '有备无患', money: -Math.round(day * 0.4), mood: 2, health: 5, self: 0 },
          { t: '散步锻炼，不花钱养生', s: '预防胜于治疗', money: 0, mood: 6, health: 6, self: 0 }] },
      sight: { npc: null, lines: [
          p.feature || '',
          (g.free || '周边走走，不花钱的风景最好。')],
        choices: [
          { t: '徒步/散步看风景', s: '免费活动', money: 0, mood: 10, health: 6, self: 0 },
          { t: '拍照记录，写点东西', s: '精神追求', money: 0, mood: 9, health: 2, self: 0 },
          { t: '野餐：自带干粮', s: '自给的快乐', money: -Math.round(day * 0.1), mood: 11, health: 4, self: 5 }] }
    };
    return C[spotId];
  }

  // ---------- runtime state ----------
  const S = {
    place: null, biome: 'town', npcs: null,
    px: 210, py: 440, tx: null, ty: null, pendingSpot: null,
    dir: 1, walkPhase: 0, moving: false, keys: {},
    raf: null, canvas: null, ctx: null, lastTs: 0,
    onAction: null, // callback(choice) -> host updates ledger/phase
    getPhase: null  // callback() -> phase index 0..4
  };

  function nearestSpot() {
    let best = null, bd = 1e9;
    for (const sp of SPOTS) {
      const d = Math.hypot(S.px - sp.x, S.py - sp.y);
      if (d < bd) { bd = d; best = sp; }
    }
    return bd <= 95 ? best : null;
  }

  // ---------- drawing ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function drawTerrain(ctx, B, seed) {
    const r = rng(seed);
    // ground checker diamonds (iso feel)
    for (let gy = 0; gy < 10; gy++) for (let gx = 0; gx < 16; gx++) {
      ctx.fillStyle = (gx + gy) % 2 ? B.ground : B.ground2;
      ctx.fillRect(gx * 60, gy * 60, 60, 60);
    }
    // backdrop features by biome
    if (S.biome === 'seaside') {
      ctx.fillStyle = B.water; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(960, 0); ctx.lineTo(960, 120);
      for (let x = 960; x >= 0; x -= 80) ctx.quadraticCurveTo(x - 40, 120 + Math.sin(x / 60) * 16, x - 80, 120);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (let i = 0; i < 26; i++) ctx.fillRect(r() * 940, 12 + r() * 88, 16 + r() * 22, 3);
    } else if (S.biome === 'terrace' || S.biome === 'snow' || S.biome === 'lake') {
      for (let i = 0; i < 6; i++) { // mountains
        const mx = 40 + i * 160 + r() * 50, mh = 90 + r() * 70;
        ctx.fillStyle = S.biome === 'snow' ? '#b9cdd6' : '#6f9a63';
        ctx.beginPath(); ctx.moveTo(mx - 95, 150); ctx.lineTo(mx, 150 - mh); ctx.lineTo(mx + 95, 150); ctx.closePath(); ctx.fill();
        if (S.biome === 'snow') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mx - 26, 150 - mh + 30); ctx.lineTo(mx, 150 - mh); ctx.lineTo(mx + 26, 150 - mh + 30); ctx.closePath(); ctx.fill(); }
      }
      if (S.biome === 'terrace') { // terrace bands
        for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#a8d18a', '#93c47d', '#7fb069', '#a8d18a'][i]; ctx.fillRect(0, 150 + i * 26, 420 - i * 60, 24); }
      }
      if (S.biome === 'lake') { ctx.fillStyle = B.water; ctx.beginPath(); ctx.ellipse(800, 120, 170, 52, 0, 0, 7); ctx.fill(); }
    } else if (S.biome === 'oasis') {
      ctx.fillStyle = '#e6c887';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(90 + i * 200, 92 + (i % 2) * 26, 150, 42, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = B.water; ctx.beginPath(); ctx.ellipse(700, 150, 110, 34, 0, 0, 7); ctx.fill();
    } else if (S.biome === 'jungle') {
      for (let i = 0; i < 34; i++) tree(ctx, r() * 940 + 10, 30 + r() * 130, 26 + r() * 22, '#2f6b3c');
    } else if (S.biome === 'grass') {
      ctx.strokeStyle = '#7da653'; ctx.lineWidth = 2;
      for (let i = 0; i < 90; i++) { const x = r() * 950, y = 60 + r() * 520; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 9); ctx.stroke(); }
    }
    // scattered trees / palms / cacti
    const n = S.biome === 'oasis' ? 7 : 16;
    for (let i = 0; i < n; i++) {
      const x = 24 + r() * 912, y = 190 + r() * 380;
      if (SPOTS.some(sp => Math.hypot(sp.x - x, sp.y - y) < 78)) continue;
      if (S.biome === 'seaside' || S.biome === 'oasis') palm(ctx, x, y);
      else if (S.biome === 'snow') pine(ctx, x, y);
      else tree(ctx, x, y, 20 + r() * 14, S.biome === 'jungle' ? '#35784a' : '#4e8c4a');
    }
    // paths between spots
    ctx.strokeStyle = 'rgba(255,246,220,.65)'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    const route = ['home', 'garden', 'neighbor', 'market', 'work', 'clinic', 'sight'];
    ctx.beginPath();
    route.forEach((id, i) => { const sp = SPOTS.find(s => s.id === id); i ? ctx.lineTo(sp.x, sp.y + 26) : ctx.moveTo(sp.x, sp.y + 26); });
    ctx.stroke();
  }
  function tree(ctx, x, y, s, color) {
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 3, y - s * 0.5, 6, s * 0.55);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y - s * 0.75, s * 0.55, 0, 7); ctx.arc(x - s * 0.4, y - s * 0.5, s * 0.4, 0, 7); ctx.arc(x + s * 0.4, y - s * 0.5, s * 0.4, 0, 7); ctx.fill();
  }
  function pine(ctx, x, y) {
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 3, y - 12, 6, 14);
    ctx.fillStyle = '#3d6b57';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 20 + i * 5, y - 10 - i * 16); ctx.lineTo(x, y - 38 - i * 16); ctx.lineTo(x + 20 - i * 5, y - 10 - i * 16); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 72, 6, 0, 7); ctx.fill();
  }
  function palm(ctx, x, y) {
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - 34, x + 16, y - 58); ctx.stroke();
    ctx.strokeStyle = '#3f9a52'; ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) { const a = -0.3 - i * 0.5; ctx.beginPath(); ctx.moveTo(x + 16, y - 58); ctx.quadraticCurveTo(x + 16 + Math.cos(a) * 30, y - 58 + Math.sin(a) * 22 - 12, x + 16 + Math.cos(a) * 46, y - 58 + Math.sin(a) * 34); ctx.stroke(); }
  }
  function house(ctx, x, y, wall, roof, scale) {
    const w = 92 * scale, h = 58 * scale;
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y + 6, w * 0.62, 13 * scale, 0, 0, 7); ctx.fill();
    ctx.fillStyle = wall; rr(ctx, x - w / 2, y - h, w, h, 6); ctx.fill();
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - w / 2 - 12 * scale, y - h + 4); ctx.lineTo(x, y - h - 40 * scale); ctx.lineTo(x + w / 2 + 12 * scale, y - h + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4a2f'; rr(ctx, x - 11 * scale, y - 34 * scale, 22 * scale, 34 * scale, 4); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; rr(ctx, x - w / 2 + 12 * scale, y - h + 16 * scale, 18 * scale, 16 * scale, 3); ctx.fill();
    rr(ctx, x + w / 2 - 30 * scale, y - h + 16 * scale, 18 * scale, 16 * scale, 3); ctx.fill();
  }
  function drawSpot(ctx, sp, t) {
    const B = BIOMES[S.biome];
    const near = nearestSpot() === sp;
    if (near) { ctx.strokeStyle = 'rgba(255,209,102,' + (0.65 + Math.sin(t / 220) * 0.3) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(sp.x, sp.y + 8, 62, 20, 0, 0, 7); ctx.stroke(); }
    switch (sp.id) {
      case 'home': house(ctx, sp.x, sp.y, '#fff4dd', '#c96f4a', 1.12); break;
      case 'neighbor': house(ctx, sp.x, sp.y, '#e8f0e2', '#7d9b6a', 0.95); break;
      case 'work': house(ctx, sp.x, sp.y, '#e6eef5', '#5b7d9b', 0.95);
        ctx.fillStyle = '#33475b'; rr(ctx, sp.x - 16, sp.y - 30, 32, 20, 3); ctx.fill();
        ctx.fillStyle = '#9fd8ff'; rr(ctx, sp.x - 13, sp.y - 27, 26, 14, 2); ctx.fill(); break;
      case 'clinic': house(ctx, sp.x, sp.y, '#ffffff', '#8fb8c9', 0.9);
        ctx.fillStyle = '#e05252'; ctx.fillRect(sp.x - 4, sp.y - 78, 8, 24); ctx.fillRect(sp.x - 12, sp.y - 70, 24, 8); break;
      case 'market': {
        for (let i = -1; i <= 1; i++) {
          const x = sp.x + i * 62;
          ctx.fillStyle = '#8a6a42'; ctx.fillRect(x - 26, sp.y - 18, 52, 20);
          ctx.fillStyle = ['#e05252', '#f2a541', '#4e9b5c'][i + 1];
          ctx.beginPath(); ctx.moveTo(x - 34, sp.y - 18); ctx.lineTo(x, sp.y - 52); ctx.lineTo(x + 34, sp.y - 18); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff';
          for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(x - 18 + j * 12, sp.y - 8, 5, 0, 7); ctx.fill(); }
        } break; }
      case 'garden': {
        ctx.fillStyle = '#7a5230'; rr(ctx, sp.x - 58, sp.y - 34, 116, 66, 10); ctx.fill();
        for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
          ctx.fillStyle = ['#57b25e', '#7cc96f', '#3f9a52'][(row + col) % 3];
          ctx.beginPath(); ctx.arc(sp.x - 44 + col * 18, sp.y - 20 + row * 20, 8, 0, 7); ctx.fill();
        } break; }
      case 'sight': {
        ctx.fillStyle = B.accent; ctx.beginPath(); ctx.moveTo(sp.x - 62, sp.y + 16); ctx.lineTo(sp.x - 14, sp.y - 64); ctx.lineTo(sp.x + 26, sp.y + 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(sp.x - 26, sp.y - 44); ctx.lineTo(sp.x - 14, sp.y - 64); ctx.lineTo(sp.x - 2, sp.y - 44); ctx.closePath(); ctx.fill();
        tree(ctx, sp.x + 48, sp.y + 12, 30, '#4e8c4a'); break; }
    }
    // label
    ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
    const label = sp.icon + ' ' + sp.label;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = near ? 'rgba(255,209,102,.95)' : 'rgba(10,24,18,.78)';
    rr(ctx, sp.x - w / 2, sp.y + 16, w, 24, 12); ctx.fill();
    ctx.fillStyle = near ? '#231a02' : '#eef5ee'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, sp.x, sp.y + 29);
  }
  function drawPerson(ctx, x, y, opts) {
    const { shirt, skin, hair, phase, dir, name, bob } = opts;
    const step = phase ? Math.sin(phase) * 9 : 0;
    const yy = y + (bob ? Math.sin(bob) * 2 : 0);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 16, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3b4a5a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, yy - 26); ctx.lineTo(x - 7 + step, yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, yy - 26); ctx.lineTo(x + 7 - step, yy); ctx.stroke();
    ctx.fillStyle = shirt; rr(ctx, x - 12, yy - 52, 24, 30, 9); ctx.fill();
    ctx.strokeStyle = shirt; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - 11, yy - 46); ctx.lineTo(x - 17, yy - 28 - step * 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 11, yy - 46); ctx.lineTo(x + 17, yy - 28 + step * 0.6); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, yy - 64, 13, 0, 7); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(x, yy - 69, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(x + dir * 5 - 4, yy - 63, 1.8, 0, 7); ctx.arc(x + dir * 5 + 4, yy - 63, 1.8, 0, 7); ctx.fill();
    if (name) {
      ctx.font = '12px "PingFang SC","Microsoft YaHei",sans-serif';
      const w = ctx.measureText(name).width + 12;
      ctx.fillStyle = 'rgba(10,24,18,.75)'; rr(ctx, x - w / 2, yy - 102, w, 20, 10); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(name, x, yy - 91);
    }
  }
  function draw(t) {
    const ctx = S.ctx; if (!ctx) return;
    const B = BIOMES[S.biome];
    ctx.clearRect(0, 0, 960, 600);
    drawTerrain(ctx, B, hashStr(S.place.name));
    // y-sorted entities
    const ents = SPOTS.map(sp => ({ y: sp.y, fn: () => drawSpot(ctx, sp, t) }));
    const npcAt = { neighbor: SPOTS[3], market: SPOTS[2], home: SPOTS[0] };
    ents.push({ y: npcAt.neighbor.y + 34, fn: () => drawPerson(ctx, npcAt.neighbor.x + 58, npcAt.neighbor.y + 34, { shirt: '#7d9b6a', skin: '#e8b88a', hair: '#4a3728', dir: -1, bob: t / 480, name: S.npcs.neighbor.name + '·邻居' }) });
    ents.push({ y: npcAt.market.y + 40, fn: () => drawPerson(ctx, npcAt.market.x - 92, npcAt.market.y + 40, { shirt: '#e05252', skin: '#c98a5e', hair: '#263238', dir: 1, bob: t / 520 + 2, name: S.npcs.vendor.name + '·摊主' }) });
    ents.push({ y: npcAt.home.y + 38, fn: () => drawPerson(ctx, npcAt.home.x + 72, npcAt.home.y + 38, { shirt: '#5b7d9b', skin: '#f0c8a0', hair: '#777', dir: -1, bob: t / 560 + 4, name: S.npcs.landlord.name + '·房东' }) });
    ents.push({ y: S.py + 2, fn: () => drawPerson(ctx, S.px, S.py, { shirt: '#ffd166', skin: '#f0c8a0', hair: '#263238', phase: S.moving ? S.walkPhase : 0, dir: S.dir, name: '我' }) });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.fn());
    // phase light
    const ph = PHASES[Math.min(4, S.getPhase ? S.getPhase() : 0)];
    ctx.fillStyle = ph.sky; ctx.fillRect(0, 0, 960, 600);
    if (ph.name === '夜里') {
      ctx.fillStyle = '#f5efce'; ctx.beginPath(); ctx.arc(ph.sun[0], ph.sun[1], 20, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(16,24,64,.9)'; ctx.beginPath(); ctx.arc(ph.sun[0] + 9, ph.sun[1] - 5, 17, 0, 7); ctx.fill();
      const r = rng(42); ctx.fillStyle = '#fff';
      for (let i = 0; i < 50; i++) ctx.fillRect(r() * 960, r() * 220, 2, 2);
    } else {
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(ph.sun[0], ph.sun[1], 24, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,.3)'; ctx.beginPath(); ctx.arc(ph.sun[0], ph.sun[1], 38, 0, 7); ctx.fill();
    }
    // place name banner
    ctx.font = 'bold 17px "PingFang SC","Microsoft YaHei",sans-serif';
    const banner = '📍 ' + S.place.name + ' · ' + S.place.tag + ' · ' + ph.name;
    const bw = ctx.measureText(banner).width + 28;
    ctx.fillStyle = 'rgba(10,24,18,.82)'; rr(ctx, 14, 14, bw, 34, 17); ctx.fill();
    ctx.fillStyle = '#eef5ee'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(banner, 28, 32);
  }

  // ---------- movement ----------
  function step(ts) {
    if (!S.canvas || !document.body.contains(S.canvas)) { S.raf = null; return; }
    const dt = Math.min(0.05, (ts - S.lastTs) / 1000 || 0.016); S.lastTs = ts;
    let vx = 0, vy = 0;
    if (S.keys.left) vx -= 1; if (S.keys.right) vx += 1;
    if (S.keys.up) vy -= 1; if (S.keys.down) vy += 1;
    if (vx || vy) { S.tx = null; S.pendingSpot = null; }
    else if (S.tx !== null) {
      const dx = S.tx - S.px, dy = S.ty - S.py, d = Math.hypot(dx, dy);
      if (d < 6) {
        S.tx = null;
        if (S.pendingSpot) { const sp = S.pendingSpot; S.pendingSpot = null; if (S.onArrive) S.onArrive(sp); }
      } else { vx = dx / d; vy = dy / d; }
    }
    S.moving = !!(vx || vy);
    if (S.moving) {
      const sp = 215 * dt, m = Math.hypot(vx, vy) || 1;
      S.px = Math.max(30, Math.min(930, S.px + vx / m * sp));
      S.py = Math.max(150, Math.min(565, S.py + vy / m * sp));
      if (vx) S.dir = vx > 0 ? 1 : -1;
      S.walkPhase += dt * 11;
      if (S.onMove) S.onMove(nearestSpot());
    }
    draw(ts);
    S.raf = requestAnimationFrame(step);
  }
  function walkTo(x, y, spot) { S.tx = x; S.ty = y; S.pendingSpot = spot || null; }

  // ---------- public API ----------
  const AtlasLive = {
    BIOMES, SPOTS, PHASES, biomeOf, npcsOf, choicesOf, nearestSpot,
    mount(canvas, place, hooks) {
      this.unmount();
      S.place = place; S.biome = biomeOf(place); S.npcs = npcsOf(place);
      S.canvas = canvas; S.ctx = canvas.getContext('2d');
      S.px = 210; S.py = 452; S.tx = null; S.pendingSpot = null; S.keys = {};
      S.onAction = hooks && hooks.onAction; S.onArrive = hooks && hooks.onArrive;
      S.onMove = hooks && hooks.onMove; S.getPhase = hooks && hooks.getPhase;
      const toLogical = e => {
        const r = canvas.getBoundingClientRect();
        const cx = (e.touches ? e.touches[0].clientX : e.clientX), cy = (e.touches ? e.touches[0].clientY : e.clientY);
        return [(cx - r.left) / r.width * 960, (cy - r.top) / r.height * 600];
      };
      canvas.onclick = e => {
        const [x, y] = toLogical(e);
        const sp = SPOTS.find(s => Math.hypot(s.x - x, s.y - y) < 62);
        if (sp) walkTo(sp.x, Math.min(565, sp.y + 52), sp);
        else walkTo(x, Math.max(150, y), null);
      };
      canvas.ontouchstart = e => { e.preventDefault(); canvas.onclick(e); };
      S.lastTs = 0;
      S.raf = requestAnimationFrame(step);
      if (S.onMove) S.onMove(nearestSpot());
      return { biome: S.biome, npcs: S.npcs };
    },
    unmount() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = null; S.canvas = null; S.ctx = null; S.keys = {}; },
    walkToSpot(id) { const sp = SPOTS.find(s => s.id === id); if (sp) walkTo(sp.x, Math.min(565, sp.y + 52), sp); },
    setKey(k, v) { S.keys[k] = v; },
    state() { return { px: S.px, py: S.py, biome: S.biome, near: (nearestSpot() || {}).id || null }; }
  };
  global.AtlasLive = AtlasLive;
  if (typeof module !== 'undefined' && module.exports) module.exports = AtlasLive;
})(typeof window !== 'undefined' ? window : globalThis);
