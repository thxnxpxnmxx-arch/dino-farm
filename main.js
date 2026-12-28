// main.js — ฟังก์ชันแกน ร้านค้า รูป เสียง บูต
(() => {
const C = DF.CFG, $ = id => document.getElementById(id);
const sum = m => Object.values(m).reduce((a,b) => a+b, 0);

DF.now = () => Date.now() + DF.rt.offset;
DF.tutOn = () => DF.S.tut <= 8;
DF.dur = (sec,out) => (DF.tutOn() && C.fast.ids.includes(out) ? C.fast.sec : sec) * 1000 / (DF.rt.test ? C.testSpeed : 1);
DF.lv = () => C.xpLv.filter(x => DF.S.xp >= x).length;
DF.count = id => DF.S.inv[id] || 0;
DF.used = () => sum(DF.S.inv);
DF.cap = () => C.caps[DF.S.capLv];
DF.take = m => {
  if (!Object.entries(m).every(([k,n]) => DF.count(k) >= n)) return false;
  for (const k in m) DF.S.inv[k] = DF.count(k) - m[k];
  return true;
};
DF.give = m => {
  if (DF.used() + sum(m) > DF.cap()) { DF.emit('full'); DF.toast('คลังเต็ม'); return false; }
  for (const k in m) { DF.S.inv[k] = DF.count(k) + m[k]; DF.stat('make:'+k, m[k]); }
  return true;
};
DF.pay = n => { if (DF.S.shell < n) { DF.toast('🐚 ไม่พอ'); return false; } DF.S.shell -= n; return true; };
DF.earn = n => { DF.S.shell += n; };
DF.addXP = n => { let l = DF.lv(); DF.S.xp += n; while (l < DF.lv()) { DF.sfx('levelup'); DF.emit('levelup', ++l); } };
DF.stat = (k,n=1) => { DF.S.stats[k] = (DF.S.stats[k] || 0) + n; };
DF.obj = uid => DF.S.objs.find(o => o.id === uid);
DF.has = type => DF.S.objs.find(o => o.type === type) || null;
DF.changed = () => { DF.save.queue(); DF.emit('change'); };
DF.fmt = ms => {
  const s = Math.max(0, Math.ceil(ms/1000)), h = s/3600|0, p = n => String(n).padStart(2,'0');
  return (h ? h+':'+p(s/60%60|0) : s/60|0) + ':' + p(s%60);
};
DF.toast = msg => DF.emit('toast', msg);
DF.unlocksAt = lv => {
  const r = [], add = (icon,name) => r.push({icon,name});
  for (const k in C.items) if (C.items[k].lv === lv) add('icon_'+k, C.items[k].name);
  for (const k in C.machines) if (C.machines[k].lv === lv) add('bld_'+k, C.machines[k].name);
  for (const k in C.pens) if (C.pens[k].lv === lv) add('dino_'+k, C.pens[k].name);
  C.zones.forEach((z,i) => { if (i && z.lv === lv) add('zone', 'ที่ดินโซน '+i); });
  C.slotBuy.forEach((b,i) => { if (b.lv === lv) add('slot', 'ช่องคิวที่ '+(i+3)); });
  if (lv === C.capMinLv) add('bld_storage', 'อัปเกรดคลัง');
  if (lv === C.dino2Lv) { add('dino_maiasaura','ไดโนตัวที่ 2'); add('badge','ออเดอร์ใหญ่ + ตราเจ้าฟาร์มดึกดำบรรพ์'); }
  return r;
};

const WHY = {lv:'เลเวลยังไม่ถึง', max:'มีครบแล้ว', need:'ต้องมีคอกหรือเครื่องก่อน', shell:'🐚 ไม่พอ'};
DF.shop = {
  why: WHY,
  quote(key) {
    const S = DF.S; let name, icon, price = 0, lv = 1, max = false, need = false, m;
    if (key === 'plot') {
      const n = S.objs.filter(o => o.type === 'plot').length;
      name = 'แปลง'; icon = 'crop_fern_young'; max = n >= C.plotPrice.length; price = C.plotPrice[n]; lv = C.plotMax.findIndex(v => v > n) + 1;
    } else if (C.machines[key]) { ({name,price,lv} = C.machines[key]); icon = 'bld_'+key; max = !!DF.has(key); }
    else if ((m = key.match(/^(pen|dino2)_(\w+)$/)) && C.pens[m[2]]) {
      const p = C.pens[m[2]], pen = DF.has('pen_'+m[2]); icon = 'dino_'+m[2];
      if (m[1] === 'pen') { ({name,price,lv} = p); max = !!pen; }
      else { name = p.name+' ตัวที่ 2'; price = p.price2; lv = C.dino2Lv; need = !pen; max = pen?.n >= 2; }
    } else if (key.startsWith('slot_') && C.machines[key.slice(5)]) {
      const t = key.slice(5), mc = DF.has(t), b = C.slotBuy[mc ? mc.slots - C.slotBase : 0];
      name = 'ช่องคิว '+C.machines[t].name; icon = 'bld_'+t; need = !mc; max = !b; if (b) ({price,lv} = b);
    } else if (key === 'cap') { name = 'ความจุคลัง'; icon = 'bld_storage'; max = S.capLv >= C.capPrice.length; price = C.capPrice[S.capLv]; lv = C.capMinLv; }
    else if (key === 'zone') { const z = C.zones[S.zone+1]; name = 'ที่ดินโซน '+(S.zone+1); icon = 'zone'; max = !z; if (z) ({price,lv} = z); }
    else return null;
    const why = max ? 'max' : DF.lv() < lv ? 'lv' : need ? 'need' : S.shell < price ? 'shell' : null;
    return {name, icon, price, lv, ok:!why, why};
  },
  buy(key) {
    if (!/^(dino2_|slot_|cap$|zone$)/.test(key)) return false;
    const q = this.quote(key);
    if (!q?.ok) { if (q) DF.toast(WHY[q.why]); return false; }
    DF.pay(q.price);
    if (key === 'cap') DF.S.capLv++;
    else if (key === 'zone') DF.S.zone++;
    else if (key.startsWith('slot_')) DF.has(key.slice(5)).slots++;
    else DF.has('pen_'+key.slice(6)).n = 2;
    DF.sfx('coin'); DF.changed(); return true;
  },
  sell(id,n) {
    const it = C.items[id]; n = Math.floor(n);
    if (!it || !(n > 0) || !DF.take({[id]:n})) return false;
    DF.earn(it.sell*n); DF.sfx('coin'); DF.changed(); return true;
  }
};

// ---------- รูป: ลบพื้นชมพู ตัดขอบ ย่อ ≤512 ----------
const canvas = (w,h) => Object.assign(document.createElement('canvas'), {width:w, height:h});
const find = key => ['.png.JPEG','.png.jpeg','.png.JPG','.png.jpg','.JPEG','.jpeg','.jpg','.JPG','.png','.PNG','.png.png','.webp'].reduce((p,ext) => p.catch(() => new Promise((ok,no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = key+ext; })), Promise.reject());
function clean(img) {
  const k = Math.min(1, 1024/Math.max(img.width,img.height)), w = Math.round(img.width*k), h = Math.round(img.height*k);
  const c = canvas(w,h), g = c.getContext('2d', {willReadFrequently:true}); g.imageSmoothingQuality = 'high'; g.drawImage(img,0,0,w,h);
  const data = g.getImageData(0,0,w,h), d = data.data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const i = (y*w+x)*4, m = Math.min(d[i],d[i+2]) - d[i+1];
    if (m > 90) d[i+3] = 0; else if (m > 40) { d[i+3] *= (90-m)/50; d[i] -= m; d[i+2] -= m; }
    if (x > w*.9 && y > h*.9) d[i+3] = 0;   // กันลายน้ำ
    if (d[i+3] > 8) { x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,y); y1 = Math.max(y1,y); }
  }
  if (x1 < 0) throw Error('รูปว่าง');
  g.putImageData(data,0,0);
  const cw = x1-x0+1, ch = y1-y0+1, s = Math.min(1, 512/Math.max(cw,ch));
  const out = canvas(Math.max(1,Math.round(cw*s)), Math.max(1,Math.round(ch*s)));
  Object.assign(out.getContext('2d'), {imageSmoothingQuality:'high'}).drawImage(c,x0,y0,cw,ch,0,0,out.width,out.height);
  c.width = c.height = 0;   // คืนหน่วยความจำ (iPhone)
  return out;
}
const A = DF.assets = {
  missing:[], cache:{},
  box(key) {   // กล่องสีแทนรูปที่หาย
    const id = key.replace(/^(icon|crop|dino|bld)_|_(young|ripe)$/g,''), it = C.items[id];
    const c = canvas(128,128), g = c.getContext('2d');
    g.fillStyle = it ? '#'+it.color.toString(16).padStart(6,'0') : key.startsWith('dino') ? '#667a45' : '#8d7b66';
    g.fillRect(14,14,100,114);
    g.fillStyle = '#fff'; g.font = '22px Itim, sans-serif'; g.textAlign = 'center';
    g.fillText(it?.name || id, 64, 78, 94);
    return c;
  },
  canvas: key => A.cache[key] || (A.cache[key] = A.box(key)),
  url: key => A.canvas(key).toDataURL(),
  tex(scene,key) { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, A.canvas(key)); return key; },
  load(onProgress) {
    let n = 0;
    return Promise.all(C.images.map(key => find(key).then(img => { A.cache[key] = clean(img); })
      .catch(e => { A.missing.push(key); A.why = A.why || e?.message || 'ไม่พบไฟล์'; }).then(() => onProgress?.(++n/C.images.length))));
  }
};

