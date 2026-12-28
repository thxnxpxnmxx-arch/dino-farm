// ui.js — แถบ แผง ป๊อปอัป บทช่วยสอน
(() => {
const C = DF.CFG, $ = id => document.getElementById(id);
const show = (id,on) => $(id).classList.toggle('hide', !on);
const urls = {};
const img = k => `<img class="ico" src="${urls[k] || (urls[k] = DF.assets.url(k))}" alt="">`;
const icon = k => ({zone:'🗺️', slot:'➕', badge:'🏅'}[k] || img(k));
const btn = (a,k,label,cls='') => `<button class="btn ${cls}" data-a="${a}" data-k="${k}">${label}</button>`;
const line = (pic,text,right='') => `<div class="row">${pic}<span style="flex:1">${text}</span>${right}</div>`;
const need = m => Object.entries(m).map(([k,n]) => `<span class="${DF.count(k)>=n?'have':'lack'}">${C.items[k].name} ${DF.count(k)}/${n}</span>`).join(' ');
const left = t => `<span data-t1="${t}">${DF.fmt(t-DF.now())}</span>`;
const bar = p => `<div class="prog"><div style="width:${Math.min(100,p*100)}%"></div></div>`;
const owned = () => Object.keys(C.items).filter(k => DF.count(k));
const HINT = {3:'ซื้อเตาหินในร้านค้า แล้วทำขนมปังไข่', 4:'แตะป้าย 🔒 บนแผนที่เพื่อขยายที่ดิน',
  5:'ปุ๋ยจาก Triceratops ใส่แปลงที่กำลังโต ได้ผลผลิต 2 เท่า', 6:'ซื้อกี่ทอ เพื่อทอใบเฟิร์นเป็นเสื่อ'};
let panel = null, seedOpen = false, pops = [], toastTimer;

// ---------- แผง ----------
const PANEL = {
  shop({tab}) {
    const tabs = `<div class="tabs">${btn('tab','buy','ซื้อ',tab==='buy'?'on':'')}${btn('tab','sell','ขาย',tab==='sell'?'on':'')}</div>`;
    if (tab === 'sell') return tabs + (owned().map(k => line(img('icon_'+k), `${C.items[k].name} ×${DF.count(k)}<br>🐚 ${C.items[k].sell}/ชิ้น`,
      btn('sell1',k,'ขาย 1') + btn('sellAll',k,'ขายหมด'))).join('') || '<p>ยังไม่มีของในคลัง ลองเก็บเกี่ยวก่อน</p>');
    const groups = {'แปลง':['plot'], 'คอกและไดโน':Object.keys(C.pens).map(k => (DF.has('pen_'+k) ? 'dino2_' : 'pen_')+k),
      'เครื่องและช่องคิว':Object.keys(C.machines).map(k => DF.has(k) ? 'slot_'+k : k), 'คลัง':['cap'], 'ที่ดิน':['zone']};
    return tabs + Object.entries(groups).map(([g,keys]) => `<h3>${g}</h3>` + keys.map(key => {
      const q = DF.shop.quote(key), max = q.why === 'max';
      const label = max ? 'ครบแล้ว' : q.why === 'lv' ? '🔒 LV'+q.lv : 'ซื้อ';
      return line(icon(q.icon), max ? (key === 'zone' ? 'ที่ดิน' : q.name) : `${q.name}<br>🐚 ${q.price}`, btn('buy',key,label,q.ok?'main':'off'));
    }).join('')).join('');
  },
  storage() {
    const q = DF.shop.quote('cap');
    return bar(DF.used()/DF.cap()) + `<p>${DF.used()}/${DF.cap()} ชิ้น</p><div class="grid4">`
      + owned().map(k => `<div>${img('icon_'+k)}<br>${DF.count(k)}</div>`).join('') + '</div>'
      + (q.why === 'max' || DF.lv() < C.capMinLv ? '' : btn('buy','cap',`อัปเกรดเป็น ${C.caps[DF.S.capLv+1]} ชิ้น 🐚 ${q.price}`, q.ok?'main':'off'));
  },
  orders() {
    return DF.S.orders.slice(0, C.orderSlots[DF.lv()-1]).map((q,i) => '<div class="card" style="margin-bottom:8px">' + (q.items
      ? (q.big ? '<b>ออเดอร์ใหญ่</b>' : '') + '<div class="row">'
        + Object.entries(q.items).map(([k,n]) => `<span style="flex:1;text-align:center">${img('icon_'+k)}<br>${C.items[k].name}<br><b class="${DF.count(k)>=n?'have':'lack'}">${DF.count(k)}/${n}</b></span>`).join('')
        + '</div>' + line('', `🐚 ${q.shell}<br>${q.xp} XP`, btn('send',i,'ส่ง',DF.orders.canSend(i)?'main':'off') + btn('skip',i,'ข้าม',DF.tutOn()?'off':''))
      : q.at > DF.now() ? 'ออเดอร์ใหม่ใน ' + left(q.at) : 'กำลังมา…') + '</div>').join('');
  },
  machine({uid}) {
    const o = DF.obj(uid), now = DF.now();
    let slots = '';
    for (let i=0; i<C.slotBase+C.slotBuy.length; i++) {
      const j = o.q[i], price = C.slotBuy[i-C.slotBase]?.price;
      slots += '<div class="card" style="text-align:center;padding:4px">' + (j
        ? img('icon_'+j.r) + '<br>' + (now >= j.t1 ? btn('take',uid,'เก็บ','main') : left(j.t1))
        : i < o.slots ? 'ว่าง'
        : i === o.slots ? btn('buy','slot_'+o.type,'🔒 🐚'+price, DF.shop.quote('slot_'+o.type).ok?'':'off')
        : '🔒 🐚'+price) + '</div>';
    }
    return `<div class="grid4">${slots}</div>` + DF.prod.list(o.type).map(r => {
      const R = C.recipes[r];
      return line(img('icon_'+r), `${C.items[r].name} (${DF.fmt(DF.dur(R.sec,r))})<br>${need(R.use)}`,
        btn('make',r, DF.lv()<R.lv ? '🔒 LV'+R.lv : 'ทำ', DF.prod.check(uid,r).ok?'main':'off'));
    }).join('');
  },
  pen({uid}) {
    const o = DF.obj(uid), k = o.type.slice(4), p = C.pens[k], st = DF.dino.state(o), food = DF.dino.need(o);
    const ok = Object.entries(food).every(([id,n]) => DF.count(id) >= n);
    return line(img('dino_'+k), `${p.name} × ${o.n} ตัว<br>อาหาร: ${need(food)}<br>ได้ ${C.items[p.out].name} ×${p.qty*(o.fed||o.n)}`)
      + (st === 'hungry' ? btn('feed',uid,'ให้อาหาร',ok?'main':'off') : st === 'busy' ? `<p>เหลือเวลา ${left(o.t1)}</p>` : btn('pick',uid,'เก็บ','main'))
      + (o.n < 2 && DF.lv() >= C.dino2Lv ? ' ' + btn('buy','dino2_'+k,'ซื้อตัวที่ 2 🐚 '+p.price2, DF.S.shell >= p.price2 ? '' : 'off') : '');
  },
  settings() {
    const s = DF.S.set, on = v => v ? 'เปิด' : 'ปิด';
    return `<div class="row">${btn('sfx','','เสียง: '+on(s.sfx))}${btn('music','','เพลง: '+on(s.music))}</div>`
      + `<div class="row">${btn('copy','','ก๊อปเซฟ')}${btn('down','','ดาวน์โหลดเซฟ')}</div>`
      + '<textarea id="imp" rows="3" style="width:100%" placeholder="วางเซฟที่นี่"></textarea>'
      + `<div class="row">${btn('imp','','นำเข้าเซฟ')}${btn('reset','','เริ่มใหม่','warn')}</div>`;
  }
};
const TITLE = {shop:'ร้านค้า', storage:'คลัง', orders:'ออเดอร์', settings:'ตั้งค่า'};
function draw() {
  show('panel',panel); show('backdrop',panel);
  if (!panel) return;
  const el = $('panel'), top = panel.fresh ? 0 : el.scrollTop, o = panel.uid != null && DF.obj(panel.uid);
  const title = TITLE[panel.name] || (panel.name === 'pen' ? C.pens[o.type.slice(4)] : C.machines[o.type]).name;
  el.innerHTML = line('', `<b>${title}</b>`, btn('close','','✕')) + PANEL[panel.name](panel);
  el.scrollTop = top; panel.fresh = false;
}

// ---------- HUD แถบเมล็ด ป๊อปอัป ----------
function hud() {
  const lv = DF.lv(), a = C.xpLv[lv-1], b = C.xpLv[lv], full = DF.used() >= DF.cap();
  $('hud').innerHTML = `<div class="card">LV${lv}<div style="width:56px">${bar(b ? (DF.S.xp-a)/(b-a) : 1)}</div></div><b class="card">🐚 ${DF.S.shell}</b>`
    + `<b class="card" ${full?'style="background:#C2451E;color:#fff"':''}>📦 ${DF.used()}/${DF.cap()}</b>${btn('open','settings','⚙')}`;
}
function seeds() {
  const t = DF.rt.tool, lv = DF.lv();
  $('seedbar').innerHTML = Object.entries(C.crops).map(([k,c]) => btn('seed',k, `${img('icon_'+k)}<br>${lv < c.lv ? '🔒'+c.lv : '🐚'+c.seed}`,
      (t?.id === k ? 'on ' : '') + (lv < c.lv ? 'off' : ''))).join('')
    + btn('fert','',`${img('icon_fertilizer')}<br>×${DF.count('fertilizer')}`, t?.k === 'fert' ? 'on' : '') + btn('x','','✕');
}
function bars() { const p = !!DF.rt.placing; show('bar', !p && !seedOpen); show('seedbar', !p && seedOpen); }
function popup() {
  show('popup', pops.length);
  if (pops.length) $('popup').innerHTML = `<div class="card" style="pointer-events:auto;text-align:center;width:min(320px,90%);max-height:90%;overflow:auto;padding:16px">${pops[0]}</div>`;
}
const push = html => { pops.push(html); popup(); };
const next = () => { pops.shift(); popup(); };

// ---------- ปุ่มทั้งหมด ----------
const ACT = {
  open: k => DF.tut.allow('ui',k) ? UI.open(k) : DF.toast('ทำตามบทสอนก่อนนะ'),
  close: () => UI.close(),
  tab: k => { panel.tab = k; panel.fresh = true; draw(); },
  buy: k => { if (/^(plot$|oven$|loom$|pen_)/.test(k)) { if (DF.farm.startPlace(k)) UI.close(); } else DF.shop.buy(k); },
  sell1: k => DF.shop.sell(k,1),
  sellAll: k => confirm(`ขาย${C.items[k].name}ทั้งหมด?`) && DF.shop.sell(k,DF.count(k)),
  send: i => DF.orders.send(+i),
  skip: i => DF.tutOn() ? DF.toast('ข้ามได้หลังจบบทสอน') : DF.orders.skip(+i),
  make: r => DF.prod.add(panel.uid, r),
  take: u => DF.prod.collect(+u),
  feed: u => DF.dino.feed(+u),
  pick: u => DF.dino.collect(+u),
  seed: k => { const c = C.crops[k]; if (DF.lv() < c.lv) return DF.toast('ปลดล็อกที่ LV'+c.lv); DF.farm.setTool({k:'seed',id:k}); seeds(); },
  fert: () => { DF.farm.setTool({k:'fert'}); seeds(); },
  x: () => DF.farm.setTool(null),
  yes: () => DF.farm.confirmPlace(),
  no: () => DF.farm.cancelPlace(),
  ok: next,
  land: () => DF.shop.buy('zone') && next(),
  sfx: () => { DF.S.set.sfx = !DF.S.set.sfx; DF.changed(); draw(); },
  music: () => { DF.music(!DF.S.set.music); draw(); },
  copy: () => {
    const t = $('imp'); t.value = DF.save.export(); t.select();
    (navigator.clipboard?.writeText(t.value) || Promise.reject()).then(() => DF.toast('ก๊อปเซฟแล้ว'), () => DF.toast('กดค้างในช่องเพื่อก๊อป'));
  },
  down: () => DF.save.download(),
  imp: () => { if (confirm('เซฟปัจจุบันจะถูกทับ นำเข้าเลยไหม') && !DF.save.import($('imp').value)) DF.toast('เซฟไม่ถูกต้อง'); },
  reset: () => confirm('ลบเซฟแล้วเริ่มใหม่?') && confirm('แน่ใจนะ กู้คืนไม่ได้') && DF.save.reset(),
  tskip: () => DF.tut.skip()
};

const UI = DF.ui = {
  open(name,uid) { panel = {name, uid, tab:'buy', fresh:true}; draw(); },
  close() { panel = null; draw(); },
  init() {
    $('bar').innerHTML = btn('open','shop','🛒 ร้านค้า') + btn('open','storage','📦 คลัง') + btn('open','orders','📜 ออเดอร์');
    $('popup').style.cssText = 'pointer-events:auto;background:#0007';
    document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) ACT[b.dataset.a](b.dataset.k); });
    $('backdrop').addEventListener('pointerdown', e => { e.preventDefault(); UI.close(); });
    $('backdrop').addEventListener('touchend', e => e.preventDefault());
    DF.on('change', () => { check(); hud(); if (seedOpen) seeds(); if (panel && panel.name !== 'settings') draw(); });
    DF.on('tick', now => {   // แก้เฉพาะข้อความเวลา วาดใหม่เมื่อครบ
      let due = false;
      document.querySelectorAll('[data-t1]').forEach(e => { if (e.dataset.t1 > now) e.textContent = DF.fmt(e.dataset.t1-now); else due = true; });
      if (due) draw();
    });
    DF.on('toast', msg => {
      $('toast').innerHTML = '<b class="card"></b>'; $('toast').firstChild.textContent = msg;
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').innerHTML = ''; }, 2000);
    });
    DF.on('panel', p => UI.open(p.name,p.uid));
    DF.on('seedbar', uid => { seedOpen = uid != null; if (seedOpen) seeds(); bars(); });
    DF.on('place', p => {
      show('placebar',p); bars();
      if (p) $('placebar').innerHTML = btn('no','','✕ ยกเลิก') + btn('yes','',`✓ ยืนยัน${p.price ? ' 🐚'+p.price : ''}`, 'main'+(p.valid ? '' : ' off'));
    });
    DF.on('levelup', lv => push(`<h2>เลเวล ${lv}!</h2>${lv === C.dino2Lv ? '<h3>🏅 เจ้าฟาร์มดึกดำบรรพ์</h3>' : ''}`
      + DF.unlocksAt(lv).map(u => line(icon(u.icon), u.name)).join('') + (HINT[lv] ? `<p>💡 ${HINT[lv]}</p>` : '') + btn('ok','','ตกลง','main')));
    DF.on('full', () => {
      if (DF.S.hints.full) return;
      DF.S.hints.full = 1;
      push('<h3>คลังเต็ม</h3><p>ขายของหรือส่งออเดอร์เพื่อเพิ่มที่ว่าง (LV3 อัปเกรดคลังได้) ของที่ค้างอยู่ไม่หาย</p>' + btn('ok','','ตกลง','main'));
    });
    DF.on('zone', i => {
      const z = C.zones[i];
      push(`<h3>ที่ดินโซน ${i}</h3><p>LV${z.lv} · 🐚 ${z.price}</p>`
        + (i === DF.S.zone+1 ? btn('land','','ซื้อ', DF.shop.quote('zone').ok ? 'main' : 'off') : '<p>ต้องซื้อโซนก่อนหน้าก่อน</p>') + ' ' + btn('ok','','ปิด'));
    });
    hud();
  }
};

