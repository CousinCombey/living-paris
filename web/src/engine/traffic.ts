import * as THREE from 'three';
import { COMMON_FRAG, U } from './env.ts';

/**
 * Street cars as models. Still representative traffic, not real vehicles: each follows the rule ground.ts paints by
 * (lane, speed, spacing and which slots are taken), so the car seen from afar as a mark on the road and the one seen
 * close as a model are the same car. All of it runs in the vertex shader; nothing is simulated per frame on the CPU.
 */
const glass = '#11151a', tyre = '#0b0b0c', trim = '#0d0f11';
/** A body is lofted through stations from nose to tail: where it is along the car, sill height, shoulder height, half width at the shoulder and at the sill, crown of the bonnet or roof. */
type Station = [s: number, y0: number, y1: number, ws: number, wb: number, crown: number];
/** The glazed cabin, the same way: foot and top height, half width at the foot and at the top (it leans in). */
type Cabin = [s: number, yb: number, yt: number, wl: number, wt: number];
interface Spec { body: Station[]; cabin: Cabin[]; roof: [s0: number, s1: number, y: number, hw: number]; wheels: [front: number, rear: number, r: number, x: number]; head: [y: number, x: number, w: number, h: number]; tail: [y: number, x: number, w: number, h: number]; grille: [y: number, h: number, hw: number] }
// Forward is -Z, metres. The two specs pair up vertex by vertex: a slot on the road is a car or, now and then, a van.
const CAR: Spec = {
  body: [[-2.15, 0.32, 0.6, 0.68, 0.72, 0.02], [-1.98, 0.22, 0.7, 0.84, 0.86, 0.03], [-0.85, 0.22, 0.9, 0.88, 0.9, 0.03], [-0.2, 0.22, 0.92, 0.89, 0.9, 0], [0.95, 0.22, 0.93, 0.89, 0.9, 0], [1.5, 0.22, 0.93, 0.88, 0.9, 0.02], [1.98, 0.22, 0.88, 0.84, 0.86, 0.02], [2.15, 0.34, 0.74, 0.7, 0.74, 0.01]],
  cabin: [[-0.85, 0.9, 0.905, 0.84, 0.84], [-0.2, 0.9, 1.4, 0.85, 0.64], [0.95, 0.92, 1.4, 0.85, 0.64], [1.5, 0.93, 0.935, 0.82, 0.82]],
  roof: [-0.24, 0.99, 1.4, 0.66], wheels: [-1.32, 1.32, 0.33, 0.93], head: [0.47, 0.5, 0.3, 0.11], tail: [0.58, 0.52, 0.3, 0.12], grille: [0.33, 0.11, 0.6],
};
const VAN: Spec = {
  body: [[-2.7, 0.36, 0.95, 0.8, 0.84, 0.02], [-2.55, 0.26, 1.05, 0.94, 0.96, 0.02], [-1.95, 0.26, 1.2, 0.97, 0.98, 0.02], [-0.95, 0.26, 1.22, 0.98, 0.98, 0], [-0.9, 0.26, 2.02, 0.98, 0.98, 0.03], [1, 0.26, 2.04, 0.98, 0.98, 0.03], [2.6, 0.26, 2.02, 0.98, 0.98, 0.03], [2.7, 0.36, 1.98, 0.96, 0.97, 0.02]],
  cabin: [[-1.95, 1.2, 1.205, 0.94, 0.94], [-1.45, 1.2, 1.98, 0.95, 0.9], [-0.95, 1.22, 1.98, 0.95, 0.9], [-0.92, 1.22, 1.98, 0.95, 0.9]],
  roof: [-1.48, -0.9, 1.98, 0.92], wheels: [-1.75, 1.7, 0.36, 1.0], head: [0.7, 0.62, 0.3, 0.16], tail: [1.2, 0.84, 0.14, 0.5], grille: [0.4, 0.22, 0.66],
};
/** Lofted body and cabin, a roof, eight-sided wheels, lamps. The technique (a profile swept across the width, a narrower glass cabin, round wheels)
 *  is the one in github.com/MohammedSafwan10/atlas-drive src/car.js (MIT), written here so two shapes share one set of triangles.
 *  Faces are shaded flat from screen derivatives, so corners are shared and drawn from both sides. */
