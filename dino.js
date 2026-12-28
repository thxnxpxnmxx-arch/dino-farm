// dino.js — คอกไดโนเสาร์
(() => {
const C = DF.CFG, pen = o => C.pens[o.type.slice(4)];
// สีพื้นคอก, กรอบรูปไดโน กว้าง สูง
const LOOK = {maiasaura:[0xc9a45c,250,200], triceratops:[0x9a6b42,270,190], oviraptor:[0xd2b483,180,190]};

const D = DF.dino = {
  state: (o,now=DF.now()) => !o.fed ? 'hungry' : now < o.t1 ? 'busy' : 'ready',
  need: o => Object.fromEntries(Object.entries(pen(o).feed).map(([k,n]) => [k,n*o.n])),
  feed(uid) {
    const o = DF.obj(uid);
    if (!o?.type.startsWith('pen_') || o.fed) return false;
    if (!DF.take(D.need(o))) { DF.toast('อาหารไม่พอ'); return false; }
    const now = DF.now(), p = pen(o);
    Object.assign(o, {fed:o.n, t0:now, t1:now+DF.dur(p.sec,p.out)});
    DF.sfx('plant'); DF.changed(); return true;
  },
  collect(uid) {
    const o = DF.obj(uid);
    if (!o?.type.startsWith('pen_') || D.state(o) !== 'ready') return false;
    const p = pen(o), n = p.qty*o.fed, xp = p.xp*o.fed;
    if (!DF.give({[p.out]:n})) return false;
    o.fed = 0; DF.addXP(xp); DF.sfx('collect'); DF.farm.pop(uid,p.out,n); DF.changed(); return true;
  }
};

// รั้วไม้ครึ่งวง: ซ้าย → (0,dy) → ขวา
function fence(g,dy) {
  for (const [x1,y1,x2,y2] of [[-182,0,0,dy],[0,dy,182,0]]) {
    for (const [h,t,c] of [[12,8,0x3d2816],[12,4,0xa9743f],[25,8,0x3d2816],[25,4,0xc8955a]]) g.lineStyle(t,c).lineBetween(x1,y1-h,x2,y2-h);
    for (let k=0;k<=4;k++) { const x = x1+(x2-x1)*k/4, y = y1+(y2-y1)*k/4; g.fillStyle(0x3d2816).fillRect(x-6,y-34,12,36).fillStyle(0x9a6a3a).fillRect(x-4,y-32,8,32).fillStyle(0xd9ab70).fillRect(x-4,y-32,3,32); }
  }
}

for (const k in C.pens) DF.farm.register('pen_'+k, {
  create(s,box) {
    const g = s.add.graphics(), dia = (r,c) => g.fillStyle(c).fillPoints([{x:0,y:-91*r},{x:182*r,y:0},{x:0,y:91*r},{x:-182*r,y:0}],true);
    dia(1.05,0x4a3b28); dia(1,LOOK[k][0]);
    for (let i=0;i<46;i++) { const u = (i*.618)%1-.5, v = (i*.414)%1-.5, x = (u-v)*165, y = (u+v)*82, t = (i%3-1)*3; g.lineStyle(2,i%2 ? 0xf3d98b : 0x6b4a2b,.65).lineBetween(x-6,y+t,x+6,y-t); }
    if (k === 'maiasaura') g.lineStyle(10,0x8a6a2f).strokeEllipse(-92,16,66,30);   // รัง
    fence(g,-91);
    const front = s.add.graphics(); fence(front,91);
    box.s = s; box.herd = s.add.container(0,0); box.st = s.add.container(0,0);
    box.add([g, box.herd, front, box.st]);
  },
  update(box,o,now) {
    const s = box.s, F = DF.farm, [,w,h] = LOOK[k], p = C.pens[k];
    if (box.n !== o.n) {
      box.n = o.n;
      box.herd.list.forEach(i => s.tweens.killTweensOf(i)); box.herd.removeAll(true);
      for (const x of o.n > 1 ? [-70,70] : [0]) {
        const sh = s.add.graphics(); F.shadow(sh,x,32,w*(o.n>1?.5:.7),36); box.herd.add(sh);
        const i = F.img(s,'dino_'+k,w,h).setPosition(x,40);
        if (o.n > 1) i.setScale(i.scale*.75);
        box.herd.add(i);
        s.tweens.add({targets:i, scaleY:i.scaleY*1.03, duration:1100, yoyo:true, repeat:-1});
      }
    }
    const st = o.id < 0 ? '' : D.state(o,now), key = st + o.fed;
    if (box.kind !== key) {
      box.kind = key; box.st.removeAll(true); box.bar = null;
      if (st === 'busy') { box.bar = F.bar(s,90); box.bar.node.setPosition(0,-150); box.st.add(box.bar.node); }
      else if (st) {
        const ready = st === 'ready';
        box.st.add(F.balloon(s, 'icon_'+(ready ? p.out : Object.keys(p.feed)[0]), ready ? '×'+p.qty*o.fed : '').setPosition(0,-150));
      }
    }
    box.bar?.set((now-o.t0)/(o.t1-o.t0));
  },
  tap(o) { if (!D.collect(o.id)) DF.emit('panel', {name:'pen', uid:o.id}); }
});
})();
