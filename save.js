// save.js — เซฟ โหลด ซ่อมเซฟ ส่งออก/นำเข้า + กติกาพื้นที่วาง
(() => {
const C = DF.CFG, V = DF.save = {locked:false};
const KEY = () => 'dinofarm_v1' + (DF.rt.test ? '_test' : '');
const has = (map,k) => Object.prototype.hasOwnProperty.call(map,k);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v,d=0,max=Number.MAX_SAFE_INTEGER) => Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v),max) : d;

const owned = (S,x,y) => C.zones.slice(0,S.zone+1).some(z => x>=z.x && x<z.x+z.w && y>=z.y && y<z.y+z.h);
DF.fits = (S,type,x,y,ignore) => {
  const [w,h] = C.size[type];
  for (let i=0;i<w;i++) for (let j=0;j<h;j++) if (!owned(S,x+i,y+j)) return false;
  return !S.objs.some(o => { if (o.id === ignore) return false; const [a,b] = C.size[o.type]; return x<o.x+a && o.x<x+w && y<o.y+b && o.y<y+h; });
};
DF.freeSpot = (S,type,cx=0,cy=0) => {
  let best = null, d = 1e9;
  for (let y=0;y<12;y++) for (let x=0;x<10;x++) { const k = (x-cx)**2 + (y-cy)**2; if (k<d && DF.fits(S,type,x,y)) { d = k; best = {x,y}; } }
  return best;
};

V.fresh = () => ({v:1, ts:0, shell:C.startShell, xp:0, zone:0, capLv:0, nextId:8, inv:{},
  objs:[...[1,2,3,4].map(i => ({id:i,type:'plot',x:i,y:4,crop:null,t0:0,t1:0,fert:false})),
    {id:5,type:'mortar',x:3,y:0,slots:2,q:[]}, {id:6,type:'storage',x:5,y:0}, {id:7,type:'orderboard',x:3,y:2}],
  orders:[{items:{...C.orders.first.items},shell:C.orders.first.shell,xp:C.orders.first.xp,big:false},{at:0}],
  tut:1, hints:{}, stats:{}, set:{sfx:true,music:true}});

V.sanitize = o => {
  const f = V.fresh(); if (!isObj(o)) return f;
  const now = DF.now();
  const S = {v:1, ts:int(o.ts), shell:int(o.shell,f.shell), xp:int(o.xp), zone:int(o.zone,0,3), capLv:int(o.capLv,0,6),
    nextId:1, inv:{}, objs:[], orders:f.orders, tut:int(o.tut,1,9)||1, hints:isObj(o.hints)?o.hints:{}, stats:{},
    set:{sfx:o.set?.sfx !== false, music:o.set?.music !== false}};
  for (const k in C.items) { const n = int(o.inv?.[k]); if (n) S.inv[k] = n; }
  if (isObj(o.stats)) for (const k in o.stats) S.stats[k] = int(o.stats[k]);

  const list = [], seen = {}; let plots = 0;
  const add = e => {
    const t = e.type;
    if (t === 'plot') { if (plots >= 18) return; plots++; } else { if (seen[t]) return; seen[t] = 1; }
    const b = {id:int(e.id), type:t, x:int(e.x,99), y:int(e.y,99)};
    if (t === 'plot') { const c = has(C.crops,e.crop) ? e.crop : null; Object.assign(b,{crop:c, t0:c?int(e.t0):0, t1:c?int(e.t1):0, fert:!!(c&&e.fert)}); }
    else if (t.startsWith('pen_')) { const n = int(e.n,1,2)||1; Object.assign(b,{n, fed:int(e.fed,0,n), t0:int(e.t0), t1:int(e.t1)}); }
    else if (has(C.machines,t)) {
      b.slots = Math.max(C.slotBase, int(e.slots,2,4));
      b.q = (Array.isArray(e.q)?e.q:[]).filter(j => j && has(C.recipes,j.r) && C.recipes[j.r].at === t).slice(0,b.slots).map(j => ({r:j.r, t0:int(j.t0), t1:int(j.t1)}));
    }
    list.push(b);
  };
  (Array.isArray(o.objs)?o.objs:f.objs).filter(e => isObj(e) && has(C.size,e.type)).forEach(add);
  for (const t of ['mortar','storage','orderboard']) if (!seen[t]) add(f.objs.find(e => e.type === t));
  while (plots < 4) add({type:'plot'});

  const ids = new Set(); let next = Math.max(0, ...list.map(b => b.id)) + 1;
  for (const b of list) { if (!b.id || ids.has(b.id)) b.id = next++; ids.add(b.id); }
  S.nextId = Math.max(next, int(o.nextId));
  // วางของที่ตำแหน่งถูกก่อน แล้วย้ายของที่ซ้อน/นอกโซนไปช่องว่าง (ชิ้นใหญ่ก่อน)
  const bad = list.filter(b => { if (!DF.fits(S,b.type,b.x,b.y)) return true; S.objs.push(b); return false; });
  bad.sort((a,b) => C.size[b.type][0] - C.size[a.type][0]);
  for (const b of bad) { const p = DF.freeSpot(S,b.type) || DF.freeSpot({...S,zone:3},b.type); if (p) S.objs.push(Object.assign(b,p)); }

  if (Array.isArray(o.orders)) S.orders = o.orders.slice(0,4).map(q => {
    const items = {};
    for (const k in q?.items || {}) { const n = int(q.items[k]); if (has(C.items,k) && n) items[k] = n; }
    return Object.keys(items).length ? {items, shell:int(q.shell), xp:int(q.xp), big:!!q.big} : {at:int(q?.at)};
  });
  // นาฬิกาเครื่องถอยหลัง
  for (const b of S.objs) {
    if (b.q) { const h = b.q[0]; if (h && h.t0 > now) { const d = h.t0 - now; b.q.forEach(j => { j.t0 -= d; j.t1 -= d; }); } }
    else if (b.t0 > now) { b.t1 = now + Math.max(0, b.t1 - b.t0); b.t0 = now; }
  }
  for (const q of S.orders) if (q.at - now > 60000) q.at = now;
  return S;
};

const parse = t => { const o = JSON.parse(t); if (!isObj(o) || !Array.isArray(o.objs)) throw Error('bad save'); return o; };
V.load = () => {
  let raw; try { raw = localStorage.getItem(KEY()); } catch (e) {}
  if (!raw) return V.fresh();
  try { return V.sanitize(parse(raw)); }
  catch (e) { try { localStorage.setItem(KEY()+'_bad', raw); } catch (_) {} return V.fresh(); }
};
let timer = 0;
V.write = () => { if (V.locked || !DF.S) return; DF.S.ts = DF.now(); try { localStorage.setItem(KEY(), JSON.stringify(DF.S)); } catch (e) {} };
V.queue = () => { timer = timer || setTimeout(() => { timer = 0; V.write(); }, 300); };
V.export = () => 'DF1:' + btoa(JSON.stringify(DF.S));
V.import = text => {
  try {
    let t = String(text).trim();
    if (t.startsWith('DF1:')) t = atob(t.slice(4).replace(/\s/g,''));
    localStorage.setItem(KEY(), JSON.stringify(V.sanitize(parse(t))));
    V.locked = true; location.reload(); return true;
  } catch (e) { return false; }
};
V.download = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([V.export()], {type:'text/plain'}));
  a.download = 'dinofarm_save.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
V.reset = () => { V.locked = true; try { localStorage.removeItem(KEY()); } catch (e) {} location.reload(); };
})();