// ---------- บทช่วยสอน ----------
const TEXT = ['', 'แตะแปลงว่าง แล้วปลูกเฟิร์นให้ครบ 4 แปลง', 'เฟิร์นสุกแล้ว ลากนิ้วผ่านเพื่อเก็บ', 'แตะครกหิน ทำแป้งเฟิร์น แล้วเก็บ',
  'แตะกระดานออเดอร์ แล้วส่งแป้งเฟิร์น', 'ได้คอก Maiasaura ฟรี เลือกที่วางแล้วกด ✓', 'ให้เฟิร์นเป็นอาหาร แล้วรอเก็บไข่',
  'กดค้างที่คอกเพื่อย้าย แล้วกด ✓', 'คลังกับร้านค้าอยู่ตรงนี้ ลากเพื่อเลื่อนจอ ใช้สองนิ้วเพื่อซูม'];
const PASS = [null, s => s.stats.plant >= 4, s => s.stats.harvest >= 4, s => s.stats['make:fern_flour'] >= 1, s => s.stats.order >= 1,
  () => !!DF.has('pen_maiasaura'), s => s.stats['make:egg'] >= 1, s => s.stats.move >= 1];
function check() { while (PASS[DF.S.tut]?.(DF.S)) { DF.S.tut++; DF.save.queue(); } }
const plots = () => DF.S.objs.filter(o => o.type === 'plot');
// ของไม่พอทำข้อปัจจุบัน = ปล่อยให้ทำได้ทุกอย่าง กันค้าง
function stuck(t) {
  const pen = DF.has('pen_maiasaura');
  if (t === 1) return !plots().some(o => !o.crop);
  if (t === 2) return !plots().some(o => o.crop);
  if (t === 3) return DF.count('fern') < 2 && !DF.has('mortar').q.length;
  if (t === 4) return !DF.count('fern_flour');
  if (t === 5) return !pen && !DF.shop.quote('pen_maiasaura').ok;
  if (t === 6) return !pen || (!pen.fed && DF.count('fern') < 3);
  return t === 7 && !pen;
}
const target = t => t === 1 ? plots().find(o => !o.crop)
  : t === 2 ? plots().find(o => o.crop && DF.now() >= o.t1) || plots().find(o => o.crop)
  : DF.has({3:'mortar', 4:'orderboard', 6:'pen_maiasaura', 7:'pen_maiasaura'}[t]);