// ---------- เสียง ----------
let ac, bgm;
const TONES = {tap:[440], plant:[300,420], harvest:[520,780], collect:[600,800], coin:[900,1300], place:[200,300], levelup:[520,660,780,1040], error:[180,130]};
DF.sfx = name => {
  if (!ac || !DF.S.set.sfx) return;
  if (ac.state !== 'running') ac.resume()?.catch(() => {});   // เสียงหายหลังสลับแอป
  (TONES[name] || []).forEach((f,i) => {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i*.07;
    o.frequency.value = f; g.gain.setValueAtTime(.1,t); g.gain.exponentialRampToValueAtTime(.001,t+.1);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t+.1);
  });
};
DF.music = on => {
  DF.S.set.music = !!on; DF.save.queue();
  if (!window.Audio) return;
  if (!bgm) { bgm = new Audio('bgm.mp3'); bgm.loop = true; bgm.volume = .35; }
  if (on) bgm.play()?.catch(() => {}); else bgm.pause();
};

// ---------- ปุ่มชั่วคราวตอนยังไม่มี ui.js ----------
function mini() {
  if (DF.ui) return;
  const hud = () => { $('hud').innerHTML = `<b class="card">LV${DF.lv()}</b><b class="card">🐚 ${DF.S.shell}</b><b class="card">📦 ${DF.used()}/${DF.cap()}</b>`; };
  DF.on('change', hud); hud();
  $('bar').innerHTML = '<button class="btn">＋ แปลง</button><button class="btn main">ขายหมด</button>';
  $('bar').firstChild.onclick = () => DF.farm.startPlace('plot');
  $('bar').lastChild.onclick = () => Object.entries(DF.S.inv).forEach(([k,n]) => n && DF.shop.sell(k,n));
  DF.on('place', p => {
    const b = $('placebar'); b.classList.toggle('hide', !p); $('bar').classList.toggle('hide', !!p);
    if (!p) return;
    b.innerHTML = `<button class="btn">✕ ยกเลิก</button><button class="btn main ${p.valid?'':'off'}">✓ ยืนยัน${p.price?' 🐚'+p.price:''}</button>`;
    b.firstChild.onclick = () => DF.farm.cancelPlace();
    b.lastChild.onclick = () => DF.farm.confirmPlace();
  });
  let t;
  DF.on('toast', msg => {
    $('toast').innerHTML = '<b class="card"></b>'; $('toast').firstChild.textContent = msg;
    clearTimeout(t); t = setTimeout(() => { $('toast').innerHTML = ''; }, 2000);
  });
  DF.on('levelup', l => DF.toast('เลเวล '+l+'!'));
}

