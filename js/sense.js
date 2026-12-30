// 感測透視：把無人機傘「看見」和「計算」的東西畫出來
import * as THREE from 'three';
import { groundY } from './world.js';
import { clamp, damp } from './util.js';
const V = THREE.Vector3, NR = 120;
/** 光達會打到的障礙物 [x0, y0, z0, x1, y1, z1] */
const BOX = [[-14.4, 0, 13.6, -7.6, 3, 14.6], [1.2, 2.6, 10.2, 6.8, 2.8, 12.6], [1.2, .3, 12.3, 6.8, 2.6, 12.5], [10.6, 0, 12.6, 11.8, 2.1, 13.4], [-70, 3.4, -30, 70, 30, -11.4], [-70, 0, -30, 70, 3.4, -14.6], [-29, 2.4, 16, -25, 3.6, 20], [-22, 0, 22.7, -15, 4.4, 23]];
export class Sense {
  constructor(scene, world) {
    this.on = false; this.w = world; const g = this.g = new THREE.Group(); g.visible = false; scene.add(g); const line = (n, c, o = 1) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const l = new THREE.LineSegments(q, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); l.frustumCulled = false; g.add(l); return l; };
    this.rays = line(NR, '#fff', .55); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NR * 3), 3)); this.hits = new THREE.Points(pg, new THREE.PointsMaterial({ size: .09, vertexColors: true, toneMapped: false })); this.hits.frustumCulled = false; g.add(this.hits);
    // 乾燥區：沿雨向拉斜的圓柱
    const cy = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, -.5, 0); this.dry = new THREE.Mesh(cy, new THREE.MeshBasicMaterial({ color: '#4fd8c0', transparent: true, opacity: .17, side: 2, depthWrite: false, toneMapped: false })); this.dry.matrixAutoUpdate = false; this.dry.frustumCulled = false; g.add(this.dry);
    this.pad = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7ff0da', transparent: true, opacity: .95, depthWrite: false, toneMapped: false, side: 2 })); g.add(this.pad);
    this.goal = new THREE.Mesh(new THREE.TorusGeometry(.16, .008, 6, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd24a', toneMapped: false })); g.add(this.goal);
    const ar = c => { const a = new THREE.ArrowHelper(new V(0, 1, 0), new V(), 1, c, .16, .1); a.line.material.linewidth = 2; a.traverse(o => o.material && (o.material.toneMapped = false, o.material.depthTest = false, o.renderOrder = 9)); g.add(a); return a; }; this.fT = ar('#7ff0da'); this.fG = ar('#ffffff'); this.fW = ar('#ff8a5c');
    const n = 26; this.wind = line(n, '#fff', .8); this.wp = [...Array(n)].map(() => new V((Math.random() - .5) * 9, .4 + Math.random() * 3.6, (Math.random() - .5) * 7)); this.near = 9;
  }
  toggle(v) { this.on = v; this.g.visible = v; }
  update(dt, app, env, tgt) {
    if (!this.on) return; const d = app.drone, o = d.pos, act = d.flying, W = this.w, P = this.rays.geometry.attributes.position, C = this.rays.geometry.attributes.color, H = this.hits.geometry.attributes.position, HC = this.hits.geometry.attributes.color; let near = 9;
    const ppl = [...W.persons, ...W.cars.map(c => ({ car: c }))].filter(p => p !== app.user).map(p => p.car ? [p.car.x, p.car.g.position.z, 1, p.car.h || 1.5] : [p.group.position.x, p.group.position.z, p.umb?.visible ? .56 : .28, p.umb?.visible ? 2.25 : 1.75]); const cyls = [...ppl, ...W.treeC.map(([x, z, r, h]) => [x, z, r, 6 * h, 2.6 * h]), ...W.treeC.map(([x, z]) => [x, z, .14, 3])];
    this.rays.visible = this.hits.visible = this.dry.visible = this.pad.visible = this.goal.visible = act; this.ph = (this.ph || 0) + dt * .7;
    if (act) for (let i = 0; i < NR; i++) {
      const lay = i % 3, a = this.ph + i / NR * 6.2832, e = [-.32, -.06, .16][lay], dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e); let t = 7, hit = 0;
      if (dy < 0) { const k = (o.y - .05) / -dy; if (k < t) { t = k; hit = 1; } }
      for (const b of BOX) { let lo = 0, hi = t; for (const [q, D, m, n] of [[o.x, dx, b[0], b[3]], [o.y, dy, b[1], b[4]], [o.z, dz, b[2], b[5]]]) { if (Math.abs(D) < 1e-6) { if (q < m || q > n) hi = -1; continue; } let u = (m - q) / D, v = (n - q) / D; if (u > v) [u, v] = [v, u]; lo = Math.max(lo, u); hi = Math.min(hi, v); } if (hi >= lo && lo > .05) { t = lo; hit = 2; } }
      for (const [x, z, r, top, bot = 0] of cyls) { const fx = o.x - x, fz = o.z - z; if (fx * fx + fz * fz > 81) continue; const A = dx * dx + dz * dz, B = fx * dx + fz * dz, c = fx * fx + fz * fz - r * r, D = B * B - A * c; if (D < 0) continue; const k = (-B - Math.sqrt(D)) / A, y = o.y + dy * k; if (k > .9 && k < t && y < top && y > bot) { t = k; hit = 2; } }
      const h = Math.hypot(dx, dz) * t; if (hit === 2) near = Math.min(near, h); const s = .98 / Math.hypot(dx, dz), warn = hit === 2 && h < 2.6, col = warn ? [1, .35, .2] : hit === 2 ? [1, .82, .3] : [.35, .85, .75], f = hit ? 1 : .15; P.setXYZ(i * 2, o.x + dx * s, o.y + dy * s + .04, o.z + dz * s); P.setXYZ(i * 2 + 1, o.x + dx * t, o.y + dy * t, o.z + dz * t); C.setXYZ(i * 2, col[0] * .06, col[1] * .06, col[2] * .06); C.setXYZ(i * 2 + 1, col[0] * f * .8, col[1] * f * .8, col[2] * f * .8); H.setXYZ(i, o.x + dx * t, hit ? o.y + dy * t + .02 : -9, o.z + dz * t); HC.setXYZ(i, ...col);
    }
    for (const q of [P, C, H, HC]) q.needsUpdate = true; this.near = near;
    // 乾燥區
    const wx = app.wx, dir = wx.now.rain > .3 ? wx.rainDir.clone() : wx.elev > .15 ? wx.sunDir.clone().negate() : new V(0, -1, 0), gy = groundY(o.z), top = o.y + d.rimY * .6, L = (top - gy - .02) / -dir.y, R = d.rimR * (d.o > .5 ? 1 : 0); this.dry.visible = this.pad.visible = act && R > 0; this.dry.matrix.set(R, -dir.x * L, 0, o.x, 0, -dir.y * L, 0, top, 0, -dir.z * L, R, o.z, 0, 0, 0, 1); this.dry.matrixWorldNeedsUpdate = true; this.pad.position.set(o.x + dir.x * L, gy + .035, o.z + dir.z * L); this.pad.scale.set(R || .01, 1, R || .01); this.goal.position.copy(tgt);
    // 受力箭頭
    const set = (a, v, k) => { const l = v.length(); a.visible = act && l > .05; if (a.visible) { a.position.copy(o); a.position.y += .06; a.setDirection(v.clone().divideScalar(l)); a.setLength(clamp(l * k, .12, 1.7), .13, .08); } }; const up = new V(0, 1, 0).applyQuaternion(d.group.quaternion).multiplyScalar(d.thrust); set(this.fT, up, .062); set(this.fG, new V(0, -13.73, 0), .062); const w = env.windVec, wl = w.length(); set(this.fW, w.clone().multiplyScalar(.5 * 1.2 * .12 * wl), .28);
    // 風的流線
    const Q = this.wind.geometry.attributes.position, K = this.wind.geometry.attributes.color, u = app.user.group.position, len = clamp(wl * .05, .04, .8); this.wp.forEach((p, i) => { p.addScaledVector(w, dt); if (Math.abs(p.x) > 5) p.x -= Math.sign(p.x) * 10; if (Math.abs(p.z) > 4.5) p.z -= Math.sign(p.z) * 9; const s = wl ? len / wl : 0; Q.setXYZ(i * 2, u.x + p.x, p.y, u.z + p.z); Q.setXYZ(i * 2 + 1, u.x + p.x - w.x * s, p.y, u.z + p.z - w.z * s); K.setXYZ(i * 2, .9, .97, 1); K.setXYZ(i * 2 + 1, .12, .16, .18); }); Q.needsUpdate = K.needsUpdate = true;
  }
}