function model(sp: Spec) {
  const p: number[] = [], c: number[] = [], g: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number, hex: string, tint = 0, glow = 0) => { const k = new THREE.Color(hex); p.push(x, y, z); c.push(k.r, k.g, k.b, tint); g.push(glow); return p.length / 3 - 1; };
  const quad = (a: number, b: number, d: number, e: number) => idx.push(a, b, d, a, d, e), fan = (r: number[]) => { for (let i = 1; i + 1 < r.length; i++) idx.push(r[0], r[i], r[i + 1]); };
  const loft = (rings: number[][]) => { for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j + 1 < rings[i].length; j++) quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]); };
  const body = sp.body.map(([s, y0, y1, ws, wb, cr]) => [v(-wb, y0, s, '#ffffff', 1), v(-ws, y1, s, '#ffffff', 1), v(0, y1 + cr, s, '#ffffff', 1), v(ws, y1, s, '#ffffff', 1), v(wb, y0, s, '#ffffff', 1)]);
  loft(body); fan(body[0]); fan(body[body.length - 1]);
  loft(sp.cabin.map(([s, yb, yt, wl, wt]) => [v(-wl, yb, s, glass, 0, 1), v(-wt, yt, s, glass, 0, 1), v(wt, yt, s, glass, 0, 1), v(wl, yb, s, glass, 0, 1)]));
  const [r0, r1, ry, rw] = sp.roof, roof = [0, 0.04].map((dy) => [v(-rw, ry + dy, r0, '#ffffff', 1), v(rw, ry + dy, r0, '#ffffff', 1), v(rw, ry + dy, r1, '#ffffff', 1), v(-rw, ry + dy, r1, '#ffffff', 1)]);
  fan(roof[1]); for (let i = 0; i < 4; i++) quad(roof[0][i], roof[0][(i + 1) % 4], roof[1][(i + 1) % 4], roof[1][i]);
  const [wf, wr, rad, wx] = sp.wheels;
  for (const s of [wf, wr]) for (const side of [-1, 1]) { const ring = (x: number) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return v(x, rad + Math.cos(a) * rad, s + Math.sin(a) * rad, tyre); }), out = ring(side * wx), inn = ring(side * (wx - 0.24)); for (let i = 0; i < 8; i++) quad(out[i], out[(i + 1) % 8], inn[(i + 1) % 8], inn[i]); fan(out); }
  const first = sp.body[0], last = sp.body[sp.body.length - 1], plate = (s: number, x: number, y: number, w: number, h: number, hex: string, glow = 0) => quad(v(x - w / 2, y, s, hex, 0, glow), v(x + w / 2, y, s, hex, 0, glow), v(x + w / 2, y + h, s, hex, 0, glow), v(x - w / 2, y + h, s, hex, 0, glow));
  for (const side of [-1, 1]) { plate(first[0] - 0.012, side * sp.head[1], sp.head[0], sp.head[2], sp.head[3], '#ffffff', 2); plate(last[0] + 0.012, side * sp.tail[1], sp.tail[0], sp.tail[2], sp.tail[3], '#7a0a08', 3); }
  plate(first[0] - 0.008, 0, sp.grille[0], sp.grille[2] * 2, sp.grille[1], trim); plate(last[0] + 0.008, 0, last[1] + 0.02, sp.grille[2] * 2, sp.grille[1], trim);
  return { p, c, g, idx };
}
const car = model(CAR), van = model(VAN);
const base = { position: new THREE.Float32BufferAttribute(car.p, 3), pos2: new THREE.Float32BufferAttribute(van.p, 3), col: new THREE.Float32BufferAttribute(car.c, 4), glow: new THREE.Float32BufferAttribute(car.g, 1), index: new THREE.Uint16BufferAttribute(car.idx, 1) };

const VS = /* glsl */ `precision highp float; uniform float uTime,uTraffic;
attribute vec3 pos2; attribute vec4 col; attribute float glow; attribute vec4 iA,iB,iC,iD;
varying vec3 vW; varying vec4 vC; varying float vG; varying vec3 vPaint; varying float vY;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  // the same numbers as the traffic block of ground.ts: change one, change the other
  float m=iD.x, ln=iD.y, info=iC.w, hw=iC.z, n=max(1.,floor(mod(info,16.)+.5)), one=step(15.5,mod(info,32.));
  float lw=(hw*2.-(m>31.5?2.4:m>30.5?1.6:2.))/n, dir=one>.5?1.:(ln>=n*.5?1.:-1.);
  float spd=(m>31.5?24.:m>30.5?10.:7.5)*(.9+.2*h11(ln+3.)), gap=m>31.5?42.:m>30.5?38.:74., den=uTraffic*(m>31.5?.95:m>30.5?.7:.42);
  float sA=dir*iA.w-uTime*spd, sB=dir*iB.w-uTime*spd, c0=floor(min(sA,sB)/gap), t=-1., cell=c0;
  // a stretch is shorter than the least spacing, so at most one of two slots has its car on it
  for(int k=0;k<2;k++){ float c=c0+float(k), sc=(c+.5)*gap-(h11(c*3.7+ln)-.5)*gap*.4, tt=(sc-sA)/(sB-sA); if(tt>=0.&&tt<1.&&h21(vec2(c+ln*17.,floor(info)+7.))<den){ t=tt; cell=c; } }
  if(t<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float big=step(.93,h11(cell+9.)); vec3 lp=mix(position,pos2,big);
  vec3 f=normalize(iB.xyz-iA.xyz)*dir, rt=normalize(vec3(-f.z,0.,f.x)), up=cross(rt,f);
  float off=(ln+.5)*lw-lw*n*.5; vec3 ctr=mix(iA.xyz,iB.xyz,t)+vec3(iC.x,0.,iC.y)*off; ctr.y+=off*mix(iD.z,iD.w,t); // a wide road follows the ground's cross slope
  vec4 w=modelMatrix*vec4(ctr+rt*lp.x+up*(lp.y+.04)-f*lp.z,1.); vW=w.xyz; vC=col; vG=glow; vY=lp.y;
  vec3 cc=h11(cell*7.3)<.24?vec3(.82):h11(cell*5.1)<.35?vec3(.12,.13,.15):h11(cell*2.9)<.4?vec3(.42,.44,.47):mix(vec3(.36,.07,.06),vec3(.10,.17,.32),step(.5,h11(cell*1.7)));
  vPaint=mix(cc,vec3(.86,.86,.84),big*.8); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = COMMON_FRAG + /* glsl */ `varying vec3 vW; varying vec4 vC; varying float vG; varying vec3 vPaint; varying float vY;
