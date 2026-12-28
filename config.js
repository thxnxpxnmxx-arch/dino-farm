// config.js — ตัวเลขทั้งหมดของเกม + ระบบอีเวนต์
window.DF = window.DF || {};
DF.rt = {test:/[?&]test=1\b/.test(window.location?.search || ''), offset:0, tool:null, plotId:null, placing:null};
DF._ev = {};
DF.on = (ev,fn) => (DF._ev[ev] = DF._ev[ev] || []).push(fn);
DF.emit = (ev,data) => (DF._ev[ev] || []).forEach(fn => fn(data));
DF.log = msg => { const b = window.document?.getElementById('debug'); if (b) { b.classList.remove('hide'); b.textContent += msg + '\n'; } };
if (DF.rt.test) {
  window.addEventListener?.('error', e => DF.log(`${e.message} @${(e.filename||'').split('/').pop()}:${e.lineno}`));
  window.addEventListener?.('unhandledrejection', e => DF.log(String(e.reason)));
}
(() => {
const items = {}, crops = {}, recipes = {}, pens = {};
// รหัส, ชื่อ, สีกล่อง, lv, ราคาขาย, ออเดอร์จ่าย, ออเดอร์ XP, ขอต่ำสุด, ขอสูงสุด
[['fern','ใบเฟิร์น',0x4f8a3a,1,1,2,2,4,8],['fern_flour','แป้งเฟิร์น',0x8fae5f,1,4,6,5,2,4],
 ['egg','ไข่',0xc9b48a,2,6,9,6,2,4],['egg_bread','ขนมปังไข่',0xc88a35,3,16,27,20,1,3],
 ['cycad','ผลปรง',0xc2451e,4,4,6,4,3,6],['cycad_flour','แป้งปรง',0xc98a5c,4,12,18,12,1,3],
 ['fertilizer','ปุ๋ย',0x5a3d22,5,6],['fern_mat','เสื่อเฟิร์น',0x7d8f42,6,9,14,10,1,3],
 ['ginkgo','ผลแปะก๊วย',0xd6a21f,7,9,12,8,3,6],['ginkgo_cake','เค้กแปะก๊วย',0xb98a2a,7,45,77,50,1,2],
 ['feather','ขนนก',0x4a7fa5,8,30,45,30,1,2],['feather_cloak','ผ้าคลุมขนนก',0x2f5d7a,8,75,128,90,1,1],
 ['pine','ลูกสน',0x7a5330,9,18,24,18,2,4],['pine_pie','พายลูกสน',0x9a5a22,9,85,145,105,1,2]
].forEach(([k,name,color,lv,sell,pay,xp,a,b]) => items[k] = pay ? {name,color,lv,sell,pay,xp,qty:[a,b]} : {name,color,lv,sell});
[['fern',0,60,1,1],['cycad',4,180,2,4],['ginkgo',8,360,4,7],['pine',18,900,9,9]]
  .forEach(([k,seed,sec,xp,lv]) => crops[k] = {seed,sec,yield:2,xp,lv});
[['fern_flour','mortar',{fern:2},20,1,1],['cycad_flour','mortar',{cycad:2},60,2,4],
 ['egg_bread','oven',{fern_flour:1,egg:1},90,4,3],['ginkgo_cake','oven',{cycad_flour:1,ginkgo:2},240,10,7],
 ['pine_pie','oven',{cycad_flour:1,pine:2,egg:1},300,20,9],['fern_mat','loom',{fern:4},120,3,6],
 ['feather_cloak','loom',{fern_mat:2,feather:1},360,20,8]
].forEach(([k,at,use,sec,xp,lv]) => recipes[k] = {at,use,sec,xp,lv});
[['maiasaura','Maiasaura',2,0,2000,{fern:3},'egg',1,90,1],
 ['triceratops','Triceratops',5,250,3500,{cycad:3},'fertilizer',2,240,2],
 ['oviraptor','Oviraptor',8,1500,6000,{ginkgo:2},'feather',1,420,8]
].forEach(([k,n,lv,price,price2,feed,out,qty,sec,xp]) => pens[k] = {name:'คอก '+n,lv,price,price2,feed,out,qty,sec,xp});

DF.CFG = {
  startShell:20, testSpeed:60, fertMult:2, dino2Lv:10, capMinLv:3,
  xpLv:[0,10,210,450,1150,2300,3800,5800,9000,13300],
  plotMax:[4,6,8,8,10,12,14,14,16,18],
  orderSlots:[2,2,2,3,3,3,3,4,4,4],
  plotPrice:[0,0,0,0,10,15,30,40,80,100,150,180,250,300,450,550,800,1000],
  caps:[30,45,60,80,100,125,150], capPrice:[50,120,250,500,900,1500],
  items, crops, recipes, pens,
  machines:{mortar:{name:'ครกหิน',lv:1,price:0}, oven:{name:'เตาหิน',lv:3,price:60}, loom:{name:'กี่ทอ',lv:6,price:400}},
  slotBase:2, slotBuy:[{price:150,lv:5},{price:600,lv:9}],
  zones:[{x:0,y:0,w:7,h:6,lv:1,price:0},{x:7,y:0,w:3,h:6,lv:4,price:200},
         {x:0,y:6,w:10,h:3,lv:7,price:800},{x:0,y:9,w:10,h:3,lv:9,price:2500}],
  size:{plot:[1,1],storage:[2,2],orderboard:[2,1],mortar:[2,2],oven:[2,2],loom:[2,2],
        pen_maiasaura:[3,3],pen_triceratops:[3,3],pen_oviraptor:[3,3]},
  orders:{first:{items:{fern_flour:1},shell:10,xp:8}, sendSec:10, skipSec:60,
    easy:['fern','fern_flour','egg','cycad','cycad_flour','fern_mat','ginkgo'],
    types:[{lv:1,p:[1]},{lv:3,p:[.5,.5]},{lv:6,p:[.25,.5,.25]}],
    capRatio:.6, bigLv:10, bigSlot:3, bigQty:2, bigPay:1.5},
  fast:{ids:['fern','fern_flour','egg'],sec:5},
  // ชื่อรูป 30 ไฟล์ ตรงกับ gemini_images.md
  images:[...Object.keys(items).map(k => 'icon_'+k),
    ...Object.keys(crops).flatMap(k => [`crop_${k}_young`, `crop_${k}_ripe`]),
    ...Object.keys(pens).map(k => 'dino_'+k),
    'bld_mortar','bld_oven','bld_loom','bld_storage','bld_orderboard']
};
})();
