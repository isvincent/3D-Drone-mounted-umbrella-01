// 街景細節：樹木、店內陳設、街道家具、音樂會舞台與機巢拖車
import * as THREE from 'three';
import { part, fuse, mats, box, rbox, cyl, sph, tor, rod, bake, canvas, screen, sign, rnd, pick, clamp, FONT } from './util.js';
import { Person } from './people.js';
const V = THREE.Vector3;
const CROSS = [-22, 22];

/* ---------- 樹木：樹幹＋樹冠核心＋帶透明葉形的葉叢卡片 ---------- */
export function trees(w) {
  const B = w.B, clumps = []; w.treeC = [];
  const tree = (x, z, h = 1) => {
    const y = .13; w.treeC.push([x, z, 1.15 * h, h]);
    B.add('matte', cyl(.085 * h, .14 * h, 2.9 * h, 9), '#6b5645', [x, y + 1.45 * h, z]); B.add('matte', cyl(.14 * h, .24 * h, .22 * h, 9), '#6b5645', [x, y + .1 * h, z]);
    for (const [a, b] of [[.5, .7], [-.6, 2.7], [.55, 4.6]]) B.add('matte', cyl(.03, .06, 1.3 * h, 6), '#6b5645', [x + Math.cos(b) * .35 * h, y + 3.1 * h, z + Math.sin(b) * .35 * h], [Math.sin(b) * .6, 0, -Math.cos(b) * .6]);
    for (let k = 0; k < 11; k++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * 1.2 * h; clumps.push([x + Math.cos(a) * r, y + (3.5 + rnd(1.55)) * h, z + Math.sin(a) * r, (.55 + rnd(.4)) * h, rnd()]); }
  };
  for (let x = -60; x <= 60; x += 14) { if (!CROSS.some(c => Math.abs(c - x) < 3)) tree(x, -6.95, .92); if (!CROSS.some(c => Math.abs(c - x - 1) < 3) && Math.abs(x - 4) > 6) tree(x - 1, 7.0, .92); }
  for (const [x, z, h] of [[-34, 20, 1.4], [-31, 28, 1.7], [-13, 28, 1.6], [24.5, 24, 1.4], [30, 17, 1.4], [37, 24, 1.8], [-44, 25, 1.7], [47, 18, 1.5], [-15, 36, 1.8], [2, 40, 1.9], [27, 33, 1.7], [-52, 17, 1.3], [12, 42, 1.7], [-24, 36, 1.5], [-38, 34, 1.6]]) tree(x, z, h);
  const tex = canvas(256, 256, (g, W) => { // 一叢葉子
    for (let i = 0; i < 74; i++) { const a = rnd(6.283), r = Math.sqrt(rnd()) * 98, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = rnd(15, 25), v = rnd(); g.save(); g.translate(x, y); g.rotate(a + rnd(-.9, .9)); g.fillStyle = `hsl(${88 + v * 22},${24 + v * 16}%,${52 + rnd(34)}%)`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .62, l, 0); g.quadraticCurveTo(0, l * .62, -l, 0); g.fill(); g.strokeStyle = 'rgba(40,60,30,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  }).t;
  const sw = w.sway = { value: new THREE.Vector4() }, wind = s => { s.uniforms.sw = sw; s.vertexShader = 'uniform vec4 sw;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec3 ic=instanceMatrix[3].xyz;vec4 wv=instanceMatrix*vec4(transformed,1.);wv.xyz=mix(ic,wv.xyz,smoothstep(1.6,3.4,distance(ic,cameraPosition)));float qh=sin(sw.w*2.2+wv.x*.7+wv.z*.5)*.5+.6;wv.xyz+=sw.xyz*qh;vec4 mvPosition=viewMatrix*modelMatrix*wv;gl_Position=projectionMatrix*mvPosition;'); };
  const core = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1 }), leaf = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, side: 2, roughness: .8 }); core.onBeforeCompile = leaf.onBeforeCompile = wind;
  const ig = new THREE.IcosahedronGeometry(.62, 2), pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), per = w.low ? 12 : 24, c = new THREE.Color(), m = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), o = new V(), up = new V(0, 1, 0);
  // 依街段切塊，鏡頭外的樹不送進 GPU
  const zone = new Map(); for (const q of clumps) { const k = Math.floor((q[0] + 70) / 24) + (q[2] > 12 ? 100 : 0); (zone.get(k) || zone.set(k, []).get(k)).push(q); }
  for (const list of zone.values()) {
    const A = new THREE.InstancedMesh(ig, core, list.length), L = new THREE.InstancedMesh(pg, leaf, list.length * per); let n = 0;
    list.forEach(([x, y, z, r, k], i) => {
      A.setMatrixAt(i, m.compose(o.set(x, y, z), Q.setFromEuler(E.set(k * 6, k * 9, 0)), new V(r, r * .86, r))); A.setColorAt(i, c.set('#4a7a36').lerp(new THREE.Color('#6a9444'), k));
      for (let j = 0; j < per; j++) { const u = rnd(2) - 1, a = rnd(6.283), s = Math.sqrt(1 - u * u); o.set(Math.cos(a) * s, u * .86, Math.sin(a) * s); Q.setFromUnitVectors(up, o).multiply(Q2.setFromEuler(E.set(rnd(-.7, .7), rnd(6.283), rnd(-.5, .5)))); const z2 = r * rnd(.85, 1.2) * (w.low ? 1.25 : 1); L.setMatrixAt(n, m.compose(new V(x, y, z).addScaledVector(o, r * rnd(.6, .95)), Q, new V(z2, z2, z2))); L.setColorAt(n++, c.set('#6c9a48').lerp(new THREE.Color('#b9d07c'), clamp(k * .4 + rnd(.35) + u * .28))); }
    });
    A.castShadow = true; A.receiveShadow = L.receiveShadow = true; A.computeBoundingSphere(); L.computeBoundingSphere(); w.root.add(A, L);
  }
}

