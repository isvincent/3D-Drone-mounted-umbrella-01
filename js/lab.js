// 構造展示館：可爆炸拆解、逐件點選的 2 倍大無人機傘模型
import * as THREE from 'three';
import gsap from 'gsap';
import { part, fuse, mats, box, rbox, cyl, sph, tor, rod, canvas, screen, sign, FONT } from './util.js';
import { blade, clothTex } from './drone.js';
const V = THREE.Vector3;
/** 每個零件：id、名稱、一句重點、詳細說明（也是語音稿）、拆解位移 */
export const PARTS = [
  { id: 'cap', name: '感測頂蓋', sum: '看天氣，也看頭頂有沒有東西', y: .68, facts: ['雨滴、光線、上視距離'], text: '最上面是感測頂蓋。雨滴感測器用紅外線的反射變化，判斷有沒有水滴和雨有多大，汽車的自動雨刷也是類似的原理。旁邊的光線感測器判斷白天黑夜，上視距離感測器負責找頂棚和樹枝。' },
  { id: 'arms', name: '旋臂與馬達', sum: '四具旋翼，兩兩反轉', y: .47, facts: ['旋翼半徑 13 公分', '相鄰旋翼轉向相反'], text: '四支碳纖維旋臂可以伸縮，末端是無刷馬達和旋翼。相鄰的旋翼轉向相反，扭力互相抵銷，機身才不會自己打轉。外圈的保護環，避免槳葉碰到手指和樹枝。' },
  { id: 'fc', name: '飛行控制板', sum: '每秒計算數百次的平衡感', y: .33, facts: ['加速度計、陀螺儀', '氣壓計、定位模組'], text: '綠色的電路板是飛行控制板，也就是無人機的小腦。加速度計和陀螺儀量測傾斜和轉動，氣壓計估計高度變化。它每秒重複計算數百次，決定四顆馬達各要轉多快。' },
  { id: 'batt', name: '電池模組', sum: '90 瓦時，最重的零件', y: .17, facts: ['概念值 90 Wh', '約可懸停 40 分鐘'], text: '中間六顆圓柱是鋰電池，設定容量九十瓦時。以常見電芯換算，大約就要零點四五公斤，占了整機重量的三分之一。電池加大可以飛久一點，但是變重之後，每一分鐘也更耗電。' },
  { id: 'shell', name: '防水機身', sum: '擋水、散熱，也固定所有零件', y: .03, facts: ['概念重量 1.4 公斤（含電池）'], text: '白色機身把怕水的電子零件包起來。難的地方是，既要擋住雨水，又要讓馬達控制器散熱。所以散熱孔開在側面朝下的位置，雨水不容易流進去。' },
  { id: 'canopy', name: '傘面與傘骨', sum: '130 公分，可伸長到 184 公分', y: -.08, facts: ['八支可伸長傘骨', '白色安全邊與反光條'], text: '傘面由八支傘骨撐開，直徑一百三十公分，雙人模式可以伸長到一百八十四公分。展示模型特別切開一角，讓你看見傘骨。傘緣的白邊和反光條，讓夜間的駕駛更容易看到。' },
  { id: 'cam', name: '追蹤相機', sum: '認得主人，畫面不離開機身', y: -.5, facts: ['下視廣角', '影像只在機上處理'], text: '下方的小球是追蹤相機，配合使用者的手環，估計人的位置和行進方向。相機一直朝下拍，容易有隱私疑慮，所以概念設計要求影像只在機上即時處理，不儲存，也不上傳。' },
  { id: 'lamp', name: '環形燈', sum: '照亮腳邊，讓車子看見你', y: -.61, facts: ['約 5 瓦', '天黑自動點亮'], text: '環形燈在天黑時自動點亮。光線向下照著腳邊，不會刺到迎面走來的人，同時把整個傘面映成一盞燈籠，提高能見度。它只用五瓦，和旋翼的一百多瓦相比，非常省電。' },
  { id: 'latch', name: '收納接頭', sum: '對準、鎖定、充電一次完成', y: -.75, facts: ['磁吸導正', '接點充電'], text: '最底下是收納接頭。回家的時候，磁鐵先把機身導正到伸縮桿中央，機械鎖扣住，充電接點也同時接通。一定要先鎖好，旋翼才會停下來。' },
];
export class Lab {
  constructor(world) {
    this.w = world; const B = world.B, x = this.x = -18.5, z = this.z = 20; this.k = 0; this.sel = -1; this.spin = 1; this.a = 0;
    // 展館
    B.add('matte', rbox(7, .16, 5.8, .04), '#e7e6df', [x, .2, z + .1]); B.add('satin', rbox(7.2, .16, 6, .05), '#f4f5f1', [x, 4.38, z + .1]); B.add('satin', box(7.24, .1, 6.04), '#f2542d', [x, 4.27, z + .1]); for (const a of [-3.3, 3.3]) for (const b of [-2.7, 2.8]) B.add('metal', cyl(.06, .06, 4.1, 12), '#46524f', [x + a, 2.3, z + b]);
    B.add('satin', box(6.6, 3.9, .14), '#5b7d7c', [x, 2.3, z + 2.85]); for (const a of [-2, 0, 2]) B.add('lamp', box(1.2, .03, .12), '#fff3dc', [x + a, 4.2, z - 1.2]);
    const sg = sign('無人機傘構造館', 4, .52, '#22343a', '#fff', { px: 128 }); sg.rotation.y = Math.PI; sg.position.set(x, 3.85, z + 2.77); world.root.add(sg); world.nightMats.push([sg.material, .9, .4]);
    const s2 = sign('無人機傘構造館', 3.4, .42, '#f2542d', '#fff', { px: 128 }); s2.rotation.y = Math.PI; s2.position.set(x, 4.62, z - 2.92); world.root.add(s2); B.add('satin', box(3.5, .5, .06), '#d8431f', [x, 4.62, z - 2.88]); world.nightMats.push([s2.material, .9, .3]);
    this.scr = screen(2.5, 1.5, 750, 450); this.scr.mesh.rotation.y = Math.PI; this.scr.mesh.position.set(x + 1.95, 2.3, z + 2.76); world.root.add(this.scr.mesh); this.scr2 = screen(2.5, 1.5, 750, 450); this.scr2.mesh.rotation.y = Math.PI; this.scr2.mesh.position.set(x - 1.95, 2.3, z + 2.76); world.root.add(this.scr2.mesh);
    B.add('satin', cyl(1.35, 1.45, .16, 48), '#cfd6d3', [x, .36, z]); B.add('lamp', tor(1.38, .012, 5, 64), '#39e0b8', [x, .44, z], [Math.PI / 2, 0, 0]);
    // 模型
    const root = this.root = new THREE.Group(); root.position.set(x, 1.55, z); root.scale.setScalar(2); world.root.add(root); this.parts = {};
    const mk = (id, list, mat = 'satin') => { const g = new THREE.Group(), m = mats[mat].clone(); m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 0; g.add(fuse(list, m)); g.mats = [m]; root.add(g); this.parts[id] = g; return g; };
    const P2 = Math.PI / 2;
    mk('cap', [part(cyl(.035, .06, .022, 32), '#22343a', [0, .081, 0]), part(sph(.016, 18, 12), '#0c1416', [0, .096, 0]), part(cyl(.011, .011, .01, 18), '#8fd3e6', [.034, .094, .012]), part(cyl(.009, .009, .01, 18), '#ffd35c', [-.032, .094, .014]), part(cyl(.0035, .0035, .05, 8), '#22343a', [0, .11, -.034]), part(sph(.006, 10, 8), '#f2542d', [0, .136, -.034]), ...[0, 1, 2, 3].map(k => part(cyl(.004, .004, .004, 6), '#aab4b4', [Math.cos(k * P2 + .6) * .046, .09, Math.sin(k * P2 + .6) * .046]))]);
    const ar = mk('arms', [0, 1, 2, 3].flatMap(i => { const a = i * P2 + P2 / 2, c = Math.cos(a), s = -Math.sin(a), at = (r, y) => [c * r, y, s * r], L = .46; return [rod(at(.05, .045), at(.26, .045), .012, '#33454b', 12), rod(at(.24, .045), at(L, .045), .009, '#5a6d73', 12), part(cyl(.021, .023, .014, 20), '#22343a', at(L, .037)), part(cyl(.0185, .0185, .012, 20), '#c27a3e', at(L, .05)), part(cyl(.022, .022, .012, 20), '#4b5a60', at(L, .061)), part(tor(.143, .0085, 8, 44), '#eef1ef', at(L, .067), [P2, 0, 0]), part(tor(.143, .0035, 6, 44), '#f2542d', at(L, .079), [P2, 0, 0]), part(box(.27, .006, .008), '#33454b', at(L, .041)), part(box(.008, .006, .27), '#33454b', at(L, .041))]; }));
    this.rot = [0, 1, 2, 3].map(i => { const a = i * P2 + P2 / 2, r = fuse([...blade(i % 2 ? 1 : -1), part(cyl(.012, .014, .012, 14), '#eef1ef')], ar.mats[0]); r.position.set(Math.cos(a) * .46, .074, -Math.sin(a) * .46); ar.add(r); return r; });
    mk('fc', [part(cyl(.055, .055, .004, 32), '#1c6b45', [0, .03, 0]), part(box(.026, .006, .026), '#15191b', [0, .035, 0]), part(box(.014, .005, .014), '#15191b', [.028, .034, .014]), part(box(.012, .008, .016), '#c9d1d0', [-.03, .036, .012]), part(box(.02, .01, .01), '#d8b04a', [0, .037, -.036]), part(box(.03, .008, .012), '#eef1ef', [0, .036, .04]), ...[...Array(14)].map((_, k) => part(box(.004, .004, .006), k % 2 ? '#d8b04a' : '#8a9496', [Math.cos(k * .449) * .044, .034, Math.sin(k * .449) * .044])), ...[0, 1, 2, 3].map(k => part(cyl(.003, .003, .014, 8), '#c9d1d0', [Math.cos(k * P2) * .05, .024, Math.sin(k * P2) * .05]))]);
    mk('batt', [...[0, 1, 2, 3, 4, 5].flatMap(k => { const p = [Math.cos(k * 1.047) * .029, 0, Math.sin(k * 1.047) * .029]; return [part(cyl(.0125, .0125, .068, 18), k % 2 ? '#2e8fb0' : '#38a3c4', p), part(cyl(.005, .005, .004, 12), '#dfe5e3', [p[0], .036, p[2]]), part(cyl(.0126, .0126, .006, 18), '#eef1ef', [p[0], .024, p[2]])]; }), part(cyl(.047, .047, .005, 28), '#22343a', [0, -.036, 0]), part(cyl(.047, .047, .004, 28), '#22343a', [0, .03, 0]), part(box(.006, .05, .02), '#f2b01e', [.046, 0, 0])], 'gloss');
    const shp = new THREE.LatheGeometry([[.05, -.05], [.052, .0], [.072, .012], [.075, .02], [.06, .066], [.055, .07]].map(([a, b]) => new THREE.Vector2(a, b)), 40, 0, Math.PI * 1.55); const sh = mk('shell', [part(shp, '#eef1ef'), part(tor(.0745, .0035, 6, 48, Math.PI * 1.5), '#39e0b8', [0, .02, 0], [P2, 0, -Math.PI * .02]), part(cyl(.05, .05, .004, 32), '#22343a', [0, -.05, 0]), ...[0, 1, 2, 3, 4].map(k => part(box(.018, .003, .004), '#22343a', [0, -.01 - k * .007, .0515]))]); sh.mats[0].side = 2;
    // 切開一角的傘面
    const Rs = .74, th = .98, map = clothTex('#f2542d'); map.wrapS = map.wrapT = THREE.RepeatWrapping; const cg = new THREE.SphereGeometry(Rs, 60, 18, 0, Math.PI * 1.5, .05, th - .05), cu = cg.attributes.uv, cp = cg.attributes.position; for (let i = 0; i < cu.count; i++) { cu.setXY(i, cu.getX(i) * 3, 1 - cu.getY(i)); } cp.needsUpdate = true; const cm = new THREE.MeshStandardMaterial({ map, side: 2, roughness: .4, emissive: '#ffffff', emissiveIntensity: 0 }), cv = new THREE.Mesh(cg, cm); cv.position.y = -Rs + .01; cv.castShadow = cv.receiveShadow = true;
    const ribs = []; for (let k = 0; k < 8; k++) for (let j = 0; j < 8; j++) { const a = k / 8 * 6.283 + Math.PI, f = u => { const t = .06 + (th - .06) * u; return [-Math.cos(a) * Math.sin(t) * (Rs - .008), Math.cos(t) * (Rs - .008) - Rs + .01, Math.sin(a) * Math.sin(t) * (Rs - .008)]; }; ribs.push(rod(f(j / 8), f((j + 1) / 8), .0045, '#c9d1d0', 6)); } const cn = mk('canopy', [...ribs, part(cyl(.05, .05, .02, 28), '#22343a', [0, -.01, 0])]); cn.add(cv); cn.mats.push(cm);
    mk('cam', [part(rbox(.05, .02, .05, .006), '#eef1ef', [0, .02, 0]), part(cyl(.006, .006, .03, 10), '#5a6d73', [.02, 0, 0]), part(cyl(.006, .006, .03, 10), '#5a6d73', [-.02, 0, 0]), part(sph(.026, 24, 18), '#12191c', [0, -.018, 0]), part(cyl(.013, .013, .012, 20), '#3c5a66', [0, -.026, .023], [P2 + .3, 0, 0]), part(cyl(.008, .008, .014, 20), '#8fd3e6', [0, -.027, .025], [P2 + .3, 0, 0])], 'gloss');
    const lp = mk('lamp', [part(tor(.05, .012, 10, 44), '#fff3dc', [0, 0, 0], [P2, 0, 0]), part(tor(.05, .0135, 8, 44), '#dfe5e3', [0, .006, 0], [P2, 0, 0])]); lp.mats[0].emissiveIntensity = 0;
    mk('latch', [part(cyl(.035, .022, .04, 24), '#aab4b4', [0, .01, 0]), part(cyl(.022, .022, .03, 24), '#22343a', [0, -.02, 0]), ...[0, 1, 2].map(k => part(cyl(.003, .003, .008, 8), '#e6b94a', [Math.cos(k * 2.09) * .012, -.037, Math.sin(k * 2.09) * .012])), part(tor(.024, .003, 6, 28), '#f2542d', [0, -.012, 0], [P2, 0, 0])]);
    // 標籤
    PARTS.forEach((p, i) => {
      const t = canvas(420, 92, (g, W, H) => { g.fillStyle = '#17302f'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2542d'; g.fillRect(0, 0, 76, H); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `800 50px ${FONT}`; g.fillText(i + 1, 38, H / 2 + 3); g.textAlign = 'left'; g.fillText(p.name, 96, H / 2 + 3); }).t;
      const s = p.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })); s.scale.set(.86, .188, 1); s.center.set(0, .5); world.root.add(s); const g = this.parts[p.id]; world.click(g, null, () => world.onPart?.(i)); s.userData.hit = { fn: () => world.onPart?.(i), obj: s }; world.clicks.push(s);
    });
    world.hitbox(2.5, .5, 2.5, x, .4, z, null, () => world.onPart?.(-2));
    world.tick.push((dt) => this.update(dt)); this.draw(); this.lay(); B.build(world.root);
  }
  baseY(k = this.k) { return 1.55 + .75 * k; } // 拆解時整組抬高，下方零件才不會沉進展台
  lay() { this.root.position.y = this.baseY(); for (const p of PARTS) this.parts[p.id].position.y = p.y * this.k; }
  explode(v, d = 1.4) { this.want = v; gsap.to(this, { k: v, duration: d, ease: 'power2.inOut', onUpdate: () => this.lay() }); if (!v) this.focus(-1); }
  focus(i) { this.sel = i; PARTS.forEach((p, k) => this.parts[p.id].mats.forEach(m => gsap.to(m, { emissiveIntensity: k === i ? (p.id === 'lamp' ? .5 : .045) : 0, duration: .4 }))); this.spin = i < 0 ? 1 : 0; this.draw(); }
  /** 零件在世界中的位置 */
  at(i) { return this.parts[PARTS[i].id].getWorldPosition(new V()); }
  update(dt) {
    this.a += dt * .22 * this.spin; this.root.rotation.y = this.a; this.rot.forEach((r, i) => r.rotation.y += dt * (i % 2 ? 5 : -5));
    const o = Math.max(0, this.k * 1.6 - .6); PARTS.forEach((p, i) => { const s = p.label; s.material.opacity = o; s.visible = o > .02 && this.sel < 0; s.position.set(this.x - 1.05 - .0, this.root.position.y + (p.y * this.k + .02) * 2, this.z - .25); });
  }
  draw() {
    const p = PARTS[this.sel], wrap = (g, t, x, y, w, lh) => { let l = ''; for (const c of t) { if (g.measureText(l + c).width > w) { g.fillText(l, x, y); y += lh; l = c; } else l += c; } g.fillText(l, x, y); return y; };
    this.scr.redraw((g, W, H) => { g.fillStyle = '#f7faf8'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9421b'; g.fillRect(0, 0, W, 12); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#17302f'; g.font = `800 62px ${FONT}`; g.fillText(p ? p.name : '點選任一零件', 36, 96); g.font = `600 34px ${FONT}`; g.fillStyle = '#1f7a6c'; g.fillText(p ? p.sum : '模型可以拆解、旋轉和放大', 36, 150); g.fillStyle = '#17302f'; let y = 226; for (const f of p ? p.facts : ['共九個主要零件', '尺寸為實物的兩倍', '重量與電量為概念設定值']) { g.fillStyle = '#d9421b'; g.fillRect(36, y - 24, 12, 28); g.fillStyle = '#17302f'; g.font = `600 38px ${FONT}`; g.fillText(f, 66, y); y += 62; } });
    this.scr2.redraw((g, W, H) => { // 重量占比
      g.fillStyle = '#17302f'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 44px ${FONT}`; g.fillText('1.4 公斤怎麼分配（概念值）', 32, 68); const D = [['電池', 450, '#38a3c4'], ['傘面與傘骨', 330, '#f2542d'], ['馬達與旋翼', 280, '#c27a3e'], ['機身與旋臂', 240, '#dfe5e3'], ['電子零件與燈', 100, '#7fe0a8']]; D.forEach(([n, v, c], i) => { const y = 122 + i * 64; g.fillStyle = '#d7e5e2'; g.font = `600 30px ${FONT}`; g.textAlign = 'left'; g.fillText(n, 32, y + 24); g.fillStyle = '#2b4a48'; g.fillRect(240, y, 370, 32); g.fillStyle = c; g.fillRect(240, y, 370 * v / 450, 32); g.fillStyle = '#fff'; g.textAlign = 'right'; g.fillText(v + ' g', W - 26, y + 26); });
    });
  }
}