function selector(t) {
  if (t === 1) return !DF.rt.tool && '#seedbar:not(.hide) [data-k="fern"]';
  if (t === 8) return !panel && '#bar [data-k="shop"]';
  if (DF.rt.placing) return '#placebar [data-a="yes"]';
  if (!panel) return '';
  if (t === 3) return DF.has('mortar').q.length ? '#panel [data-a="take"], #panel [data-t1]' : '#panel [data-k="fern_flour"]';
  if (t === 4) return '#panel [data-a="send"]';
  return t === 6 && '#panel [data-a="feed"], #panel [data-a="pick"], #panel [data-t1]';
}
let shown = 0;
function guide() {
  check();
  const t = DF.S.tut, on = t <= 8 && !pops.length;
  show('tut', on);
  if (!on) return;
  if (shown !== t) {   // ข้อใหม่: ปิดแผง เลื่อนกล้องไปหาเป้า
    shown = t; UI.close();
    if (!DF.rt.placing) DF.farm.setTool(null);
    const o = t < 8 && target(t); if (o) DF.farm.focus(o.id);
  }
  if (t === 5 && !DF.rt.placing && DF.shop.quote('pen_maiasaura').ok) DF.farm.startPlace('pen_maiasaura');
  const sel = selector(t), el = sel && document.querySelector(sel);
  let p = null;
  if (el) { const r = el.getBoundingClientRect(); p = {x:r.left+r.width/2, y:r.top+r.height/2, r:Math.max(r.width,r.height)/2+4}; }
  else if (!panel && !DF.rt.placing && !stuck(t)) { const o = target(t); p = o ? DF.farm.screenPos(o.id) : null; }
  const spot = $('spot'), arrow = $('arrow');
  spot.style.display = arrow.style.display = p ? 'block' : 'none';
  if (p) {
    Object.assign(spot.style, {left:p.x-p.r+'px', top:p.y-p.r+'px', width:p.r*2+'px', height:p.r*2+'px'});
    Object.assign(arrow.style, {left:p.x-18+'px', top:p.y-p.r-44+'px'});
  }
  $('tmsg').textContent = TEXT[t]; $('tbtn').textContent = t === 8 ? 'ตกลง' : 'ข้าม';
}

