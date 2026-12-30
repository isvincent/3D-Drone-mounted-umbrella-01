// 共用工具：頂點著色幾何、合併、貼圖與亂數
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'bgu';
import { RoundedBoxGeometry } from 'rbox';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const pick = a => a[Math.floor(rnd() * a.length)];

// 材質：大多數物件共用少數幾種「頂點著色」材質，減少繪製次數
const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const mats = {
  matte: M({ roughness: .86 }),
  satin: M({ roughness: .5 }),
  gloss: M({ roughness: .22, metalness: .15 }),
  metal: M({ roughness: .42, metalness: .35 }),
  glass: M({ roughness: .06, metalness: .2, transparent: true, opacity: .34 }),
  lamp: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** 上色並放到定位：part(幾何, 顏色, [x,y,z], [rx,ry,rz], [sx,sy,sz]) */
export function part(geo, color = '#fff', p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  _c.set(color);
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (typeof s === 'number') s = [s, s, s];
  _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...s));
  return g.applyMatrix4(_m);
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r = .04, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const sph = (r, a = 18, b = 12, ...x) => new THREE.SphereGeometry(r, a, b, ...x);
export const cap = (r, h, n = 10) => new THREE.CapsuleGeometry(r, h, 4, n);
export const tor = (R, r, a = 8, b = 28, arc) => new THREE.TorusGeometry(R, r, a, b, arc);
export const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

/** 把多個 part 合併成一個 Mesh */
export function fuse(parts, mat = mats.matte, shadow = true) {
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = shadow && mat !== mats.glass && mat !== mats.lamp;
  m.receiveShadow = mat !== mats.lamp;
  return m;
}
/** 靜態場景批次：依材質收集後一次合併 */
export class Batch {
  constructor() { this.b = {}; }
  add(k, ...a) { (this.b[k] ||= []).push(part(...a)); return this; }
  at(k, parts, x, y, z, ry = 0) {
    _m.makeRotationY(ry).setPosition(x, y, z);
    for (const g of parts) (this.b[k] ||= []).push(g.clone().applyMatrix4(_m));
  }
  build(parent) { for (const k in this.b) parent.add(fuse(this.b[k], mats[k])); this.b = {}; }
}
/** 兩點之間的細桿 */
export function rod(a, b, r, color, n = 8) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().divideScalar(l)));
  return part(cyl(r, r, l, n), color, A.addScaledVector(d, .5).toArray(), [e.x, e.y, e.z]);
}
/** 依折角重算法線，讓擠出的車身轉角平滑 */
export const crease = (g, a = .7) => toCreasedNormals(g, a);
/** 把擺好姿勢的群組烘成最少的網格（靜態群眾用） */
export function bake(root) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), m = new THREE.Matrix4();
  root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.color) return; for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); });
  const out = new THREE.Group(); for (const [mat, gs] of by) { const q = new THREE.Mesh(mergeGeometries(gs), mat); q.castShadow = q.receiveShadow = true; out.add(q); }
  out.position.copy(root.position); out.quaternion.copy(root.quaternion); out.scale.copy(root.scale); return out;
}
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw && draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { c, g, t, w, h };
}
export const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif';
/** 發光顯示器（畫布貼圖） */
export function screen(w, h, pw, ph, draw) {
  const s = canvas(pw, ph, draw);
  s.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: s.t, toneMapped: false }));
  s.redraw = (f) => { f(s.g, pw, ph); s.t.needsUpdate = true; };
  return s;
}
export function sign(text, w, h, bg, fg, { vertical = false, sub = '', px = 256 } = {}) {
  const pw = Math.round(px * Math.max(1, w / h)), ph = Math.round(px * Math.max(1, h / w));
  const s = canvas(pw, ph, g => {
    g.fillStyle = bg; g.fillRect(0, 0, pw, ph); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (vertical) {
      const n = text.length, u = Math.min(pw * .78, ph / (n + .4)); g.font = `800 ${u}px ${FONT}`;
      [...text].forEach((c, i) => g.fillText(c, pw / 2, ph / 2 + (i - (n - 1) / 2) * u * 1.08));
    } else {
      let u = ph * (sub ? .5 : .66); g.font = `800 ${u}px ${FONT}`;
      const tw = g.measureText(text).width; if (tw > pw * .9) { u *= pw * .9 / tw; g.font = `800 ${u}px ${FONT}`; }
      g.fillText(text, pw / 2, sub ? ph * .4 : ph * .53);
      if (sub) { g.font = `600 ${ph * .2}px ${FONT}`; g.fillText(sub, pw / 2, ph * .8); }
    }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: s.t, emissiveMap: s.t, emissive: '#fff', emissiveIntensity: .25, roughness: .5 }));
  m.userData.sign = true; return m;
}