/* ---------- 店內陳設 ---------- */
let clerkN = 0;
const clerk = (w, x, z, o, ry = 0) => { const p = new Person({ name: '店員', ...o }); p.speed = 0; for (let i = 0; i < 40; i++) p.update(.1, { rain: 0 }); p.group.position.set(x, .17, z); p.group.rotation.y = ry; w.root.add(bake(p.group)); clerkN++; };
export function furnish(w, kind, a, b, z, col, i) {
  const B = w.B, W = b - a, c = (a + b) / 2, first = i < 11, menu = (t, rows, x, y, mw, mh, bg = '#22302e') => { const s = canvas(384, Math.round(384 * mh / mw), (g, pw, ph) => { g.fillStyle = bg; g.fillRect(0, 0, pw, ph); g.fillStyle = '#ffcf6b'; g.font = `800 40px ${FONT}`; g.textAlign = 'center'; g.fillText(t, pw / 2, 52); g.font = `600 27px ${FONT}`; rows.forEach(([q, p], k) => { const y = 100 + k * (ph - 116) / rows.length; g.fillStyle = '#fdf3dc'; g.textAlign = 'left'; g.fillText(q, 24, y); g.textAlign = 'right'; g.fillText(p, pw - 24, y); }); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), w.menuMats ? new THREE.MeshStandardMaterial({ map: s.t, emissiveMap: s.t, emissive: '#fff', emissiveIntensity: .4, roughness: .6 }) : new THREE.MeshBasicMaterial({ map: s.t })); m.position.set(x, y, z - 4.62); w.root.add(m); };
  // 共通：吊燈、盆栽、踏墊、牆面腰板
  for (let k = 0; k < 3; k++) { const x = a + W * (k + .5) / 3; B.add('satin', cyl(.008, .008, .5, 6), '#33383a', [x, 3.0, z - 1.1]); B.add('satin', cyl(.05, .16, .13, 18), col, [x, 2.72, z - 1.1]); B.add('lamp', sph(.055, 10, 8), '#fff1d0', [x, 2.65, z - 1.1]); }
  B.add('matte', box(1.2, .02, .6), '#5d5246', [c, .19, z + .5]); B.add('matte', box(W, .9, .05), '#b99a74', [c, .62, z - 4.66]);
  for (const x of [a + .35, b - .35]) { B.add('satin', cyl(.17, .13, .3, 14), '#c46a45', [x, .33, z + .55]); for (let k = 0; k < 7; k++) B.add('matte', sph(.1, 8, 6), pick(['#4f7a3a', '#6d9a4a', '#3f6a33']), [x + rnd(-.12, .12), .58 + rnd(.3), z + .55 + rnd(-.12, .12)], [0, 0, 0], [1, 1.35, 1]); }
  if (kind === 'tea') {
    for (let k = 0; k < 3; k++) { B.add('metal', cyl(.15, .15, .46, 20), '#c6cecd', [c - .9 + k * .42, 1.52, z - 1.0]); B.add('satin', cyl(.155, .155, .05, 20), '#22302e', [c - .9 + k * .42, 1.77, z - 1.0]); B.add('satin', box(.05, .05, .1), '#e4572e', [c - .9 + k * .42, 1.36, z - .83]); }
    for (let k = 0; k < 4; k++) B.add('satin', cyl(.045, .035, .42, 14), '#f7f4ea', [c + .6 + k * .13, 1.49, z - 1.0]);
    if (first) menu('人氣飲品', [['珍珠鮮奶茶', '60'], ['四季春青茶', '35'], ['冬瓜檸檬', '45'], ['芋頭牛奶', '65'], ['翡翠檸檬', '50']], c, 2.0, 2.1, 1.35);
    clerk(w, c + .2, z - 1.75, { shirt: '#1f6f5c', style: 'pony', cap: '#fdf6e6' });
  } else if (kind === 'food') {
    for (let k = 0; k < 4; k++) B.add('satin', cyl(.2, .2, .11, 20), k % 2 ? '#c9a06a' : '#d8b27c', [c - .9, 1.34 + k * .115, z - .95]); B.add('metal', rbox(.95, .1, .55, .02), '#8f9997', [c, 1.33, z - .95]); for (let k = 0; k < 5; k++) B.add('gloss', cyl(.08, .08, .015, 14), '#e6b45a', [c - .32 + k * .16, 1.39, z - .95 + (k % 2) * .12]); B.add('metal', cyl(.2, .18, .32, 20), '#c6cecd', [c + .85, 1.44, z - .95]);
    for (const x of [a + 1, b - 1]) { B.add('satin', rbox(.8, .05, .6, .02), '#efe7d6', [x, .92, z + .95]); B.add('metal', cyl(.03, .03, .72, 8), '#7d8886', [x, .54, z + .95]); B.add('metal', cyl(.22, .22, .03, 16), '#7d8886', [x, .19, z + .95]); for (const q of [-.5, .5]) { B.add('satin', cyl(.16, .15, .05, 16), '#d6452f', [x + q * 1.15, .62, z + .95]); for (const [u, v] of [[.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]]) B.add('satin', rod([u, 0, v], [u * 1.35, -.45, v * 1.35], .012, '#b43a28', 6).translate(x + q * 1.15, .62, z + .95), '#b43a28'); } B.add('satin', cyl(.03, .03, .16, 10), '#b3261e', [x + .25, 1.02, z + .8]); B.add('satin', cyl(.05, .045, .12, 12), '#d8b27c', [x - .25, 1.0, z + .8]); }
    if (first) menu(i % 8 === 1 ? '早餐' : '麵食', i % 8 === 1 ? [['原味蛋餅', '35'], ['鮪魚三明治', '45'], ['蘿蔔糕', '40'], ['冰豆漿', '25']] : [['紅燒牛肉麵', '150'], ['乾拌麵', '55'], ['餛飩湯', '50'], ['滷味拼盤', '80']], c, 2.0, 2.1, 1.3, '#5b2a12');
    clerk(w, c + .1, z - 1.75, { shirt: '#f1ede2', style: i % 2 ? 'short' : 'bun', hair: i % 2 ? '#2a1d18' : '#6b645c', cap: i % 2 ? '#f1ede2' : null });
  } else if (kind === 'bike') {
    for (let k = 0; k < 3; k++) { const x = a + 1.3 + k * 1.7, y = 2.2; for (const q of [-.48, .48]) { B.add('satin', tor(.31, .02, 6, 28), '#1d2224', [x + q, y, z - 4.45]); B.add('metal', tor(.285, .008, 5, 28), '#c9d1d0', [x + q, y, z - 4.45]); } const cc = pick(['#d6452f', '#2e5a88', '#f0b429', '#3a8f7b']); for (const [p, q] of [[[-.48, 0], [-.12, -.02]], [[-.12, -.02], [.3, .32]], [[.3, .32], [-.2, .36]], [[-.2, .36], [-.48, 0]], [[-.12, -.02], [-.2, .42]], [[.48, 0], [.28, .46]]]) B.add('satin', rod([...p, 0], [...q, 0], .017, cc, 7).translate(x, y, z - 4.42), cc); B.add('satin', rbox(.2, .04, .1, .02), '#1d2224', [x - .2, y + .44, z - 4.42]); }
    for (let k = 0; k < 5; k++) B.add('satin', tor(.29, .035, 8, 24), '#22282a', [b - .7, .25 + k * .075, z - 2.4], [Math.PI / 2, 0, 0]); for (let k = 0; k < 6; k++) B.add('metal', rbox(.03, .24 + (k % 3) * .06, .02, .005), '#aab4b2', [c + .4 + k * .12, 1.42, z - .9], [-1.45, 0, 0]);
    B.add('satin', rbox(.5, .32, .3, .03), '#d6452f', [c - .5, 1.44, z - .9]); clerk(w, c - .1, z - 1.75, { shirt: '#4a5a5f', style: 'short', cap: '#ffd35c' });
  } else if (kind === 'wash') {
    // 滾筒會真的轉
    for (let k = 0; k < 4; k++) { const x = a + .8 + k * .95; if (first) { const g = fuse([part(cyl(.215, .215, .02, 24), '#33505c', [0, 0, 0], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map(q => part(sph(.075, 8, 6), ['#e4572e', '#f5ede0', '#5b8fb9', '#f0b429'][q], [Math.cos(q * 1.57) * .11, Math.sin(q * 1.57) * .11, .015], [0, 0, 0], [1, 1, .4]))], mats.gloss); g.castShadow = false; g.position.set(x, .7, z - 3.83); w.root.add(g); const sp = 3 + k; w.tick.push((dt, t) => g.rotation.z += dt * sp * (Math.sin(t * .4 + k) > -.4 ? 1 : .1)); } B.add('lamp', box(.2, .06, .01), '#7fe0a8', [x + .2, 1.03, z - 3.84]); B.add('satin', rbox(.8, .95, .5, .04), '#dfe5e3', [x, 1.65, z - 4.15]); B.add('gloss', cyl(.25, .25, .02, 24), '#2b3d46', [x, 1.65, z - 3.89], [Math.PI / 2, 0, 0]); }
  } else {
    // 書店、便利站、藥局：櫃台設備、雜誌架、促銷堆頭
    B.add('satin', rbox(.42, .5, .4, .03), '#2a3336', [c + W * .22 - .55, 1.42, z - 1.7]); B.add('metal', cyl(.05, .05, .12, 12), '#c6cecd', [c + W * .22 - .55, 1.3, z - 1.46]);
    for (let r = 0; r < 3; r++) { B.add('satin', box(1.5, .03, .22), '#cfcfc8', [a + 1.3, .5 + r * .36, z - .5 - r * .1]); for (let k = 0; k < 7; k++) B.add('satin', box(.17, .24, .015), pick(['#e4572e', '#f0b429', '#3a8f7b', '#5b8fb9', '#f5ede0', '#a8456b', '#7fae5b']), [a + .68 + k * .205, .66 + r * .36, z - .5 - r * .1], [-.25, 0, 0]); }
    for (let k = 0; k < 9; k++) B.add('satin', rbox(.24, .24, .24, .01), pick(['#e4572e', '#f7f1e3', '#f0b429']), [c - .2 + (k % 3) * .25, .3 + Math.floor(k / 3) * .245, z - 2.5]);
    if (kind === 'store') { for (let k = 0; k < 3; k++) { B.add('satin', rbox(.95, 2.05, .6, .02), '#eef1ef', [b - .75 - k * 1, 1.2, z - 4.2]); B.add('lamp', box(.84, .05, .02), '#eaf6ff', [b - .75 - k * 1, 2.1, z - 3.88]); for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) B.add('gloss', cyl(.045, .05, .2, 10), pick(['#e4572e', '#3a8f7b', '#f0b429', '#5b8fb9', '#fff']), [b - 1.08 - k + q * .13, .5 + r * .42, z - 3.88]); } B.add('satin', rbox(.6, 1.5, .5, .04), '#2a7f9e', [a + .4, .93, z - 1.6]); B.add('gloss', rbox(.02, .3, .34, .01), '#9fe0d0', [a + .71, 1.35, z - 1.6]); }
    clerk(w, c + W * .22, z - 2.35, { shirt: kind === 'med' ? '#f4f7f6' : kind === 'store' ? '#e4572e' : '#33475b', sleeve: kind === 'med' ? 'long' : 'short', style: 'long' });
  }
}

