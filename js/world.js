// 城市街區：道路、騎樓街屋、公園、候車亭、共享傘站、顯示器與交通
import * as THREE from 'three';
import gsap from 'gsap';
import { Batch, part, fuse, mats, box, rbox, cyl, sph, cap, tor, rod, crease, canvas, screen, sign, rnd, pick, clamp, FONT } from './util.js';
import { Person, wheelchair, makeDog } from './people.js';
import { trees, furnish, streetDetails } from './details.js';
const V = THREE.Vector3;
export const CROSS = [-22, 22];

/* ---------- 主角行走環線：北側人行道 → 斑馬線 → 南側人行道 ---------- */
const X = 22, Z = 8.9, R = 1.6;
export const PATH = (() => {
  const p = new THREE.CurvePath(), v = (x, z) => new V(x, 0, z), L = (a, b) => p.add(new THREE.LineCurve3(a, b)), Q = (a, b, c) => p.add(new THREE.QuadraticBezierCurve3(a, b, c));
  L(v(-X + R, Z), v(X - R, Z)); Q(v(X - R, Z), v(X, Z), v(X, Z - R)); L(v(X, Z - R), v(X, -Z + R)); Q(v(X, -Z + R), v(X, -Z), v(X - R, -Z));
  L(v(X - R, -Z), v(-X + R, -Z)); Q(v(-X + R, -Z), v(-X, -Z), v(-X, -Z + R)); L(v(-X, -Z + R), v(-X, Z - R)); Q(v(-X, Z - R), v(-X, Z), v(-X + R, Z));
  p.len = p.getLength(); return p;
})();
export const groundY = z => Math.abs(z) < 6.45 ? 0 : Math.abs(z) < 6.8 ? .15 * (Math.abs(z) - 6.45) / .35 : .15;
export function pathAt(s) { const u = ((s % PATH.len) + PATH.len) % PATH.len / PATH.len; const p = PATH.getPointAt(u), t = PATH.getTangentAt(u); p.y = groundY(p.z); return { p, h: Math.atan2(t.x, t.z) }; }
/** 給定 x 與哪一側，換算成環線里程 */
export const sAt = (x, south = true) => south ? x + X - R : (() => { for (let s = 0; s < PATH.len; s += .25) { const q = pathAt(s).p; if (q.z < -Z + .3 && Math.abs(q.x - x) < .3) return s; } return 0; })();

/* ---------- 立面貼圖 ---------- */
function facade(style, cols, rows, lit) {
  const U = 96, W = cols * U, H = rows * U; const cells = [...Array(cols * rows)].map(() => [rnd(), rnd(), rnd()]);
  const mk = night => canvas(W, H, g => {
    if (!night) { g.fillStyle = style.wall; g.fillRect(0, 0, W, H); g.globalAlpha = .13; g.fillStyle = '#000'; for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 1); for (let y = 0, k = 0; y < H; y += 8, k++) for (let x = (k % 2) * 8; x < W; x += 16) g.fillRect(x, y, 1, 8); g.globalAlpha = 1;
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(40,40,30,.16)'); gr.addColorStop(.2, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,30,20,.12)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    } else { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const [a, b, d] = cells[r * cols + c], x = c * U + U * .14, y = r * U + U * .2, w = U * .72, h = U * .56;
      if (night) { if (a < lit) { g.fillStyle = b < .6 ? '#ffd9a0' : b < .85 ? '#ffeccc' : '#cfe6ff'; g.globalAlpha = .45 + d * .55; g.fillRect(x, y, w, h); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(x + w * .48, y, 3, h); g.globalAlpha = .5; g.fillRect(x, y, w * (.1 + d * .2), h); g.globalAlpha = 1; } continue; }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 3, y - 4, w + 6, h + 8); g.fillStyle = style.frame; g.fillRect(x - 3, y - 2, w + 6, h + 5);
      const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, '#6f8c98'); q.addColorStop(.5, '#3d5560'); q.addColorStop(1, '#2a3c45'); g.fillStyle = q; g.fillRect(x, y, w, h);
      if (b > .45) { g.fillStyle = pick(['rgba(240,232,214,.75)', 'rgba(190,205,205,.7)', 'rgba(214,190,170,.7)']); g.fillRect(x, y, w * (.12 + d * .3), h); if (d > .5) g.fillRect(x + w * .75, y, w * .25, h); }
      g.fillStyle = style.frame; g.fillRect(x + w * .48, y, 4, h); g.fillRect(x, y + h * .3, w, 2);
      if (style.grille && a > .5) { g.strokeStyle = 'rgba(225,230,230,.7)'; g.lineWidth = 1.5; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(x + k * w / 8, y); g.lineTo(x + k * w / 8, y + h); g.stroke(); } }
      g.fillStyle = style.sill; g.fillRect(x - 6, y + h + 3, w + 12, 5);
    }
  });
  return [mk(false), mk(true)];
}
const STYLES = [{ wall: '#c9bfae', frame: '#e6e4dc', sill: '#a89c8a', grille: 1 }, { wall: '#9fb0ae', frame: '#e9eceb', sill: '#7e8f8d' }, { wall: '#d8cfc4', frame: '#4b4f50', sill: '#b1a697', grille: 1 }, { wall: '#b98f78', frame: '#efe9df', sill: '#94705c', grille: 1 }, { wall: '#e0e0da', frame: '#5d6b70', sill: '#b9bab4' }, { wall: '#8c9aa3', frame: '#dfe6e8', sill: '#6e7b84' }];

