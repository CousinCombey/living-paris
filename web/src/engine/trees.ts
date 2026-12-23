import * as THREE from 'three';
import { COMMON_FRAG, COMMON_VERT, U } from './env.ts';

const V_BODY = /* glsl */ `
attribute vec4 inst; varying vec3 vW; varying vec3 vN; varying float vR; varying float vY; varying vec3 vLp; uniform float uKeep,uLeaf;
float hh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){
  vec4 I=inst*32767.; float r=hh(I.xyz*.01); float H=I.w*.1; vec3 p=position; float rad=min(H*(.30+.14*r),6.4); bool con=r>.86; if(!con) rad*=mix(.84,1.,uLeaf); vR=r; vY=position.y;
  if(con){ float t=clamp((p.y-.12)/.88,0.,1.); p.xz*=mix(1.25,.18,t)*.62; rad*=.85; H*=1.08; }
  else { float w=.82+.36*hh(position*3.1+I.xyz*.01); p.xz*=w; p.y*=.92+.16*hh(position+I.zxy*.013); }
  float a=r*40.; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; vec3 q=vec3(p.x*rad,p.y*H,p.z*rad); q.x+=sin(uTime*1.3+I.x*.02+I.z*.013)*.02*H*p.y*p.y; vLp=position;
  if(hh(I.zyx*.017)>uKeep) q*=0.;
  vec4 w=modelMatrix*vec4(I.xyz*.0625+q,1.); vW=w.xyz; vN=normalize(vec3(p.x/max(rad*.4,.1),(position.y-.55)*1.6,p.z/max(rad*.4,.1)));
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = COMMON_FRAG + /* glsl */ `
uniform float uA2C; varying vec3 vW; varying vec3 vN; varying float vR; varying float vY; varying vec3 vLp;
void main(){
  ${'' /* lights strung through the branches, switched on outward from one point */}
  float xd=distance(vW.xz,uXmas.xy), xm=uXmas.z>0.?smoothstep(uXmas.z,uXmas.z-60.,xd+vR*90.)*uLamps:0.;
  bool con=vR>.86; float r2=fract(vR*13.7), r3=fract(vR*31.3); vec3 N=normalize(vN); float bare=con?0.:1.-uLeaf;
  float alpha=1.;
  if(bare>.02){
    ${'' /* winter: limbs and twigs up close, a faint haze of branches from afar */}
    float px=length(dFdx(vW)), ang=atan(vLp.x,vLp.z), crown=smoothstep(.14,.36,vLp.y);
    float l1=abs(fract(ang*3.5+vR*9.)-.5), reach=.62+.6*h11(floor(ang*3.5+vR*9.)+vR*31.);
    float limb=smoothstep(.17,.06,l1)*step(vLp.y,reach), l2=abs(fract(ang*9.3+vR*3.+vLp.y*1.7)-.5), twig=smoothstep(.22,.08,l2)*.55*smoothstep(.3,.62,vLp.y);
    float a=mix(max(limb,twig)*.9+.05,.2,smoothstep(.05,.28,px)); alpha=mix(1.,max(a,xm*.40*smoothstep(.05,.28,px)),bare*crown);
    if(alpha<.1||(uA2C<.5&&alpha<fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))) discard;
  }
  vec3 g=mix(vec3(.115,.170,.070),vec3(.185,.225,.095),r2); if(con) g=mix(vec3(.060,.112,.072),vec3(.092,.140,.084),r2);
  vec3 fall=r3<.28?vec3(.62,.20,.07):r3<.55?vec3(.70,.40,.08):r3<.78?vec3(.66,.52,.12):vec3(.42,.30,.12); vec3 spr=mix(vec3(.42,.50,.20),vec3(.82,.55,.60),step(.9,r3));
  if(!con){ g=mix(g,fall,uAutumn*smoothstep(0.,.35,uAutumn+.35-r2*.5)); g=mix(g,spr,uSpring*.6); g=mix(g,mix(vec3(.20,.17,.15),vec3(.27,.23,.20),r2),bare); }
  float ao=mix(.42,1.,smoothstep(.05,.85,vY)); vec3 alb=mix(g,vec3(.86,.89,.93),uSnow*smoothstep(.1,.8,N.y)*(con?.75:.5)); alb*=.74+.5*(noise(vW.xz*.31+vW.y*.23+vR*9.)*.6+noise(vW.zx*.93-vW.y*.71)*.4); /* clumps of leaves, lit and in shade */
  vec3 c=lit(alb,N,vW,ao); float back=pow(max(dot(normalize(vW-cameraPosition),uSunDir),0.),3.); c+=g*uSunCol*back*.35*(1.-bare);
  c+=vec3(1.,.72,.42)*alb*uLamps*.10*(1.-vY);
  if(xm>.01){ float px=length(dFdx(vW)), an=atan(vLp.x,vLp.z); vec2 g=vec2(an*mix(7.,3.5,smoothstep(.08,.3,px)),vLp.y*mix(17.,8.,smoothstep(.08,.3,px))+an*2.), id=floor(g); float on=h21(id+floor(vR*97.)), tw=.55+.45*sin(uTime*(1.5+3.*on)+on*60.);
    float bulb=smoothstep(.34,.05,length(fract(g)-.5-(on-.5)*.4))*tw*5.2, haze=.30+.16*sin(uTime*1.7+vR*50.); vec3 lc=con?(on<.4?vec3(1.,.16,.08):on<.7?vec3(.30,1.,.35):vec3(1.,.74,.36)):vec3(1.,.62,.26);
    alpha=max(alpha,min(1.,bulb*xm)); c*=1.-.45*xm; c+=lc*xm*mix(bulb+.035,haze*smoothstep(.05,.5,vY),smoothstep(.7,1.6,px))*(1.+2.2*smoothstep(130.,0.,uXmas.z-xd)); }
  if(uXray>.01) c=mix(c,c*.25,uXray);
  gl_FragColor=vec4(fog(c,vW,cameraPosition),alpha);
}`;
export const treeUniforms = { uKeep: { value: 1 }, uA2C: { value: 1 } };
export const treeMaterial = new THREE.ShaderMaterial({ uniforms: { ...U, ...treeUniforms }, vertexShader: COMMON_VERT + V_BODY, fragmentShader: FRAG, alphaToCoverage: true });
export const treeDepth = new THREE.ShaderMaterial({
  uniforms: { ...U, ...treeUniforms }, vertexShader: COMMON_VERT + V_BODY,
  fragmentShader: 'precision highp float; uniform float uLeaf; varying vec3 vLp; varying float vR; void main(){ if(vR<=.86&&vLp.y>.2&&fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<(1.-uLeaf)*.72) discard; }', colorWrite: false,
});
export function treeGeometry(detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(detail ? 0.62 : 0.68, detail), p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * 1.55, 0.58 + y * 0.68, p.getZ(i) * 1.55); }
  const t = new THREE.CylinderGeometry(0.07, 0.11, 0.34, 5, 1, true).toNonIndexed(); t.translate(0, 0.1, 0);
  if (!detail) return new THREE.BufferGeometry().setAttribute('position', p);
  const a = p.array as Float32Array, b = t.getAttribute('position').array as Float32Array, out = new Float32Array(a.length + b.length); out.set(a); out.set(b, a.length);
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(out, 3)); return r;
}

/** A coconut palm. Points of the trunk are metres across and 0 to 1 up; points of a leaf are metres from the crown, with 100 added to y to tell them apart. */
export function palmGeometry(fine: boolean): THREE.BufferGeometry {
  const o: number[] = [], S = fine ? 5 : 3, up = fine ? 5 : 2, leaves = fine ? 13 : 7, seg = fine ? 5 : 2, quad = (a: number[], b: number[], c: number[], d: number[]) => o.push(...a, ...b, ...c, ...a, ...c, ...d);
  const ring = (i: number, k: number) => { const y = i / up, r = 0.2 - 0.08 * y + (i ? 0 : 0.08), a = (k / S) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < up; i++) for (let k = 0; k < S; k++) quad(ring(i, k), ring(i, k + 1), ring(i + 1, k + 1), ring(i + 1, k));
  for (let n = 0; n < leaves; n++) {
    const a = n * 2.39996, lift = 1.15 - 1.5 * (n / leaves), L = 3.6 + 0.5 * Math.sin(n * 5.1), ca = Math.cos(a), sa = Math.sin(a);
    const rib = (t: number, side: number) => { const r = L * (t - 0.22 * t * t * (1 - lift * 0.4)), w = side * 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)), y = L * (lift * t - 0.95 * t * t) * 0.62 - Math.abs(w) * 0.55; return [ca * r - sa * w, 100 + y, sa * r + ca * w]; };
    for (let i = 0; i < seg; i++) { const t = i / seg, u = (i + 1) / seg; quad(rib(t, 0), rib(u, 0), rib(u, 1), rib(t, 1)); quad(rib(t, 0), rib(t, -1), rib(u, -1), rib(u, 0)); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(o, 3));
}
const PALM = COMMON_VERT + /* glsl */ `attribute vec4 inst; varying vec3 vW; varying float vR; varying float vLeaf;
void main(){
  vec4 I=inst*32767.; float r=fract(sin(dot(I.xz,vec2(.129898,.78233)))*43758.5453), H=-I.w*.1, a=r*40.; vec3 p=position; vLeaf=step(50.,p.y); vR=r; p.y-=100.*vLeaf;
  float y=vLeaf>.5?1.:p.y; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); p.xz=R*p.xz; vec2 lean=R*vec2(.04+.13*fract(r*7.),0.)*H*y*y;
  vec3 q=vec3(p.xz.x,p.y*mix(H,1.,vLeaf)+H*vLeaf,p.xz.y); q.xz+=lean; float far=length(p.xz)*vLeaf; q+=vec3(sin(uTime*1.4+I.x*.02+far),.6*sin(uTime*2.1+a+far*2.),cos(uTime*1.1+I.z*.02))*.045*far; q.x+=sin(uTime*.9+r*9.)*.012*H*y*y;
  vec4 w=modelMatrix*vec4(I.xyz*.0625+q,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const palmMaterial = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: PALM, side: THREE.DoubleSide, fragmentShader: COMMON_FRAG + /* glsl */ `varying vec3 vW; varying float vR; varying float vLeaf;
void main(){
  vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,cameraPosition-vW)<0.) N=-N; if(vLeaf>.5) N=normalize(N+vec3(0.,.7,0.));
  vec3 alb=vLeaf>.5?mix(vec3(.13,.20,.06),vec3(.22,.27,.09),fract(vR*13.7)):vec3(.36,.31,.25)*(.85+.2*step(.5,fract(vW.y*2.2)));
  vec3 c=lit(alb,N,vW,vLeaf>.5?.95:.8); c+=alb*uSunCol*pow(max(dot(normalize(vW-cameraPosition),uSunDir),0.),3.)*.5*vLeaf; c+=vec3(1.,.72,.42)*alb*uLamps*.05;
  if(uXray>.01) c=mix(c,c*.25,uXray); gl_FragColor=vec4(fog(c,vW,cameraPosition),1.); }` });
export const palmDepth = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: PALM, side: THREE.DoubleSide, fragmentShader: 'void main(){}', colorWrite: false });

export const lampMaterial = new THREE.ShaderMaterial({
  uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: COMMON_VERT + `uniform float uPx; varying float vA; void main(){ vec4 w=modelMatrix*vec4(position.xyz,1.); w.y+=7.5; vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv; float s=2.4/(uPx*-mv.z); gl_PointSize=clamp(s,1.6,22.); vA=min(1.,s/1.6); }`,
  fragmentShader: `precision highp float; uniform float uLamps; varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=dot(p,p); if(d>1.) discard; gl_FragColor=vec4(vec3(1.,.70,.40)*(exp(-d*5.)*1.2+exp(-d*28.)*3.2)*uLamps*vA,1.); }`,
});
