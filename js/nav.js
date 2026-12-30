// 步行導航：避開障礙物，過馬路一定走斑馬線並等號誌
import { SHOW } from './details.js';
const S = .5, X0 = -58, Z0 = -14.5, NX = 212, NZ = 114, CR = [-22, 22];
/** 障礙物 [x0, z0, x1, z1] */
const SOLID = [[-14.3, 12.8, -9.5, 14.5], [-14.4, 13.6, -7.7, 14.5], [1.2, 12.1, 6.8, 12.6], [1.5, 11.4, 4.9, 12.4], [1.1, 10.4, 1.8, 12.6], [-6.8, 15.8, 4.8, 25.2], [10.5, 12.4, 11.9, 13.6], [-28, 17.2, -26, 18.8], [-10, 11.1, -8, 12], [27, 11.1, 29, 12], [26.5, 12.2, 30.3, 13.9], [24, 12.4, 25.9, 13.2], [13, 18, 17, 20], [14.8, 11.3, 15.8, 11.9], [-27.3, 11.1, -26.2, 11.8], [-20.1, 18.4, -16.9, 21.6], [-22, 22.6, -15, 23.1], [-6.4, 12.7, -2.8, 13.7], [12.4, 12.6, 15.2, 13.6], [-39.6, 11.1, -34.4, 12.1], [36.4, 11.1, 41.6, 12.1],
  [-14.6, -8.6, -7.6, -6.4], [-6.5, -7.4, -5.2, -6.7], [SHOW.x - 7.5, SHOW.z - 3.7, SHOW.x - 3.4, SHOW.z + 3.7], [SHOW.x - 1.9, SHOW.z - 2.8, SHOW.x + 2, SHOW.z + 2.8], [SHOW.x + 5.9, SHOW.z - 2.6, SHOW.x + 9, SHOW.z + 3.4], [22, 36, 58, 60]];
let G = null; const id = (i, k) => k * NX + i, X = i => X0 + i * S, Z = k => Z0 + k * S;
function build(world) { G = new Uint8Array(NX * NZ); const T = [...world.treeC.map(([x, z]) => [x - .2, z - .2, x + .2, z + .2]), ...SOLID]; for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const x = X(i), z = Z(k); if (Math.abs(z) < 7.2 || z < -13.4 || z > 40 || T.some(b => x > b[0] - .32 && x < b[2] + .32 && z > b[1] - .32 && z < b[3] + .32)) G[id(i, k)] = 1; } }
const cell = (x, z) => [Math.round((x - X0) / S), Math.round((z - Z0) / S)], free = (i, k) => i >= 0 && k >= 0 && i < NX && k < NZ && !G[id(i, k)];
/** 該點能不能站人；馬路只有斑馬線範圍可以 */
export function walkable(world, x, z) { if (!G) build(world); if (Math.abs(z) < 7.4) return CR.some(c => Math.abs(x - c) < 1.7); return free(...cell(x, z)); }
function near(x, z) { const [a, b] = cell(x, z); for (let r = 0; r < 14; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(i), Math.abs(k)) === r && Math.sign(Z(b + k)) === Math.sign(z) && free(a + i, b + k)) return [a + i, b + k]; return null; }
function clear(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .2); for (let i = 1; i < n; i++) { const c = cell(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); if (!free(...c)) return false; } return true; }
function side(ax, az, bx, bz) { // 同一側人行道內的最短路徑
  const s = near(ax, az), e = near(bx, bz); if (!s || !e) return null; const goal = id(...e), st = id(...s), D = new Float32Array(NX * NZ).fill(1e9), P = new Int32Array(NX * NZ).fill(-1), bucket = [[st]]; D[st] = 0; let done = false;
  for (let d = 0; d < bucket.length && !done; d++) for (const c of bucket[d] || []) { if (Math.floor(D[c] * 2) !== d) continue; if (c === goal) { done = true; break; } const i = c % NX, k = (c / NX) | 0; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) if ((q || r) && free(i + q, k + r) && (!(q && r) || (free(i + q, k) && free(i, k + r)))) { const n = id(i + q, k + r), v = D[c] + (q && r ? 1.414 : 1); if (v < D[n] - 1e-4) { D[n] = v; P[n] = c; (bucket[Math.floor(v * 2)] ||= []).push(n); } } }
  if (!done) return null; const raw = []; for (let c = goal; c >= 0; c = P[c]) raw.unshift([X(c % NX), Z((c / NX) | 0)]); if (free(...cell(bx, bz))) raw.push([bx, bz]);
  const out = []; let i = 0; while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !clear(raw[i], raw[j])) j--; out.push({ x: raw[j][0], z: raw[j][1] }); i = j; } return out.length ? out : [{ x: raw[0][0], z: raw[0][1] }];
}
/** 回傳路徑點；帶 cross 的點要等小綠人 */
export function route(world, ax, az, bx, bz) {
  if (!G) build(world); if (Math.abs(bz) < 7.5) bz = 7.9 * (Math.sign(bz) || 1); const A = Math.sign(az), B = Math.sign(bz);
  if (Math.abs(az) < 7) { const c = Math.abs(ax - CR[0]) < Math.abs(ax - CR[1]) ? CR[0] : CR[1], r = side(c, B * 7.9, bx, bz); return r && [{ x: c, z: az }, { x: c, z: B * 7.9 }, ...r]; }
  if (A === B) return side(ax, az, bx, bz); const c = CR.map(v => [v, Math.abs(ax - v) + Math.abs(bx - v)]).sort((p, q) => p[1] - q[1])[0][0], a = side(ax, az, c, A * 7.9), b = side(c, B * 7.9, bx, bz); return a && b && [...a, { x: c, z: B * 7.9, cross: c }, ...b];
}