export class World {
  constructor(scene, low) {
    this.scene = scene; this.low = low; this.tick = []; this.clicks = []; this.nightMats = []; this.lampPos = []; this.persons = []; this.root = new THREE.Group(); scene.add(this.root);
    const B = this.B = new Batch();
    this.ground(); this.buildings(); this.street(); this.busStop(); this.station(); this.park(); this.school(); this.skyline(); this.people(); this.traffic(); streetDetails(this);
    B.build(this.root);
  }
  click(obj, info, fn) { obj.traverse(o => o.userData.hit = { info, fn, obj }); this.clicks.push(obj); return obj; }
  hitbox(w, h, d, x, y, z, info, fn) { const m = new THREE.Mesh(box(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); this.root.add(m); return this.click(m, info, fn); }
  ground() {
    const noise = canvas(512, 512, (g, w, h) => { g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const v = 100 + rnd(80) | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd(w), rnd(h), 1.6, 1.6); } });
    // 粗糙度貼圖：暗處即水窪
    const rough = canvas(512, 512, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = rnd(w), y = rnd(h), r = 14 + rnd(60); for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, 'rgba(0,0,0,.95)'); q.addColorStop(.6, 'rgba(0,0,0,.7)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } } });
    noise.t.wrapS = noise.t.wrapT = rough.t.wrapS = rough.t.wrapT = THREE.RepeatWrapping; rough.t.colorSpace = THREE.NoColorSpace; noise.t.repeat.set(60, 4); rough.t.repeat.set(16, 1);
    const road = this.roadMat = new THREE.MeshStandardMaterial({ map: noise.t, color: '#6b7073', roughness: 1, roughnessMap: rough.t });
    const plane = (w, d, m, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; this.root.add(p); return p; };
    plane(240, 13, road, 0, 0, 0);
    const tile = canvas(256, 256, (g, w, h) => { g.fillStyle = '#a9a59b'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 158 + rnd(26) | 0; g.fillStyle = `rgb(${v},${v - 5},${v - 15})`; g.fillRect((x + (y % 2) / 2) * 64 % 256 + 1, y * 32 + 1, 62, 30); if ((x + (y % 2) / 2) * 64 % 256 > 192) g.fillRect((x + (y % 2) / 2) * 64 % 256 - 256 + 1, y * 32 + 1, 62, 30); } });
    tile.t.wrapS = tile.t.wrapT = THREE.RepeatWrapping; const tN = tile.t, tS = tile.t.clone(); tN.repeat.set(110, 4.5); tS.repeat.set(110, 4.5); const r2 = rough.t.clone(); r2.repeat.set(20, 1);
    this.walkMat = new THREE.MeshStandardMaterial({ map: tN, roughness: 1, roughnessMap: r2 }); plane(240, 9.5, this.walkMat, 0, .15, -11.2); plane(240, 7, this.walkMat, 0, .15, 10);
    const grass = canvas(256, 256, (g, w, h) => { g.fillStyle = '#7d9c5e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = pick(['#6f9150', '#8bab69', '#668848', '#9bb878']); g.fillRect(rnd(w), rnd(h), 1.4, 4); } }); grass.t.wrapS = grass.t.wrapT = THREE.RepeatWrapping; grass.t.repeat.set(50, 22);
    this.grassMat = new THREE.MeshStandardMaterial({ map: grass.t, roughness: .95 }); plane(240, 90, this.grassMat, 0, .13, 58);
    const B = this.B; for (const s of [1, -1]) { // 路緣石、標線、導盲磚
      for (let x = -118; x < 118; x += 2) { const cr = CROSS.some(c => Math.abs(x + 1 - c) < 2); B.add('matte', box(1.97, cr ? .05 : .17, .2), cr ? '#c9c5b8' : '#bfbdb4', [x + 1, cr ? .03 : .075, s * 6.58]); }
      B.add('matte', box(236, .012, .1), '#e8e8e2', [0, .008, s * 6.2]); B.add('matte', box(236, .02, .34), '#d8a93a', [0, .155, s * 7.9 + (s > 0 ? -.35 : .35)]);
    }
    B.add('matte', box(1, 0.012, .12), '#e6b43c', [0, .008, .1], [0, 0, 0], [236, 1, 1]); B.add('matte', box(1, .012, .12), '#e6b43c', [0, .008, -.1], [0, 0, 0], [236, 1, 1]);
    for (const s of [1, -1]) for (let x = -116; x < 116; x += 6) if (!CROSS.some(c => Math.abs(x + 1.2 - c) < 4)) B.add('matte', box(2.6, .012, .1), '#e8e8e2', [x + 1.2, .008, s * 3.3]);
    for (const c of CROSS) { for (let z = -5.8; z <= 5.9; z += 1.05) B.add('matte', box(3.2, .014, .52), '#eeeeea', [c, .01, z]); B.add('matte', box(.4, .014, 6), '#eeeeea', [c - 3.4, .01, 3.2]); B.add('matte', box(.4, .014, 6), '#eeeeea', [c + 3.4, .01, -3.2]); for (const s of [1, -1]) B.add('matte', box(3.2, .02, .9), '#d8a93a', [c, .155, s * 7.35]); }
    plane(16, 7, this.walkMat, -11, .155, 15); plane(10, 40, this.walkMat, 18, .15, 32);
  }
  buildings() {
    const B = this.B, shops = [['晴雨茶飲', '手搖・鮮奶茶', '#1f6f5c', '#fdf6e6', 'tea'], ['巷口早餐', '蛋餅・豆漿', '#f0b429', '#5b2a12', 'food'], ['好日子書店', '新書・文具', '#33475b', '#f7f1e3', 'book'], ['二十四便利站', 'ATM・咖啡・寄件', '#e4572e', '#ffffff', 'store'], ['安心藥局', '處方箋', '#2a7f9e', '#ffffff', 'med'], ['老街麵館', '牛肉麵・滷味', '#8c2f2b', '#ffe8c2', 'food'], ['阿明單車', '維修・租借', '#38433f', '#ffd35c', 'bike'], ['雲朵洗衣', '自助洗衣', '#5b8fb9', '#ffffff', 'wash']];
    let x = -88, i = 0; const cache = {}, vary = [0, 3, 1, 0, 2, 1, 3, 2];
    while (x < 88) {
      const w = [8, 9.6, 8, 11.2][vary[i % 8]], fl = [4, 6, 5, 8, 4, 7, 5, 9][i % 8], st = STYLES[i % 6], cx = x + w / 2, H = fl * 3.1, top = 3.9 + H, dz = 11, zf = -11.6;
      const m = cache[`${i % 6}-${w}-${fl}`] ||= (() => { const [d, n] = facade(st, Math.round(w / 1.6), fl, .42), q = new THREE.MeshStandardMaterial({ map: d.t, roughness: .72, emissiveMap: n.t, emissive: '#fff', emissiveIntensity: 0 }); this.nightMats.push([q, 1.1]); return q; })(), far = Math.abs(cx) > 64;
      const up = new THREE.Mesh(box(w - .06, H, dz), [m, m, new THREE.MeshStandardMaterial({ color: '#8b8d88', roughness: .9 }), m, m, m].map((q, k) => k === 3 ? (this.ceil ||= new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: .95 })) : k === 0 || k === 1 ? new THREE.MeshStandardMaterial({ color: st.wall, roughness: .85 }) : q)); up.position.set(cx, 3.9 + H / 2, zf - dz / 2); up.castShadow = up.receiveShadow = true; this.root.add(up);
      const [name, sub, bg, fg, kind] = shops[i % 8];
      // 騎樓：柱、樑、天花
      B.add('matte', box(w, .5, 3), st.sill, [cx, 3.65, zf - 1.5]); B.add('matte', box(w, 3.4, .2), '#5a5752', [cx, 1.85, zf - 8]);
      for (const px of [x + .28, x + w - .28]) { B.add('satin', box(.5, 3.4, .5), st.wall, [px, 1.75, zf - .27]); B.add('satin', box(.56, .5, .56), '#77736b', [px, .38, zf - .27]); }
      B.add('matte', box(1.2, 3.5, 5), '#d5cdbd', [x, 1.9, zf - 5.6]); B.add('matte', box(w, .02, 5.2), '#b8b0a0', [cx, .16, zf - 5.6]);
      B.add('matte', box(w, .02, 3), '#b8b0a0', [cx, .165, zf - 1.5]); B.add('lamp', box(1.4, .04, .16), '#fff1d8', [cx - w * .22, 3.38, zf - 1.5]); B.add('lamp', box(1.4, .04, .16), '#fff1d8', [cx + w * .22, 3.38, zf - 1.5]);
      const sg = sign(name, w - .5, 1.05, bg, fg, { sub, px: 160 }); sg.position.set(cx, 4.15, zf + .12); this.root.add(sg); this.nightMats.push([sg.material, .95, .12]); B.add('satin', box(w - .4, 1.15, .14), '#3a3d3c', [cx, 4.15, zf + .035]);
      // 直式招牌
      const vs = [0, 1].map(k => { const q = sign(name.slice(0, 4), .8, 2.7, bg, fg, { vertical: true, px: 128 }); q.position.set(x + .5 + (k ? .07 : -.07), 6.7, zf + .62); q.rotation.y = k ? Math.PI / 2 : -Math.PI / 2; this.root.add(q); this.nightMats.push([q.material, 1, .12]); return q; }); B.add('satin', box(.12, 2.8, .9), '#3a3d3c', [x + .5, 6.7, zf + .62]);
      if (far) { B.add('satin', box(w - 1, 3.1, .12), '#a9b1ae', [cx, 1.72, zf - 3]); for (let k = 0; k < 12; k++) B.add('satin', box(w - 1, .03, .03), '#8b9592', [cx, .35 + k * .25, zf - 2.93]); } else this.shop(kind, x + .6, x + w - .6, zf - 3, bg, i);
      // 冷氣、陽台、水塔
      for (let k = 1; k < fl; k++) if (rnd() > .35) { const ax = x + 1.2 + Math.floor(rnd(w / 1.6 - 1)) * 1.6, ay = 4.2 + k * 3.1; B.add('satin', rbox(.78, .52, .3, .03), '#dfe0da', [ax, ay, zf + .16]); B.add('matte', cyl(.18, .18, .02, 16), '#7d8280', [ax - .1, ay, zf + .32], [Math.PI / 2, 0, 0]); }
      B.add('matte', box(w, .9, .16), st.sill, [cx, top + .4, zf - .1]); B.add('metal', cyl(.75, .75, 1.6, 20), '#c3cccc', [cx + w * .2, top + 1.7, zf - 4]); B.add('metal', sph(.75, 20, 8, 0, 6.29, 0, 1.57), '#c3cccc', [cx + w * .2, top + 2.5, zf - 4], [0, 0, 0], [1, .35, 1]); for (const [a, b] of [[.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5]]) B.add('metal', box(.07, 1, .07), '#8d9695', [cx + w * .2 + a, top + .5, zf - 4 + b]);
      B.add('matte', box(2.6, 2.3, 3), '#a7a298', [cx - w * .2, top + 1.1, zf - 6]);
      x += w; i++;
    }
    // 大型 LED 氣象牆
    this.led = screen(8.4, 4.4, 1024, 536); this.led.mesh.position.set(6.4, 13.6, -11.05); this.root.add(this.led.mesh); B.add('satin', box(8.9, 4.9, .4), '#20282b', [6.4, 13.6, -11.32]);
    this.click(this.led.mesh, ['城市氣象牆', '把目前雨量、風速與紫外線即時播給整條街。數字和你操控的天氣同步。']);
  }
  shop(kind, a, b, z, col, i) {
    const B = this.B, w = b - a, c = (a + b) / 2; B.add('matte', box(w, .02, 5), '#cfc6b4', [c, .17, z - 2.4]); B.add('lamp', box(w * .8, .05, .2), '#fff6e4', [c, 3.2, z - 1.4]); B.add('lamp', box(w * .8, .05, .2), '#fff6e4', [c, 3.2, z - 3.4]);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.2), new THREE.MeshStandardMaterial({ color: '#efe4cf', emissive: '#ffdba8', emissiveIntensity: .35 })); back.position.set(c, 1.8, z - 4.7); this.root.add(back); this.nightMats.push([back.material, .6, .22]);
    const pal = ['#e4572e', '#f0b429', '#3a8f7b', '#5b8fb9', '#f5ede0', '#a8456b', '#7fae5b'];
    const shelf = (x, z2, W) => { for (let r = 0; r < 4; r++) { B.add('satin', box(W, .03, .36), '#e8e6df', [x, .5 + r * .5, z2]); for (let k = 0; k < W / .16 - 1; k++) B.add('satin', box(.11, .2 + rnd(.14), .14), pick(pal), [x - W / 2 + .14 + k * .16, .66 + r * .5, z2 + .06]); } B.add('satin', box(W, 2.1, .05), '#cfcfc8', [x, 1.2, z2 - .18]); };
    if (kind === 'book' || kind === 'store' || kind === 'med') { shelf(a + w * .22, z - 3.9, w * .36); shelf(b - w * .22, z - 3.9, w * .36); B.add('satin', rbox(1.8, 1, .6, .04), col, [c + w * .22, .67, z - 1.7]); B.add('gloss', rbox(.34, .26, .04, .01), '#1b2426', [c + w * .22, 1.35, z - 1.7]); }
    else { B.add('satin', rbox(w * .7, 1.05, .7, .04), col, [c, .7, z - .9]); B.add('satin', box(w * .72, .06, .8), '#f3eee2', [c, 1.25, z - .9]); const menu = sign(kind === 'tea' ? '今日鮮茶' : kind === 'wash' ? '洗脫烘' : kind === 'bike' ? '補胎打氣' : '人氣套餐', w * .6, .7, '#22302e', '#fdf3dc', { px: 128 }); menu.position.set(c, 2.6, z - 2.6); this.root.add(menu); this.nightMats.push([menu.material, .8, .3]); for (let k = 0; k < 5; k++) B.add('gloss', cyl(.05, .04, .16, 12), pick(pal), [c - w * .28 + k * .28, 1.36, z - .85]); if (kind === 'wash') for (let k = 0; k < 4; k++) { B.add('satin', rbox(.8, .95, .5, .04), '#eef0ee', [a + .8 + k * .95, .65, z - 4.1]); B.add('metal', tor(.24, .04), '#9aa7a8', [a + .8 + k * .95, .7, z - 3.84]); } }
    furnish(this, kind, a, b, z, col, i);
    // 玻璃門面（便利站自動門會開）
    if (kind === 'store' && !this.storeDoor && a > -30) {
      const dw = 1.1, doors = [-1, 1].map(s => { const g = new THREE.Group(); g.add(fuse([part(box(dw, 2.6, .04), '#bfe0e6')], mats.glass), fuse([part(box(.05, 2.6, .07), '#e8ecec', [-dw / 2, 0, 0]), part(box(.05, 2.6, .07), '#e8ecec', [dw / 2, 0, 0]), part(box(dw, .08, .07), '#e8ecec', [0, 1.28, 0]), part(box(dw, .14, .07), '#e4572e', [0, -.2, 0])], mats.satin)); g.position.set(c + s * dw / 2, 1.48, z + .05); this.root.add(g); return [g, s]; });
      B.add('glass', box(w / 2 - dw, 2.8, .04), '#bfe0e6', [a + (w / 2 - dw) / 2, 1.58, z]); B.add('glass', box(w / 2 - dw, 2.8, .04), '#bfe0e6', [b - (w / 2 - dw) / 2, 1.58, z]);
      const S = { o: 0 }; const open = () => { gsap.killTweensOf(S); this.fx?.('door'); gsap.timeline().to(S, { o: 1, duration: .6 }).to(S, { o: 0, duration: .7 }, '+=3'); }; this.tick.push(() => doors.forEach(([g, s]) => g.position.x = c + s * (dw / 2 + S.o * .95)));
      this.hitbox(w, 3, .6, c, 1.7, z + .2, ['二十四便利站', '自動門已開啟。走進騎樓時，傘會判斷頭上有遮蔽，不必一直撐著。'], open); this.storeDoor = open; this.storeX = c;
    } else { B.add('glass', box(w * .62, 2.7, .04), '#bfe0e6', [a + w * .31, 1.55, z]); B.add('satin', box(w, .1, .1), '#3a3f40', [c, 2.95, z]); B.add('satin', box(.08, 2.8, .1), '#3a3f40', [a + w * .62, 1.55, z]); B.add('satin', box(.08, 2.8, .1), '#3a3f40', [a + w * .31, 1.55, z]); this.hitbox(w, 3, .6, c, 1.7, z + .1, [['晴雨茶飲', '巷口早餐', '好日子書店', '二十四便利站', '安心藥局', '老街麵館', '阿明單車', '雲朵洗衣'][i % 8], '騎樓是台灣街道的天然雨遮。無人機傘偵測到頂棚後可以收起，節省電力。'], () => this.fx?.('bell')); }
  }
  street() {
    const B = this.B;
    for (const s of [1, -1]) for (let x = -56; x <= 56; x += 14) { // 路燈
      const z = s * 7.0, xx = x + (s > 0 ? 5 : -2); if (CROSS.some(c => Math.abs(c - xx) < 2.4)) continue;
      B.add('metal', cyl(.055, .09, 5.6, 12), '#5d6b6c', [xx, 2.95, z]); B.add('metal', cyl(.14, .16, .3, 12), '#4c5859', [xx, .3, z]); B.add('metal', cyl(.035, .045, 1.5, 8), '#5d6b6c', [xx, 5.85, z - s * .7], [-s * 1.4, 0, 0]); B.add('satin', rbox(.24, .09, .6, .04), '#e2e7e5', [xx, 6.0, z - s * 1.5]);
      this.lampPos.push(new V(xx, 5.85, z - s * 1.5));
    }
    this.lampMat = new THREE.MeshBasicMaterial({ color: '#8d9896', toneMapped: false }); const lg = new THREE.InstancedMesh(box(.18, .02, .5), this.lampMat, this.lampPos.length), m4 = new THREE.Matrix4(); this.lampPos.forEach((p, i) => lg.setMatrixAt(i, m4.setPosition(p.x, 5.95, p.z))); this.root.add(lg);
    this.pointL = [0, 1].map(() => { const l = new THREE.PointLight('#ffd9a0', 0, 15, 1.6); this.root.add(l); return l; });
    trees(this);
    for (const s of [1, -1]) for (let x = -60; x <= 60; x += 14) { const xx = s > 0 ? x - 1 : x; if (CROSS.some(cc => Math.abs(cc - xx) < 3) || (s > 0 && Math.abs(x - 4) <= 6)) continue; B.add('matte', box(1.3, .02, .9), '#5b4a3c', [xx, .16, s * 6.98]); }
    // 路燈在地面的光暈：每盞燈都亮，但不需要真的計算光源
    const pool = this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9.5, 9.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, map: canvas(128, 128, (c, w) => { const r = c.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, 'rgba(255,214,150,1)'); r.addColorStop(.4, 'rgba(255,200,130,.45)'); r.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); }).t }), this.lampPos.length); this.lampPos.forEach((p, i) => pool.setMatrixAt(i, m4.setPosition(p.x, .185, p.z))); pool.renderOrder = 1; this.root.add(pool);
    // 行人號誌、車用號誌
    this.sig = CROSS.map(cx => {
      const o = { x: cx, state: 'car', t: 0, req: 0, scr: [], car: [] };
      for (const s of [1, -1]) {
        const px = cx + 2.15, pz = s * 7.0; B.add('metal', cyl(.06, .08, 3.4, 12), '#5d6b6c', [px, 1.85, pz]); B.add('satin', rbox(.44, .84, .2, .04), '#22302f', [px, 2.7, pz]);
        const ps = screen(.36, .74, 96, 196); ps.mesh.position.set(px, 2.7, pz - s * .105); ps.mesh.rotation.y = s > 0 ? Math.PI : 0; this.root.add(ps.mesh); o.scr.push(ps);
        B.add('satin', rbox(.14, .22, .1, .02), '#f0b429', [px - .02, 1.2, pz - s * -.09]); B.add('lamp', cyl(.035, .035, .03, 14), '#f2542d', [px - .02, 1.2, pz + s * .15], [Math.PI / 2, 0, 0]);
        this.hitbox(.7, 3.2, .6, px, 1.7, pz, ['行人號誌', '按下請求鈕後，車輛先亮黃燈再停下，小綠人出現才可通行。'], () => { o.req = 1; this.fx?.('click'); });
        const qx = cx - s * 4.2, qz = s * 7.0; B.add('metal', cyl(.08, .11, 5.6, 12), '#5d6b6c', [qx, 2.9, qz]); B.add('metal', cyl(.05, .06, 4.2, 10), '#5d6b6c', [qx, 5.5, qz - s * 2.1], [Math.PI / 2, 0, 0]); B.add('satin', rbox(.3, .42, 1.3, .06), '#22302f', [qx, 5.5, qz - s * 3.6]);
        const L = ['#ff4433', '#ffb72b', '#2fe08a'].map((h, k) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.15, 20), new THREE.MeshBasicMaterial({ color: h, toneMapped: false })); m.position.set(qx - s * .16, 5.5, qz - s * (3.6 + (k - 1) * .4)); m.rotation.y = -s * Math.PI / 2; m.userData.c = new THREE.Color(h); this.root.add(m); return m; }); o.car.push(L);
      } return o; });
    // 變電箱、垃圾桶、消防栓、街道家具
    B.add('satin', rbox(1.3, 1.25, .55, .03), '#6d8f83', [-30, .78, -7.1]); B.add('satin', rbox(.9, 1.4, .5, .03), '#8f9c97', [34, .85, 7.1]);
    for (const [x, z] of [[-6, -7.1], [15, 11.6], [-27, 11.4]]) { B.add('satin', rbox(.42, .8, .42, .05), '#3f5450', [x, .55, z]); B.add('satin', rbox(.42, .8, .42, .05), '#2d7f6a', [x + .46, .55, z]); }
    B.add('satin', cyl(.1, .13, .55, 14), '#d23b2b', [-15.5, .42, -7.1]); B.add('satin', sph(.11), '#d23b2b', [-15.5, .72, -7.1]); B.add('satin', cyl(.05, .05, .36, 10), '#e9c648', [-15.5, .5, -7.1], [0, 0, Math.PI / 2]);
    for (const x of [-9, 28]) this.bench(x, 11.5, Math.PI);
    // 機車停車格
    for (let k = 0; k < 7; k++) { const g = this.scooterParts(pick(['#dfe5e3', '#d6452f', '#2e5a88', '#f0b429', '#3a4245', '#8fc1b5'])); B.at('gloss', g, -14 + k * .95, .15, -7.45, 0 + rnd(-.08, .08)); }
  }
  bench(x, z, ry = 0) { const p = []; for (let k = 0; k < 4; k++) p.push(part(rbox(1.7, .04, .09, .01), '#a4764a', [0, .45, -.16 + k * .11])); for (let k = 0; k < 3; k++) p.push(part(rbox(1.7, .09, .04, .01), '#a4764a', [0, .62 + k * .13, -.24 - k * .02])); for (const s of [.7, -.7]) p.push(part(box(.05, .45, .4), '#3c484a', [s, .22, 0]), part(box(.05, .5, .05), '#3c484a', [s, .66, -.27], [-.12, 0, 0])); this.B.at('satin', p, x, .15, z, ry); }
  scooterParts(c) { return [part(rbox(.3, .34, .8, .12), c, [0, .58, -.32]), part(rbox(.27, .1, .66, .05), '#1d2224', [0, .78, -.3]), part(rbox(.3, .07, .5, .03), '#2b3234', [0, .33, .16]), part(rbox(.36, .62, .1, .05), c, [0, .62, .46], [-.22, 0, 0]), part(rbox(.24, .2, .2, .07), c, [0, 1.0, .46]), part(cyl(.012, .012, .62, 8), '#25292b', [0, 1.05, .4], [0, 0, Math.PI / 2]), part(cyl(.03, .03, .5, 8), '#8b9595', [0, .5, .6], [-.3, 0, 0]), part(rbox(.2, .05, .4, .02), c, [0, .53, .7]), ...[-.55, .68].flatMap(z => [part(tor(.18, .055, 8, 20), '#15181a', [0, .235, z], [0, Math.PI / 2, 0]), part(cyl(.13, .13, .06, 14), '#aab4b4', [0, .235, z], [0, 0, Math.PI / 2])]), part(rbox(.13, .08, .02, .01), '#fff5da', [0, 1.0, .57]), part(rbox(.18, .05, .02, .01), '#d2281c', [0, .68, -.73]), part(rbox(.2, .13, .015, .004), '#f4f4ef', [0, .5, -.76]), part(sph(.035), '#c8d0d0', [.24, 1.2, .4]), part(sph(.035), '#c8d0d0', [-.24, 1.2, .4])]; }
  busStop() {
    const B = this.B, x = 4, z = 11.4; for (const s of [-2.6, 2.6]) for (const q of [-.95, .95]) B.add('metal', box(.09, 2.5, .09), '#41504f', [x + s, 1.4, z + q]);
    B.add('satin', rbox(5.7, .1, 2.4, .04), '#e9edea', [x, 2.7, z]); B.add('satin', box(5.7, .16, .06), '#f2542d', [x, 2.68, z - 1.2]); B.add('glass', box(5.1, 1.9, .04), '#bfe0e6', [x, 1.35, z + .97]); B.add('lamp', box(4.6, .03, .12), '#fff3dc', [x, 2.63, z]);
    for (let k = 0; k < 3; k++) B.add('satin', rbox(3, .04, .13, .01), '#a4764a', [x - .8, .6, z + .3 + k * .15]); for (const s of [-1.9, .3]) B.add('satin', box(.06, .45, .4), '#3c484a', [x + s, .37, z + .45]);
    this.bus = screen(1.7, .72, 512, 216); this.bus.mesh.position.set(x + 1.5, 2.25, z - .93); this.bus.mesh.rotation.y = Math.PI; this.root.add(this.bus.mesh); B.add('satin', rbox(1.82, .84, .08, .02), '#1f2a2b', [x + 1.5, 2.25, z - .88]);
    const ad = this.ad = screen(1.05, 1.7, 256, 416); ad.mesh.position.set(x - 2.56, 1.45, z); ad.mesh.rotation.y = -Math.PI / 2; this.root.add(ad.mesh); const ad2 = ad.mesh.clone(); ad2.rotation.y = Math.PI / 2; ad2.position.x = x - 2.4; this.root.add(ad2); B.add('satin', rbox(.12, 1.95, 1.25, .03), '#1f2a2b', [x - 2.48, 1.4, z]);
    const post = sign('晴川路口', .7, .7, '#1c6e8c', '#fff', { sub: '公車' }); post.position.set(x + 3.6, 2.6, 7.35); post.rotation.y = -Math.PI / 2; this.root.add(post); const p2 = post.clone(); p2.rotation.y = Math.PI / 2; p2.position.x += .06; this.root.add(p2); B.add('metal', cyl(.04, .05, 2.8, 10), '#5d6b6c', [x + 3.63, 1.55, 7.35]);
    this.hitbox(5.6, 2.8, .5, x, 1.5, z + .9, ['智慧候車亭', '到站顯示器會倒數公車時間。無人機傘辨識到頂棚就自動收合歸位。'], () => this.callBus?.());
  }
  station() { // 共享無人機傘站
    const B = this.B, x = -11, z = 13.4; this.stationX = x; B.add('satin', rbox(6.4, .16, 2.2, .05), '#c9cfcb', [x, .24, z]); B.add('satin', rbox(6.4, 2.5, .24, .06), '#22343a', [x, 1.5, z + .75]); B.add('satin', rbox(6.8, .14, 2.5, .05), '#f2542d', [x, 3.0, z + .15]); B.add('lamp', box(6.2, .03, .1), '#fff3dc', [x, 2.91, z - .3]); for (const s of [-3.1, 3.1]) B.add('metal', box(.1, 2.7, .1), '#41504f', [x + s, 1.6, z - .85]);
    const sg = sign('共享無人機傘站', 4.2, .52, '#22343a', '#fff', { px: 128 }); sg.rotation.y = Math.PI; sg.position.set(x, 2.5, z + .61); this.root.add(sg); this.nightMats.push([sg.material, .9, .3]);
    this.kiosk = screen(1.2, .78, 512, 332); this.kiosk.mesh.rotation.y = Math.PI; this.kiosk.mesh.position.set(x + 2.3, 1.72, z + .6); this.root.add(this.kiosk.mesh); B.add('satin', rbox(1.32, .9, .06, .02), '#0f1819', [x + 2.3, 1.72, z + .64]);
    this.bays = [0, 1, 2, 3].map(k => { const o = Object.create(Person.prototype); const d = o.makeDock(); d.position.set(x - 2.5 + k * 1.15, .75, z); d.rotation.y = Math.PI; this.root.add(d); B.add('satin', rbox(.5, .45, .5, .04), '#33474c', [d.position.x, .52, z]); return { dock: d, mast: o.mast, led: o.dockLed }; });
    this.hitbox(6.4, 2.8, .4, x, 1.6, z + .6, ['共享無人機傘站', '四個艙位可以借、還與充電。當隨身的傘快沒電，站點會派出另一把接力。'], () => this.onStation?.());
  }
  park() {
    const B = this.B; // 水池
    B.add('matte', tor(4.2, .22, 8, 48), '#aaa79c', [-1, .2, 20.5], [Math.PI / 2, 0, 0], [1.35, 1, 1]); const water = this.water = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshStandardMaterial({ color: '#3f7480', roughness: .06, metalness: .25, transparent: true, opacity: .92 })); water.scale.x = 1.35; water.rotation.x = -Math.PI / 2; water.position.set(-1, .2, 20.5); this.root.add(water);
    const jets = this.jets = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(360 * 3), 3)), new THREE.PointsMaterial({ color: '#e8f5f8', size: .06, transparent: true, opacity: .8 })); jets.frustumCulled = false; this.root.add(jets); const jr = [...Array(360)].map(() => [rnd(), rnd(), rnd()]); this.jet = 1; this.tick.push((dt, t) => { const a = jets.geometry.attributes.position; jr.forEach(([p, q, r], i) => { const k = (t * .7 + p) % 1, an = Math.floor(q * 9) / 9 * 6.283, d = k * 1.5; a.setXYZ(i, -1 + Math.cos(an) * d + r * .06, .2 + Math.max(0, (k * 6.5 - k * k * 6.5) * 1.15 * this.jet), 20.5 + Math.sin(an) * d + q * .05); }); a.needsUpdate = true; });
    this.hitbox(11, .8, 8, -1, .4, 20.5, ['公園水舞池', '噴泉高度可以切換。水面會反射天空，雨天也看得到明暗變化。'], () => { gsap.to(this, { jet: this.jet > 1 ? 1 : 2.1, duration: .8 }); this.fx?.('water'); });
    // 鞦韆
    const sx = 15, sz = 19; for (const s of [-1.7, 1.7]) for (const q of [-.6, .6]) B.add('satin', cyl(.045, .045, 2.75, 8), '#f0b429', [sx + s, 1.45, sz + q], [-q * .42, 0, 0]); B.add('satin', cyl(.045, .045, 3.5, 8), '#f0b429', [sx, 2.75, sz], [0, 0, Math.PI / 2]);
    this.swings = [-.75, .75].map((s, i) => { const g = new THREE.Group(); g.position.set(sx + s, 2.72, sz); g.add(fuse([part(cyl(.01, .01, 2.1, 6), '#8b9595', [.22, -1.05, 0]), part(cyl(.01, .01, 2.1, 6), '#8b9595', [-.22, -1.05, 0]), part(rbox(.5, .04, .24, .015), '#d6452f', [0, -2.1, 0])], mats.satin)); this.root.add(g); const o = { g, a: i ? .5 : .12 }; this.tick.push((dt, t) => { o.a = Math.max(.05, o.a - dt * .012 * (i ? 0 : 1)); g.rotation.x = Math.sin(t * 2.1 + i) * o.a; }); return o; });
    this.hitbox(3.6, 2.8, 1.6, sx, 1.4, sz, ['公園鞦韆', '點一下幫忙推一把。小朋友玩的時候，傘也能停在旁邊遮陽。'], () => { this.swings.forEach(o => gsap.to(o, { a: .72, duration: 1 })); this.fx?.('pop'); });
    // 販賣機
    const vx = 11.2, vz = 13; B.add('satin', rbox(1.1, 1.95, .8, .05), '#2a7f9e', [vx, 1.12, vz]); B.add('satin', box(.72, 1.1, .02), '#f6f3ea', [vx + .12, 1.42, vz - .4]); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) B.add('gloss', cyl(.04, .04, .15, 10), pick(['#e4572e', '#f0b429', '#3a8f7b', '#f5ede0', '#a8456b']), [vx - .14 + k * .108, 1.13 + r * .32, vz - .45]); B.add('lamp', box(.72, .04, .03), '#fff3dc', [vx + .12, 1.99, vz - .42]); B.add('satin', box(.7, .2, .03), '#14282f', [vx + .1, .45, vz - .4]); this.vend = new V(vx + .1, .5, vz - .55);
    this.hitbox(1.2, 2, .9, vx, 1.1, vz, ['飲料販賣機', '掉出來的罐子有真實物理碰撞，可以拖著它滾動。'], () => this.onVend?.());
    // 涼亭
    const px = -27, pz = 18; for (const [a, b] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) B.add('satin', cyl(.1, .12, 2.6, 12), '#8a5a3c', [px + a, 1.45, pz + b]); B.add('matte', new THREE.ConeGeometry(3.7, 1.3, 4), '#3e5a52', [px, 3.35, pz], [0, Math.PI / 4, 0]); B.add('matte', box(4.6, .14, 4.6), '#c9c2b4', [px, .2, pz]); B.add('satin', cyl(.6, .6, .07, 20), '#b98c62', [px, .95, pz]); B.add('satin', cyl(.08, .1, .75, 10), '#3c484a', [px, .57, pz]);
    // 單車架
    for (let k = 0; k < 5; k++) { const bx = 27 + k * .7, c = '#f0b429'; for (const q of [-.5, .5]) B.add('satin', tor(.32, .022, 6, 24), '#1d2224', [bx, .5, 13 + q], [0, Math.PI / 2, 0]); B.add('satin', cyl(.022, .022, .72, 8), c, [bx, .72, 13], [1.35, 0, 0]); B.add('satin', cyl(.022, .022, .5, 8), c, [bx, .72, 12.8], [-.35, 0, 0]); B.add('satin', cyl(.022, .022, .6, 8), c, [bx, .8, 13.38], [-.25, 0, 0]); B.add('satin', rbox(.13, .05, .24, .02), '#1d2224', [bx, 1.0, 12.72]); B.add('satin', cyl(.013, .013, .5, 8), '#30383a', [bx, 1.12, 13.32], [0, 0, 1.57]); B.add('satin', rbox(.28, .2, .22, .02), '#4a5557', [bx, 1.02, 13.6]); }
  }
  school() {
    const B = this.B, x = 40, z = 34; B.add('matte', box(34, 9.6, 9), '#d9cdb8', [x, 4.9, z + 8]); for (let f = 0; f < 3; f++) { B.add('matte', box(34.3, .5, 1.4), '#c2643f', [x, 1 + f * 3.15 + 2.6, z + 3]); B.add('matte', box(34, 1, .14), '#efe6d6', [x, .75 + f * 3.15, z + 2.4]); for (let k = 0; k < 13; k++) { B.add('satin', box(1.7, 1.5, .06), '#4a6670', [x - 15.6 + k * 2.6, 2.1 + f * 3.15, z + 3.47]); B.add('matte', box(.22, 2.7, .22), '#efe6d6', [x - 16.8 + k * 2.8, 1.6 + f * 3.15, z + 2.4]); } }
    const sg = sign('晴川高中', 6, 1.3, '#c2643f', '#fff', { px: 160 }); sg.rotation.y = Math.PI; sg.position.set(x, 9.6, z + 2.2); this.root.add(sg); B.add('metal', cyl(.05, .06, 9, 10), '#dfe5e3', [x - 19.5, 4.6, z]);
    B.add('matte', box(9, 4, .5), '#b9b5a6', [18, 1.2, 52]);
  }
  skyline() {
    const g = [], N = 74; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = 105 + rnd(65), x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r, h = 12 + rnd(38) * (Math.sin(a) < 0 ? 1.15 : .6), w = 9 + rnd(11); if (Math.abs(z) < 14) continue; g.push([x, h, z, w]); }
    for (const kk of [0, 1]) { const list = g.filter((_, i) => i % 2 === kk), [d, n] = facade(STYLES[kk ? 4 : 5], 8, 14, .35), m = new THREE.MeshStandardMaterial({ map: d.t, emissiveMap: n.t, emissive: '#fff', emissiveIntensity: 0, roughness: .8 }); this.nightMats.push([m, .8]);
    const im = new THREE.InstancedMesh(box(1, 1, 1), m, list.length); list.forEach(([x, h, z, w], i) => { im.setMatrixAt(i, new THREE.Matrix4().compose(new V(x, h / 2, z), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.round(rnd(3)) * .2), new V(w, h, w))); im.setColorAt(i, new THREE.Color().setHSL(.08 + rnd(.5) * .9, .08, .72 + rnd(.26))); }); this.root.add(im); }
    // 遠山
    for (const [r, h, c] of [[300, 46, '#6f8a86'], [260, 28, '#5f7b6d']]) { const s = new THREE.PlaneGeometry(900, h * 2, 90, 1), p = s.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, h * (.35 + .4 * Math.abs(Math.sin(p.getX(i) * .013 + r)) + .2 * Math.sin(p.getX(i) * .041) + .07 * Math.sin(p.getX(i) * .13))); const q = new THREE.Mesh(s, new THREE.MeshLambertMaterial({ color: c })); q.position.set(0, 0, -r); this.root.add(q); }
  }
  people() {
    const add = (o, x, z, h = 0, walk) => { const p = new Person(o); p.group.position.set(x, groundY(z), z); p.group.rotation.y = h; this.root.add(p.group); this.persons.push(p); p.walk = walk; p.home0 = [x, z, h]; p.walk0 = walk; return p; };
    this.hero = add({ name: '小雨', shirt: '#f4f5f2', pants: '#2f4a63', collar: '#2f4a63', zip: '#d7dcda', style: 'pony', hair: '#2a1d18', dock: '#3f7f72', tie: '#2f4a63', boxes: true }, 0, 9);
    this.friend = add({ name: '阿晴', shirt: '#f4f5f2', pants: '#2b3540', collar: '#2b3540', style: 'short', glasses: true, pack: '#b9562f', shoe: '#2c5d8a' }, 8.6, 11);
    this.granny = add({ name: '林阿嬤', shirt: '#a65a78', pants: '#51485e', sleeve: 'long', hair: '#d7d5d0', style: 'bun', glasses: true, scale: .95, shoe: '#5a3e35' }, -27, 15); wheelchair(this.granny); this.granny.group.position.set(-19, .15, 13);
    const say = (p, ...l) => { let i = 0; p.lines = l; this.click(p.group, null, () => { p.wave(); if (!this.talk?.(p)) this.bubble?.(p, l[i++ % l.length]); }); };
    say(this.hero, '嗨！我是小雨，雙手都空著，真方便。', '傘會自己跟著我走，不用一直舉著。', '試試看把雨量調大！'); say(this.friend, '我是阿晴，忘了帶傘也能一起走。', '雙人模式的傘面會變寬喔。'); say(this.granny, '我開輪椅要用手，傘能自己跟著真好。', '慢慢走，不急。');
    const U = ['#33475b', '#7fa67a', '#b5495b', '#d9a441'];
    [[{ name: '上班族', shirt: '#5f7f9b', sleeve: 'long', pants: '#33383d', shoe: '#2b2019', umbrella: U[0], bag: '#4a3a2e' }, ['一手撐傘、一手提包，實在騰不出手接電話。', '風一大，傘就開花了。']], [{ name: '媽媽', shirt: '#d98f6c', pants: '#e9e2d6', style: 'long', umbrella: U[2], skirt: true }, ['買菜遇到下雨最麻煩了。', '我也想要一把會飛的傘！']], [{ name: '店員', shirt: '#e4572e', pants: '#2c3236', cap: '#e4572e' }, ['歡迎光臨！', '雨天外送量是平常的好幾倍呢。']], [{ name: '遊客', shirt: '#6d9f8f', pants: '#c3b393', shorts: true, style: 'short', phone: true, pack: '#d9a441', umbrella: U[3] }, ['請問公車站怎麼走？', '這條街下雨也很好看。']], [{ name: '女學生', shirt: '#f4f5f2', pants: '#2f4a63', skirt: true, style: 'long', pack: '#7b5ea7', umbrella: U[1], phone: true }, ['我在查公車還有幾分鐘。', '那把紅色的傘會自己飛耶！']]].forEach(([o, l], i) => { const w = [[-10.4, 1.15, -1], [-10.0, .95, 1], null, [-10.7, .8, -1], null][i], pos = [[14, -10.4], [-20, -10], [this.storeX || -6, -13.2], [2, -10.7], [5.3, 11.0]][i]; const p = add({ ...o, skin: ['#e8b894', '#f0c6a4', '#d9a47c', '#eec19c', '#f0c6a4'][i] }, pos[0], pos[1], i === 4 ? Math.PI : i === 2 ? 0 : 0, w); say(p, ...l); if (i === 4) p.shelter = true; });
    const dogMan = add({ name: '遛狗大叔', shirt: '#4f6b4a', pants: '#6b6258', shorts: true, hair: '#77716b', umbrella: '#e9edea' }, -30, 10.6, Math.PI / 2, [10.75, .9, 1]); say(dogMan, '我家豆皮下雨也要散步。', '一手牽狗一手撐傘，很忙的。'); this.dog = makeDog(); dogMan.dog = this.dog; dogMan.range = 30; this.root.add(this.dog.group); const dg = this.dogP = { group: this.dog.group, o: { scale: .55, name: '豆皮' }, dogLike: true, wave: () => this.dog.hop() }; this.click(this.dog.group, null, () => { this.dog.hop(); this.fx?.('bark'); if (!this.talk?.(dg)) this.bubble?.(dg, '汪！'); });
    const kid = add({ name: '小朋友', shirt: '#f0b429', pants: '#3a6f8f', shorts: true, scale: .68, style: 'short', cap: '#3a6f8f' }, 13.4, 17.4, .6); say(kid, '換我玩鞦韆了嗎？', '無人機可以載我飛嗎？'); kid.play = true;
  }
  traffic() {
    this.cars = []; const mk = (kind, col) => {
      const g = new THREE.Group(), wheels = [], W = (x, z, r, w = .2) => { const m = fuse([part(cyl(r, r, w, 22), '#15181a', [0, 0, 0], [0, 0, Math.PI / 2]), part(cyl(r * .64, r * .64, w + .01, 24), '#3a4245', [0, 0, 0], [0, 0, Math.PI / 2]), part(tor(r * .62, r * .05, 6, 26), '#c9d1d0', [w / 2, 0, 0], [0, Math.PI / 2, 0]), part(tor(r * .62, r * .05, 6, 26), '#c9d1d0', [-w / 2, 0, 0], [0, Math.PI / 2, 0]), part(cyl(r * .15, r * .15, w + .05, 12), '#c9d1d0', [0, 0, 0], [0, 0, Math.PI / 2]), ...[0, 1, 2, 3, 4].map(k => part(box(w + .03, r * .6, r * .16), '#c9d1d0', [0, Math.cos(k * 1.257) * r * .32, Math.sin(k * 1.257) * r * .32], [k * 1.257, 0, 0]))], mats.satin); m.position.set(x, r, z); m.userData.r = r; g.add(m); wheels.push(m); };
      let len = 4.3, h = 1.5, wd = 1.76;
      if (kind === 'car' || kind === 'taxi') {
        const S = pts => { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => p.length === 2 ? s.lineTo(...p) : s.quadraticCurveTo(...p)); return s; }, ex = (s, d, b) => { const e = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 14 }); e.translate(0, 0, -(d - b * 2) / 2); e.rotateY(-Math.PI / 2); return crease(e, .8); };
        // 車身、深色車窗、車頂與車柱分開，前後擋風玻璃才看得清楚
        const body = S([[-2.02, .3], [-1.7, .3], [-1.68, .72, -1.3, .72], [-.92, .72, -.9, .3], [.92, .3], [.94, .72, 1.32, .72], [1.7, .72, 1.72, .3], [2.02, .3], [2.13, .36, 2.12, .56], [2.08, .76, 1.75, .8], [1.2, .9, .92, .92], [-1.62, .95], [-2.06, .95, -2.1, .72], [-2.12, .4, -2.02, .3]]);
        const green = S([[.9, .9], [.2, 1.36], [.1, 1.4, -.05, 1.41], [-.95, 1.4], [-1.15, 1.38, -1.62, .92]]);
        g.add(fuse([part(ex(body, wd, .06), col), part(rbox(1.36, .06, 1.12, .03), col, [0, 1.425, -.42]), ...[1, -1].flatMap(s => [rod([s * .74, .9, .93], [s * .66, 1.42, .12], .032, col), rod([s * .76, .92, -.32], [s * .68, 1.42, -.36], .034, col), rod([s * .74, .93, -1.56], [s * .66, 1.42, -.96], .05, col), rod([s * .67, 1.42, .12], [s * .67, 1.42, -.98], .03, col)])], mats.gloss));
        g.add(fuse([part(ex(green, 1.5, .05), '#131f25')], this.carGlass ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .5 })));
        const dk = '#20272a', ch = '#c5cecd';
        g.add(fuse([part(rbox(1.72, .16, .16, .05), dk, [0, .33, 2.13]), part(rbox(1.72, .16, .16, .05), dk, [0, .33, -2.11]), part(rbox(.95, .16, .04, .02), '#12181a', [0, .57, 2.175]), ...[-.05, 0, .05].map(y => part(box(.9, .012, .05), ch, [0, .57 + y, 2.185])), part(cyl(.045, .045, .02, 16), ch, [0, .57, 2.2], [Math.PI / 2, 0, 0]), part(rbox(.36, .15, .02, .005), '#f4f4ef', [0, .56, -2.185]), part(rbox(.36, .15, .02, .005), '#f4f4ef', [0, .36, 2.215]),
          ...[1, -1].flatMap(s => [part(rbox(.05, .1, 1.75, .02), dk, [s * .87, .3, .01]), part(rbox(.12, .1, .18, .04), col, [s * .92, .98, .7]), part(box(.012, .5, .012), dk, [s * .885, .64, .62]), part(box(.012, .56, .012), dk, [s * .885, .66, -.3]), part(box(.012, .4, .012), dk, [s * .885, .72, -1.0]), part(rbox(.03, .03, .16, .01), ch, [s * .89, .78, .1]), part(rbox(.03, .03, .16, .01), ch, [s * .89, .78, -.68]), part(box(.015, .018, 2.4), ch, [s * .79, .935, -.35])]),
          ...(kind === 'taxi' ? [part(rbox(.46, .15, .18, .04), '#fff8e0', [0, 1.53, -.3]), part(box(.3, .06, .185), '#d6452f', [0, 1.53, -.3])] : [])], mats.satin));
        for (const s of [.66, -.66]) g.add(fuse([part(rbox(.36, .12, .06, .03), '#fff6df', [s, .64, 2.14], [0, s * .3, 0]), part(rbox(.32, .14, .06, .02), '#d2281c', [s, .76, -2.155])], mats.lamp)); for (const z of [1.32, -1.3]) for (const s of [.8, -.8]) W(s, z, .32);
      } else if (kind === 'bus') {
        len = 10.4; h = 3.05; wd = 2.45; g.add(fuse([part(rbox(2.45, 2.6, 10.4, .16, 3), '#f3f4ef', [0, 1.72, 0]), part(rbox(2.47, .7, 10.42, .1), '#2f8f7a', [0, .72, 0]), part(rbox(1.7, .24, 4, .08), '#d5dad6', [0, 3.08, -1])], mats.gloss)); const w = []; for (let k = 0; k < 6; k++) for (const s of [1, -1]) if (!(s > 0 && 0)) w.push(part(rbox(.03, 1, 1.35, .01), '#18272d', [s * 1.225, 1.95, -4 + k * 1.5])); w.push(part(rbox(2.15, 1.35, .04, .02), '#18272d', [0, 1.85, 5.2]), part(rbox(1.9, .8, .04, .02), '#18272d', [0, 2.1, -5.2])); g.add(fuse(w, mats.gloss));
        const rt = sign('幸福 12　往 晴川高中', 1.9, .34, '#0b1413', '#ffb72b', { px: 96 }); rt.material.emissiveIntensity = 1; rt.position.set(0, 2.75, 5.235); g.add(rt); for (const s of [.85, -.85]) g.add(fuse([part(rbox(.4, .2, .05, .02), '#fff6df', [s, .72, 5.22]), part(rbox(.3, .3, .05, .02), '#e02a1d', [s, .9, -5.22])], mats.lamp)); const dr = fuse([part(rbox(.05, 2.1, 1.1, .01), '#31474f', [0, 0, 0]), part(box(.06, 2.1, .04), '#dfe5e3', [0, 0, 0])], mats.gloss); dr.position.set(-1.235, 1.4, 4.2); g.add(dr); g.userData.door = dr; for (const z of [3.1, -2.9]) for (const s of [1.08, -1.08]) W(s, z, .48, .28);
      } else { len = 1.9; wd = .7; const p = new Person({ shirt: pick(['#6d8aa0', '#b8553c', '#5c7a55', '#d9d4c6']), sleeve: 'long', helmet: pick(['#f4f4ef', '#d6452f', '#2e5a88', '#f0b429']), pants: '#343b41' }); p.mode = 'ride'; p.group.position.set(0, .16, -.28); g.add(fuse(this.scooterParts(col).filter(() => 1), mats.gloss), p.group); g.userData.rider = p; }
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 7).rotateX(-Math.PI / 2).translate(0, .03, len / 2 + 3.5), this.beamMat ||= new THREE.MeshBasicMaterial({ map: canvas(64, 128, (c, w, h) => { const r = c.createRadialGradient(32, 118, 4, 32, 90, 90); r.addColorStop(0, 'rgba(255,240,205,.9)'); r.addColorStop(1, 'rgba(255,240,205,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }).t, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending })); g.add(beam);
      this.root.add(g); return { g, wheels, len, kind, h };
    };
    const D = [['car', '#c8d0d2', 1, 1.75, -40, 8], ['taxi', '#f2b01e', 1, 1.75, 12, 8.6], ['scooter', '#d6452f', 1, 4.9, -8, 7.4], ['bus', '', 1, 4.75, -75, 7.6], ['scooter', '#dfe5e3', 1, 4.9, 44, 7.8], ['car', '#27506f', -1, 1.75, 30, 8.4], ['car', '#f1f1ec', -1, 1.75, -16, 7.9], ['scooter', '#2e5a88', -1, 4.9, 6, 7.2], ['car', '#8d2f2b', -1, 4.6, 62, 7], ['scooter', '#f0b429', -1, 4.9, -50, 7.6]].filter((_, i) => !this.low || ![4, 9].includes(i));
    for (const [k, c, d, z, x, v] of D) { const o = mk(k, c); Object.assign(o, { dir: d, x, v: v, vmax: v }); o.g.position.set(x, 0, d * z); o.g.rotation.y = d > 0 ? Math.PI / 2 : -Math.PI / 2; this.cars.push(o); this.click(o.g, { car: ['自小客車', '車輛會依號誌減速停車，也會禮讓斑馬線上的行人。'], taxi: ['計程車', '下雨天最難叫的車。'], bus: ['幸福 12 路公車', '會停靠晴川路口站，乘客上下車後再離開。'], scooter: ['機車騎士', '騎車時不適合使用無人機傘，請穿雨衣。'] }[k], () => { this.fx?.(k === 'scooter' ? 'horn2' : 'horn'); gsap.fromTo(o.g.scale, { y: 1.06 }, { y: 1, duration: .5, ease: 'elastic.out(1,.4)' }); }); if (k === 'bus') this.busCar = o; }
    this.callBus = () => { const b = this.busCar; b.stopped = 0; b.served = false; if (b.x > -6 || b.x < -45) { b.x = -44; b.v = 7; } this.fx?.('chime'); };
  }
  /** 行人是否可通行 */
  canCross(cx) { return this.sig.find(s => s.x === cx).state === 'walk'; }
  request(cx) { this.sig.find(s => s.x === cx).req = 1; }
  update(dt, t, env, focus, walkers) {
    for (const f of this.tick) f(dt, t);
    // 號誌
    for (const s of this.sig) {
      s.t += dt; const on = walkers.some(p => Math.abs(p.x - s.x) < 2.4 && Math.abs(p.z) < 7); s.left = 0;
      if (s.state === 'car') { if (s.req && s.t > 2) { s.state = 'yellow'; s.t = 0; } } else if (s.state === 'yellow') { if (s.t > 2) { s.state = 'walk'; s.t = 0; s.req = 0; this.fx?.('walk'); } } else { s.left = Math.max(0, Math.ceil(16 - s.t)); if (s.t > 16 && !on) { s.state = 'car'; s.t = 0; } if (Math.floor(s.t * 2) !== s.b && s.t < 14) { s.b = Math.floor(s.t * 2); this.fx?.('beep', s.x); } }
      const k = s.state === 'car' ? 2 : s.state === 'yellow' ? 1 : 0; s.car.forEach(L => L.forEach((m, i) => m.material.color.copy(m.userData.c).multiplyScalar(i === k ? 1.25 : .13)));
      const key = s.state + s.left + (s.state === 'walk' ? Math.floor(t * 5) % 4 : ''); if (key !== s.key) { s.key = key; const go = s.state === 'walk', q = Math.floor(t * 5) % 4; s.scr.forEach(p => p.redraw((g, w, h) => { g.fillStyle = '#081010'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb72b'; g.font = `800 62px ${FONT}`; g.textAlign = 'center'; if (go) g.fillText(s.left, w / 2, 70); g.strokeStyle = g.fillStyle = go ? '#2fe08a' : '#ff4433'; g.lineWidth = 11; g.lineCap = 'round'; const c = 48, y = 112; g.beginPath(); g.arc(c, y, 9, 0, 7); g.fill(); const a = go ? [12, 5, -12, -5][q] : 0; g.beginPath(); g.moveTo(c, y + 16); g.lineTo(c, y + 42); g.lineTo(c - (go ? a : 7), y + 68); g.moveTo(c, y + 42); g.lineTo(c + (go ? a : 7), y + 68); g.moveTo(c - (go ? -a : 15), y + 36); g.lineTo(c, y + 18); g.lineTo(c + (go ? -a : 15), y + 36); g.stroke(); })); }
    }
    // 車流
    for (const c of this.cars) {
      const f = c.x * c.dir, nose = f + c.len / 2; let gap = 60;
      for (const o of this.cars) if (o !== c && o.dir === c.dir && Math.abs(o.g.position.z - c.g.position.z) < 1.4) { let d = o.x * o.dir - f; if (d < 0) d += 220; gap = Math.min(gap, d - o.len / 2 - c.len / 2 - 1.4); }
      for (const s of this.sig) { const line = s.x * c.dir - 3.8, d = line - nose, block = walkers.some(p => Math.abs(p.x - s.x) < 2.6 && Math.abs(p.z) < 6.8); if (d > -.8 && (s.state === 'walk' || block || (s.state === 'yellow' && d > 5))) gap = Math.min(gap, d); }
      if (c.kind === 'bus') { const d = 6.5 - nose + 3; if (!c.served && d > -.5) gap = Math.min(gap, d); if (!c.served && d < .5 && c.v < .15) { if (!c.stopped) { this.fx?.('chime'); gsap.timeline().to(c.g.userData.door.position, { x: -1.3, z: 5.15 - .1, duration: .8 }).to(c.g.userData.door.position, { x: -1.235, z: 4.2, duration: .8 }, 5); } c.stopped += dt; if (c.stopped > 6.5) c.served = true; } this.eta = c.served || d < -1 ? null : Math.max(0, d) / 6.5; }
      const want = clamp(gap * .9, 0, c.vmax); c.v += clamp(want - c.v, -7 * dt, 2.4 * dt); c.x += c.v * c.dir * dt; if (c.x * c.dir > 110) { c.x = -110 * c.dir; c.served = false; c.stopped = 0; } c.g.position.x = c.x; for (const w of c.wheels) w.rotation.x += c.v / w.userData.r * dt; c.g.userData.rider?.update(dt, env);
    }
    if (this.eta == null) { const f = this.busCar.x; this.eta = (110 - f + 100) / 7.4; }
    // 路人
    for (const p of this.persons) {
      if (p.walk) { const [z, v, d0] = p.walk, d = p.dir ||= d0, r = p.range || 34; p.speed = p.act || p.stay ? 0 : v; p.group.position.x += d * p.speed * dt; if (p.group.position.x * d > r) p.dir = -d; p.group.position.z = z; const h = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2; if (!p.stay) p.group.rotation.y += (p.act ? Math.atan2(focus.x - p.group.position.x, 9) - p.group.rotation.y : h - p.group.rotation.y) * Math.min(1, dt * 5); }
      if (p.dog) { const g = p.dog.group; g.position.set(p.group.position.x + p.dir * .9, .15 + (g.userData.y || 0), p.group.position.z - .5); g.rotation.y = p.group.rotation.y; p.dog.update(dt, p.speed); g.position.y += .15; }
      if (p.play && Math.random() < dt * .25 && !p.act) p.jump(); if (p.shelter) p.umb.visible = false;
      p.update(dt, p.shelter ? { rain: 0 } : env);
    }
    // 夜間燈光與濕地面
    const n = env.night, dark = Math.max(n, env.rain > 25 ? .45 : 0); for (const [m, k, b = 0] of this.nightMats) m.emissiveIntensity = b + (k - b) * dark; this.lampMat.color.set('#8d9896').lerp(new THREE.Color('#ffe9c4').multiplyScalar(1.3), dark); this.beamMat.opacity = dark * .5;
    const near = [...this.lampPos].sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus)); this.pointL.forEach((l, i) => { l.position.copy(near[i]); l.position.y -= .3; l.intensity = Math.max(0, dark - .4) * 76; }); this.pools.material.opacity = dark * .34;
    const w = env.wet; this.roadMat.roughness = 1 - w * .62; this.roadMat.color.set('#83888b').lerp(new THREE.Color('#4a5155'), w); this.walkMat.roughness = 1 - w * .5; this.walkMat.color.set('#ffffff').lerp(new THREE.Color('#9b9a96'), w); this.grassMat.color.set('#ffffff').lerp(new THREE.Color('#a9b3a0'), w);
    const wv = env.windVec, L = wv.length(); this.sway.value.set(wv.x * .011, L * .003, wv.z * .011, t * (1 + L * .06));
  }
}