/* ---------- 街道與公園細節 ---------- */
export function streetDetails(w) {
  const B = w.B;
  // 人孔蓋、排水溝蓋、護柱、反光導標
  for (const [x, z] of [[-9, 2.6], [13, -2.2], [31, 3.4], [-34, -3]]) { B.add('metal', cyl(.36, .36, .012, 28), '#4d5557', [x, .008, z]); for (let k = -3; k <= 3; k++) B.add('metal', box(.5 - Math.abs(k) * .06, .006, .03), '#6b7476', [x, .017, z + k * .09]); }
  for (let x = -50; x < 50; x += 5) for (const s of [1, -1]) if (!CROSS.some(c => Math.abs(c - x) < 3)) for (let k = 0; k < 6; k++) B.add('metal', box(.05, .01, .26), '#3f4749', [x + k * .1, .012, s * 6.33]);
  for (const c of CROSS) for (const s of [1, -1]) for (const q of [-2.6, 2.6]) { B.add('satin', cyl(.055, .055, .9, 12), '#e9e6da', [c + q, .6, s * 7.35]); B.add('satin', cyl(.057, .057, .12, 12), '#f2542d', [c + q, .82, s * 7.35]); B.add('satin', sph(.055, 12, 6), '#e9e6da', [c + q, 1.05, s * 7.35]); }
  // 花台：灌木與花（實例化）
  const bush = [], bed = (x, z, W, D) => { B.add('matte', rbox(W, .34, D, .03), '#b7ae9c', [x, .3, z]); B.add('matte', box(W - .14, .02, D - .14), '#5b4a3c', [x, .475, z]); for (let k = 0; k < W * 7; k++) bush.push([x + rnd(-W / 2 + .15, W / 2 - .15), .55 + rnd(.12), z + rnd(-D / 2 + .14, D / 2 - .14), rnd(.12, .22)]); };
  bed(-4.6, 13.2, 3.4, .8); bed(13.8, 13.1, 2.6, .8); bed(-37, 11.6, 5, .8); bed(39, 11.6, 5, .8);
  for (let k = 0; k < 46; k++) { const a = k / 46 * 6.283; if (Math.abs(Math.cos(a)) < .25 && Math.sin(a) < 0) continue; bush.push([-1 + Math.cos(a) * 6.5 + rnd(-.2, .2), .3, 20.5 + Math.sin(a) * 5 + rnd(-.2, .2), rnd(.2, .34)]); }
  const bi = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }), bush.length), fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .7 }), bush.length * 3), m = new THREE.Matrix4(), c = new THREE.Color(), q0 = new THREE.Quaternion(); let n = 0;
  bush.forEach(([x, y, z, r], i) => { bi.setMatrixAt(i, m.compose(new V(x, y, z), q0, new V(r, r * .85, r))); bi.setColorAt(i, c.set('#43692f').lerp(new THREE.Color('#7ba04a'), rnd())); for (let k = 0; k < 3; k++) { const a = rnd(6.28), u = rnd(.2, .9), s = .028 + rnd(.02); fl.setMatrixAt(n, m.compose(new V(x + Math.cos(a) * r * u, y + r * .85 * Math.sqrt(1 - u * u), z + Math.sin(a) * r * u), q0, new V(s, s, s))); fl.setColorAt(n++, c.set(pick(['#f2d7dc', '#e8637a', '#ffd35c', '#ffffff', '#b78ad0']))); } }); bi.castShadow = bi.receiveShadow = true; w.root.add(bi, fl);
  // 公園燈
  for (const [x, z] of [[-8, 27], [13, 26], [-24, 23.5], [23.5, 18], [-8.5, 17]]) { B.add('metal', cyl(.045, .07, 3, 10), '#46524f', [x, 1.6, z]); B.add('lamp', sph(.17, 14, 10), '#fff0cf', [x, 3.2, z]); B.add('metal', cyl(.2, .05, .08, 14), '#46524f', [x, 3.05, z]); }
  // 郵筒、街道圖、公告看板
  B.add('satin', rbox(.5, .75, .42, .06), '#1f7a4c', [9.2, .95, 7.6]); B.add('satin', rbox(.5, .75, .42, .06), '#c8362a', [9.76, .95, 7.6]); for (const x of [9.2, 9.76]) { B.add('satin', cyl(.06, .06, .5, 10), '#5d6b6c', [x, .4, 7.6]); B.add('satin', box(.3, .03, .01), '#14201f', [x, 1.16, 7.82]); }
  concert(w);
}

