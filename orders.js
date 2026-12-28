// orders.js — ออเดอร์จากเผ่าเพื่อนบ้าน
(() => {
const C = DF.CFG, K = C.orders;
const total = m => Object.values(m).reduce((a,b) => a+b, 0);
const pick = w => { let x = Math.random()*total(w), i = 0; while ((x -= w[i]) > 0) i++; return i; };

function make(i) {
  const lv = DF.lv(), big = lv >= K.bigLv && i === K.bigSlot;
  let pool = O.producible();
  if (i === 0) pool = pool.filter(k => K.easy.includes(k));   // ใบแรกง่ายเสมอ
  let n = big ? 3 : pick([...K.types].reverse().find(t => lv >= t.lv).p) + 1;
  if (i === 0) n = Math.min(n,2);
  const items = {};
  while (n-- > 0 && pool.length) {
    const id = pool.splice(pick(pool.map(k => C.items[k].lv >= lv-1 ? 2 : 1)),1)[0], [a,b] = C.items[id].qty;
    items[id] = (a + Math.floor(Math.random()*(b-a+1))) * (big ? K.bigQty : 1);
  }
  for (let t=0; t<4 && total(items) > DF.cap()*K.capRatio; t++) for (const k in items) items[k] = Math.ceil(items[k]/2);
  let shell = 0, xp = 0;
  for (const k in items) { shell += items[k]*C.items[k].pay; xp += items[k]*C.items[k].xp; }
  return {items, shell:Math.round(shell*(big ? K.bigPay : 1)), xp, big};
}

const O = DF.orders = {
  init() { O.tick(DF.now()); },
  producible() {
    const lv = DF.lv(), ok = {};
    for (const k in C.crops) if (C.crops[k].lv <= lv) ok[k] = 1;
    for (let pass=0; pass<3; pass++) {
      for (const k in C.pens) if (DF.has('pen_'+k) && Object.keys(C.pens[k].feed).every(f => ok[f])) ok[C.pens[k].out] = 1;
      for (const k in C.recipes) { const r = C.recipes[k]; if (r.lv <= lv && DF.has(r.at) && Object.keys(r.use).every(f => ok[f])) ok[k] = 1; }
    }
    return Object.keys(ok).filter(k => C.items[k].pay);
  },
  tick(now) {
    let changed = false;
    for (let i=0; i<C.orderSlots[DF.lv()-1]; i++) {
      const q = DF.S.orders[i];
      if (!q || (!q.items && now >= q.at)) { DF.S.orders[i] = make(i); changed = true; }
    }
    if (changed) DF.changed();
  },
  canSend(i) { const q = DF.S.orders[i]; return !!q?.items && Object.entries(q.items).every(([k,n]) => DF.count(k) >= n); },
  send(i) {
    if (!O.canSend(i)) return false;
    const q = DF.S.orders[i];
    DF.take(q.items); DF.earn(q.shell);
    DF.S.orders[i] = {at:DF.now()+DF.dur(K.sendSec)};
    DF.stat('order'); DF.addXP(q.xp); DF.sfx('coin'); DF.changed(); return true;
  },
  skip(i) {
    if (!DF.S.orders[i]?.items || DF.tutOn()) return false;
    DF.S.orders[i] = {at:DF.now()+DF.dur(K.skipSec)};
    DF.changed(); return true;
  }
};

DF.farm.register('orderboard', {
  create(s,box) {
    const g = s.add.graphics().fillStyle(0x6e6455,.75).fillPoints([{x:-32,y:-43},{x:86,y:16},{x:32,y:43},{x:-86,y:-16}],true);
    box.s = s; box.add([g, DF.farm.img(s,'bld_orderboard',180,160).setPosition(0,32)]);
  },
  update(box) {
    const ready = DF.S.orders.some((q,i) => O.canSend(i));
    if (ready && !box.mark) {
      box.mark = DF.farm.balloon(box.s,'bld_orderboard').setPosition(0,-110);
      box.mark.getAt(1).setVisible(false);
      box.mark.add(box.s.add.text(0,0,'!',{fontSize:'36px',fontStyle:'bold',color:'#c2451e'}).setOrigin(.5));
      box.add(box.mark);
    } else if (!ready && box.mark) { box.mark.destroy(); box.mark = null; }
  },
  tap() { DF.emit('panel', {name:'orders'}); }
});
})();