// ---------- บูต ----------
async function boot() {
  await A.load(p => { $('loadfill').style.width = p*100+'%'; });
  DF.S = DF.save.load();
  // ป้ายเช็กเวอร์ชันชั่วคราว
  const v = document.createElement('div');
  v.textContent = 'v3 · ' + (A.missing.length ? `รูปหาย ${A.missing.length}/${C.images.length}: ${A.missing[0]} (${A.why})` : 'รูปครบ');
  v.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top) + 72px);z-index:999;font:12px sans-serif;color:#fff;background:#000a;padding:3px 6px;pointer-events:none';
  document.body.append(v);
  if (DF.rt.test && A.missing.length) DF.log('รูปที่หาย: ' + A.missing.join(' '));
  DF.orders?.init?.(); DF.ui?.init?.(); DF.tut?.init?.();
  DF.on('ready', () => {
    $('load').classList.add('hide'); mini();
    setInterval(() => { const now = DF.now(); DF.orders?.tick?.(now); DF.emit('tick', now); }, 250);
  });
  DF.game = new Phaser.Game({type:Phaser.AUTO, parent:'game', disableContextMenu:true,
    scale:{mode:Phaser.Scale.RESIZE, width:'100%', height:'100%'}, input:{activePointers:3}, scene:DF.farm.sceneConfig});
  setInterval(DF.save.write, 10000);
  addEventListener('pagehide', DF.save.write);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { DF.save.write(); bgm?.pause(); }
    else if (DF.S.set.music) bgm?.play()?.catch(() => {});
  });
  addEventListener('pointerup', () => {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {}
    if (DF.S.set.music) DF.music(true);
  }, {once:true});
}
if (window.Phaser) boot();
else if (window.document) $('load').textContent = 'โหลด Phaser ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วรีเฟรช';
})();