void main(){
  vec3 N=normalize(cross(dFdx(vW),dFdy(vW))), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  float g=floor(vG+.5), gl=g==1.?1.:0., fr=pow(1.-max(dot(N,V),0.),4.); vec3 alb=mix(vC.rgb,vPaint,vC.a);
  vec3 c=lit(alb,N,vW,mix(.5,1.,smoothstep(0.,.9,vY))), R=reflect(-V,N);
  // lacquer and glass both show the sky, glass far more
  c=mix(c,sky(vec3(R.x,abs(R.y),R.z)),gl>.5?.14+.62*fr:(.035+.3*fr)*vC.a); c+=uSunCol*pow(max(dot(R,uSunDir),0.),gl>.5?260.:70.)*(gl>.5?.8:.3*vC.a)*(1.-uCloud*.85);
  float L=max(uLamps,uWet*.35); if(g==2.) c+=vec3(1.,.93,.78)*(L*6.+.12); else if(g==3.) c+=vec3(1.,.05,.02)*(L*3.+.1);
  if(uXray>.01) c=mix(c,c*.3,uXray);
  gl_FragColor=vec4(fog(c,vW,cameraPosition),1.); }`;
const material = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide });   // the triangles are wound either way: the normal comes from the screen

type Ribbons = [pos: Int16Array, attr: Uint8Array, index: ArrayLike<number>] | undefined;
/** One instance for each lane of each stretch of street in a tile's road ribbons (as tools/bake/bake.py `ribbon` lays them), about a tile centre. Null when there is no street. */
export function trafficMesh(parts: Ribbons[]): THREE.Mesh | null {
  const A: number[] = [], B: number[] = [], C: number[] = [], D: number[] = [];
  for (const part of parts) {
    if (!part) continue; const [p, a, idx] = part;
    for (let t = 0; t + 5 < idx.length; t += 3) {
      // a ribbon's quad: left and right of one cross-section, then of the next
      const i = idx[t + 2]; if (idx[t] !== i + 1 || idx[t + 1] !== i + 3 || idx[t + 3] !== i || idx[t + 4] !== i + 3 || idx[t + 5] !== i + 2) continue; t += 3;
      const o = i * 4, m = a[o], info = a[o + 3]; if (m < 30 || m > 32 || info >= 250 || a[o + 1] !== 0 || a[o + 5] !== 255) continue;
      const s0 = p[o + 3] / 4, s1 = p[o + 11] / 4, len = s1 - s0; if (!(len > 0.5)) continue; /* the distance along a street wraps at 8 km */
      const x0 = (p[o] + p[o + 4]) / 32, y0 = (p[o + 1] + p[o + 5]) / 32, z0 = (p[o + 2] + p[o + 6]) / 32, x1 = (p[o + 8] + p[o + 12]) / 32, y1 = (p[o + 9] + p[o + 13]) / 32, z1 = (p[o + 10] + p[o + 14]) / 32;
      const ax = p[o + 4] - p[o], az = p[o + 6] - p[o + 2], al = Math.hypot(ax, az) || 1, lanes = Math.max(1, Math.round(info % 16)), n = Math.ceil(len / 20);
      const sl0 = (p[o + 5] - p[o + 1]) / al, sl1 = (p[o + 13] - p[o + 9]) / (Math.hypot(p[o + 12] - p[o + 8], p[o + 14] - p[o + 10]) || 1); // rise per metre across, at each end
      for (let q = 0; q < n; q++) for (let ln = 0; ln < lanes; ln++) {
        const u = q / n, v = (q + 1) / n;
        A.push(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u, s0 + len * u); B.push(x0 + (x1 - x0) * v, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v, s0 + len * v); C.push(ax / al, az / al, a[o + 2] * 0.125, info); D.push(m, ln, sl0 + (sl1 - sl0) * u, sl0 + (sl1 - sl0) * v);
      }
    }
  }
  if (!D.length) return null;
  const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'pos2', 'col', 'glow'] as const) g.setAttribute(k, base[k]); g.setIndex(base.index);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 4));
  g.instanceCount = D.length / 4; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 760);
  const mesh = new THREE.Mesh(g, material); mesh.renderOrder = 10; mesh.matrixAutoUpdate = false; return mesh;
}
