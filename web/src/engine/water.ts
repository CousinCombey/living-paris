import * as THREE from 'three';
import { COMMON_FRAG, COMMON_VERT, makeWaves, U } from './env.ts';

const waves = { uWaves: { value: null as THREE.Texture | null } };

const FRAG = COMMON_FRAG + /* glsl */ `
varying vec3 vW; varying vec2 vL;
uniform float uMode,uMaskLo,uInland; uniform sampler2D uShore,uReflTex,uWaves; uniform vec4 uShoreBox; uniform vec2 uRes; uniform mat4 projectionMatrix;

// Three sheets of waves at unrelated sizes and headings, so the pattern never shows. xy: slope; z: how much slope the pixel is too big to see.
vec3 sheet(vec2 p,vec2 dir,float size,float speed,float amp){
  mat2 R=mat2(dir.x,-dir.y,dir.y,dir.x); vec4 w=texture(uWaves,R*p/size-vec2(uTime*speed/size,0.)); return vec3((w.xy*R)*amp,max(w.z-dot(w.xy,w.xy),0.)*amp*amp);
}
// The mirrored picture where the ray leaving a wave of this slope would land: a point d metres along it, seen from the camera's reflection.
vec4 mirror(vec2 sl,vec3 V,float d,float lod){
  vec3 N=normalize(vec3(-sl.x,1.,-sl.y)), R=reflect(-V,N); R.y=max(R.y,.02); vec4 q=projectionMatrix*viewMatrix*vec4(vW.x+R.x*d,uMirror-R.y*d,vW.z+R.z*d,1.);
  vec2 u=q.xy/q.w*.5+.5; u.y=1.-u.y; u=mix(u,clamp(u,.004,.996),step(.0,q.w)); return textureLod(uReflTex,u,lod);
}
void main(){
  if(uMode>1.5&&farMasked(vL,uMaskLo)) discard;
  vec3 V=normalize(cameraPosition-vW); float dist=distance(cameraPosition,vW), px=max(length(dFdx(vW)),length(dFdy(vW))); bool inl=uInland>.5;
  // wind slope after Cox and Munk; a river between walls gets less of it, and lies in slicks and ruffled patches
  float gust=noise(vW.xz*.0021+uWind*uTime*.0012)*.65+noise(vW.xz*.0093-uWind*uTime*.002)*.35, rough=sqrt(.003+.062*uWave)*(inl?mix(.34,1.05,smoothstep(.3,.66,gust)):1.15);
  vec2 w=normalize(uWind+1e-4), w2=normalize(w+vec2(w.y,-w.x)*.7), w3=normalize(w-vec2(w.y,-w.x)*1.1);
  vec3 sh3=sheet(vW.xz,w,61.,1.9,rough*.62)+sheet(vW.xz,w2,17.3,1.05,rough*.62)+sheet(vW.xz,w3,5.1,.55,rough*.5);
  vec2 sl=sh3.xy; vec3 N=normalize(vec3(-sl.x,1.,-sl.y)); float a2=sh3.z+.0007, sg=sqrt(sh3.z*.5), nv=max(dot(N,V),.03);
  float sd=inl?.12:texture(uShore,(vW.xz-uShoreBox.xy)/uShoreBox.zw).r;

  // body: a river carries silt, olive in the sun; the sea goes from green-grey shallows to a cold deep blue
  vec3 wc=mix(vec3(.100,.200,.205),vec3(.040,.118,.150),smoothstep(0.,.13,sd)); wc=mix(wc,vec3(.020,.066,.104),smoothstep(.2,1.,sd));
  if(inl) wc=mix(vec3(.128,.158,.118),vec3(.158,.176,.122),gust)*(1.+clamp(dot(sl,normalize(V.xz+1e-4))*1.6,-.35,.5));
  wc*=.92+.16*noise(vW.xz*.0006+uCloudOff*.3);
  float sh=shadowAt(vW,vec3(0.,1.,0.)); sh=mix(1.,sh,clamp(dot(uSunCol,vec3(.333))*.75-.1,0.,1.))*cloudShadow(vW); /* tower shadows leave the water as the sun does */
  vec3 c=wc*(uSunCol*(.22+.5*max(uSunDir.y,0.))*(.35+.65*sh)+uSkyCol*1.05);

  // how much is mirror and how much is water, averaged over the waves inside the pixel (Bruneton, Neyret and Holzschuch, 2010)
  float fr=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
  vec3 R=reflect(-V,N); R.y=max(abs(R.y),.03); vec3 env=sky(normalize(R+vec3(0.,sg*.8,0.)));
  env=mix(env,mix(uHorizon,uSkyCol*1.5,.35),.45*cloudAt(vW.xz*.4+R.xz/(R.y+.25)*2600.)*(1.-uCloud*.6)*(1.-uNight)); env*=.82+.18*sh;
  float rk=uReflOn*(1.-smoothstep(2.5,5.,abs(vW.y-uMirror))); vec3 tail=vec3(0.);
  if(rk>.01){
    // Waves inside the pixel smear the picture toward the viewer far more than sideways.
    vec2 f=normalize(V.xz+1e-4); float reach=clamp(dist*.11,14.,130.), lod=clamp(log2(1.+sg*26.),0.,3.5), an=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec4 acc=vec4(0.);
    for(int i=0;i<4;i++){ float t=(float(i)+an)/4.*2.-1.; acc+=mirror(sl*.55+f*t*sg*.9,V,reach,lod); }
    acc*=.25; env=mix(env,acc.rgb/max(acc.a,.02),acc.a*rk*step(.02,acc.a)); 
    // Lamps and windows are bright enough to carry on every wave that leans the right way: broken columns across the water.
    float thr=.25+2.2*dot(uSunCol,vec3(.333)), tw=0.;
    if(uLamps>.02){ for(int i=0;i<7;i++){ float t=(float(i)+an)/7., wt=exp(-t*2.2); vec4 s=mirror(sl*(.8+t)+f*(t*(.10+rough*1.5)),V,reach*(1.+t),1.); tail+=max(s.rgb-thr,0.)*wt; tw+=wt; } tail*=rk/tw*uLamps*2.6; }
  }
  c=mix(c,env,clamp(fr*(inl?1.25:1.1)+.02,0.,1.))+tail*(.12+fr);
  c+=vec3(.020,.027,.044)*uNight*(1.-rk*.6); /* a city's sky is never black: without its glow a basin away from the mirror reads as a hole in the ground */

  // sun: GGX over the slopes the pixel cannot show, so it sparkles up close and lies as a sheet of light far off; moon: the same, faint
  vec3 Hv=normalize(V+uSunDir); float nh=max(dot(N,Hv),0.), q=nh*nh*(a2-1.)+1., D=a2/(3.14159*q*q), day=smoothstep(-.02,.1,uSunDir.y)*(1.-uCloud*.8)*sh;
  c+=uSunCol*min(D*(.02+.98*pow(1.-max(dot(V,Hv),0.),5.))/(4.*max(nv,.12)),14.)*day;
  vec3 Hm=normalize(V+uMoonDir); float nm=max(dot(N,Hm),0.), b2=a2+.004, qm=nm*nm*(b2-1.)+1.; c+=vec3(.5,.6,.85)*uMoon*min(b2/(3.14159*qm*qm)*.004,.8);

  if(!inl){
    float foam=smoothstep(.035,0.,sd)*smoothstep(.42,.75,noise(vW.xz*.02+vec2(uTime*.01,sin(uTime*.4)*.02)))*smoothstep(14.,2.,px);
    float cap=smoothstep(.80-uWave*.16,.94-uWave*.1,noise(vW.xz*.016+uWind*uTime*.006)*.6+noise(vW.xz*.06-uWind*uTime*.02)*.4)*smoothstep(8.,1.,px)*uWave;
    c+=(vec3(.8)*foam*.22+vec3(.75)*cap)*(uSunCol*.19+uSkyCol*.6);
  }
  if(uXray>.01) c=mix(c,c*.3+vec3(.008,.016,.026),uXray);
  gl_FragColor=vec4(fog(c,vW,cameraPosition),1.);
}`;
const VERT = COMMON_VERT + 'attribute vec4 pos4; varying vec3 vW; varying vec2 vL; void main(){ vec4 w=modelMatrix*vec4(pos4.xyz,1.); vW=w.xyz; vL=pos4.xz*2047.9375; gl_Position=projectionMatrix*viewMatrix*w; }';
export const shore = { uShore: { value: null as THREE.Texture | null }, uShoreBox: { value: new THREE.Vector4(0, 0, 1, 1) } };
export function waterMaterial(kind: 'sea' | 'inland' | 'far') {
  waves.uWaves.value ??= makeWaves(); const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...shore, ...waves, uInland: { value: kind === 'sea' ? 0 : 1 }, uMode: { value: kind === 'far' ? 2 : 0 }, uMaskLo: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG });
  if (kind === 'sea') { m.polygonOffset = true; m.polygonOffsetFactor = 2.5; m.polygonOffsetUnits = 16; } else m.side = THREE.DoubleSide;
  return m;
}
