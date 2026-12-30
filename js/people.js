// 程序化人物：關節、步態、表情與動作
import * as THREE from 'three';
import { part, fuse, mats, rbox, cyl, sph, cap, tor, lathe, box, damp } from './util.js';

const taper = (a, b, h) => lathe([[0, 0], [a * .8, 0.002], [a, -.03], [(a + b) / 2 * 1.03, -h / 2], [b, -h], [0, -h - .012]].map(([x, y]) => [x, y]).reverse(), 12);

const face = () => new THREE.LatheGeometry(new THREE.SplineCurve([[0, -.02], [.026, -.017], [.05, -.004], [.067, .02], [.081, .052], [.089, .086], [.0915, .115], [.088, .15], [.071, .185], [.04, .208], [0, .215]].map(p => new THREE.Vector2(...p))).getPoints(26).map(p => (p.x = Math.max(0, p.x), p)), 28); // 下巴到頭頂一體成形
export class Person {
  constructor(o = {}) {
    o = this.o = { name: '路人', shirt: '#e9ecec', pants: '#2f3a4a', skin: '#e8b894', hair: '#1d1715', shoe: '#f3f3f0', style: 'short', sleeve: 'short', skirt: false, scale: 1, pack: null, dock: false, glasses: false, umbrella: null, ...o };
    const G = this.group = new THREE.Group(); this.body = new THREE.Group(); G.add(this.body);
    this.body.scale.setScalar(o.scale); this.group.userData.person = this;
    this.phase = Math.random() * 6; this.speed = 0; this.mode = 'stand'; this.act = null; this.t = Math.random() * 9;
    const j = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
    // 骨盆與軀幹
    const hips = this.hips = j(this.body, 0, .92, 0), tor_ = this.torso = j(hips, 0, .02, 0);
    const hp = [part(sph(.135), o.pants, [0, -.02, 0], [0, 0, 0], [1.12, .82, .82])];
    if (o.skirt) hp.push(part(lathe([[.25, -.42], [.235, -.4], [.2, -.2], [.168, -.05], [.158, .03]], 24), o.pants, [0, 0, 0], [0, 0, 0], [1, 1, .85]));
    hips.add(fuse(hp));
    const sh = o.shirt;
    const tp = [
      part(lathe([[0, -.03], [.142, -.03], [.146, .03], [.138, .14], [.15, .26], [.168, .36], [.165, .43], [.12, .49], [.055, .515], [0, .52]], 24), sh, [0, 0, 0], [0, 0, 0], [1.08, 1, .68]),
      part(sph(.068), sh, [.172, .435, 0]), part(sph(.068), sh, [-.172, .435, 0]),
      part(cyl(.047, .052, .11, 12), o.skin, [0, .55, .005]),
      part(tor(.056, .014, 6, 18), o.collar || sh, [0, .512, .004], [Math.PI / 2 - .15, 0, 0]),
      part(cyl(.148, .146, .035, 24), o.skirt ? o.pants : '#1c1f24', [0, -.018, 0], [0, 0, 0], [1.08, 1, .69]),
    ];
    if (o.zip) tp.push(part(box(.012, .44, .01), o.zip, [0, .25, .113]));
    if (o.tie) tp.push(part(box(.035, .2, .012), o.tie, [0, .38, .118], [-.07, 0, 0]));
    tor_.add(fuse(tp));
    // 頭部
    const head = this.head = j(tor_, 0, .6, .01);
    const S = o.skin, H = o.hair, hd = [
      part(face(), S, [0, 0, .003], [0, 0, 0], [1, 1, 1.07]),
      part(sph(.02), S, [.092, .09, 0], [0, 0, 0], [.5, 1.1, .8]), part(sph(.02), S, [-.092, .09, 0], [0, 0, 0], [.5, 1.1, .8]),
      part(sph(.014), S, [0, .078, .1], [0, 0, 0], [.85, 1.2, 1]),
      part(sph(.0145), '#fdfdfb', [.034, .105, .088], [0, 0, 0], [1.15, .75, .5]), part(sph(.0145), '#fdfdfb', [-.034, .105, .088], [0, 0, 0], [1.15, .75, .5]),
      part(sph(.0085), '#1a1210', [.034, .105, .0945], [0, 0, 0], [1, 1, .5]), part(sph(.0085), '#1a1210', [-.034, .105, .0945], [0, 0, 0], [1, 1, .5]),
      part(box(.032, .006, .006), H, [.035, .128, .094], [0, .25, -.08]), part(box(.032, .006, .006), H, [-.035, .128, .094], [0, -.25, .08]),
      part(tor(.026, .0034, 6, 14, 1.7), '#b0584c', [0, .069, .0935], [.2, 0, Math.PI + .72]),
      part(sph(.108, 24, 14, 0, Math.PI * 2, 0, Math.PI * .5), H, [0, .118, -.01], [-.28, 0, 0], [.94, 1.1, 1]),
      // 瀏海、眼瞼與臉頰
      ...(o.cap || o.helmet ? [] : [part(sph(.109, 22, 8, Math.PI / 2 - 1.15, 2.3, .5, o.style === 'short' ? .78 : .86), H, [0, .118, -.004], [0, 0, 0], [.95, 1.08, 1.02])]),
      part(sph(.0155, 10, 6, 0, 6.29, 0, 1.25), S, [.034, .1075, .0885], [.25, 0, 0], [1.2, .85, .55]), part(sph(.0155, 10, 6, 0, 6.29, 0, 1.25), S, [-.034, .1075, .0885], [.25, 0, 0], [1.2, .85, .55]),
    ];
    if (o.style === 'short') hd.push(part(sph(.1), H, [0, .1, -.026], [0, 0, 0], [.95, 1.02, .88]));
    if (o.style === 'long') hd.push(part(rbox(.19, .3, .09, .045), H, [0, .02, -.062]), part(cap(.02, .17), H, [.09, .05, .02]), part(cap(.02, .17), H, [-.09, .05, .02]));
    if (o.style === 'pony') hd.push(part(sph(.1), H, [0, .1, -.026], [0, 0, 0], [.95, 1, .88]), part(cap(.028, .17), H, [0, .06, -.14], [-.25, 0, 0]), part(tor(.022, .008, 6, 12), '#f2542d', [0, .155, -.118], [.6, 0, 0]));
    if (o.style === 'bun') hd.push(part(sph(.1), H, [0, .1, -.026], [0, 0, 0], [.95, 1, .88]), part(sph(.045), H, [0, .15, -.12]));
    if (o.cap) hd.push(part(sph(.112, 20, 10, 0, 6.29, 0, Math.PI * .5), o.cap, [0, .13, 0], [0, 0, 0], [.95, .95, 1]), part(cyl(.08, .085, .008, 20), o.cap, [0, .135, .09], [.12, 0, 0], [1, 1, .9]));
    if (o.helmet) hd.push(part(sph(.135, 20, 12, 0, 6.29, 0, Math.PI * .58), o.helmet, [0, .1, -.012]), part(box(.2, .07, .008), '#24343c', [0, .125, .125], [-.2, 0, 0]));
    if (o.glasses) for (const s of [1, -1]) hd.push(part(box(.018, .0025, .003), '#3a3f45', [0, .107, .103]), part(tor(.0225, .0018, 5, 20), '#3a3f45', [s * .034, .104, .101], [0, 0, 0], [1.1, .9, 1]), part(box(.003, .003, .085), '#3a3f45', [s * .061, .108, .06], [0, s * -.16, 0]));
    head.add(fuse(hd, mats.matte));
    // 手臂
    this.arm = {}; this.leg = {};
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const a = j(tor_, s * .188, .435, 0), slv = o.sleeve === 'long';
      a.add(fuse([part(taper(.052, .04, .26), sh, [0, .02, 0], [0, 0, 0], [1, slv ? 1 : .62, 1]), part(taper(.042, .035, .26), slv ? sh : S)]));
      const e = j(a, 0, -.26, 0);
      e.add(fuse([part(sph(.037), slv ? sh : S), part(taper(.037, .026, .23), slv ? sh : S),
        part(sph(.032), S, [0, -.262, .004], [0, 0, 0], [.6, 1.05, .98]), ...[-.02, -.007, .007, .02].map((z, q) => part(cap(.0078, .042 + (q % 3 ? .008 : 0), 6), S, [s * .002, -.306, .005 + z], [z * 3, 0, s * -.12])), part(cap(.0105, .045, 6), S, [s * -.018, -.262, .026], [-.5, 0, s * -.3]),
        ...(k === 'L' ? [part(cyl(.03, .03, .022, 14), '#20262c', [0, -.215, 0]), part(rbox(.03, .034, .01, .004), '#38d0b4', [.03, -.215, 0], [0, Math.PI / 2, 0])] : [])]));
      this.arm[k] = { a, e, s };
      const l = j(hips, s * .083, -.03, 0), bare = o.skirt || o.shorts;
      l.add(fuse([part(taper(.082, .058, .42), bare && !o.shorts ? S : o.pants, [0, .02, 0], [0, 0, 0], [1, o.shorts ? .8 : 1, 1]), ...(o.shorts ? [part(taper(.066, .05, .42), S)] : [])]));
      const n = j(l, 0, -.42, 0), pc = bare ? S : o.pants;
      n.add(fuse([part(sph(.055), pc), part(taper(.056, bare ? .034 : .046, .4), pc),
        ...(bare ? [part(cyl(.037, .036, .1, 12), '#f7f7f5', [0, -.36, 0])] : []),
        part(rbox(.085, .075, .25, .034, 3), o.shoe, [0, -.425, .045]), part(rbox(.09, .022, .26, .01), '#3a3d42', [0, -.46, .045])]));
      this.leg[k] = { l, n, s };
    }
    if (o.dock) this.addDock(o.dock);
    else if (o.pack) tor_.add(fuse([part(rbox(.28, .38, .15, .05, 3), o.pack, [0, .25, -.18]), part(rbox(.2, .15, .05, .02), o.pack, [0, .17, -.26]),
      part(box(.03, .36, .012), o.pack, [.095, .28, .113]), part(box(.03, .36, .012), o.pack, [-.095, .28, .113])]));
    if (o.umbrella) this.addUmbrella(o.umbrella);
    if (o.phone) this.arm.R.e.add(fuse([part(rbox(.075, .15, .01, .008), '#15181c', [0, -.3, .035], [-1, 0, 0])], mats.gloss));
    if (o.boxes) { // 雙手捧著的紙箱
      const g = this.boxes = new THREE.Group(); g.position.set(0, .2, .36); this.torso.add(g); g.visible = false; const c = '#b98a57';
      g.add(fuse([part(rbox(.42, .26, .3, .01), c), part(box(.06, .262, .302), '#e3d2ae'), part(box(.12, .08, .004), '#f7f7f2', [.11, .02, .152]), part(rbox(.34, .2, .26, .01), '#c79b69', [.01, .232, 0], [0, .12, 0]), part(box(.05, .202, .262), '#e3d2ae', [.01, .232, 0], [0, .12, 0]), part(box(.09, .06, .004), '#e4572e', [-.09, .24, .137], [0, .12, 0])]));
    }
    if (o.guitar) { // 木吉他
      const g = this.guitar = new THREE.Group(); g.position.set(.05, .13, .17); g.rotation.set(-.12, 0, 1.18); this.torso.add(g);
      g.add(fuse([part(cyl(.15, .15, .075, 28), '#c98a4b', [0, -.12, 0], [Math.PI / 2, 0, 0]), part(cyl(.115, .115, .075, 28), '#c98a4b', [0, .07, 0], [Math.PI / 2, 0, 0]), part(cyl(.043, .043, .004, 20), '#1f1712', [0, .02, .039], [Math.PI / 2, 0, 0]), part(tor(.048, .004, 5, 22), '#f0e2c0', [0, .02, .039]), part(rbox(.045, .52, .02, .006), '#4a3020', [0, .4, .032]), part(rbox(.065, .13, .018, .008), '#4a3020', [0, .72, .026], [-.12, 0, 0]), part(box(.1, .016, .012), '#2b1c14', [0, -.15, .043]), ...[-.012, -.004, .004, .012].map(x => part(box(.0012, .84, .0012), '#e8e8e2', [x, .27, .046]))], mats.gloss));
    }
    if (o.bag) this.arm.L.e.add(fuse([part(rbox(.24, .28, .09, .02), o.bag, [0, -.55, 0]), part(tor(.07, .006, 5, 16, Math.PI), o.bag, [0, -.4, 0])]));
  }
  /** 智慧背包：上方是無人機傘的收納艙 */
  addDock(c) {
    this.torso.add(fuse([
      part(rbox(.31, .4, .13, .05, 3), c, [0, .23, -.165]), part(rbox(.22, .15, .05, .02), '#22343a', [0, .14, -.245]),
      part(box(.034, .4, .012), c, [.1, .27, .114]), part(box(.034, .4, .012), c, [-.1, .27, .114]),
      part(box(.034, .02, .28), c, [.1, .478, -.03]), part(box(.034, .02, .28), c, [-.1, .478, -.03]),
    ]));
    const t = this.makeDock(); t.position.set(0, -.02, -.4); this.torso.add(t);
  }
  makeDock() {
    const g = new THREE.Group(), w = .31, h = .5, k = .012, c = '#e8ecea';
    g.add(fuse([part(rbox(w, h, k, .005), c, [0, h / 2, -w / 2]), part(rbox(w, h, k, .005), c, [0, h / 2, w / 2]), part(rbox(k, h, w, .005), c, [w / 2, h / 2, 0]), part(rbox(k, h, w, .005), c, [-w / 2, h / 2, 0]), part(rbox(w, .02, w, .008), '#22343a', [0, .01, 0]),
      part(box(.1, .02, .004), '#f2542d', [0, .36, -w / 2 - .008]), part(rbox(w + .034, .17, w + .034, .016), '#3f5d5b', [0, .1, 0]), ...[0, 1, 2, 3].map(q => part(box(.16, .008, .004), '#22343a', [0, .235 + q * .024, -w / 2 - .008])), ...[1, -1].flatMap(q => [part(box(.006, .2, .16), '#c4ccca', [q * (w / 2 + .006), .32, 0]), part(rbox(.012, .03, .1, .004), '#22343a', [q * (w / 2 + .01), .42, 0])]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => part(cyl(.016, .016, h, 10), '#f2f5f3', [a * w / 2, h / 2, b * w / 2]))], mats.satin));
    const led = this.dockLed = new THREE.Mesh(box(.2, .014, .006), new THREE.MeshBasicMaterial({ color: '#39e0b8', toneMapped: false })); led.position.set(0, .42, -w / 2 - .008); g.add(led);
    this.mast = new THREE.Mesh(cyl(.014, .018, 1, 10).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: '#c9d1d0', metalness: .8, roughness: .3 })); this.mast.castShadow = true; g.add(this.mast);
    this.mast.scale.y = .02; this.dock = g; return g;
  }
  addUmbrella(col) {
    const g = this.umb = new THREE.Group(), R = .56, n = 8, p = [];
    p.push(part(cyl(.007, .007, .82, 8), '#c4cacc', [0, .22, 0]), part(tor(.03, .01, 6, 12, Math.PI), '#3b2a22', [.03, -.19, 0], [Math.PI, 0, 0]));
    const dome = new THREE.SphereGeometry(R * 1.25, n, 5, 0, Math.PI * 2, 0, .47); dome.translate(0, -R * 1.25 + .64, 0);
    g.add(fuse(p, mats.metal)); const d = fuse([part(dome, col)], new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: .6, flatShading: true })); g.add(d);
    g.position.set(-.175, .6, .33); this.torso.add(g); g.visible = false;
  }
  wave() { this.act = { k: 'wave', t: 0, d: 2.6 }; }
  jump() { this.act = { k: 'jump', t: 0, d: .9 }; }
  look(v) { this.lookAt = v; }
  update(dt, env) {
    this.t += dt; const { L, R } = this.arm, l = this.leg.L, r = this.leg.R, t = this.t;
    const k = 12, J = this.joints ??= [L.a, L.e, R.a, R.e].map(g => ({ g, to: {} })), set = (g, ax, v) => { const q = J.find(q => q.g === g); if (q) q.to[ax] = v; }; // 先記下目標，最後只套用一次
    if (this.umb) this.umb.visible = !!(env && env.rain > .6) && this.mode === 'stand' && !this.noUmb;
    let y = 0;
    if (this.mode === 'stand') {
      const w = Math.min(1, this.speed / 1.1), A = .47 * w; this.phase += this.speed * dt / (1.5 * this.o.scale) * Math.PI * 2;
      const s = Math.sin(this.phase), c = Math.cos(this.phase);
      l.l.rotation.x = -A * s - .02; r.l.rotation.x = A * s - .02;
      l.n.rotation.x = .04 + w * (.1 + .92 * Math.max(0, c) ** 1.4); r.n.rotation.x = .04 + w * (.1 + .92 * Math.max(0, -c) ** 1.4);
      y = w * (-.03 + .022 * Math.cos(this.phase * 2)) ; this.torso.rotation.y = -s * .07 * w; this.torso.rotation.x = .035 * w; this.hips.rotation.y = s * .06 * w;
      const br = Math.sin(t * 1.6) * .015;
      set(L.a, 'x', A * .85 * s + br); set(R.a, 'x', -A * .85 * s + br); set(L.a, 'z', .1); set(R.a, 'z', -.1); set(L.e, 'x', -.18 - .25 * w); set(R.e, 'x', -.18 - .25 * w); set(R.e, 'z', 0); set(L.e,'z',0);
      if (this.umb?.visible) { set(R.a, 'x', -.75); set(R.a, 'z', .1); set(R.e, 'x', -1.65); }
      else if (this.o.phone && !this.act) { set(R.a, 'x', -.5); set(R.e, 'x', -1.45); set(R.a, 'z', .12); set(this.head, 'x', .3); }
      if (this.boxes) this.boxes.visible = !!this.carry;
      if (this.guitar && !this.act) { const b = Math.sin(t * 9); set(R.a, 'x', -.72); set(R.a, 'z', -.34); set(R.e, 'x', -1.15); set(L.a, 'x', -.3 + b * .08); set(L.a, 'z', .24); set(L.e, 'x', -1.2 + b * .1); set(L.e, 'z', -.6); }
      if (this.stoop) { this.torso.rotation.x = this.stoop * .9; y -= this.stoop * .1; }
      if (this.carry) { set(L.a, 'x', -.55); set(R.a, 'x', -.55); set(L.e, 'x', -1.05); set(R.e, 'x', -1.05); set(L.a, 'z', -.05); set(R.a, 'z', .05); }
    } else {
      // 坐姿：sit 坐椅、ride 騎車
      const ride = this.mode === 'ride'; y = -.42;
      for (const q of [l, r]) { q.l.rotation.x = ride ? -1.25 : -1.5; q.n.rotation.x = ride ? 1.05 : 1.42; q.l.rotation.z = q.s * (ride ? .16 : .04); }
      this.torso.rotation.x = ride ? .1 : -.05;
      set(L.a, 'x', ride ? -.95 : -.45); set(R.a, 'x', ride ? -.95 : -.45); set(L.e, 'x', ride ? -.45 : -.95); set(R.e, 'x', ride ? -.45 : -.95); L.a.rotation.z = .08; R.a.rotation.z = -.08;
    }
    for (const { g, to } of J) for (const ax in to) g.rotation[ax] = damp(g.rotation[ax], to[ax], k, dt);
    if (this.act) {
      const a = this.act; a.t += dt;
      if (a.k === 'wave') { const f = Math.min(1, a.t * 4, (a.d - a.t) * 4); if (!this.carry) { const Q = this.umb?.visible ? L : R; Q.a.rotation.z = Q.s * (.1 + 2.3 * f); Q.a.rotation.x = -.2; Q.e.rotation.x = -.25; Q.e.rotation.z = Math.sin(a.t * 11) * .45 * f; } }
      if (a.k === 'jump') y += Math.sin(Math.min(1, a.t / a.d) * Math.PI) * .32;
      if (a.t > a.d) this.act = null;
    }
    this.body.position.y = y * this.o.scale;
    let hy = Math.sin(t * .5) * .12, hx = this.o.phone && this.mode === 'stand' ? .3 : 0;
    if (this.lookAt) { const v = this.group.worldToLocal(this.lookAt.clone()); hy = Math.max(-1, Math.min(1, Math.atan2(v.x, v.z))); hx = -Math.max(-.45, Math.min(.6, Math.atan2(v.y - 1.55, Math.hypot(v.x, v.z)))); }
    this.head.rotation.y = damp(this.head.rotation.y, hy, 5, dt); this.head.rotation.x = damp(this.head.rotation.x, hx, 5, dt);
  }
}

