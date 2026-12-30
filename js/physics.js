// Rapier 剛體物理：可拖曳的街頭物件，會受風力、人物與下墜影響
import * as THREE from 'three';
import { part, fuse, mats, box, rbox, cyl, sph, tor, pick } from './util.js';
const V = THREE.Vector3;
export class Physics {
  constructor(world) { this.w = world; this.items = []; this.ok = false; }
  async init() {
    try {
      const R = this.R = (await import('rapier')).default; await R.init(); const W = this.world = new R.World({ x: 0, y: -9.81, z: 0 });
      const fix = (x, y, z, hx, hy, hz) => W.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(.8));
      fix(0, -.5, 0, 130, .5, 6.45); fix(0, -.35, -20, 130, .5, 13.5); fix(0, -.35, 56, 130, .5, 49.5); fix(0, 2, -14.7, 70, 3, .1); fix(-11, 1.5, 14.15, 3.2, 1.4, .12); fix(4, 1.4, 12.4, 2.7, 1.2, .05); fix(11.2, 1.1, 13, .55, 1, .4); fix(-1, .2, 20.5, 5.6, .25, 4.2);
      this.kin = [0, 1].map(() => { const b = W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()); W.createCollider(R.ColliderDesc.capsule(.55, .27), b); return b; });
      this.ok = true;
    } catch (e) { console.warn('物理引擎未啟動，物件改為靜態展示', e); }
    const cone = [part(new THREE.ConeGeometry(.17, .62, 20), '#f2542d', [0, .02, 0]), part(cyl(.088, .122, .12, 20), '#f7f7f2', [0, .03, 0]), part(rbox(.42, .04, .42, .015), '#d8431f', [0, -.29, 0])];
    for (const [x, z] of [[19.6, 11.2], [20.6, 11.5], [18.6, 11.4], [-31, 11.2]]) this.add(cone, 'cone', x, .47, z, ['交通錐', '輕又怕風。把風速拉高，看看它什麼時候會倒。']);
    const crate = c => [part(rbox(.5, .42, .5, .02), c), part(box(.51, .06, .06), '#e8d9b8', [0, .06, 0]), part(box(.06, .43, .51), '#e8d9b8', [0, 0, 0])];
    for (let i = 0; i < 6; i++) this.add(crate('#b98a57'), 'box', 24.4 + (i % 3) * .53 - (i > 2 ? .1 : 0), .4 + Math.floor(i / 3) * .43, 12.8, ['紙箱', '可以拖起來再放開，會依重力掉落堆疊。']);
    this.add([part(sph(.13, 24, 16), '#d9762f'), part(tor(.13, .004, 5, 36), '#2a1c14'), part(tor(.13, .004, 5, 36), '#2a1c14', [0, 0, 0], [0, Math.PI / 2, 0])], 'ball', 17.4, .6, 14.2, ['籃球', '拖著甩出去試試，彈性係數設為 0.78。']);
    this.add([part(sph(.11, 20, 14), '#f2f2ec'), ...[0, 1, 2, 3, 4, 5].map(k => part(sph(.045, 8, 6), '#1f2a2b', [Math.cos(k * 1.05) * .072, k % 2 ? .05 : -.05, Math.sin(k * 1.05) * .072]))], 'ball', 13, .6, 15.5, ['足球', '小朋友忘在公園的球。']);
  }
  add(parts, kind, x, y, z, info, vel) {
    const m = fuse(parts, mats.satin); m.position.set(x, y, z); this.w.root.add(m); const it = { m, kind, info }; m.userData.prop = it; this.items.push(it);
    if (this.ok) { const R = this.R, b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCanSleep(true).setAngularDamping(kind === 'ball' ? .5 : .8).setLinearDamping(.1)); const D = { cone: () => R.ColliderDesc.cone(.31, .19).setDensity(30), box: () => R.ColliderDesc.cuboid(.25, .21, .25).setDensity(26), ball: () => R.ColliderDesc.ball(.125).setRestitution(.78).setDensity(70), can: () => R.ColliderDesc.cylinder(.06, .033).setDensity(700).setRestitution(.35) }[kind](); this.world.createCollider(D.setFriction(.7), b); if (kind === 'cone') this.world.createCollider(R.ColliderDesc.cuboid(.21, .02, .21).setTranslation(0, -.29, 0).setDensity(260), b); it.b = b; it.area = { cone: .1, box: .2, ball: .05, can: .008 }[kind]; it.r = Math.random() * 6; if (vel) b.setLinvel(vel, true); }
    return it;
  }
  can(p) { const c = pick(['#e4572e', '#f0b429', '#3a8f7b', '#a8456b']); this.add([part(cyl(.033, .033, .11, 16), c), part(cyl(.028, .033, .01, 16), '#d5dbda', [0, .058, 0]), part(cyl(.033, .028, .01, 16), '#d5dbda', [0, -.058, 0])], 'can', p.x, p.y, p.z, ['飲料罐', '剛從販賣機掉出來，還冰冰的。'], { x: (Math.random() - .5) * .8, y: .6, z: -1.5 }); }
  grab(it, point) { this.g = { it, p: point.clone() }; it.b?.wakeUp(); }
  drag(p) { if (this.g) this.g.p.copy(p); }
  drop() { this.g = null; }
  update(dt, env, people) {
    if (!this.ok) return; const w = env.windVec, sp = w.length();
    this.kin.forEach((b, i) => { const p = people[i]; if (p) b.setNextKinematicTranslation({ x: p.x, y: .98, z: p.z }); });
    for (const it of this.items) { const b = it.b; if (!b) continue; if (this.g?.it === it) { const t = b.translation(), q = this.g.p, v = new V(q.x - t.x, q.y - t.y, q.z - t.z).multiplyScalar(11).clampLength(0, 15); b.setLinvel(v, true); } else if (sp > 6) { const g = 1 + .5 * Math.sin(env.t * 2.1 + it.r) + .3 * Math.sin(env.t * 5 + it.r * 2), f = .5 * 1.2 * 1.1 * it.area * sp * g * dt * 1.6, t = b.translation(); if (t.z > -14) b.applyImpulseAtPoint({ x: w.x * f, y: 0, z: w.z * f }, { x: t.x, y: t.y + .1, z: t.z }, true); } if (b.translation().y < -4) { b.setTranslation({ x: 18, y: 1, z: 13 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } }
    this.world.timestep = Math.min(.033, Math.max(.004, dt)); this.world.step();
    for (const it of this.items) if (it.b) { const t = it.b.translation(), r = it.b.rotation(); it.m.position.set(t.x, t.y, t.z); it.m.quaternion.set(r.x, r.y, r.z, r.w); }
  }
}
