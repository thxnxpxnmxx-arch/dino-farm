// production.js — ครกหิน เตาหิน กี่ทอ (มีคิว)
(() => {
const C = DF.CFG;
const WHY = {lv:'เลเวลยังไม่ถึง', slot:'คิวเต็ม', item:'วัตถุดิบไม่พอ'};

const P = DF.prod = {
  list: type => Object.keys(C.recipes).filter(r => C.recipes[r].at === type),
  check(uid,rid) {
    const o = DF.obj(uid), r = C.recipes[rid];
    const why = !o?.q || r?.at !== o.type || DF.lv() < r.lv ? 'lv' : o.q.length >= o.slots ? 'slot'
      : Object.entries(r.use).some(([k,n]) => DF.count(k) < n) ? 'item' : null;
    return {ok:!why, why};
  },
  add(uid,rid) {
    const {ok,why} = P.check(uid,rid);
    if (!ok) { DF.toast(WHY[why]); return false; }
    const o = DF.obj(uid), r = C.recipes[rid], t0 = Math.max(DF.now(), o.q[o.q.length-1]?.t1 || 0);
    DF.take(r.use); o.q.push({r:rid, t0, t1:t0+DF.dur(r.sec,rid)});
    DF.sfx('place'); DF.changed(); return true;
  },
  doneCount: (o,now=DF.now()) => o.q.filter(j => now >= j.t1).length,
  collect(uid) {
    const o = DF.obj(uid); let n = 0;
    while (o?.q?.[0] && DF.now() >= o.q[0].t1) {
      const id = o.q[0].r;
      if (!DF.give({[id]:1})) break;
      o.q.shift(); n++; DF.addXP(C.recipes[id].xp); DF.farm.pop(uid,id,1);
    }
    if (n) { DF.sfx('collect'); DF.changed(); }
    return n;
  }
};

for (const type in C.machines) DF.farm.register(type, {
  create(s,box) {
    const g = s.add.graphics().fillStyle(0x6e6455,.75).fillPoints([{x:0,y:-59},{x:118,y:0},{x:0,y:59},{x:-118,y:0}],true);
    box.s = s; box.st = s.add.container(0,0);
    box.add([g, DF.farm.img(s,'bld_'+type,230,210).setPosition(0,56), box.st]);
  },
  update(box,o,now) {
    const s = box.s, F = DF.farm, done = P.doneCount(o,now), job = o.q[done];
    const key = [done, done && o.q[0].r, !!job].join();
    if (box.kind !== key) {
      box.kind = key;
      if (box.puff) s.tweens.killTweensOf(box.puff);
      box.st.removeAll(true); box.bar = box.puff = null;
      if (job) {   // กำลังทำ: ควัน + หลอดเวลา
        box.puff = s.add.circle(40,-110,10,0xeeeeee,.8);
        s.tweens.add({targets:box.puff, y:-170, alpha:0, scale:2, duration:1400, repeat:-1});
        box.bar = F.bar(s,80); box.bar.node.setPosition(0,66);
        box.st.add([box.puff, box.bar.node]);
      }
      if (done) box.st.add(F.balloon(s,'icon_'+o.q[0].r, done > 1 ? '×'+done : '').setPosition(0,-130));
    }
    if (job) box.bar.set((now-job.t0)/(job.t1-job.t0));
  },
  tap(o) { if (!P.collect(o.id)) DF.emit('panel', {name:'machine', uid:o.id}); }
});
})();
