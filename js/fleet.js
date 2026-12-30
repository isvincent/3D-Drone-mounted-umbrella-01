// 編隊天幕：十六把無人機傘從拖車起飛，交錯成一片可移動的屋頂
import * as THREE from 'three';
import gsap from 'gsap';
import { part, fuse, mats, box, cyl, sph, tor, rod, clamp, lerp, smooth } from './util.js';
import { SHOW } from './details.js';
import { ROOFS } from './weather.js';
const V = THREE.Vector3, N = 16;
export class Swarm {
  constructor(world) {
    this.k = 0; const R = .95, Rs = 2.1, th = Math.asin(R / Rs), p = [];
    const dome = new THREE.SphereGeometry(Rs, 40, 8, 0, 6.2832, 0, th).translate(0, -Rs, 0), rim = new THREE.SphereGeometry(Rs + .002, 40, 2, 0, 6.2832, th * .9, th * .1).translate(0, -Rs, 0);
    p.push(part(dome, '#ffffff'), part(rim, '#fdf8ee')); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, f = t => [Math.cos(a) * Math.sin(t) * (Rs - .01), Math.cos(t) * (Rs - .01) - Rs, Math.sin(a) * Math.sin(t) * (Rs - .01)]; for (let j = 0; j < 3; j++) p.push(rod(f(th * j / 3), f(th * (j + 1) / 3), .006, '#cfd6d3', 5)); }
    p.push(part(cyl(.07, .09, .07, 20), '#eef1ef', [0, .06, 0]), part(cyl(.03, .06, .03, 20), '#22343a', [0, .11, 0]), part(cyl(.05, .05, .1, 16), '#22343a', [0, -.06, 0])); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785, c = Math.cos(a), s = Math.sin(a); p.push(rod([c * .06, .08, s * .06], [c * .5, .2, s * .5], .013, '#33454b', 6), part(cyl(.022, .024, .05, 12), '#22343a', [c * .5, .21, s * .5]), part(tor(.17, .009, 6, 28), '#22343a', [c * .5, .23, s * .5], [Math.PI / 2, 0, 0])); }
    const g = fuse(p).geometry, mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: .45, emissive: '#ffcf95', emissiveIntensity: 0 });
    this.im = new THREE.InstancedMesh(g, mat, N); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false; const C = ['#f2542d', '#f0a51f', '#2f8f7a', '#4a86b0'], c = new THREE.Color(); for (let i = 0; i < N; i++) this.im.setColorAt(i, c.set(C[(i + Math.floor(i / 4)) % 4])); world.root.add(this.im);
    this.dm = new THREE.InstancedMesh(new THREE.CircleGeometry(.16, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2b3a3f', transparent: true, opacity: .28, side: 2, depthWrite: false }), N * 4); this.dm.frustumCulled = false; world.root.add(this.dm);
    this.u = [...Array(N)].map((_, i) => { const a = Math.floor(i / 4), b = i % 4; return { h: new V(SHOW.tx - .9 + a * .6, 1.24, SHOW.tz - 1.65 + b * 1.1), s: new V(SHOW.x - 2 + a * 1.42 + .25, 2.95 + ((a + b) % 2) * .34, SHOW.z - 2.25 + b * 1.45 + (a % 2 ? .1 : -.1)), d: ((3 - a) * -1 + a * 4 + b) / N }; });
  }
  get up() { return this.k > .93; }
  launch(d = 10) { gsap.killTweensOf(this); gsap.to(this, { k: 1, duration: d * (1 - this.k), ease: 'none' }); }
  recall(d = 9) { gsap.killTweensOf(this); gsap.to(this, { k: 0, duration: d * this.k, ease: 'none' }); }
  reset() { gsap.killTweensOf(this); this.k = 0; }
  update(dt, env) {
    this.lift = this.k > 0 && this.k < 1 || this.up; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V(), S = new V(), w = env.windVec; this.mat.emissiveIntensity = env.night * this.k * .3;
    if (this._k === 0 && this.k === 0) return; this._k = this.k;
    this.u.forEach((o, i) => {
      const u = clamp(this.k * 1.75 - clamp(o.d) * .75), r = smooth(0, .3, u), l = smooth(.2, .75, u), s = smooth(.68, 1, u), op = smooth(.55, .95, u), air = r > .02 ? 1 : 0, t = env.t + i * 1.7;
      p.lerpVectors(o.h, o.s, l); p.y = lerp(lerp(o.h.y, 5.1 + (i % 4) * .25, r), o.s.y, s) + air * Math.sin(t * 1.7) * .025; p.x += air * Math.sin(t * 1.1) * .02; e.set(air * w.z * -.012 + Math.sin(l * Math.PI) * 0, i, air * w.x * .012 + Math.sin(l * Math.PI) * .22); const sc = lerp(.24, 1, op); m.compose(p, q.setFromEuler(e), S.set(sc, lerp(1.6, 1, op), sc)); this.im.setMatrixAt(i, m);
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + .785, d = new V(Math.cos(a) * .5, .245, Math.sin(a) * .5).applyMatrix4(m), z = air * sc; this.dm.setMatrixAt(i * 4 + k, new THREE.Matrix4().compose(d, q, new V(z, z, z))); }
    });
    this.im.instanceMatrix.needsUpdate = this.dm.instanceMatrix.needsUpdate = true; const R = ROOFS[4]; if (this.up) [R[0], R[1], R[2], R[3], R[4]] = [SHOW.x - 2.7, SHOW.z - 3.1, SHOW.x + 3.4, SHOW.z + 3, 3.1]; else R[4] = 0;
  }
}
