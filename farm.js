// farm.js — สนาม กล้อง การแตะ วาง/ย้าย พื้น โซน แปลง คลัง
(() => {
const C = DF.CFG;
const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
const iso = (x,y) => ({x:(x-y)*64, y:(x+y)*32});
const center = (type,x,y) => { const [w,h] = C.size[type]; return iso(x+w/2, y+h/2); };
const cellAt = p => ({x:Math.floor((p.x/64 + p.y/32)/2), y:Math.floor((p.y/32 - p.x/64)/2)});
const inside = (c,type,x,y) => { const [w,h] = C.size[type]; return c.x>=x && c.x<x+w && c.y>=y && c.y<y+h; };
const cell = (x,y) => [iso(x,y), iso(x+1,y), iso(x+1,y+1), iso(x,y+1)];
const rhombus = (w,h) => [iso(-w/2,-h/2), iso(w/2,-h/2), iso(w/2,h/2), iso(-w/2,h/2)];
const fill = (g,pts,color,alpha=1) => g.fillStyle(color,alpha).fillPoints(pts,true);
const hash = (x,y,n=0) => { const s = Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453; return s-Math.floor(s); };
const tuft = (g,x,y,c) => g.fillStyle(c).fillTriangle(x-7,y,x-4,y-9,x-1,y).fillTriangle(x-3,y,x+1,y-13,x+3,y).fillTriangle(x+1,y,x+7,y-8,x+7,y);
const font = (size,color='#fff') => ({fontFamily:'Itim, sans-serif', fontSize:size+'px', color, resolution:2, stroke:color==='#fff'?'#33261a':'#fff', strokeThickness:4});
const blank = type => type === 'plot' ? {type,crop:null,t0:0,t1:0,fert:false}
  : type.startsWith('pen_') ? {type,n:1,fed:0,t0:0,t1:0} : {type,slots:C.slotBase,q:[]};
const allow = (act,o) => DF.tut?.allow?.(act,o) !== false;
const ripe = o => o.type === 'plot' && !!o.crop && DF.now() >= o.t1;

let sc, cam, ground, marks, signs = [], drawnZone = -1, last = 0, peek = {}, gest = null, pinch = null;
const views = new Map(), handlers = {}, balloons = new Set(), down = new Map();
const F = DF.farm = {};
F.shadow = (g,x,y,w,h) => g.fillStyle(0x1c1408,.14).fillEllipse(x,y,w,h).fillStyle(0x1c1408,.18).fillEllipse(x,y,w*.7,h*.7);
F.register = (type,h) => { handlers[type] = h; };
F.canPlace = (type,x,y,ignore) => DF.fits(DF.S,type,x,y,ignore);

// ---------- ปลูก ปุ๋ย เก็บ (ไม่อ้างฉาก จำลองใน Node ได้) ----------
F.plant = (uid,crop) => {
  const o = DF.obj(uid), c = C.crops[crop];
  if (!o || o.type !== 'plot' || o.crop || !c || DF.lv() < c.lv || !DF.pay(c.seed)) return false;
  const now = DF.now();
  Object.assign(o, {crop, t0:now, t1:now+DF.dur(c.sec,crop), fert:false});
  DF.stat('plant'); DF.sfx('plant'); DF.changed(); return true;
};
F.fertilize = uid => {
  const o = DF.obj(uid);
  if (!o || o.type !== 'plot' || !o.crop || o.fert || DF.now() >= o.t1) return false;
  if (!DF.take({fertilizer:1})) { DF.toast('ไม่มีปุ๋ย'); return false; }
  o.fert = true; DF.sfx('plant'); DF.changed(); return true;
};
F.harvest = uid => {
  const o = DF.obj(uid);
  if (!o || !ripe(o)) return false;
  const id = o.crop, c = C.crops[id], n = c.yield * (o.fert ? C.fertMult : 1);
  if (!DF.give({[id]:n})) return false;
  Object.assign(o, blank('plot'));
  DF.stat('harvest'); DF.addXP(c.xp); DF.sfx('harvest'); F.pop(uid,id,n); DF.changed(); return true;
};
const use = uid => !DF.rt.tool ? false : DF.rt.tool.k === 'seed' ? F.plant(uid,DF.rt.tool.id) : F.fertilize(uid);
F.setTool = tool => {
  DF.rt.tool = tool;
  if (!tool) { DF.rt.plotId = null; DF.emit('seedbar', null); return; }
  if (DF.rt.plotId != null) { use(DF.rt.plotId); DF.rt.plotId = null; }
};

// ---------- วาง / ย้าย ----------
const placed = () => {
  const p = DF.rt.placing;
  DF.emit('place', p ? {key:p.key, price:p.price, moving:p.moving, valid:p.valid} : null);
  F.sync();
};
const setPos = (x,y) => {
  const p = DF.rt.placing, [w,h] = C.size[p.type];
  x = clamp(x,0,10-w); y = clamp(y,0,12-h);
  if (x === p.x && y === p.y) return;
  p.x = x; p.y = y; p.valid = F.canPlace(p.type,x,y,p.uid); placed();
};
F.startPlace = key => {
  const q = DF.shop.quote(key);
  if (!q?.ok) { if (q) DF.toast(DF.shop.why[q.why]); return false; }
  let spot = null;
  if (key.startsWith('pen_') && !DF.S.objs.some(o => o.type.startsWith('pen_')) && F.canPlace(key,0,0)) spot = {x:0,y:0};
  if (!spot) {
    const m = sc ? cellAt({x:cam.scrollX+cam.width/2, y:cam.scrollY+cam.height/2}) : {x:3,y:3};
    // ยังไม่มีคอก: เว้น 3×3 ที่ (0,0) ไว้ให้คอกแรก
    const keep = key.startsWith('pen_') || DF.S.objs.some(o => o.type.startsWith('pen_')) ? [] : [{id:-2,type:'pen_maiasaura',x:0,y:0}];
    spot = DF.freeSpot({...DF.S, objs:[...DF.S.objs,...keep]},key,m.x,m.y) || DF.freeSpot(DF.S,key,m.x,m.y);
  }
  if (!spot) { DF.toast('ไม่มีที่ว่าง ซื้อที่ดินหรือย้ายของก่อน'); return false; }
  F.setTool(null);
  DF.rt.placing = {key, type:key, uid:null, price:q.price, moving:false, valid:true, ...spot};
  placed(); return true;
};
F.startMove = uid => {
  const o = DF.obj(uid); if (!o) return;
  F.setTool(null);
  DF.rt.placing = {key:o.type, type:o.type, uid, price:0, moving:true, valid:true, x:o.x, y:o.y};
  placed();
};
F.confirmPlace = () => {
  const p = DF.rt.placing; if (!p) return false;
  if (!F.canPlace(p.type,p.x,p.y,p.uid)) { DF.toast('วางตรงนี้ไม่ได้'); DF.sfx('error'); return false; }
  if (p.moving) { Object.assign(DF.obj(p.uid), {x:p.x, y:p.y}); DF.stat('move'); }
  else {
    const q = DF.shop.quote(p.key);
    if (!q.ok) { DF.toast(DF.shop.why[q.why]); return false; }
    DF.pay(q.price);
    DF.S.objs.push({id:DF.S.nextId++, ...blank(p.type), x:p.x, y:p.y});
  }
  DF.rt.placing = null; DF.sfx('place'); DF.emit('place', null); DF.changed(); return true;
};
F.cancelPlace = () => { DF.rt.placing = null; placed(); };

// ---------- ชิ้นส่วนภาพ ----------
F.img = (s,key,w,h) => { const i = s.add.image(0,0,DF.assets.tex(s,key)).setOrigin(.5,1); return i.setScale(Math.min(w/i.width, h/i.height)); };
F.balloon = (s,key,text) => {
  const g = s.add.graphics().fillStyle(0x1c1408,.25).fillCircle(2,5,31)
    .fillStyle(0xfff6dc).fillTriangle(-10,26,10,26,0,42).fillCircle(0,0,31).lineStyle(4,0xe8b52e).strokeCircle(0,0,28).lineStyle(2,0x33261a).strokeCircle(0,0,31);
  const c = s.add.container(0,0,[g, F.img(s,key,44,44).setOrigin(.5)]);
  if (text) c.add(s.add.text(10,6,text,font(20,'#c2451e')));
  balloons.add(c); return c.setScale(clamp(1/cam.zoom,1,1.8));
};
F.bar = (s,w) => {
  const g = s.add.graphics();
  return {node:g, set(p) {
    const v = w*clamp(p,0,1);
    g.clear().fillStyle(0x33261a).fillRoundedRect(-w/2-3,-3,w+6,18,8).fillStyle(0xe8a51e).fillRect(-w/2,0,v,12).fillStyle(0xfff0a0).fillRect(-w/2,1,v,4);
  }};
};
F.pop = (uid,id,n) => {
  const v = views.get(uid); if (!sc || !v) return;
  const c = sc.add.container(v.box.x, v.box.y-30, [F.img(sc,'icon_'+id,44,44), sc.add.text(18,-34,'+'+n,font(24))]).setDepth(2e5);
  sc.tweens.add({targets:c, y:c.y-70, alpha:0, duration:900, onComplete:() => c.destroy()});
};

const FRAME = {dino_maiasaura:[250,200], dino_triceratops:[270,190], dino_oviraptor:[180,190], bld_orderboard:[180,160]};
// ชนิดที่ยังไม่มี handler (ของขั้น 6) และคลัง
const DEF = {
  create(s,box,o) {
    const pen = o.type.startsWith('pen_'), key = pen ? 'dino_'+o.type.slice(4) : 'bld_'+o.type, [w,h] = C.size[o.type];
    const g = s.add.graphics(); fill(g, rhombus(w-.05,h-.05), 0x4a3b28, .8); fill(g, rhombus(w-.18,h-.18), pen ? 0xc9a45c : 0x94866e); fill(g, rhombus(w-.45,h-.45), pen ? 0xd6b36c : 0xaa9d84);
    F.shadow(g,0,(w+h)*16-28,w*80,h*34);
    const [fw,fh] = FRAME[key] || [230,210];
    box.add([g, F.img(s,key,fw,fh).setPosition(0, pen ? 40 : (w+h)*16 - (o.type==='orderboard'?16:8))]);
  },
  tap(o) {
    if (o.type !== 'storage') { DF.toast('ใช้ได้เมื่อมีไฟล์ขั้น 6'); return; }
    DF.emit('panel', {name:'storage', uid:o.id});
    if (!DF.ui) DF.toast(`คลัง ${DF.used()}/${DF.cap()}`);
  }
};
handlers.plot = {
  create(s,box) { box.soil = s.add.graphics(); box.add(box.soil); },
  update(box,o,now) {
    const done = !!o.crop && now >= o.t1, kind = [o.crop,done,o.fert].join();
    if (kind !== box.kind) {
      box.kind = kind; box.list.slice(1).forEach(c => c.destroy()); box.pic = box.dots = box.label = box.sway = null;
      const g = box.soil.clear(); fill(g, rhombus(.98,.98), 0x3d2a18); fill(g, rhombus(.92,.92), 0xa9784a); fill(g, rhombus(.82,.82), o.fert ? 0x4e3320 : 0x8a5a34);
      for (const k of [-.24,0,.24]) { const a = iso(-.34,k), b = iso(.34,k); g.lineStyle(7,0x33261a,.38).lineBetween(a.x,a.y,b.x,b.y).lineStyle(2,0xd9a86c,.6).lineBetween(a.x,a.y-4,b.x,b.y-4); }
      if (o.crop) F.shadow(g,0,13,64,24);
      if (o.fert) {
        box.dots = sc.add.graphics().fillStyle(0xe8b52e);
        for (const [x,y] of [[-28,0],[0,-14],[26,2],[2,15]]) box.dots.fillCircle(x,y,3);
        box.add(box.dots);
      }
      if (o.crop) {
        box.pic = F.img(sc, `crop_${o.crop}_${done?'ripe':'young'}`, done?120:84, done?140:84).setPosition(0,16);
        box.base = box.pic.scale; box.add(box.pic);
      }
      if (done) { box.sway = true; box.add(F.balloon(sc,'icon_'+o.crop, o.fert?'×2':'').setPosition(0,-100)); }
    }
    if (o.crop && !done) box.pic.setScale(box.base * (.7 + .3*clamp((now-o.t0)/(o.t1-o.t0),0,1)));
    if (box.dots) box.dots.setAlpha(Math.floor(now/400)%2 ? 1 : .4);
    const show = !!o.crop && !done && peek.id === o.id && now < peek.end;
    if (show && !box.label) { box.label = sc.add.text(0,-70,'',font(22)).setOrigin(.5); box.add(box.label); }
    if (box.label) box.label.setVisible(show).setText(DF.fmt(o.t1-now));
  }
};

function drawGround() {
  drawnZone = DF.S.zone; ground.clear(); signs.forEach(s => s.destroy()); signs = [];
  for (let x=-6;x<17;x++) for (let y=-6;y<19;y++) if ((x<0||y<0||x>9||y>11) && hash(x,y)>.55) { const p = iso(x+hash(x,y,1),y+hash(x,y,2)); tuft(ground,p.x,p.y,0x34502a); tuft(ground,p.x+9,p.y+5,0x50743a); }
  const a = iso(0,12), b = iso(10,12), c = iso(10,0), down = q => ({x:q.x,y:q.y+26});
  fill(ground,[a,b,down(b),down(a)],0x7a5230); fill(ground,[b,c,down(c),down(b)],0x5c3c22);
  C.zones.forEach((z,i) => {
    const own = i <= drawnZone;
    for (let x=z.x;x<z.x+z.w;x++) for (let y=z.y;y<z.y+z.h;y++) {
      fill(ground, cell(x,y), own ? ((x+y)%2 ? 0x769a44 : 0x7fa34a) : ((x+y)%2 ? 0x5e6b45 : 0x63704a));
      const q = iso(x+.5,y+.5);
      for (let n=0;n<3;n++) tuft(ground, q.x+(hash(x,y,n)-.5)*70, q.y+(hash(y,x,n+5)-.5)*34, own ? (n ? 0x628837 : 0x9cc25c) : 0x4c5838);
      if (own && hash(x,y,9)>.78) for (const [dx,dy] of [[0,0],[10,4],[-7,7]]) ground.fillStyle(hash(x,y,11)>.5 ? 0xfff2c4 : 0xf0a53c).fillRect(q.x+dx,q.y+dy,4,4);
    }
    if (own) return;
    const p = iso(z.x+z.w/2, z.y+z.h/2);
    const t = sc.add.text(p.x,p.y,`🔒 LV${z.lv}  🐚 ${z.price}`, {...font(24), backgroundColor:'#6b4a2b', padding:{x:12,y:8}}).setOrigin(.5).setDepth(5e4);
    t.zone = i; signs.push(t);
  });
}
function deco() {   // ต้นไม้รอบแผนที่ (เฉพาะเมื่อมีรูปจริง)
  const names = Object.keys(C.crops);
  for (let i=-1, k=0; i<=13; i+=2) for (const [x,y] of [[-1,i],[11,i],[i,-1],[i,13]]) {
    const key = `crop_${names[k++%4]}_ripe`;
    if (x > 11 || DF.assets.missing.includes(key)) continue;
    const p = iso(x,y); F.shadow(sc.add.graphics().setDepth(p.y-1),p.x,p.y-6,90,34); F.img(sc,key,120,140).setPosition(p.x,p.y).setDepth(p.y);
  }
}
F.sync = () => {
  if (!sc) return;
  const S = DF.S, p = DF.rt.placing, now = DF.now(), seen = new Set();
  if (S.zone !== drawnZone) drawGround();
  const list = p && !p.moving ? [...S.objs, {...blank(p.type), id:-1, x:p.x, y:p.y}] : S.objs;
  for (const o of list) {
    seen.add(o.id);
    const h = handlers[o.type] || DEF;
    let v = views.get(o.id);
    if (v && v.type !== o.type) { v.box.destroy(); v = null; }
    if (!v) { v = {type:o.type, box:sc.add.container(0,0)}; h.create?.(sc,v.box,o); views.set(o.id,v); }
    const moving = !!p && (o.id === -1 || o.id === p.uid), at = moving ? p : o;
    const c = center(o.type,at.x,at.y), [w,d] = C.size[o.type];
    v.box.setPosition(c.x,c.y).setDepth(moving ? 1e5 : (at.x+at.y+w+d)*32).setAlpha(moving ? .7 : 1);
    h.update?.(v.box,o,now);
  }
  for (const [id,v] of views) if (!seen.has(id)) { v.box.destroy(); views.delete(id); }
  marks.clear();
  if (p) { const [w,h] = C.size[p.type]; for (let i=0;i<w;i++) for (let j=0;j<h;j++) fill(marks, cell(p.x+i,p.y+j), p.valid ? 0x52d14a : 0xe0482f, .55); }
};

// ---------- กล้อง และการแตะ ----------
const world = p => ({x:(p.x-cam.width/2)/cam.zoom + cam.scrollX + cam.width/2, y:(p.y-cam.height/2)/cam.zoom + cam.scrollY + cam.height/2});
const zoom = z => cam.setZoom(clamp(z,.4,1.6));
const pan = (dx,dy) => {
  cam.scrollX = clamp(cam.scrollX - dx/cam.zoom + cam.width/2, -968, 840) - cam.width/2;
  cam.scrollY = clamp(cam.scrollY - dy/cam.zoom + cam.height/2, -200, 904) - cam.height/2;
};
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y) || 1;
function objAt(w) {
  const c = cellAt(w);
  return DF.S.objs.find(o => inside(c,o.type,o.x,o.y)) ||
    DF.S.objs.filter(o => o.type !== 'plot' && views.get(o.id)?.box.getBounds().contains(w.x,w.y))
      .sort((a,b) => views.get(b.id).box.depth - views.get(a.id).box.depth)[0];
}
function stroke(g,x,y) {
  const o = objAt(world({x,y}));
  if (o?.type === 'plot' && allow('plot',o)) { if (g.mode === 'harvest') F.harvest(o.id); else use(o.id); }
}
function onDown(p) {
  if (p.downElement !== sc.game.canvas) return;
  for (const [id,q] of down) if (!q.isDown) down.delete(id);
  down.set(p.id,p);
  if (down.size > 1) {
    gest?.timer?.remove(); gest = null;
    const [a,b] = down.values();
    pinch = {d:dist(a,b), z:cam.zoom, mx:(a.x+b.x)/2, my:(a.y+b.y)/2};
    return;
  }
  pinch = null;
  const w = world(p), c = cellAt(w), pl = DF.rt.placing;
  const g = gest = {id:p.id, sx:p.x, sy:p.y, lx:p.x, ly:p.y, mode:null, o:pl ? null : objAt(w)};
  if (pl) { if (inside(c,pl.type,pl.x,pl.y)) g.grab = {x:c.x-pl.x, y:c.y-pl.y}; }
  else if (g.o && !DF.rt.tool) g.timer = sc.time.delayedCall(500, () => {
    if (gest !== g || g.mode || !allow('move',g.o)) return;
    g.grab = {x:c.x-g.o.x, y:c.y-g.o.y}; g.mode = 'item'; F.startMove(g.o.id);
  });
}
function onMove(p) {
  if (!down.has(p.id)) return;
  if (pinch) {
    if (down.size < 2) return;
    const [a,b] = down.values(), mx = (a.x+b.x)/2, my = (a.y+b.y)/2;
    if (allow('zoom')) zoom(pinch.z * dist(a,b) / pinch.d);
    if (allow('pan')) pan(mx-pinch.mx, my-pinch.my);
    pinch.mx = mx; pinch.my = my; return;
  }
  const g = gest; if (!g || g.id !== p.id) return;
  if (!g.mode) {
    if (Math.hypot(p.x-g.sx, p.y-g.sy) <= 10) return;
    g.timer?.remove();
    const plot = g.o?.type === 'plot' && allow('plot',g.o);
    g.mode = g.grab ? 'item' : plot && ripe(g.o) ? 'harvest' : plot && DF.rt.tool ? 'paint' : 'pan';
    if (g.mode === 'harvest' || g.mode === 'paint') stroke(g,g.sx,g.sy);
  }
  if (g.mode === 'pan') { if (allow('pan')) pan(p.x-g.lx, p.y-g.ly); }
  else if (g.mode === 'item') { if (DF.rt.placing) { const c = cellAt(world(p)); setPos(c.x-g.grab.x, c.y-g.grab.y); } }
  else {   // ลากเร็วก็ไม่ข้ามแปลง
    const n = Math.ceil(Math.hypot(p.x-g.lx, p.y-g.ly)/12) || 1;
    for (let i=1;i<=n;i++) stroke(g, g.lx+(p.x-g.lx)*i/n, g.ly+(p.y-g.ly)*i/n);
  }
  g.lx = p.x; g.ly = p.y;
}
function onUp(p) {
  if (!down.delete(p.id)) return;
  if (pinch) { if (!down.size) pinch = null; return; }
  const g = gest; if (!g || g.id !== p.id) return;
  g.timer?.remove(); gest = null;
  if (!g.mode) tap(world(p), g.o);
}
function tap(w,o) {
  if (DF.rt.placing) { const c = cellAt(w), [a,b] = C.size[DF.rt.placing.type]; setPos(c.x-(a>>1), c.y-(b>>1)); return; }
  const sign = signs.find(s => s.getBounds().contains(w.x,w.y));
  if (sign) {
    if (allow('obj')) { DF.emit('zone', sign.zone); if (!DF.ui) DF.toast('ซื้อที่ดินได้เมื่อมีร้านค้า (ขั้น 6)'); }
    return;
  }
  if (!o) { F.setTool(null); return; }
  if (o.type !== 'plot') { if (allow('obj',o)) { DF.sfx('tap'); (handlers[o.type] || DEF).tap?.(o); } return; }
  if (!allow('plot',o)) return;
  if (ripe(o)) { F.harvest(o.id); return; }
  if (o.crop) peek = {id:o.id, end:DF.now()+3000};
  if (DF.rt.tool) { use(o.id); F.sync(); return; }
  DF.sfx('tap');
  if (!DF.ui) { if (!o.crop) F.plant(o.id,'fern'); F.sync(); return; }
  DF.rt.plotId = o.id; DF.emit('seedbar', o.id); F.sync();
}

F.focus = uid => { const o = DF.obj(uid); if (!sc || !o) return; const c = center(o.type,o.x,o.y); cam.pan(c.x,c.y,400,'Sine.easeInOut'); };
F.screenPos = uid => {
  const o = DF.obj(uid); if (!sc || !o) return null;
  const c = center(o.type,o.x,o.y), z = cam.zoom;
  return {x:(c.x-cam.scrollX-cam.width/2)*z + cam.width/2, y:(c.y-cam.scrollY-cam.height/2)*z + cam.height/2, r:C.size[o.type][0]*64*z};
};

F.sceneConfig = {
  create() {
    sc = this; cam = this.cameras.main; views.clear(); drawnZone = -1;
    ground = this.add.graphics().setDepth(-1e5); marks = this.add.graphics().setDepth(9e4);
    cam.setBackgroundColor('#3F5A32').setZoom(clamp(Math.min(cam.width/720, cam.height/480), .5, 1.2));
    cam.centerOn(90,170);
    deco();
    this.scale.on('resize', (g,b,d,pw,ph) => { if (pw) { cam.scrollX += (pw-g.width)/2; cam.scrollY += (ph-g.height)/2; } });   // หมุนจอแล้วมุมมองไม่เลื่อน
    this.input.on('pointerdown',onDown).on('pointermove',onMove).on('pointerup',onUp).on('pointerupoutside',onUp)
      .on('wheel', (p,over,dx,dy) => { if (allow('zoom')) zoom(cam.zoom * (dy>0 ? .9 : 1.1)); });
    DF.on('change', F.sync); F.sync(); DF.emit('ready');
  },
  update(time) {
    const k = clamp(1/cam.zoom,1,1.8);
    balloons.forEach(b => { if (b.active) b.setScale(k); else balloons.delete(b); });
    views.forEach((v,id) => { if (v.box.sway) v.box.pic.angle = Math.sin(time/450+id)*3; });
    if (time - last > 200) { last = time; F.sync(); }
  }
};
})();
