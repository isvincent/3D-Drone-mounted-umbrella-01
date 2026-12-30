// 主程式：場景組裝、使用者操作、鏡頭、感測決策與介面
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'orbit';
import { World, pathAt, PATH, sAt, groundY } from './world.js';
import { Weather, ROOFS } from './weather.js';
import { Drone, coverage, SPEC } from './drone.js';
import { Physics } from './physics.js';
import { Sound } from './audio.js';
import { Guide } from './guide.js';
import { Dash, windFrom } from './dashboard.js';
import { buildScripts } from './scenarios.js';
import { Lab, PARTS } from './lab.js';
import { Swarm } from './fleet.js';
import { Sense } from './sense.js';
import { SHOW } from './details.js';
import { route, walkable } from './nav.js';
import { TALK } from './talk.js';
import { clamp, damp, lerp, smooth } from './util.js';
const V = THREE.Vector3, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

async function boot() {
  const coarse = matchMedia('(pointer:coarse)').matches, low = store.get('du-q') ? store.get('du-q') === 'low' : coarse && Math.min(screen.width, screen.height) < 500;
  const cv = $('#view'); const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !low, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = false; const prMax = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.75); let pr = Math.min(prMax, 1.25); renderer.setPixelRatio(pr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .1, 520), ctl = new OrbitControls(camera, cv);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .08, minDistance: .6, maxDistance: 70, maxPolarAngle: 1.56, rotateSpeed: .7, zoomSpeed: .9, panSpeed: .7 }); ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  const wx = new Weather(scene, renderer, low), world = new World(scene, low), lab = new Lab(world), swarm = new Swarm(world), sense = new Sense(scene, world), phys = new Physics(world), sound = new Sound(); await phys.init();
  const { hero, friend, granny } = world, fx = k => sound.fx(k); let beepAt = 0;
  world.fx = (k, x) => { if (k === 'beep' && (Math.abs(x - app.user.group.position.x) > 9 || performance.now() - beepAt < 200)) return; beepAt = performance.now(); fx(k); };
  wx.onThunder = () => fx('thunder');
  const A = new Drone(scene, 'A'), B = new Drone(scene, 'B', '#f0a51f'), C = new Drone(scene, 'C', '#2f8f7a'), D = new Drone(scene, 'D', '#3f7fb0'), drones = [A, B, C, D], LOAN = [C, D]; C.setHome(world.bays[3]); D.setHome(world.bays[1]); C.battery = .92; D.battery = .88;
  const spot = new THREE.SpotLight('#fff1d6', 0, 9, .85, .7, 1.4); scene.add(spot, spot.target); // 全場共用一盞環形燈光源
  const flag = new THREE.Mesh(new THREE.RingGeometry(.24, .32, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a42', transparent: true, depthWrite: false, toneMapped: false })); flag.visible = false; scene.add(flag);
  hero.h = 1.72; granny.h = 1.3; friend.h = 1.74; const MV = new Map(); // 行走狀態
  const app = window.__app = {
    wx, world, drones, phys, lab, swarm, sense, logs: [], user: hero, drone: A, why: '待命', cover: 0, walking: false, speed: 1.3, sunMode: false, manual: null, lampOn: false, shared: false,
    reset(o) {
      gsap.killTweensOf(wx.want); relay = null; closeTalk(); app.route = null; flag.visible = false; swarm.reset(); for (const d of LOAN) { if (d.lend) d.lend.noUmb = false; } C.setHome(world.bays[3]); D.setHome(world.bays[1]); for (const p of world.persons) { p.walk = p.walk0; p.stay = false; if (p.home0 && p.o.name === '媽媽') { p.group.position.set(p.home0[0], .15, p.home0[1]); p.dir = 0; } } hero.carry = false; hero.stoop = 0; avoidUp = 0; this.shared = false; this.manual = null; this.manualWhy = ''; this.lampOn = false; this.sunMode = !!o.sun; this.target = null; this.speed = o.user === 'granny' ? .8 : 1.3; timer = 0;
      const u = this.user = o.user === 'granny' ? granny : hero; this.s = o.s; friend.walkS = null; friend.group.position.set(8.6, .15, 11); friend.group.rotation.y = Math.PI; friend.speed = 0;
      if (u !== granny) { granny.group.position.set(-19, .15, 13.4); granny.group.rotation.y = 2.6; granny.speed = 0; } else { hero.group.position.set(9.6, .15, 9.9); hero.group.rotation.y = -1.2; hero.speed = 0; }
      place(u, this.s); if (o.at) { u.group.position.set(o.at[0], groundY(o.at[1]), o.at[1]); u.group.rotation.y = o.at[2] || 0; } wx.jump(o.wx); this.drone = A; A.setHome({ dock: u.dock, mast: u.mast }); for (const p of [hero, granny]) if (p !== u) p.mast.scale.y = .02; B.setHome(world.bays[0]); B.battery = 1; for (const d of drones) { d.wantWide = d.wantLight = false; d.wide = 0; }
      scene.updateMatrixWorld(true); A.battery = o.bat || .96; A._last.copy(A.dockPos()); if (o.up) { this.jumpUp(); } sync();
    },
    jumpUp() { const d = this.drone; anchor(tgt); d.att = 0; d.pos.copy(tgt); d.vel.set(0, 0, 0); d.arm = d.o = 1; d.mast = .02; d.state = 'hover'; d.spinUp = true; d.rpm = 6500; d.yaw = this.user.group.rotation.y; d.group.quaternion.setFromAxisAngle(new V(0, 1, 0), d.yaw); },
    walk(v, sp) { this.route = null; flag.visible = false; if (v && !sp && !this.shared) { const g = this.user.group.position, q = pathAt(this.s).p; if (Math.hypot(g.x - q.x, g.z - q.z) > 1.2) { let b = 1e9, bs = 0; for (let s = 0; s < PATH.len; s += .5) { const e = pathAt(s).p, L = Math.hypot(e.x - g.x, e.z - g.z) + (Math.sign(e.z) !== Math.sign(g.z) || Math.abs(e.z) < 7.2 ? 99 : 0); if (L < b) { b = L; bs = s; } } const e = pathAt(bs).p, r = route(world, g.x, g.z, e.x, e.z); if (r) { r[r.length - 1].s = bs; this.route = r; this.walking = false; this.speed = this.user === granny ? .8 : 1.3; return sync(true); } } }
      this.walking = v; if (sp) this.speed = sp; else if (v) this.speed = this.user === granny ? .8 : 1.3; if (v) this.target = null; sync(); },
    /** 點地面步行：依導航路徑走，過馬路走斑馬線 */
    walkTo(x, z) { const g = this.user.group.position, r = route(world, g.x, g.z, x, z); if (!r) { info(['走不過去', '那裡被擋住了，換一個地方點點看。']); return false; } this.walking = false; this.target = null; this.shared = false; this.route = r; this.speed = this.user === granny ? .8 : 1.5; const e = r[r.length - 1]; flag.position.set(e.x, groundY(e.z) + .03, e.z); flag.visible = true; fx('click'); sync(); return true; },
    /** 派共享傘給別人 */
    lend(p) { if (LOAN.some(d => d.lend === p)) { LOAN.find(d => d.lend === p).ret = true; return '共享傘收到通知，準備飛回站點。'; } if (wx.speed > SPEC.windMax) return '現在風太大，共享站暫停出借。'; if (wx.now.rain < .8 && wx.uv < 6) return '現在沒下雨，太陽也不大，先不用出動。可以到「操控」把雨量調大再試。'; const d = LOAN.find(q => q.state === 'docked' && !q.lend); if (!d) return '共享站可外借的兩把都出門了，請先讓其中一把回站。'; d.lend = p; d.ret = false; d.idle = 0; d.launch(); this.log(`共享傘 ${d.name} 出發，前往${p.o.name}身邊`); return '收到！共享傘已經起飛，等一下就會到。'; },
    lent(p) { return LOAN.some(d => d.lend === p && !d.ret); },
    /** 旋翼故障：安全降落到身旁空地，再由使用者撿起 */
    failRotor(i = 1) { const u = this.user.group, h = u.rotation.y; return A.emergency(i, u.position.clone().add(new V(Math.sin(h) * .5 + Math.cos(h) * 1.15, .48, Math.cos(h) * .5 - Math.sin(h) * 1.15))); },
    pickup() { if (A.state !== 'landed') return; const g = this.user.group; turnTo = Math.atan2(A.pos.x - g.position.x, A.pos.z - g.position.z); gsap.to(this.user, { stoop: 1, duration: .7, yoyo: true, repeat: 1, repeatDelay: .25 }); gsap.delayedCall(.75, () => { A.carry(this.user.arm.L.e); turnTo = null; }); },
    log(t) { const n = wx.now.hour; this.logs.unshift([`${String(Math.floor(n)).padStart(2, '0')}:${String(Math.floor(n % 1 * 60)).padStart(2, '0')}`, t]); this.logs.length = Math.min(this.logs.length, 8); this.logN = (this.logN || 0) + 1; },
    showLab(k = 1) { lab.explode(k); lab.focus(-1); fly('world', narrow() ? [-18.7, 2.6, 11.2] : [-20.6, 2.5, 13.6], narrow() ? [-18.7, 2.1, 20] : [-18.9, 2.1, 20], 1.8); },
    part(i) { if (lab.k < .9 && !(lab.want > .9)) lab.explode(1, .9); lab.focus(i); const a = lab.root.position.clone(); a.y = lab.baseY(1) + PARTS[i].y * 2; const [h, r, t] = { cap: [.5, 1.35, .15], arms: [1.1, 2.9, 0], canopy: [.9, 3.1, -.3], cam: [.12, .85, 0], lamp: [.22, .95, 0], latch: [.2, .85, 0] }[PARTS[i].id] || [.24, 1.3, 0], n = narrow() ? 1.35 : 1; fly('world', [a.x - .3 * r, a.y + h * n, a.z - r * n], [a.x, a.y + t, a.z], 1.2); $$('#parts button').forEach((b, k) => b.setAttribute('aria-current', k === i)); $('#part-t').textContent = PARTS[i].name; $('#part-d').textContent = PARTS[i].text; $('#part-i').hidden = false; labS(1); },
    go(x, z, s) { this.target = { p: new V(x, groundY(z), z), s, done: false }; }, arrived() { return !!this.target?.done; }, atS(s) { return Math.abs(this.s - s) < .5 || (this.s > s && this.s < s + 6); },
    force(v, why = '') { this.manual = v; this.manualWhy = why; }, lamp(v) { this.lampOn = v; sync(); },
    friendWait(s) { this.friendS = s; const q = pathAt(s); friend.group.position.set(q.p.x, .15, q.p.z + .75); friend.group.rotation.y = -2.2; },
    nearFriend() { return this.user.group.position.distanceTo(friend.group.position) < 2.2 || this.shared; }, share(v) { this.shared = v; sync(); }, hi() { friend.wave(); this.bubble(friend, '太好了，謝謝！'); },
    relay() { if (relay || B.state !== 'docked') return false; relay = { st: 'come', old: this.drone }; B.launch(); this.why = '接力傘出動'; return true; }, relayDone() { return !relay; },
    tweenHour(h, d) { gsap.to(wx.want, { hour: h, duration: d, ease: 'none', onUpdate: () => wx.now.hour = wx.want.hour }); },
    cam(kind, off, tg, dur) { fly(kind, off, tg, dur); }, overview() { fly('world', narrow() ? [17, 20, 46] : [16, 13, 35], [1, 2.5, 0], 1.8); },
    panel(k) { openPanel(k); }, bubble(p, t) { bub = { p, t: 4.5 }; const e = $('#bub'); e.innerHTML = ''; const b = document.createElement('b'); b.textContent = p.o.name; e.append(b, t); e.hidden = false; },
  };
  let avoidUp = 0, turnTo = null, talkP = null, relay = null, timer = 0, bub = null, tgt = new V(), tv = new V(), lastT = new V(), auto = new V();
  world.bubble = (p, t) => app.bubble(p, t); world.onVend = () => { phys.can(world.vend); setTimeout(() => fx('thud'), 260); }; world.onStation = () => { if (app.drone === A && A.state === 'hover' && !relay) { app.relay(); info(['共享無人機傘站', '收到請求，接力傘出動。原本的傘會回來充電。']); } };
  const SAY = { launch: '升起伸縮桿，展開旋臂', takeoff: '旋翼達到轉速，離開接頭', hover: '傘面張開，開始盤旋跟隨', shake: '旋轉甩掉傘面積水', return: '返回收納艙', docked: '鎖定歸位，開始充電', warn: '旋翼異常，啟動安全降落', thud: '已安全著地' };
  for (const d of drones) d.onEvent = e => { if (d === app.drone || relay) fx(e); if (SAY[e] && (d === app.drone || (relay && d === B))) app.log((d === A ? '' : `接力傘 ${d.name}：`) + SAY[e]); else if (d.lend && (e === 'hover' || e === 'docked')) { fx(e); app.log(`共享傘 ${d.name} ${e === 'hover' ? '已就位' : '回站充電'}`); } };

  function place(p, s, off = 0) { const q = pathAt(s); p.group.position.copy(q.p); if (off) p.group.position.add(new V(Math.cos(q.h), 0, -Math.sin(q.h)).multiplyScalar(off)); p.group.rotation.y = q.h; }
  function anchor(out) { // 盤旋目標點：使用者頭頂 + 雨向／日向偏移
    const u = app.user, g = u.group.position; out.copy(g); if (u.carry) { out.x += Math.sin(u.group.rotation.y) * .16; out.z += Math.cos(u.group.rotation.y) * .16; } if (app.shared) out.add(friend.group.position).multiplyScalar(.5); out.y = g.y; const H = u.h, top = H + .8; out.y += top;
    const k = top - .22 - H * .55; if (wx.now.rain > .4) { out.x -= clamp(wx.rainDir.x / -wx.rainDir.y * k, -.85, .85) * .85; out.z -= clamp(wx.rainDir.z / -wx.rainDir.y * k, -.85, .85) * .85; }
    else if (app.sunMode && wx.elev > .2) { const L = wx.sunDir, q = Math.min(.95 / Math.hypot(L.x / L.y * k, L.z / L.y * k || .001), 1) * k; out.x += L.x / L.y * q; out.z += L.z / L.y * q; }
    // 避障：遇到別人的雨傘就升高，靠近樹冠就往外讓
    let up = 0; app.avoid = ''; for (const p of world.persons) if (p !== u && p.umb?.visible) { const d = Math.hypot(out.x - p.group.position.x, out.z - p.group.position.z); if (d < 2.8) { up = Math.max(up, .66 * smooth(2.8, 1.5, d)); app.avoid = '前方有雨傘，升高讓路'; } } for (const [x, z, r, h] of world.treeC) { const dx = out.x - x, dz = out.z - z, d = Math.hypot(dx, dz), lim = r + 1.0; if (d < lim && 2.55 * h < out.y + .5) { const k = Math.min(.5, lim - d) / (d || 1); out.x += dx * k; out.z += dz * k; app.avoid ||= '靠近樹枝，往外側讓開'; } }
    app.up = up; out.y += avoidUp; return out;
  }
  const keys = {};
  function moveUser(dt) {
    const u = app.user, g = u.group; let v = 0;
    const kx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), kz = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    if (turnTo !== null) turn(g, turnTo, dt);
    if (kx || kz) { app.walking = false; app.route = app.target = null; flag.visible = false; const f = new V(); camera.getWorldDirection(f); f.y = 0; f.normalize(); const m = new V(f.x * kz - f.z * kx, 0, f.z * kz + f.x * kx).normalize(); v = u === granny ? 1 : 1.7; const nx = g.position.x + m.x * v * dt, nz = g.position.z + m.z * v * dt; for (const c of [-22, 22]) if (Math.abs(nx - c) < 3 && Math.abs(nz) < 9 && Math.abs(nz) > 7.2) world.request(c); if (walkable(world, nx, g.position.z)) g.position.x = nx; if (walkable(world, g.position.x, nz)) g.position.z = nz; g.position.y = groundY(g.position.z); turn(g, Math.atan2(m.x, m.z), dt); }
    else if (app.route) { const T = app.route[0], dx = T.x - g.position.x, dz = T.z - g.position.z, L = Math.hypot(dx, dz), hold = T.cross !== undefined && Math.abs(g.position.z) > 7.2 && !world.canCross(T.cross); if (hold) world.request(T.cross); app.waiting = hold; if (!hold && !u.act) { v = Math.min(app.speed, L * 5 + .25); if (L < .12) { app.route.shift(); if (!app.route.length) { app.route = null; flag.visible = false; if (T.s !== undefined) { app.s = T.s; app.walking = true; sync(); } if (world.storeDoor && Math.abs(g.position.x - world.storeX) < 2.5 && g.position.z < -12) world.storeDoor(); } } else { g.position.x += dx / L * v * dt; g.position.z += dz / L * v * dt; g.position.y = groundY(g.position.z); turn(g, Math.atan2(dx, dz), dt); } } }
    else if (app.target) { const T = app.target, d = T.p.clone().sub(g.position); d.y = 0; const L = d.length(); if (L > .06 && !T.done) { v = Math.min(app.speed, L * 3); g.position.addScaledVector(d.normalize(), v * dt); g.position.y = groundY(g.position.z); turn(g, Math.atan2(d.x, d.z), dt); } else { T.done = true; if (T.s !== undefined) { app.s = T.s; app.target = null; app.walking = true; } else turn(g, Math.PI, dt); } }
    else if (app.walking) {
      const a = pathAt(app.s).p, b = pathAt(app.s + .7).p, cx = a.x > 0 ? 22 : -22; const wait = Math.abs(a.z) >= 7.1 && Math.abs(b.z) < 7.1 && !world.canCross(cx); if (Math.abs(a.x) > 20.8 && Math.abs(a.z) > 7) world.request(cx); app.waiting = wait;
      if (!wait && !u.act) { v = app.speed; app.s = (app.s + v * dt) % PATH.len; const q = pathAt(app.s); g.position.copy(q.p); if (app.shared) g.position.add(new V(Math.cos(q.h), 0, -Math.sin(q.h)).multiplyScalar(app.off = damp(app.off || 0, .34, 2, dt))); else app.off = 0; turn(g, q.h, dt); }
    }
    u.speed = damp(u.speed, v, 9, dt); if (u.wheels) for (const w of u.wheels) w.rotation.x += v / w.userData.r * dt;
    if (app.shared) { const q = pathAt(app.s), p = q.p.clone().add(new V(Math.cos(q.h), 0, -Math.sin(q.h)).multiplyScalar(-.34)), d = p.sub(friend.group.position); d.y = 0; const L = d.length(), s = Math.min(2.2, L * 5); if (L > .02) friend.group.position.addScaledVector(d.normalize(), s * dt); friend.group.position.y = groundY(friend.group.position.z); friend.speed = damp(friend.speed, L > .05 ? Math.max(v, s) : v, 8, dt); turn(friend.group, q.h, dt); } else friend.speed = 0;
  }
  function turn(g, h, dt) { const d = Math.atan2(Math.sin(h - g.rotation.y), Math.cos(h - g.rotation.y)); g.rotation.y += d * (1 - Math.exp(-7 * dt)); }
  function sheltered(p) { return p.z < -11.6 || ROOFS.some(r => r[4] > 0 && p.x > r[0] && p.x < r[2] && p.z > r[1] && p.z < r[3]); }
  function decide(dt) { // 感測 → 判斷 → 行動
    const d = app.drone, n = wx.now, windy = wx.speed > SPEC.windMax || (d.att ? n.wind > SPEC.windMax - 1.5 : false), roof = sheltered(app.user.group.position), wet = n.rain > .8, hot = app.sunMode && wx.uv >= 6; let need = wet || hot, why = wet ? '偵測到降雨' : hot ? '紫外線過高' : n.rain > .1 ? '微雨，觀察中' : '天氣良好，待命';
    if (app.manual) { need = app.manual === 'up'; why = app.manualWhy || (need ? '手動起飛' : '手動收傘'); }
    if (windy && (need || !d.att)) { need = false; why = '風速過高，停止飛行'; } else if (roof) { need = false; why = '頭上有頂棚，收傘'; } else if (d.fault >= 0) { need = false; why = '旋翼異常，停止使用'; } else if (d.battery < .06) { need = false; why = '電量不足'; }
    app.roof = roof; avoidUp = damp(avoidUp, app.up || 0, 2.4, dt); if (!relay) app.why = app.waiting && need ? why + '，等紅燈' : app.avoid && d.state === 'hover' && need ? app.avoid : why; if (relay) return;
    if (d.state === 'docked' && need) { if ((timer += dt) > 1) { timer = 0; d.launch(); } } else if (d.state === 'hover' && !need) { if ((timer += dt) > (windy || roof || app.manual ? .25 : 3)) { timer = 0; if (windy) fx('warn'); d.recall(); } } else timer = 0;
    if (d.battery < .2 && d.state === 'hover' && !app.lowSaid) { app.lowSaid = true; fx('warn'); } else if (d.battery > .3) app.lowSaid = false;
  }
  function doRelay(dt) { // 接力：B 先在上方等，A 收傘離開後 B 下降補位
    if (!relay) return; const o = relay.old; if (relay.st === 'come' && B.state === 'hover' && Math.hypot(B.pos.x - tgt.x, B.pos.z - tgt.z) < .5) { if (o.fault >= 0) { o.home.mast.scale.y = .02; o.home = world.bays[2]; app.drone = B; B.home.mast.scale.y = .02; B.home = { dock: app.user.dock, mast: app.user.mast }; B._last.copy(B.dockPos()); relay = null; return; } if (o.state !== 'hover') return; relay.st = 'swap'; o.setHomeLater = world.bays[2]; o.home.mast.scale.y = .02; o.home = world.bays[2]; o._last.copy(o.dockPos()); o.recall(); }
    if (relay.st === 'swap' && o.state === 'returning') { relay.st = 'done'; app.drone = B; B.home.mast.scale.y = .02; B.home = { dock: app.user.dock, mast: app.user.mast }; B._last.copy(B.dockPos()); relay = null; }
  }

  function loans(dt) { // 借給別人的共享傘
    for (const d of LOAN) { const p = d.lend; if (!p) continue; const dry = wx.now.rain < .4 && wx.uv < 6; d.idle = dry ? (d.idle || 0) + dt : 0; p.noUmb = d.state === 'hover' && Math.hypot(d.pos.x - p.group.position.x, d.pos.z - p.group.position.z) < 1; if (d.state === 'hover' && (d.ret || d.idle > 4 || wx.speed > SPEC.windMax)) { d.ret = true; d.recall(); } if (d.state === 'docked' && d.ret) { d.lend = null; d.ret = false; p.noUmb = false; } }
  }
  const lt = new V(); function lendAnchor(d) { const p = d.lend, g = p.group.position, H = p.dogLike ? .55 : 1.72 * (p.o.scale || 1), far = Math.hypot(d.pos.x - g.x, d.pos.z - g.z); lt.copy(g); lt.y += H + (p.dogLike ? .62 : .8); const k = 1.1; if (wx.now.rain > .4) { lt.x += clamp(wx.rainDir.x / wx.rainDir.y * k, -.7, .7) * .7; lt.z += clamp(wx.rainDir.z / wx.rainDir.y * k, -.7, .7) * .7; } if (far > 1.6) lt.y += Math.min(2.2, (far - 1.6) * .9); return lt; }

  /* ---------- 鏡頭：錨點 + 相對位移，跟隨時仍可自由旋轉 ---------- */
  const CAM = { kind: 'world', last: new V(), tw: null }; const narrow = () => innerWidth < 760;
  const anchorOf = k => k === 'user' ? app.user.group.position.clone() : k === 'drone' ? app.drone.pos.clone() : new V();
  function fly(kind, off, tg = [0, 0, 0], dur = 1.7) {
    CAM.tw?.kill(); const a = anchorOf(kind); CAM.kind = kind; CAM.last.copy(a); const k = kind === 'world' ? 1 : narrow() ? 1.35 : 1, t = new V(...tg), o = new V(...off); const goal = kind === 'world' ? o : t.clone().add(o.sub(kind === 'user' ? new V(0, t.y > .1 ? 0 : 0, 0) : new V()).sub(t).multiplyScalar(k)); if (kind === 'user') { goal.copy(t).add(new V(...off).setY(off[1]).multiplyScalar(k)); }
    if (kind === 'drone') goal.copy(t).add(new V(...off).multiplyScalar(k)); const p0 = camera.position.clone().sub(a), t0 = ctl.target.clone().sub(a), s = { k: 0 }; CAM.d0 = new V();
    const put = () => { const c = CAM.kind === 'world' ? new V() : CAM.last; camera.position.lerpVectors(p0, goal, s.k).add(c); ctl.target.lerpVectors(t0, t, s.k).add(c); }; if (still) { s.k = 1; put(); return; } CAM.tw = gsap.to(s, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: put, onComplete: () => CAM.tw = null });
  }
  function camUpdate() { if (CAM.kind !== 'world') { const a = anchorOf(CAM.kind), d = a.clone().sub(CAM.last); if (d.length() < 6) { camera.position.add(d); ctl.target.add(d); } CAM.last.copy(a); } ctl.update(); const y = groundY(camera.position.z) + .12; if (camera.position.y < y) camera.position.y = y; }
  // 鏡頭與人物之間被建築擋住時，暫時把鏡頭拉近（只影響繪製，不改變使用者的視角設定）
  const WALLS = [[-14.5, 0, 12.1, -7.5, 3.15, 14.7], [1, 0, 10.1, 7, 2.85, 12.8], [10.5, 0, 12.4, 11.9, 2.2, 13.5], [-70, 3.3, -40, 70, 40, -11.4], [-70, 0, -40, 70, 40, -14.4]].map(b => new THREE.Box3(new V(b[0], b[1], b[2]), new V(b[3], b[4], b[5]))), busBox = new THREE.Box3(); WALLS.push(busBox); const LEAF = world.treeC.map(([x, z, , h]) => new THREE.Sphere(new V(x, .13 + 4.2 * h, z), 1.45 * h)); let pull = 1; const seg = new THREE.Ray(), hp = new V(), keep = new V();
  function unblock(dt) {
    let k = 1; if (CAM.kind !== 'world') { const b = world.busCar; busBox.min.set(b.x - 5.4, 0, 3.4); busBox.max.set(b.x + 5.4, 3.3, 6.1); const a = ctl.target, d = camera.position.clone().sub(a), L = d.length(); seg.set(a, d.divideScalar(L)); for (const w of WALLS) if (!w.containsPoint(a) && seg.intersectBox(w, hp)) { const q = hp.distanceTo(a); if (q < L) k = Math.min(k, Math.max(.22, (q - .18) / L)); } for (const s of LEAF) if (s.center.distanceToSquared(a) < 200 && !s.containsPoint(a) && seg.intersectSphere(s, hp)) { const q = hp.distanceTo(a); if (q < L && q > 1.3) k = Math.min(k, (q - .1) / L); } }
    pull = k < pull ? damp(pull, k, 14, dt) : damp(pull, k, 3, dt); keep.copy(camera.position); if (pull < .995) { camera.position.lerpVectors(ctl.target, keep, pull); camera.updateMatrixWorld(); }
  }
  ctl.addEventListener('start', () => { CAM.tw?.kill(); CAM.tw = null; });

  /* ---------- 點選與拖曳 ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(), GP = new THREE.Plane(new V(0, 1, 0), -.15), hitP = new V(); let down = null;
  const cast = e => { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera); };
  const pickAt = e => { cast(e); const h = ray.intersectObjects([...world.clicks, ...phys.items.map(i => i.m), ...drones.map(d => d.group)], true); for (const q of h) { let o = q.object; while (o) { if (o.userData.prop) return { prop: o.userData.prop, p: q.point }; if (o.userData.drone) return { drone: o.userData.drone, p: q.point }; if (o.userData.hit) return { hit: o.userData.hit, p: q.point }; o = o.parent; } } return null; };
  cv.addEventListener('pointerdown', e => { if (!e.isPrimary) { down = null; phys.drop(); ctl.enabled = true; return; } const h = pickAt(e); down = { x: e.clientX, y: e.clientY, h }; if (h?.prop) { ctl.enabled = false; camera.getWorldDirection(hitP); plane.setFromNormalAndCoplanarPoint(hitP.clone().negate(), h.p); phys.grab(h.prop, h.p); cv.setPointerCapture(e.pointerId); } }, true);
  cv.addEventListener('pointermove', e => { if (phys.g) { cast(e); if (ray.ray.intersectPlane(plane, hitP)) { hitP.y = Math.max(groundY(hitP.z) + .2, hitP.y); phys.drag(hitP); } } else if (e.pointerType === 'mouse' && !e.buttons) { const h = performance.now() - (cv._h || 0) > 90 ? (cv._h = performance.now(), cv._r = pickAt(e)) : cv._r; cv.style.cursor = h ? (h.prop ? 'grab' : 'pointer') : ''; } });
  const up = e => { phys.drop(); ctl.enabled = true; if (!down) return; const m = Math.hypot(e.clientX - down.x, e.clientY - down.y), h = down.h; down = null; if (m > 7) return; if (!$('#start').hidden) return; if (!h) { cast(e); if (!guide.list && ray.ray.intersectPlane(GP, hitP) && Math.abs(hitP.x) < 56 && hitP.z > -13.4 && hitP.z < 40 && hitP.distanceTo(camera.position) < 70) app.walkTo(hitP.x, hitP.z); return; } if (h.prop) { info(h.prop.info); fx('pop'); } else if (h.drone) { const d = h.drone; info([d === app.drone ? '無人機傘' : '站內無人機傘', d === app.drone ? `目前${d.state === 'hover' ? '正在盤旋' : '在收納艙裡'}，電量 ${Math.round(d.battery * 100)}%。${app.why}。` : `電量 ${Math.round(d.battery * 100)}%，等待派遣。`]); fx('hover'); fly('drone', [.95, .25, 1.5]); } else { h.hit.fn?.(); if (h.hit.info) info(h.hit.info); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { down = null; phys.drop(); ctl.enabled = true; });
  let infoT; function info([t, s]) { const e = $('#info'); e.querySelector('b').textContent = t; e.querySelector('span').textContent = s; e.hidden = false; clearTimeout(infoT); infoT = setTimeout(() => e.hidden = true, 6500); }

  /* ---------- 對話 ---------- */
  function closeTalk() { if (talkP) talkP.stay = false; talkP = null; $('#talk').hidden = true; guide?.hush(); }
  function talkTo(p) {
    if (guide.list) return false; const T = TALK[p.o.name]; if (!T) return false; if (talkP) talkP.stay = false; talkP = p; p.stay = true; hideStart(); if (p === app.user) { app.walk(false); } $('#info').hidden = true; const e = $('#talk'); e.hidden = false; $('#talk b').textContent = p.o.name; if (narrow()) openPanel(null);
    const pitch = { 小朋友: 1.5, 林阿嬤: .85, 上班族: .9, 遛狗大叔: .8, 阿晴: .95, 阿哲: .85 }[p.o.name] || 1.1, say = t => { $('#talk p').textContent = t; guide.once(t, pitch); }, box = $('#talk nav'); box.innerHTML = ''; const btn = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.onclick = () => { fx('click'); f(b); }; box.append(b); return b; };
    for (const [q, a] of T.qa) btn(q, b => { b.classList.add('done'); p.wave(); say(a); }); if (T.lend) { const b = btn(app.lent(p) ? '請傘回站' : '派一把無人機傘給他', () => { say(app.lend(p)); b.textContent = app.lent(p) ? '請傘回站' : '派一把無人機傘給他'; }, 'go'); if (p.dogLike && !app.lent(p)) b.textContent = '派一把小傘給豆皮'; } btn('再見', closeTalk); say(T.hi);
    const a = p.group.position, s = p.dogLike ? .5 : p.o.scale || 1, d = camera.position.clone().sub(a).setY(0).normalize().multiplyScalar(narrow() ? 3.1 : 2.6), up = p.mode === 'sit' ? 1.1 : 1.4 * s; fly('world', [a.x + d.x, a.y + up + .25, a.z + d.z], [a.x, a.y + up - (narrow() ? .25 : .1), a.z], 1.2); return true;
  }
  world.talk = talkTo;

  /* ---------- 介面 ---------- */
  const dash = new Dash(app); let panel = null, guide = null;
  function openPanel(k) { if (k) $('#info').hidden = true; panel = k; document.body.classList.toggle('open', !!k); $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === k)); $$('.pane').forEach(p => p.hidden = p.id !== 'p-' + k); $('#sheet').scrollTop = 0; layout(); }
  $$('#tabs button').forEach(b => b.onclick = () => { const k = panel === b.dataset.p ? null : b.dataset.p; closeTalk(); openPanel(k); fx('click'); if (k === 'lab' && !guide.list) { app.showLab(1); labS(1); } }); $('#close').onclick = () => openPanel(null);
  const { S, T } = buildScripts(app); guide = new Guide({
    onStep: (s, i, n) => { $('#cap').hidden = false; $('#cap b').textContent = s.t; $('#cap i').style.width = (i + 1) / n * 100 + '%'; $('#cap small').textContent = `${i + 1} / ${n}`; document.body.classList.add('guiding'); $('#pp').textContent = '暫停'; layout(); }, onSentence: s => $('#cap p').textContent = s, onSpeak: v => sound.speaking(v),
    onVoices: (vs, v) => { const s = $('#voice'); s.innerHTML = ''; if (!vs.length) s.add(new Option('此裝置沒有台灣語音，改用字幕', '')); for (const q of vs) s.add(new Option(q.name.replace(/ - Chinese.*| Online.*/i, ''), q.name, false, q === v)); s.disabled = !vs.length; },
    onStop: endGuide, onDone: () => { const q = queue.shift(); if (q) startS(q, true); else { endGuide(); info(['導覽結束', '點地面可以走路、點人物可以聊天，也可以到「操控」調整天氣。']); app.force(null); } },
  }); let queue = [];
  function endGuide() { $('#cap').hidden = true; document.body.classList.remove('guiding'); layout(); }
  function startS(s, keep) { closeTalk(); if (!keep) queue = []; hideStart(); s.enter(); $$('.sc').forEach(b => b.setAttribute('aria-current', b.dataset.id === s.id)); if (narrow()) openPanel(null); sync(); guide.run(s.steps); }
  function startT(all) { closeTalk(); queue = all ? [...S] : []; hideStart(); openPanel(null); guide.run(T); }
  const list = $('#list'); for (const s of S) { const b = document.createElement('button'); b.className = 'sc'; b.dataset.id = s.id; b.style.setProperty('--c', s.color); b.innerHTML = `<em></em><b></b><span></span>`; b.children[0].textContent = s.tag; b.children[1].textContent = s.name; b.children[2].textContent = s.sum; b.onclick = () => { audio(); startS(s); }; list.append(b); }
  const ul = $('#toc'); T.forEach((s, i) => { const b = document.createElement('button'); b.textContent = s.t; b.onclick = () => { audio(); closeTalk(); queue = []; hideStart(); if (narrow()) openPanel(null); guide.run(T, i); }; const li = document.createElement('li'); li.append(b); ul.append(li); });
  const audio = () => { guide.unlock(); return sound.start(); };
  function hideStart() { $('#start').hidden = true; document.body.classList.remove('intro'); }
  $('#s-tour').onclick = () => { audio(); startT(true); }; $('#s-free').onclick = () => { audio(); hideStart(); openPanel(narrow() ? null : 'scene'); fly('user', [-4.8, 1.9, 1], [0, 1.45, 0], 1.6); info(['自由探索', '點地面，小雨就會走過去；點人物可以聊天。']); }; $('#t-all').onclick = () => { audio(); startT(true); }; $('#t-dev').onclick = () => { audio(); startT(false); };
  $('#v-test').onclick = () => { audio(); if (!guide.list) guide.once('您好，我是無人機傘的導覽員。這是臺灣中文語音。', 1); };
  // 構造館面板
  const pl = $('#parts'); PARTS.forEach((p, i) => { const b = document.createElement('button'); b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = `${i + 1}　${p.name}`; b.children[1].textContent = p.sum; b.onclick = () => { fx('click'); hideStart(); app.part(i); }; const li = document.createElement('li'); li.append(b); pl.append(li); });
  function labS(v) { $('#r-ex').value = v; $('#o-ex').textContent = Math.round(v * 100) + '%'; } $('#r-ex').oninput = e => { const v = +e.target.value; gsap.killTweensOf(lab); lab.k = lab.want = v; lab.lay(); if (v < .5) { lab.focus(-1); $('#part-i').hidden = true; } labS(v); };
  $('#lab-all').onclick = () => { fx('click'); $('#part-i').hidden = true; $$('#parts button').forEach(b => b.removeAttribute('aria-current')); app.showLab(1); labS(1); }; $('#lab-shut').onclick = () => { fx('fold'); $('#part-i').hidden = true; $$('#parts button').forEach(b => b.removeAttribute('aria-current')); lab.explode(0); labS(0); }; $('#part-say').onclick = () => { audio(); const p = PARTS[lab.sel]; if (p && !guide.list) guide.once(p.text, 1); };
  world.onPart = i => { if (guide.list) return; hideStart(); fx('pop'); if (i < 0) { const v = lab.k > .5 ? 0 : 1; if (v) app.showLab(1); else lab.explode(0); labS(v); return; } openPanel('lab'); app.part(i); };
  // 鍵盤 WASD 步行
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if ('wasd'.includes(k) && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT/.test(e.target.tagName) && !guide.list) { if (talkP) closeTalk(); keys[k] = true; if (CAM.kind === 'world') app.cam('user', [-2.6, 2, 4.4], [0, 1.3, 0]); } }); addEventListener('keyup', e => delete keys[e.key.toLowerCase()]); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
  $('#prev').onclick = () => guide.go(-1); $('#next').onclick = () => { if (guide.i >= guide.list?.length - 1) { guide.token++; guide.list = null; window.speechSynthesis?.cancel(); guide.onDone(); } else guide.go(1); }; $('#pp').onclick = e => { e.target.textContent = guide.pause() ? '繼續' : '暫停'; }; $('#stop').onclick = () => { queue = []; guide.stop(); app.force(null); };
  $('#voice').onchange = e => guide.pick(e.target.value); $('#rate').oninput = e => { guide.rate = +e.target.value; $('#rate-o').textContent = guide.rate.toFixed(1) + ' 倍'; };
  const tog = (id, f, v) => { const b = $(id); const s = x => b.setAttribute('aria-pressed', x); s(v); b.onclick = () => { const x = b.getAttribute('aria-pressed') !== 'true'; s(x); f(x); }; return s; };
  tog('#b-voice', v => { guide.mute = !v; if (!v) window.speechSynthesis?.cancel(); }, true); tog('#k-sense', v => { sense.toggle(v); $('#legend').hidden = !v; if (v && !guide.list) app.cam('user', [-3.6, 2.2, 4.6], [0, 1.5, 0]); }, false); tog('#b-sound', async v => { await sound.start(); sound.toggle(v); }, true); $('#home').onclick = () => { fx('click'); closeTalk(); app.overview(); };
  $$('[data-cam]').forEach(b => b.onclick = () => ({ user: () => app.cam('user', [-3.4, 1.5, 4.4], [0, 1.2, 0]), drone: () => app.cam('drone', [1.3, .3, 2], [0, -.1, 0]), under: () => app.cam('user', [.3, .2, 1.35], [0, 1.72, 0]), all: () => app.overview() })[b.dataset.cam]());
  const R = {}; for (const [k, f] of [['rain', v => `${v} mm/h`], ['wind', v => `${v} m/s`], ['dir', v => `${windFrom(v)}風`], ['hour', v => `${Math.floor(v)}:${String(Math.round(v % 1 * 60)).padStart(2, '0')}`], ['cloud', v => `${Math.round(v * 100)}%`]]) { const e = $('#r-' + k), o = $('#o-' + k); R[k] = () => { o.textContent = f(+e.value); }; e.oninput = () => { wx.set({ [k]: +e.value }); if (k === 'rain' && +e.value > 5 && wx.want.cloud < .7) { wx.set({ cloud: .9 }); $('#r-cloud').value = .9; R.cloud(); } R[k](); }; }
  const PRE = { sun: { rain: 0, cloud: .05, hour: 11, wind: 2 }, rain: { rain: 25, cloud: .95, hour: 15.5, wind: 3 }, storm: { rain: 70, cloud: 1, hour: 16, wind: 12 }, dusk: { rain: 0, cloud: .4, hour: 17.4, wind: 3 }, night: { rain: 14, cloud: .85, hour: 20.5, wind: 3 } }; $$('[data-wx]').forEach(b => b.onclick = () => { gsap.killTweensOf(wx.want); wx.set(PRE[b.dataset.wx]); sync(); fx('click'); });
  const tw = tog('#k-walk', v => app.walk(v), true), ts = tog('#k-sun', v => app.sunMode = v, false), tl = tog('#k-lamp', v => app.lampOn = v, false), tp = tog('#k-pair', v => { app.shared = v; if (v) { app.target = null; friend.group.position.copy(app.user.group.position).add(new V(-.9, 0, .4)); app.off = 0; } else friend.group.position.set(8.6, .15, 11); }, false);
  $$('[data-m]').forEach(b => b.onclick = () => { app.force(b.dataset.m === 'auto' ? null : b.dataset.m); $$('[data-m]').forEach(q => q.setAttribute('aria-pressed', q === b)); fx('click'); }); $('#k-relay').onclick = () => { if (!app.relay()) info(['共享無人機傘站', app.drone === B ? '現在使用的就是接力傘。重新選擇情境即可重來。' : '接力傘已經在路上了。']); else if (app.drone.state !== 'hover') { relay = null; B.setHome(world.bays[0]); info(['還沒起飛', '請先讓無人機傘盤旋，再呼叫接力。']); } };
  $('#k-q').value = low ? 'low' : 'high'; $('#k-q').onchange = e => { store.set('du-q', e.target.value); location.reload(); };
  function sync() { for (const k in R) { $('#r-' + k).value = wx.want[k]; R[k](); } if (tw) { tw(app.walking); ts(app.sunMode); tl(app.lampOn); tp(app.shared); $$('[data-m]').forEach(q => q.setAttribute('aria-pressed', q.dataset.m === (app.manual || 'auto'))); } }

  /* ---------- 版面：依面板開合偏移視覺中心 ---------- */
  function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; const sh = $('#sheet').getBoundingClientRect(); camera.clearViewOffset(); const n = narrow(), cp = $('#cap').hidden ? ($('#talk').hidden ? 0 : $('#talk').offsetHeight) : $('#cap').offsetHeight, ox = !n && panel ? (sh.width + 16) / 2 : 0, oy = n ? (panel ? sh.height / 2 - 20 : cp / 2) : document.body.classList.contains('intro') ? 0 : cp * .3; if (!n && h < 520 && !$('#talk').hidden) camera.setViewOffset(w, h, -w * .17, -h * .1, w, h); else camera.setViewOffset(w, h, ox, oy, w, h); camera.fov = n && h > w ? 54 : 42; camera.updateProjectionMatrix(); }
  addEventListener('resize', layout); const ro = new ResizeObserver(layout); ro.observe($('#sheet')); ro.observe($('#talk'));
  addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) && (e.key === ' ' || e.key === 'Enter')) return; if (e.key === 'Escape') { if (!$('#talk').hidden) closeTalk(); else openPanel(null); } if (e.key === 'h' || e.key === 'H') app.overview(); if (e.key === ' ' && guide.list) { e.preventDefault(); $('#pp').click(); } if (e.key === 'ArrowRight' && guide.list && e.target.type !== 'range') $('#next').click(); if (e.key === 'ArrowLeft' && guide.list && e.target.type !== 'range') guide.go(-1); });

  /* ---------- 主迴圈 ---------- */
  const EW = 256, EH = 160, rt = new THREE.WebGLRenderTarget(EW, EH, { samples: 0 }); rt.texture.colorSpace = THREE.SRGBColorSpace; const px = new Uint8Array(EW * EH * 4);
  const env = { t: 0, timeScale: 12, get rain() { return wx.now.rain; }, get speed() { return wx.speed; }, get windVec() { return wx.windVec; }, get night() { return wx.night; }, get wet() { return wx.wet; }, heading: 0 };
  let shN = 0, last = performance.now(), fr = 0, acc = 0, cnt = 0, slow = 0; const calm = new V(), focusP = new V(); let strum = 0;
  function step(dt) {
    env.t += dt; const u = app.user; moveUser(dt); u.group.updateMatrixWorld(true); env.heading = u.group.rotation.y;
    focusP.copy(CAM.kind === 'world' ? ctl.target : u.group.position).setY(0); wx.update(dt, focusP, [app.drone, ...LOAN.filter(d => d.lend)]); world.update(dt, env.t, env, u.group.position, [u.group.position, ...(app.shared ? [friend.group.position] : [])]);
    lastT.copy(tgt); anchor(tgt); if (dt > 0) tv.lerp(auto.copy(tgt).sub(lastT).divideScalar(dt).clampLength(0, 3), .25); decide(dt); doRelay(dt);
    loans(dt); swarm.update(dt, env);
    for (const d of drones) { if (d.lend) { d.wantWide = false; d.wantLight = wx.night > .6; d.charging = true; const p = d.lend; d.update(dt, env, lendAnchor(d), auto.set(p.walk && !p.stay ? (p.dir || 0) * p.speed : 0, 0, 0)); continue; } const on = d === app.drone; d.wantWide = on && app.shared; d.wantLight = on && app.lampOn; d.charging = !on; const T = d === B && relay ? tgt.clone().add(new V(0, .75, 0)) : relay && d === app.drone && relay.st === 'come' && Math.hypot(B.pos.x - tgt.x, B.pos.z - tgt.z) < 1.4 && B.flying ? tgt.clone().add(new V(0, -.0, 0)) : on ? tgt : d.pos; d.update(dt, env, T, on || relay ? tv : calm); if (d !== C) for (const h of [d.home]) h.led?.material.color.set(d.state === 'docked' ? '#39e0b8' : '#ffd24a'); }
    if (u.stoop === undefined) u.stoop = 0; if (flag.visible) flag.material.opacity = .55 + .35 * Math.sin(env.t * 5); if (talkP && dt) { const g = talkP.group; turn(g, Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z), dt); }
    const AD = app.drone; spot.intensity = AD.light * 34; spot.position.copy(AD.pos).y -= .1; spot.target.position.copy(AD.pos).y -= 3; if (swarm.up && AD.light < .05) { spot.intensity = wx.night * 60; spot.position.set(SHOW.x, 4.6, SHOW.z); spot.target.position.set(SHOW.x, 0, SHOW.z); } /* 天幕亮燈時借用同一盞光源 */ sense.update(dt, app, env, tgt);
    if ((strum += dt) > 1.9) { strum = 0; if (ctl.target.distanceTo(new V(SHOW.x, 1, SHOW.z)) < 13 && !sound.busy) fx('strum'); }
    u.dockLed?.material.color.set(app.drone.state === 'docked' ? '#39e0b8' : '#ffd24a');
    const H = u.h, dir = wx.now.rain > .5 ? wx.rainDir : wx.sunDir.clone().negate(); app.cover = damp(app.cover, coverage(app.drone, u.group.position, H, dir), 5, dt); phys.update(dt, env, [u.group.position, app.shared ? friend.group.position : null]);
  }
  const draw = (dt, sh = ++shN % (low ? 3 : 2) === 0) => { camUpdate(); unblock(dt); renderer.shadowMap.needsUpdate = sh; renderer.render(scene, camera); camera.position.copy(keep); };
  app.step = step; app.draw = draw; app.camUpdate = camUpdate;
  function frame(now) {
    requestAnimationFrame(frame); let dt = (now - last) / 1000; last = now; if (document.hidden) return; const real = dt; dt = Math.min(.05, dt); if (guide.paused) dt = 0; if (dt) step(dt); draw(real);
    if (panel === 'dash' && ++fr % (low ? 8 : 5) === 0) if (app.drone.att) dash.eyeOff(EW, EH); else { const d = app.drone; renderer.shadowMap.needsUpdate = false; d.group.updateMatrixWorld(true); d.group.visible = false; wx.rain.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, d.cam); renderer.readRenderTargetPixels(rt, 0, 0, EW, EH, px); renderer.setRenderTarget(null); d.group.visible = true; for (let i = 0; i < px.length; i += 4) { px[i] = Math.min(255, 255 * (px[i] / 255) ** .62); px[i + 1] = Math.min(255, 255 * (px[i + 1] / 255) ** .62); px[i + 2] = Math.min(255, 255 * (px[i + 2] / 255) ** .62); px[i + 3] = 255; } dash.eye(px, EW, EH); }
    dash.update(real, panel === 'dash'); sound.update(env, app.drone, camera.position.distanceTo(app.drone.pos));
    if (bub) { bub.t -= real; const p = bub.p.group.position.clone(); p.y += 1.95 * (bub.p.o.scale || 1) + (bub.p === app.user && app.drone.flying ? -.35 : 0); p.project(camera); const e = $('#bub'); if (bub.t < 0 || p.z > 1) { e.hidden = true; bub = null; } else e.style.transform = `translate(-50%,-100%) translate(${(p.x + 1) / 2 * innerWidth}px,${(1 - p.y) / 2 * innerHeight}px)`; }
    acc += real; cnt++; if (acc > 2.5) { const f = cnt / acc; app.fps = f; acc = cnt = 0; if (f < 6) slow = 0; /* 分頁被節流，不是真的慢 */ else if (f < 32 && pr > .75) { if (++slow > 1) { pr = Math.max(.75, pr * .85); renderer.setPixelRatio(pr); layout(); slow = 0; } } else if (f > 55 && pr < prMax) { if (--slow < -2) { pr = Math.min(prMax, pr * 1.1); renderer.setPixelRatio(pr); layout(); slow = 0; } } else slow = 0; }
  }
  app.reset({ user: 'hero', s: 19, wx: { rain: 26, wind: 3, dir: 70, hour: 16.2, cloud: .96 }, up: true }); app.walk(true); ctl.target.set(0, 2, 0); camera.position.set(8, 5, 22); layout();
  Object.assign(app, { fly, camera, ctl, scene, renderer, guide, S, T, startS, hud: dash, info }); fly('user', narrow() ? [-2.7, .5, 3.6] : [-2.5, .55, 3.7], narrow() ? [0, 1.1, 0] : [-1.35, 1.35, 0], .01);
  requestAnimationFrame(t => { last = t; frame(t); }); $('#load').hidden = true; $('#start').hidden = false;
  const go = new URLSearchParams(location.search).get('go'); if (go === 'lab') { hideStart(); openPanel('lab'); app.showLab(1); labS(1); } else if (go === 'tour') $('#s-tour').focus(); // 主畫面捷徑；語音要等使用者點擊才能播放
}
boot().catch(e => { console.error(e); $('#load p').textContent = '3D 場景無法啟動。請確認瀏覽器已開啟 WebGL 硬體加速，並透過網址（非直接開啟檔案）瀏覽。'; $('#load div').hidden = true; });

/* ---------- PWA ---------- */
let inst; if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { const e = document.querySelector('#update'); if (e) e.hidden = false; }); document.querySelector('#update').onclick = () => location.reload();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; $('#install').hidden = false; }); $('#install').onclick = async () => { inst?.prompt(); await inst?.userChoice; $('#install').hidden = true; };
if ('serviceWorker' in navigator && window.isSecureContext && window.top === window && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('./sw.js').catch(() => { });
