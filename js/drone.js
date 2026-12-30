// 無人機傘：機身、折疊傘面、旋翼、飛控與電力模型
import * as THREE from 'three';
import gsap from 'gsap';
import { part, fuse, mats, rbox, cyl, sph, tor, box, rod, canvas, clamp, damp, lerp } from './util.js';

export const SPEC = { mass: 1.4, rotorR: .13, rotors: 4, batteryWh: 90, fm: .6, rho: 1.2, windMax: 13.9, r: .65, rWide: .92 };
const NS = 14, NA = 40, NC = NA + 1, V = THREE.Vector3;

/** 有扭轉與漸縮的槳葉 */
export function blade(dir = 1, color = '#22343a') {
  return [0, 1].map(k => { const g = new THREE.BoxGeometry(1, 1, 1, 8, 1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, r = .012 + u * .11, c = .03 * (.55 + Math.sin(Math.min(1, u * 1.25) * Math.PI * .8) * .6) * (1 - u * .35), a = -dir * lerp(.42, .15, u), z = p.getZ(i) * c, y = p.getY(i) * .0035 * (1 - u * .5); p.setXYZ(i, r, y * Math.cos(a) - z * Math.sin(a), z * Math.cos(a) + y * Math.sin(a)); } g.computeVertexNormals(); return part(g, color, [0, 0, 0], [0, k * Math.PI, 0]); });
}
/** 傘布：車縫線、反光條與白色安全邊，一張貼圖涵蓋兩片傘布 */
export function clothTex(color) {
  return canvas(512, 512, (g, w, h) => {
    const c = new THREE.Color(color), css = k => '#' + c.clone().multiplyScalar(k).getHexString(); g.fillStyle = css(1); g.fillRect(0, 0, w, h); g.fillStyle = css(.8); g.fillRect(w / 2, 0, w / 2, h);
    g.globalAlpha = .06; for (let i = 0; i < w; i += 4) { g.fillStyle = i % 8 ? '#000' : '#fff'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } g.globalAlpha = 1;
    g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, w, 62); g.fillStyle = '#c9d3d4'; g.fillRect(0, 80, w, 17); g.fillStyle = '#eef4f4'; for (let x = 0; x < w; x += 16) g.fillRect(x, 82, 8, 13);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.strokeRect(0, -4, w / 2, h + 8); g.setLineDash([7, 6]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.5)'; for (const x of [9, w / 2 - 9, w / 2 + 9, w - 9]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.beginPath(); g.moveTo(0, 69); g.lineTo(w, 69); g.stroke(); g.setLineDash([]);
  }).t;
}

