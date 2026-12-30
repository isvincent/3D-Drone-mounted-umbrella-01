// 天空、光照、雨、閃電與濕潤地面
import * as THREE from 'three';
import { canvas, clamp, damp, lerp, smooth } from './util.js';
/** 會擋雨的屋頂：[x0, z0, x1, z1, 高度]。最後一格留給編隊天幕，啟用時才填入 */
export const ROOFS = [[1.2, 10.3, 6.8, 12.7, 2.75], [-14.4, 12.3, -7.6, 14.8, 3], [-22, 17.2, -15, 23, 4.3], [-29.4, 15.6, -24.6, 20.4, 2.8], [0, 0, 0, 0, 0]];
const V = THREE.Vector3;

export class Weather {
  constructor(scene, renderer, low) {
    this.scene = scene; this.r = renderer; this.t = 0; this.low = low;
    this.now = { rain: 0, wind: 2, dir: 90, hour: 15.5, cloud: .35 }; this.want = { ...this.now };
    this.windVec = new V(); this.wet = 0; this.flash = 0; this.uv = 0; this.night = 0; this.sunDir = new V(0, 1, 0); this.rainDir = new V(0, -1, 0);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), new THREE.ShaderMaterial({
      side: 1, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new V() }, sunC: { value: new THREE.Color() }, cl: { value: .3 }, cc: { value: new THREE.Color() }, t: { value: 0 }, n: { value: 0 }, fl: { value: 0 } },
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sun,sunC,cc;uniform float cl,t,n,fl;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(v,sun),0.);
      c+=sunC*(pow(s,900.)*6.*(1.-cl)+pow(s,12.)*.22*(1.-cl*.8));
      if(v.y>.005){vec2 p=v.xz/(v.y+.12)*1.4+t*.012;float f=fb(p),f2=fb(p*1.9+3.);float m=smoothstep(.72-cl*.55,.95-cl*.35,f+f2*.18);vec3 k=mix(cc*.62,cc,smoothstep(.2,.8,f2));k+=fl*vec3(.7,.75,.9)*f2;c=mix(c,k,m*smoothstep(.0,.16,v.y));
      float st=step(.9975,h(floor(v.xz/(v.y+.4)*220.)));c+=st*n*(1.-m)*.7;}
      c+=fl*.18;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
    this.sky.frustumCulled = false; scene.add(this.sky);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(low ? 1024 : 2048); s.camera.near = 1; s.camera.far = 120; s.bias = -.0004; s.normalBias = .03; s.radius = 3; for (const [k, v] of [['left', -19], ['right', 19], ['top', 19], ['bottom', -19]]) s.camera[k] = v;
    this.hemi = new THREE.HemisphereLight('#cfe3ea', '#66685f', 1); scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog('#aabbc0', 45, 190);
    this.pm = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), this.sky.material); 
    const gd = new THREE.Mesh(new THREE.CircleGeometry(48, 24), this.envGround = new THREE.MeshBasicMaterial({ color: '#555' })); gd.rotation.x = -Math.PI / 2; gd.position.y = -1; this.envScene.add(this.envSky, gd); this.envT = 0;
    this.makeRain(low ? 2600 : 5200);
  }
  makeRain(N) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
    const R = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) R[i] = Math.random(); g.setAttribute('r', new THREE.InstancedBufferAttribute(R, 4)); g.instanceCount = N;
    const U = this.U = { t: { value: 0 }, f: { value: new V() }, sl: { value: new THREE.Vector2() }, amt: { value: 0 }, can: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -9, 0, 0)) }, roof: { value: ROOFS.map(() => new THREE.Vector4()) }, rh: { value: ROOFS.map(() => 0) }, col: { value: new THREE.Color('#dfeef2') }, shel: { value: new THREE.Vector4(1e3, 0, 0, 0) } };
    // 雨滴在頂點著色器中與傘面、候車亭、騎樓做遮擋測試
    const block = `uniform float t,amt;uniform vec3 f;uniform vec2 sl;uniform vec4 can[3];uniform vec4 roof[5];uniform float rh[5];const float A=34.,H=15.;
      vec3 drop(vec4 r,float k){vec2 b=mod(r.xy*A-f.xz,A)+f.xz-A*.5;float y=H-mod(r.z*H+t*(8.+r.w*2.),H);return vec3(b.x+sl.x*(H-y)-sl.x*7.,y,b.y+sl.y*(H-y)-sl.y*7.);}
      float hid(vec3 p){for(int i=0;i<3;i++){vec4 c=can[i];vec2 q=p.xz-sl*(c.y-p.y);if(c.w>.1&&p.y<c.y&&distance(q,c.xz)<c.w)return 1.;}
      for(int i=0;i<5;i++){vec4 r=roof[i];vec2 s=p.xz-sl*(rh[i]-p.y);if(p.y<rh[i]&&s.x>r.x&&s.x<r.z&&s.y>r.y&&s.y<r.w)return 1.;}
      vec2 a=p.xz-sl*(3.6-p.y);if(p.y<24.&&p.z<-14.2)return 1.;if(p.y<3.6&&a.y<-11.6)return 1.;return 0.;}`;
    const vs = `attribute vec4 r;varying float a;varying vec2 q;` + block;
    const rain = this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: vs + `void main(){vec3 p=drop(r,0.);float L=.22+r.w*.22;vec3 d=normalize(vec3(-sl.x,1.,-sl.y));vec3 w=p+d*L*position.y;vec3 side=normalize(cross(d,cameraPosition-p));float dist=distance(cameraPosition,p);w+=side*position.x*(.0022+dist*.00055);a=(r.w*.5+.3)*step(fract(r.x*77.+r.y*31.),amt)*(1.-hid(p))*smoothstep(.4,1.6,dist);q=position.xy;gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: 'uniform vec3 col;varying float a;varying vec2 q;void main(){gl_FragColor=vec4(col,a*.5*q.y*(1.-abs(q.x)*.6));\n#include <colorspace_fragment>\n}' }));
    rain.frustumCulled = false; rain.renderOrder = 5; this.scene.add(rain);
    // 地面濺起的水花
    const g2 = new THREE.InstancedBufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g2.setIndex([0, 2, 1, 1, 2, 3]); g2.setAttribute('r', g.attributes.r); g2.instanceCount = Math.floor(N * .4);
    const sp = this.splash = new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: vs + `void main(){float k=fract(t*(1.6+r.w)+r.z);float n=floor(t*(1.6+r.w)+r.z);vec2 h=fract(sin(vec2(n*12.9+r.x*99.,n*78.2+r.y*57.))*4375.5);vec2 b=mod(h*A-f.xz,A)+f.xz-A*.5;vec3 p=vec3(b.x,.0,b.y);float hh=abs(p.z)<6.5?.018:.165;p.y=hh;a=(1.-k)*step(fract(r.x*77.+r.y*31.),amt)*(1.-hid(p));q=position.xz;p+=position*(.02+.11*k);gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'uniform vec3 col;varying float a;varying vec2 q;void main(){float d=length(q);float k=smoothstep(.6,.85,d)*smoothstep(1.,.85,d);if(k<.02)discard;gl_FragColor=vec4(col,k*a*.6);\n#include <colorspace_fragment>\n}' }));
    sp.frustumCulled = false; sp.renderOrder = 4; this.scene.add(sp);
    // 傘緣滴落與甩水粒子
    const D = this.dn = 260, dp = this.dp = new Float32Array(D * 3).fill(-9); this.dv = new Float32Array(D * 3); this.dl = new Float32Array(D); this.di = 0;
    this.dg = new THREE.BufferGeometry(); this.dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    this.drops = new THREE.Points(this.dg, new THREE.PointsMaterial({ color: '#e6f4f7', size: .034, transparent: true, opacity: .85, depthWrite: false, map: canvas(32, 32, (c, w) => { const r = c.createRadialGradient(13, 12, 1, 16, 16, 15); r.addColorStop(0, '#fff'); r.addColorStop(.45, 'rgba(225,240,245,.75)'); r.addColorStop(1, 'rgba(210,230,236,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); }).t })); this.drops.frustumCulled = false; this.scene.add(this.drops);
  }
  drip(p, v) { const i = this.di = (this.di + 1) % this.dn; p.toArray(this.dp, i * 3); v.toArray(this.dv, i * 3); this.dl[i] = 1.4; }
  set(o) { Object.assign(this.want, o); }
  jump(o) { this.set(o); Object.assign(this.now, this.want); this.wet = this.now.rain > 1 ? 1 : 0; this.envT = 0; }
  update(dt, focus, drones) {
    const n = this.now, w = this.want; this.t += dt; n.rain = damp(n.rain, w.rain, .75, dt); if (w.rain === 0 && n.rain < .3) n.rain = 0; n.wind = damp(n.wind, w.wind, .9, dt); n.cloud = damp(n.cloud, w.cloud, .7, dt); n.hour = damp(n.hour, w.hour, 1.1, dt); n.dir = damp(n.dir, w.dir, 1.2, dt);
    const g = 1 + .16 * Math.sin(this.t * .9) + .1 * Math.sin(this.t * 2.7), sp = this.speed = Math.max(0, n.wind * g), a = n.dir * Math.PI / 180; this.windVec.set(Math.sin(a) * sp, 0, Math.cos(a) * sp);
    const el = Math.sin((n.hour - 6) / 12 * Math.PI) * 1.2, az = (n.hour - 12) / 12 * Math.PI; this.elev = el;
    this.sunDir.set(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize(); // 南側為 +Z、東側為 +X
    const day = smooth(-.12, .28, el), c = n.cloud, night = this.night = 1 - smooth(-.1, .2, el), dusk = smooth(-.15, .05, el) * (1 - smooth(.08, .5, el)) * (1 - c * .75);
    this.uv = 11 * Math.max(0, Math.sin(el)) ** 1.3 * (1 - .85 * c);
    this.temp = 21 + 12 * Math.max(0, Math.sin(el)) * (1 - c * .55) - Math.min(4, n.rain * .06); this.hum = clamp(.58 + n.rain * .012 + c * .1, 0, .98);
    const u = this.sky.material.uniforms, C = (h) => new THREE.Color(h);
    u.top.value.copy(C('#0a1424')).lerp(C('#2f7fc4').lerp(C('#5f7480'), c), day); u.hor.value.copy(C('#1c2a3a')).lerp(C('#c4e0ea').lerp(C('#a3b1b5'), c), day).lerp(C('#ff9a5c'), dusk * .75);
    u.sun.value.copy(this.sunDir); u.sunC.value.copy(C('#fff3dc')).lerp(C('#ff8a4a'), dusk).multiplyScalar(day); u.cl.value = c; u.cc.value.copy(C('#28323d')).lerp(C('#ffffff').lerp(C('#7d8b91'), clamp(c * 1.15)), day).lerp(C('#ffb48c'), dusk * .4); u.t.value = this.t; u.n.value = night;
    if (n.rain > 42 && Math.random() < dt * .09) { this.flash = 1; this.onThunder?.(); } this.flash = Math.max(0, this.flash - dt * 2.4); const fl = this.flash > .75 || (this.flash > .35 && this.flash < .5) ? 1 : 0; u.fl.value = fl;
    this.sun.color.copy(u.sunC.value).lerp(C('#9fb8e8'), night); this.sun.intensity = lerp(lerp(3.9, .75, smooth(.35, .95, c)) * day, .35, night) + fl * 3;
    const L = night > .7 ? new V(.35, .8, .5).normalize() : this.sunDir.clone().setY(Math.max(.16, this.sunDir.y)).normalize(); this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(L, 55);
    this.hemi.intensity = lerp(1.05 + n.cloud * 1.15, 1.25, night); this.hemi.color.copy(u.hor.value).lerp(C('#ffffff'), .35 * day);
    const F = this.scene.fog; F.color.copy(u.hor.value).lerp(u.top.value, .12); F.near = lerp(50, 14, clamp(n.rain / 70)); F.far = lerp(230, 120, clamp(n.rain / 70)); this.r.toneMappingExposure = lerp(.88 + n.cloud * .24, 1.5, night);
    this.wet = damp(this.wet, n.rain > .5 ? 1 : 0, n.rain > .5 ? .5 : .1, dt);
    if ((this.envT -= dt) < 0) { const k = [n.rain, n.cloud * 20, n.hour * 4].map(v => v.toFixed(0)).join(); if (k !== this.envK) { this.envK = k; this.envGround.color.copy(u.hor.value).multiplyScalar(.35); const m = this.sky.material; const rt = this.pm.fromScene(this.envScene, .02, .1, 100); this.scene.environment = rt.texture; this.rt?.dispose(); this.rt = rt; } this.envT = 1.1; }
    this.scene.environmentIntensity = lerp(.62, .5, night);
    const U = this.U, vf = 9; U.t.value = this.t; U.f.value.copy(focus); U.amt.value = n.rain < .2 ? 0 : clamp(.12 + n.rain / 75); U.sl.value.set(this.windVec.x / vf * .62, this.windVec.z / vf * .62).clampLength(0, 1.1); this.rainDir.set(U.sl.value.x, -1, U.sl.value.y).normalize(); U.col.value.set('#e2eff3').multiplyScalar(lerp(1, .55, night)); this.rain.visible = this.splash.visible = n.rain > .2;
    const [d, ...more] = drones; ROOFS.forEach((r, i) => { U.roof.value[i].set(r[0], r[1], r[2], r[3]); U.rh.value[i] = r[4]; }); for (let i = 0; i < 2; i++) { const q = more[i]; if (q?.sheltering) U.can.value[i + 1].set(q.pos.x, q.pos.y + q.rimY * .5, q.pos.z, q.rimR * .98); else U.can.value[i + 1].w = 0; }
    if (d?.sheltering) { U.can.value[0].set(d.pos.x, d.pos.y + d.rimY * .5, d.pos.z, d.rimR * .98);
      const k = n.rain > 1 ? Math.min(6, n.rain / 9) : 0; for (let i = 0; i < k; i++) if (Math.random() < .55) { const r = Math.floor(Math.random() * 8) / 8 * 6.283; const p = new V(Math.cos(r) * d.rimR, d.rimY, Math.sin(r) * d.rimR).applyQuaternion(d.group.quaternion).add(d.pos); this.drip(p, new V(this.windVec.x * .15, -.4, this.windVec.z * .15).add(d.vel)); }
      if (n.rain > 1) for (let i = 0; i < 4; i++) { const r = Math.random() * 6.283, s = Math.sqrt(Math.random()), pr = d.prof(Math.round(s * 10) / 10); this.drip(new V(Math.cos(r) * pr[0], pr[1] + .02, Math.sin(r) * pr[0]).applyQuaternion(d.group.quaternion).add(d.pos), new V((Math.random() - .5) * .9, .7 + Math.random() * .7, (Math.random() - .5) * .9).add(d.vel)); }
    } else U.can.value[0].w = 0;
    if (d?.state === 'shaking' && d.water > .001) for (let i = 0; i < 9; i++) { const r = Math.random() * 6.283; this.drip(new V(Math.cos(r) * d.rimR, d.rimY, Math.sin(r) * d.rimR).add(d.pos), new V(-Math.sin(r) * 2.4 + Math.cos(r) * 1.6, .7, Math.cos(r) * 2.4 + Math.sin(r) * 1.6)); }
    for (let i = 0; i < this.dn; i++) if (this.dl[i] > 0) { this.dl[i] -= dt; this.dv[i * 3 + 1] -= 9.8 * dt; for (let k = 0; k < 3; k++) this.dp[i * 3 + k] += this.dv[i * 3 + k] * dt; if (this.dp[i * 3 + 1] < .02 || this.dl[i] <= 0) { this.dp[i * 3 + 1] = -9; this.dl[i] = 0; } }
    this.dg.attributes.position.needsUpdate = true; this.sky.position.set(focus.x, 0, focus.z);
  }
}