/* ---------- 公園雨中音樂會：舞台、觀眾、機巢拖車 ---------- */
export const SHOW = { x: 4.2, z: 30.5 };
function concert(w) {
  const B = w.B, { x, z } = SHOW, y = .14;
  B.add('satin', rbox(3.6, .42, 5.4, .03), '#3b3f45', [x - 5.6, y + .2, z]); B.add('satin', box(3.5, .02, 5.3), '#a4764a', [x - 5.6, y + .42, z]); for (let k = 0; k < 13; k++) B.add('satin', box(3.5, .004, .015), '#7d5735', [x - 5.6, y + .432, z - 2.5 + k * .42]); B.add('satin', rbox(.4, .2, 1.4, .02), '#3b3f45', [x - 3.6, y + .1, z + 1.6]);
  for (const s of [-1, 1]) { B.add('metal', cyl(.05, .05, 3.6, 10), '#8d9695', [x - 7.2, y + 1.8, z + s * 2.5]); B.add('satin', rbox(.6, 1.35, .7, .04), '#22282b', [x - 4.4, y + .9, z + s * 3.1]); for (const [q, r] of [[.75, .2], [1.2, .14]]) B.add('gloss', cyl(r, r * .8, .04, 20), '#454e52', [x - 4.09, y + q, z + s * 3.1], [0, 0, Math.PI / 2]); }
  const back = w.stageScr = screen(4.8, 2.5, 640, 332); back.mesh.position.set(x - 7.12, y + 2.25, z); back.mesh.rotation.y = Math.PI / 2; w.root.add(back.mesh); B.add('satin', box(.1, 2.7, 5), '#20282b', [x - 7.2, y + 2.25, z]);
  let sg = 0; w.tick.push((dt, t) => { if ((sg += dt) < .16) return; sg = 0; back.redraw((g, W, H) => { const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#123c49'); l.addColorStop(1, '#8c3a2f'); g.fillStyle = l; g.fillRect(0, 0, W, H); g.fillStyle = '#ffcf6b'; for (let k = 0; k < 32; k++) { const h = 20 + 70 * Math.abs(Math.sin(t * 3.1 + k * .7) * Math.sin(t * 1.3 + k * .31)); g.fillRect(16 + k * 19, H - h, 13, h); } g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 74px ${FONT}`; g.fillText('雨天音樂會', W / 2, 118); g.font = `600 32px ${FONT}`; g.fillText('下雨也不散場', W / 2, 172); }); });
  // 樂手（會彈吉他）
  const s = w.singer = new Person({ name: '阿哲', shirt: '#d9a441', pants: '#3a4452', style: 'short', hair: '#3a2a20', guitar: true, sleeve: 'long' }); s.group.position.set(x - 5.2, y + .43, z); s.group.rotation.y = Math.PI / 2; s.stayPut = true; w.root.add(s.group); w.persons.push(s); s.home0 = [x - 5.2, z, Math.PI / 2];
  B.add('metal', cyl(.012, .012, 1.4, 8), '#33383a', [x - 4.75, y + 1.13, z]); B.add('metal', cyl(.14, .14, .02, 16), '#33383a', [x - 4.75, y + .44, z]); B.add('satin', sph(.035, 10, 8), '#22282b', [x - 4.8, y + 1.86, z]);
  s.lines = ['下一首唱給今天的雨聽。']; w.click(s.group, null, () => { s.wave(); if (!w.talk?.(s)) w.bubble?.(s, s.lines[0]); w.fx?.('strum'); });
  // 觀眾（每人烘成一個網格）
  w.crowd = []; const C = ['#c96f5a', '#5b8fb9', '#7fa67a', '#e2b44c', '#8a6ea8', '#dfe5e3', '#4f6f6a', '#d98f6c'], H = ['short', 'long', 'pony', 'short', 'bun', 'long'];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
    if (r === 1 && k === 2) continue; const px = x - 1.4 + r * 1.35, pz = z - 2.3 + k * 1.15, p = new Person({ name: '觀眾', shirt: C[(r * 5 + k) % 8], pants: pick(['#2f3a4a', '#51485e', '#6b6258']), style: H[(r + k) % 6], scale: .94 + rnd(.08), hair: pick(['#1d1715', '#3a2a20', '#2a1d18', '#8a8680']), skin: pick(['#e8b894', '#f0c6a4', '#d9a47c']) }); p.mode = 'sit'; for (let i = 0; i < 40; i++) p.update(.1, { rain: 0 }); p.group.position.set(px, y - .02, pz); p.group.rotation.y = -Math.PI / 2;
    const b = bake(p.group); w.root.add(b); w.crowd.push(b); B.add('satin', rbox(.42, .04, .42, .015), '#e9edea', [px, y + .42, pz]); B.add('satin', rbox(.04, .42, .42, .015), '#e9edea', [px + .22, y + .68, pz]); for (const [u, v] of [[.18, .18], [-.18, .18], [.18, -.18], [-.18, -.18]]) B.add('metal', cyl(.012, .012, .42, 6), '#7d8886', [px + u, y + .21, pz + v]);
  }
  w.tick.push((dt, t) => w.crowd.forEach((b, i) => { b.rotation.z = Math.sin(t * 1.9 + (i % 5) * .25) * .035; }));
  w.hitbox(4.4, 1.6, 5.4, x, .9, z, ['雨天音樂會', '到「情境」選「雨中音樂會」，十六把無人機傘會排成一片天幕。'], () => w.fx?.('strum'));
  // 機巢拖車
  const tx = SHOW.tx = x + 7.4, tz = SHOW.tz = z; B.add('satin', rbox(2.6, .5, 4.6, .06), '#e9edea', [tx, y + .75, tz]); B.add('satin', rbox(2.64, .14, 4.64, .04), '#f2542d', [tx, y + .5, tz]); B.add('satin', box(2.4, .02, 4.4), '#22343a', [tx, y + 1.01, tz]); for (const s of [-1, 1]) for (const q of [-.55, .55]) { B.add('satin', cyl(.32, .32, .2, 22), '#16191b', [tx + s * 1.2, y + .32, tz + q], [0, 0, Math.PI / 2]); B.add('satin', cyl(.19, .19, .21, 14), '#b7c0c0', [tx + s * 1.2, y + .32, tz + q], [0, 0, Math.PI / 2]); } B.add('metal', rod([tx, y + .5, tz + 2.3], [tx, y + .45, tz + 3.2], .04, '#5d6b6c'), '#5d6b6c'); B.add('metal', cyl(.03, .03, .5, 8), '#5d6b6c', [tx, y + .28, tz + 3.15]);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) B.add('lamp', tor(.2, .01, 5, 24), '#39e0b8', [tx - .9 + i * .6, y + 1.025, tz - 1.65 + k * 1.1], [Math.PI / 2, 0, 0]);
  const pl = sign('編隊機巢', 2.2, .4, '#22343a', '#fff', { px: 96 }); pl.rotation.y = -Math.PI / 2; pl.position.set(tx - 1.32, y + .8, tz); w.root.add(pl); w.nightMats.push([pl.material, .9, .3]);
  w.hitbox(2.7, 1.2, 4.7, tx, .7, tz, ['編隊機巢拖車', '載著十六把編隊型無人機傘，到戶外活動現場集體起降和充電。']);
}