export class Drone {
  constructor(scene, name = 'A', color = '#f2542d') {
    this.name = name; this.scene = scene; this.color = new THREE.Color(color);
    const g = this.group = new THREE.Group(); scene.add(g); g.userData.drone = this;
    this.pos = new V(); this.vel = new V(); this.acc = new V(); this.target = new V(); this.homeVel = new V(); this._last = new V();
    this.o = 0; this.arm = 0; this.len = SPEC.r; this.wide = 0; this.mast = .02; this.att = 1; this.attOff = new V();
    this.state = 'docked'; this.battery = 1; this.rpm = 0; this.power = 0; this.tilt = 0; this.yaw = 0; this.spin = 0; this.light = 0; this.charging = false; this.thrust = 0; this.water = 0;
    // 機身
    g.add(fuse([
      part(cyl(.06, .075, .05, 28), '#eef1ef', [0, .045, 0]), part(cyl(.035, .06, .022, 28), '#22343a', [0, .081, 0]), part(sph(.016), '#0c1416', [0, .096, 0]),
      part(cyl(.05, .05, .07, 24), '#22343a', [0, -.015, 0]), part(rbox(.07, .05, .07, .012), '#eef1ef', [0, -.07, 0]),
      part(box(.03, .012, .002), color, [0, .045, .073]), part(tor(.0605, .0018, 5, 40), '#22343a', [0, .0705, 0], [Math.PI / 2, 0, 0]), part(cyl(.0035, .0035, .05, 6), '#22343a', [.034, .105, -.02]), part(sph(.006, 8, 6), color, [.034, .131, -.02]),
      ...[0, 1, 2, 3, 4, 5].map(k => part(box(.016, .003, .003), '#33454b', [0, .056 - k * .006, -.0725])), ...[0, 1, 2, 3].map(k => part(cyl(.004, .004, .004, 6), '#aab4b4', [Math.cos(k * 1.571 + .4) * .046, .091, Math.sin(k * 1.571 + .4) * .046])), part(rbox(.036, .02, .006, .003), '#33454b', [0, -.07, .037]), part(cyl(.022, .03, .02, 16), '#aab4b4', [0, -.1, 0]),
    ], mats.satin));
    // 下視相機雲台
    const gim = this.gimbal = new THREE.Group(); gim.position.set(0, -.115, .03); g.add(gim);
    gim.add(fuse([part(sph(.024), '#12191c'), part(cyl(.012, .012, .014, 14), '#3c5a66', [0, 0, .022], [Math.PI / 2, 0, 0])], mats.gloss));
    this.cam = new THREE.PerspectiveCamera(78, 1.6, .05, 90); this.cam.position.set(0, -.02, 0); this.cam.rotation.set(-.95, Math.PI, 0, 'YXZ'); g.add(this.cam);
    this.ledMat = new THREE.MeshBasicMaterial({ color: '#39e0b8', toneMapped: false });
    const led = new THREE.Mesh(tor(.071, .0045, 6, 36), this.ledMat); led.rotation.x = Math.PI / 2; led.position.y = .028; g.add(led);
    this.lampMat = new THREE.MeshBasicMaterial({ color: '#54605f', toneMapped: false });
    const lamp = new THREE.Mesh(tor(.045, .008, 6, 30), this.lampMat); lamp.rotation.x = Math.PI / 2; lamp.position.y = -.099; g.add(lamp);
    // 四支伸縮旋臂
    this.arms = []; 
    for (let i = 0; i < 4; i++) {
      const piv = new THREE.Group(); piv.rotation.y = i * Math.PI / 2 + Math.PI / 4; g.add(piv);
      const h = new THREE.Group(); h.position.set(.05, .045, 0); piv.add(h);
      const tube = fuse([part(cyl(.009, .012, 1, 10), '#33454b', [.5, 0, 0], [0, 0, Math.PI / 2])], mats.satin); h.add(tube);
      const pod = new THREE.Group(); h.add(pod);
      pod.add(fuse([part(cyl(.021, .023, .014, 18), '#22343a', [0, -.008, 0]), part(cyl(.0185, .0185, .012, 18), '#b5713a', [0, .005, 0]), part(cyl(.022, .022, .012, 18), '#4b5a60', [0, .016, 0]), part(tor(.0085, .003, 5, 12), '#c9d1d0', [0, .034, 0], [Math.PI / 2, 0, 0]), part(tor(.143, .0085, 8, 40), '#eef1ef', [0, .022, 0], [Math.PI / 2, 0, 0]), part(tor(.143, .0035, 6, 40), '#f2542d', [0, .034, 0], [Math.PI / 2, 0, 0]),
        part(box(.27, .006, .008), '#33454b', [0, -.004, 0]), part(box(.008, .006, .27), '#33454b', [0, -.004, 0])], mats.satin));
      const rot = new THREE.Group(); rot.position.y = .028; rot.add(fuse([...blade(i % 2 ? 1 : -1), part(cyl(.012, .014, .012, 12), '#eef1ef')], mats.satin)); pod.add(rot);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(.128, 32), new THREE.MeshBasicMaterial({ color: '#2b3a3f', transparent: true, opacity: 0, side: 2, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = .03; pod.add(disc);
      const nav = new THREE.Mesh(sph(.009, 8, 6), new THREE.MeshBasicMaterial({ color: i < 2 ? '#ff5a3c' : '#3dffae', toneMapped: false })); nav.position.set(.152, .022, 0); pod.add(nav);
      this.arms.push({ piv, h, tube, pod, rot, disc, dir: i % 2 ? 1 : -1 });
    }
    // 傘面
    const n = (NS + 1) * NC, geo = this.geo = new THREE.BufferGeometry(), idx = [], uv = new Float32Array(n * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let s = 0; s <= NS; s++) for (let k = 0; k < NC; k++) {
      const i = s * NC + k; uv[i * 2] = k / 10; uv[i * 2 + 1] = s / NS;
      if (s < NS && k < NA) { const q = i + NC; idx.push(i, i + 1, q, i + 1, q + 1, q); }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); const map = clothTex(color); map.wrapS = THREE.RepeatWrapping;
    this.canopyMat = new THREE.MeshStandardMaterial({ map, side: 2, roughness: .36, transparent: true, opacity: .95, emissive: '#fff', emissiveMap: map, emissiveIntensity: .05 });
    this.canopy = new THREE.Mesh(geo, this.canopyMat); this.canopy.castShadow = this.canopy.receiveShadow = true; g.add(this.canopy);
    this.ribs = new THREE.InstancedMesh(cyl(.0035, .0045, 1, 6), new THREE.MeshStandardMaterial({ color: '#dfe5e3', metalness: .7, roughness: .3 }), 8 * 5); this.ribs.frustumCulled = false; g.add(this.ribs);
    this._key = ''; this.shape();
  }
  prof(s) { // 傘骨側面輪廓積分
    const o = this.o, L = this.len * 1.12 * lerp(.62, 1, clamp(o)); let r = .055, y = .005; const N = 10;
    for (let i = 0; i < N * s - 1e-6; i++) { const u = (i + .5) / N, f = lerp(1.545, .1 + u * .82, o); r += Math.cos(f) * L / N; y -= Math.sin(f) * L / N; }
    return [r, y];
  }
  shape() {
    const key = this.o.toFixed(3) + this.len.toFixed(3) + this.arm.toFixed(3); if (key === this._key) return; this._key = key;
    const P = this.geo.attributes.position, o = clamp(this.o), pr = [];
    for (let s = 0; s <= NS; s++) { const u = s / NS, [r0, y0] = this.prof(Math.floor(u * 10) / 10), [r1, y1] = this.prof(Math.min(1, Math.floor(u * 10) / 10 + .1)), t = (u * 10) % 1; pr.push([lerp(r0, r1, t), lerp(y0, y1, t)]); }
    for (let s = 0; s <= NS; s++) for (let k = 0; k < NC; k++) {
      const u = s / NS, f = (k % 5) / 5, sag = Math.sin(Math.PI * f); let [r, y] = pr[s];
      r = r * (1 - .07 * sag * u * o) + sag * .035 * u * (1 - o); y += sag * .022 * u * o;
      const an = k / NA * Math.PI * 2; P.setXYZ(s * NC + k, Math.cos(an) * r, y, Math.sin(an) * r);
    }
    P.needsUpdate = true; this.geo.computeVertexNormals(); const N = this.geo.attributes.normal; for (let s = 0; s <= NS; s++) { const i = s * NC, j = i + NA, x = N.getX(i) + N.getX(j), y = N.getY(i) + N.getY(j), z = N.getZ(i) + N.getZ(j), l = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / l, y / l, z / l); N.setXYZ(j, x / l, y / l, z / l); } this.geo.computeBoundingSphere();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V(0, 1, 0), A = new V(), B = new V(), S = new V(1, 1, 1);
    for (let k = 0; k < 8; k++) for (let j = 0; j < 5; j++) {
      const an = k / 8 * Math.PI * 2, a = this.prof(j / 5), b = this.prof((j + 1) / 5);
      A.set(Math.cos(an) * a[0], a[1] - .006, Math.sin(an) * a[0]); B.set(Math.cos(an) * b[0], b[1] - .006, Math.sin(an) * b[0]);
      const d = B.clone().sub(A), l = d.length(); q.setFromUnitVectors(up, d.divideScalar(l)); S.set(1, l, 1); m.compose(A.add(B).multiplyScalar(.5), q, S); this.ribs.setMatrixAt(k * 5 + j, m);
    }
    this.ribs.instanceMatrix.needsUpdate = true;
    const e = this.prof(1); this.rimR = e[0]; this.rimY = e[1];
    const reach = lerp(.2, this.len + .2, this.arm);
    for (const [i, a] of this.arms.entries()) { a.piv.rotation.y = (i + this.arm / 2) * Math.PI / 2; a.h.rotation.z = lerp(-Math.PI / 2, .03, this.arm); a.h.position.x = lerp(.1, .05, this.arm); a.tube.scale.x = reach; a.pod.position.x = reach; }
  }
  /** home: {dock, mast}；直接回到收納狀態 */
  setHome(h, docked = true) { this.home = h; if (docked) { this.tl?.kill(); this.state = 'docked'; this.o = this.arm = 0; this.mast = .02; this.att = 1; this.attOff.set(0, 0, 0); this.vel.set(0, 0, 0); this.rpm = 0; this.spin = 0; this.water = 0; this.pending = null; this.fault = -1; this.lend = null; this.hold = null; this.spinUp = false; } }
  get flying() { return !['docked', 'raising', 'lowering', 'landed', 'carried'].includes(this.state); }
  get sheltering() { return this.o > .6 && this.flying; }
  say(e) { this.onEvent?.(e, this); }
  launch() {
    if (this.state !== 'docked' || this.battery < .06) return false;
    this.state = 'raising'; this.say('launch');
    this.tl = gsap.timeline().to(this, { mast: .98, duration: 1.1, ease: 'power2.inOut' }).to(this, { arm: 1, duration: .8, ease: 'back.out(1.3)' }, .75)
      .add(() => { this.spinUp = true; this.say('spin'); }, 1.1).add(() => { this.att = 0; this.state = 'takeoff'; this.vel.copy(this.homeVel); this.say('takeoff'); }, 2.3)
      .to(this, { mast: .02, duration: 1.1, ease: 'power2.in' }, 2.7).add(() => this.say('open'), 3.2).to(this, { o: 1, duration: .75, ease: 'back.out(1.6)' }, 3.2).add(() => { this.state = 'hover'; this.say('hover'); }, 4);
    return true;
  }
  /** 單一旋翼故障：收傘減少風阻，以三具旋翼自旋下降，落在 p 點 */
  emergency(i, p) {
    if (this.state !== 'hover') return false; this.fault = i; this.land = p.clone(); this.state = 'emergency'; this.say('warn');
    this.tl = gsap.timeline().to(this, { o: 0, duration: 1.1, ease: 'power2.inOut' }, .5).add(() => this.say('fold'), .5); return true;
  }
  /** 被人撿起來提著走 */
  carry(obj) { if (this.state !== 'landed') return; this.state = 'carried'; this.hold = obj; this.from = this.pos.clone(); this.lift = 0; this.tl = gsap.timeline().to(this, { arm: 0, duration: .7 }).to(this, { lift: 1, duration: .6, ease: 'power2.inOut' }, .2); this.say('latch'); }
  recall() {
    if (!['hover'].includes(this.state)) return false;
    this.state = 'shaking'; this.say('shake');
    this.tl = gsap.timeline().to(this, { spin: Math.PI * 4, duration: 1.1, ease: 'power2.inOut' }).add(() => { this.spin = 0; this.water = 0; this.say('fold'); })
      .to(this, { o: 0, duration: .8, ease: 'power2.inOut' }).to(this, { mast: .98, duration: .8, ease: 'power2.out' }, '<').add(() => { this.state = 'returning'; this.say('return'); this.near = 0; });
    return true;
  }
  latch() {
    this.state = 'lowering'; this.attOff.copy(this.pos).sub(this.dockPos()); this.att = 1; this.spinUp = false; this.say('latch');
    this.tl = gsap.timeline().to(this.attOff, { x: 0, y: 0, z: 0, duration: .35 }).to(this, { arm: 0, duration: .8, ease: 'power2.inOut' }, .3).to(this, { mast: .02, duration: 1.1, ease: 'power2.inOut' }, .8).add(() => { this.state = 'docked'; this.say('docked'); });
  }
  dockPos(v = new V()) { return this.home.dock.localToWorld(v.set(0, .5 + (this.mast - .02), 0)); }
  update(dt, env, tgt, tgtVel) {
    const { home } = this; if (home.mast) home.mast.scale.y = Math.max(.02, this.mast + .3 * clamp((this.mast - .02) * 4));
    const hp = this.dockPos(); if (dt > 0) { this.homeVel.lerp(hp.clone().sub(this._last).divideScalar(dt).clampLength(0, 4), .3); } this._last.copy(hp);
    this.wide = damp(this.wide, this.wantWide ? 1 : 0, 3, dt); this.len = lerp(SPEC.r, SPEC.rWide, this.wide * clamp(this.o));
    this.shape();
    const g = this.group, w = env.windVec;
    let aw = new V();
    if (this.state === 'landed' || this.state === 'carried') {
      this.vel.set(0, 0, 0); this.acc.set(0, 0, 0);
      if (this.hold) { const h = this.hold.localToWorld(new V(0, -.42, .02)); this.pos.lerpVectors(this.from, h, this.lift); }
      g.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), this.yaw), 1 - Math.exp(-6 * dt));
    } else if (this.att) {
      this.pos.copy(hp).add(this.attOff); this.vel.copy(this.homeVel); this.acc.set(0, 0, 0);
      home.dock.getWorldQuaternion(g.quaternion); const e = new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ'); this.yaw = e.y;
    } else {
      // PD 控制 + 風力前饋；傾斜角由需求加速度推得
      const ret = this.state === 'returning', em = this.state === 'emergency', T = ret ? hp : em ? this.land.clone().setY(Math.max(this.land.y, this.pos.y - .2)) : tgt, tv = ret ? this.homeVel : em ? new V(0, -.3, 0) : tgtVel;
      this.target.copy(T);
      const CdA = lerp(.035, .12, this.o) * (1 + this.wide * .5), rel = w.clone().sub(this.vel); aw = rel.multiplyScalar(.5 * SPEC.rho * CdA * rel.length() / SPEC.mass); aw.y = 0;
      const kp = ret ? 16 : 11, kd = ret ? 8 : 6.2;
      const u = T.clone().sub(this.pos).clampLength(0, 2.2).multiplyScalar(kp).add(tv.clone().sub(this.vel).multiplyScalar(kd)).clampLength(0, 11);
      this.acc.copy(u); const gust = aw.clone().multiplyScalar(.24 * Math.sin(env.t * 2.3) + .14 * Math.sin(env.t * 5.1));
      this.vel.addScaledVector(u.add(gust), dt); this.pos.addScaledVector(this.vel, dt);
      const need = this.acc.clone().sub(aw); need.y = 9.81; need.normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), need), qy = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), this.yaw + this.spin);
      this.yaw += Math.atan2(Math.sin(env.heading - this.yaw), Math.cos(env.heading - this.yaw)) * Math.min(1, dt * 2);
      g.quaternion.slerp(q.multiply(qy), this.spin ? .8 : 1 - Math.exp(-9 * dt)); 
      if (em) { this.yaw += dt * 5.5; if (this.pos.y < this.land.y + .06 && this.o < .05) { this.state = 'landed'; this.pos.y = this.land.y; this.spinUp = false; this.rpm = 0; this.say('thud'); } }
      if (ret) { this.near = this.pos.distanceTo(hp) < .13 ? this.near + dt : 0; if (this.near > .15) this.latch(); }
    }
    g.position.copy(this.pos);
    const idle = this.state === 'landed' || this.state === 'carried'; this.tilt = Math.acos(clamp(new V(0, 1, 0).applyQuaternion(g.quaternion).y, -1, 1)) * 57.3; if (this.att) this.tilt = 0;
    // 懸停功率（動量理論）：P = T^1.5 / √(2ρA) / FM
    this.water = damp(this.water, this.sheltering ? clamp(env.rain / 80) * .12 : 0, .6, dt);
    const need = this.acc.clone().sub(aw), T = this.att || idle ? 0 : (SPEC.mass + this.water) * Math.hypot(9.81, need.x, need.z), A = SPEC.rotors * Math.PI * SPEC.rotorR ** 2;
    this.thrust = damp(this.thrust, T, 6, dt); const spinning = (this.spinUp || !this.att) && !idle; if (!this.att && !idle) this.spinUp = true;
    this.power = (this.thrust ** 1.5) / Math.sqrt(2 * SPEC.rho * A) / SPEC.fm * (this.fault >= 0 ? 1.16 : 1) + (this.att || idle ? .4 : 6) + this.light * 5;
    this.rpm = damp(this.rpm, spinning ? (this.att ? 2600 : 1840 * Math.sqrt(Math.max(1, this.thrust))) : 0, this.att ? 2.2 : 5, dt);
    const acc = env.timeScale; if (!this.att && !idle) this.battery = Math.max(.02, this.battery - this.power * dt * acc / 3600 / SPEC.batteryWh); else if (this.state === 'docked') this.battery = Math.min(1, this.battery + dt * (this.charging ? .035 : .002));
    this.minutes = this.att ? this.battery * .85 * SPEC.batteryWh / 124 * 60 : Math.max(0, this.battery - .1) * SPEC.batteryWh / this.power * 60;
    this.wash = Math.sqrt(this.thrust / (2 * SPEC.rho * A)); this.tip = this.rpm / 60 * 2 * Math.PI * SPEC.rotorR;
    const f0 = clamp(this.rpm / 6000); for (const [i, a] of this.arms.entries()) { const f = i === this.fault ? 0 : f0; if (i === this.fault) { a.rot.visible = true; a.disc.material.opacity = 0; continue; } a.rot.rotation.y += a.dir * Math.min(1.1, this.rpm / 60 * 6.28 * dt); a.disc.material.opacity = f * .3; a.rot.visible = f < .75; }
    this.light = damp(this.light, this.wantLight && this.flying ? 1 : 0, 4, dt); this.lampMat.color.set('#54605f').lerp(new THREE.Color('#fff3dc'), this.light); this.canopyMat.emissiveIntensity = .05 + this.light * .4;
    const low = this.battery < .2 || this.fault >= 0, bl = low ? (Math.sin(env.t * 9) > 0 ? '#ff3b2f' : '#4a1210') : this.state === 'hover' ? '#39e0b8' : this.state === 'docked' ? '#8fb7ad' : '#ffd24a'; this.ledMat.color.set(bl);
  }
}

/** 解析計算：身體有多少比例被傘面遮住（dir 為雨或陽光行進方向） */
export function coverage(d, feet, height, dir) {
  if (!d.sheltering || dir.y > -.02) return 0;
  const inv = d.group.quaternion.clone().invert(), n = new V(0, 1, 0).applyQuaternion(d.group.quaternion), c = new V(0, d.rimY * .55, 0).applyQuaternion(d.group.quaternion).add(d.pos); let hit = 0, N = 0;
  for (let h = .15; h <= 1; h += .085) for (const [x, z] of [[0, 0], [.18, 0], [-.18, 0], [0, .12], [0, -.12]]) {
    const p = new V(feet.x + x, feet.y + h * height, feet.z + z), t = c.clone().sub(p).dot(n) / dir.dot(n); N++;
    if (t > 0) continue; p.addScaledVector(dir, t).sub(c).applyQuaternion(inv); if (Math.hypot(p.x, p.z) < d.rimR) hit++;
  }
  return hit / N;
}