/** 電動輪椅（椅背附無人機傘收納艙） */
export function wheelchair(p) {
  const g = new THREE.Group(), wheels = [], c = '#2c6e63';
  g.add(fuse([part(rbox(.46, .08, .46, .03), '#23292d', [0, .5, 0]), part(rbox(.44, .5, .07, .03), '#23292d', [0, .78, -.23], [-.1, 0, 0]),
    part(rbox(.42, .2, .4, .04), c, [0, .33, -.02]), part(rbox(.07, .05, .36, .02), '#2c3236', [.26, .73, .02]), part(rbox(.07, .05, .36, .02), '#2c3236', [-.26, .73, .02]),
    part(rbox(.34, .03, .2, .01), '#3a4246', [0, .1, .42]), part(cyl(.012, .014, .1, 8), '#111', [-.26, .8, .17]), part(sph(.022), '#f2542d', [-.26, .86, .17])]));
  g.add(fuse([part(cyl(.014, .014, .3, 8), '#c4cacc', [.15, .22, .36], [.45, 0, 0]), part(cyl(.014, .014, .3, 8), '#c4cacc', [-.15, .22, .36], [.45, 0, 0]), part(cyl(.012, .012, .26, 8), '#c4cacc', [.26, .6, -.05]), part(cyl(.012, .012, .26, 8), '#c4cacc', [-.26, .6, -.05])], mats.metal));
  for (const [x, z, R] of [[.27, -.12, .19], [-.27, -.12, .19], [.2, .28, .1], [-.2, .28, .1]]) {
    const w = fuse([part(tor(R - .025, .028, 8, 24), '#16181a', [0, 0, 0], [0, Math.PI / 2, 0]), part(cyl(R * .7, R * .7, .03, 6), '#b9c2c2', [0, 0, 0], [0, 0, Math.PI / 2])], mats.satin);
    w.position.set(x, R, z); w.userData.r = R; g.add(w); wheels.push(w);
  }
  const d = p.makeDock(); d.position.set(0, .58, -.46); g.add(d);
  p.group.add(g); p.wheels = wheels; p.mode = 'sit'; p.body.position.z = -.06; return g;
}
export function makeDog() {
  const g = new THREE.Group(), c = '#c98a4b', w = '#f6ead9', leg = [];
  g.add(fuse([part(cap(.095, .27), c, [0, .33, 0], [Math.PI / 2, 0, 0]), part(sph(.09), w, [0, .31, .17]), part(tor(.075, .013, 6, 16), '#f2542d', [0, .4, .2], [.6, 0, 0])]));
  const h = new THREE.Group(); h.position.set(0, .47, .25); g.add(h);
  h.add(fuse([part(sph(.09), c), part(sph(.05), w, [0, -.025, .075], [0, 0, 0], [.85, .75, 1.2]), part(sph(.015), '#151515', [0, -.01, .135]), part(sph(.012), '#151515', [.036, .025, .076]), part(sph(.012), '#151515', [-.036, .025, .076]),
    part(new THREE.ConeGeometry(.035, .08, 8), c, [.055, .095, -.01], [0, 0, -.25]), part(new THREE.ConeGeometry(.035, .08, 8), c, [-.055, .095, -.01], [0, 0, .25])]));
  const tail = new THREE.Group(); tail.position.set(0, .4, -.2); tail.add(fuse([part(cap(.022, .15), c, [0, .08, -.05], [-.6, 0, 0])])); g.add(tail);
  for (const [x, z] of [[.055, .13], [-.055, .13], [.055, -.15], [-.055, -.15]]) { const l = new THREE.Group(); l.position.set(x, .28, z); l.add(fuse([part(cap(.024, .2), c, [0, -.12, 0]), part(sph(.03), w, [0, -.25, .01])])); g.add(l); leg.push(l); }
  let ph = 0, jump = 0;
  return { group: g, hop() { jump = 1; }, update(dt, sp) { ph += dt * (4 + sp * 6); leg.forEach((l, i) => l.rotation.x = Math.sin(ph + (i % 3 ? Math.PI : 0)) * .5 * Math.min(1, sp)); tail.rotation.z = Math.sin(ph * 2.2) * .5; jump = Math.max(0, jump - dt * 1.6); g.position.y = Math.sin(jump * Math.PI) * .3; h.rotation.x = Math.sin(ph * .4) * .12; } };
}