DF.tut = {
  init() {
    $('tut').innerHTML = '<style>@keyframes bob{50%{transform:translateY(-10px)}}</style>'
      + '<div id="spot" style="position:absolute;border-radius:50%;box-shadow:0 0 0 200vmax #0006"></div>'
      + '<div id="arrow" style="position:absolute;font-size:36px;animation:bob .7s infinite">👇</div>'
      + '<div class="card row" style="position:absolute;top:calc(var(--sat) + 60px);left:8px;right:8px;max-width:420px;margin:auto"><span id="tmsg" style="flex:1"></span>'
      + btn('tskip','','<span id="tbtn"></span>') + '</div>';
    DF.on('ready', () => setInterval(guide, 150));
  },
  allow(act,o) {
    const t = DF.S.tut;
    if (t >= 8 || stuck(t)) return true;
    if (act === 'ui') return o === 'settings' || (t === 4 && o === 'orders');
    if (act === 'pan' || act === 'zoom') return t === 5 || t === 7;
    if (!o) return false;
    if (act === 'plot') return t === 1 ? !o.crop : t === 2 && !!o.crop;
    if (act === 'move') return t === 7 && o.type === 'pen_maiasaura';
    return o.type === {3:'mortar', 4:'orderboard', 6:'pen_maiasaura'}[t];
  },
  skip() { DF.S.tut = 9; show('tut',false); DF.changed(); }
};
})();
