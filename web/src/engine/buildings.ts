import * as THREE from 'three';
import { COMMON_FRAG, COMMON_VERT, U } from './env.ts';

const VERT = COMMON_VERT + /* glsl */ `
attribute vec4 pos4; attribute vec4 attr; attribute vec4 yr4; uniform float uYear; varying vec3 vW; varying vec3 vP; varying vec3 vV; varying float vH; varying vec4 vA; varying vec2 vL;
// yr4 holds the year a building was built, low byte then high; a tile without it reads as zero, which always shows
void main(){ vec4 w=modelMatrix*vec4(pos4.xyz,1.); vW=w.xyz; vP=pos4.xyz*2047.9375; vL=vP.xz; vH=pos4.w*4095.875; vA=floor(attr*255.+.5); vV=(viewMatrix*w).xyz; gl_Position=projectionMatrix*viewMatrix*w;
  if(floor(yr4.x*255.+.5)+floor(yr4.y*255.+.5)*256.>uYear) gl_Position=vec4(2.,2.,2.,1.); }`;

// styles: 0 wood 1 brick 2 brownstone 3 stone 4 concrete 5 glass 6 industrial 7 civic 8 structure 9 modern 10 monument 11 palace
const FRAG = COMMON_FRAG + /* glsl */ `
varying vec3 vW; varying vec3 vP; varying vec3 vV; varying float vH; varying vec4 vA; varying vec2 vL; uniform float uMode,uMaskLo;
vec3 pick(vec3 a,vec3 b,vec3 c,vec3 d,float r){return r<.25?a:r<.5?b:r<.75?c:d;}
void main(){
  REFLCLIP
  if(uMode>1.5&&farMasked(vL,uMaskLo)) discard;
  ${'' /* the face normal, from positions measured from the eye: they are small numbers close to, where the windows it lines up are looked at hardest */}
  vec3 N=normalize(cross(dFdx(vV),dFdy(vV))*mat3(viewMatrix)); vec3 V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  int st=int(vA.x+.5); float r=floor(vA.y+.5)/255., H=floor(vA.z+.5); int tint=int(vA.w+.5); float r2=fract(r*7.31+.13), r3=fract(r*17.7+.41); float px=max(length(dFdx(vP)),length(dFdy(vP)));
  vec3 wall,roof; float fh=3.3, ww=2.6, wf=.46, wfh=.5; float glass=0.;
  if(st==0){ wall=pick(vec3(.72,.69,.60),vec3(.62,.64,.60),vec3(.76,.72,.65),vec3(.50,.55,.57),r); wall=mix(wall,pick(vec3(.62,.47,.36),vec3(.66,.60,.42),vec3(.44,.50,.43),vec3(.80,.79,.75),r2),step(.55,r3)); roof=pick(vec3(.30,.28,.27),vec3(.37,.33,.30),vec3(.34,.35,.36),vec3(.42,.34,.29),r2); fh=2.9; ww=2.9; wf=.3; wfh=.42; }
  else if(st==1){ wall=pick(vec3(.43,.235,.18),vec3(.50,.295,.225),vec3(.39,.225,.18),vec3(.54,.37,.29),r); roof=pick(vec3(.34,.32,.31),vec3(.46,.44,.42),vec3(.28,.27,.27),vec3(.52,.50,.47),r2); fh=3.2; ww=2.3; wf=.38; wfh=.52; }
  else if(st==2){ wall=pick(vec3(.40,.25,.20),vec3(.46,.30,.23),vec3(.52,.36,.28),vec3(.42,.22,.17),r); roof=pick(vec3(.30,.29,.29),vec3(.36,.36,.38),vec3(.41,.38,.35),vec3(.27,.26,.27),r2); fh=3.4; ww=2.2; wf=.42; wfh=.56; }
  else if(st==3){ wall=pick(vec3(.72,.67,.58),vec3(.66,.61,.53),vec3(.76,.72,.65),vec3(.60,.56,.50),r); roof=vec3(.48,.47,.45); fh=3.6; ww=2.4; wf=.42; wfh=.55; }
  else if(st==4){ wall=pick(vec3(.60,.58,.54),vec3(.66,.63,.57),vec3(.54,.53,.51),vec3(.58,.52,.46),r); roof=vec3(.50,.49,.47); fh=3.5; ww=2.2; wf=.62; wfh=.5; }
  else if(st==5){ wall=pick(vec3(.22,.30,.36),vec3(.28,.36,.40),vec3(.18,.24,.30),vec3(.34,.38,.40),r); roof=vec3(.42,.43,.44); fh=3.9; ww=1.6; wf=.88; wfh=.84; glass=1.; }
  else if(st==6){ wall=pick(vec3(.60,.59,.56),vec3(.52,.42,.35),vec3(.66,.64,.60),vec3(.48,.50,.52),r); roof=pick(vec3(.60,.60,.59),vec3(.70,.70,.69),vec3(.50,.50,.50),vec3(.44,.43,.42),r2); fh=4.6; ww=5.5; wf=.4; wfh=.28; }
  else if(st==7){ wall=pick(vec3(.70,.66,.58),vec3(.55,.31,.24),vec3(.64,.62,.58),vec3(.73,.70,.64),r); roof=pick(vec3(.40,.39,.38),vec3(.38,.46,.42),vec3(.45,.43,.41),vec3(.32,.33,.35),r2); fh=3.9; ww=3.; wf=.4; wfh=.56; }
  else if(st==8){ wall=vec3(.62,.60,.57); roof=vec3(.60,.585,.56); wf=0.; }
  else if(st==10){ wall=pick(vec3(.74,.69,.59),vec3(.70,.65,.56),vec3(.77,.73,.64),vec3(.68,.63,.55),r); roof=vec3(.42,.43,.45); fh=clamp(H*.36,5.5,13.); ww=5.6; wf=.3; wfh=.66; }
  else if(st==11){ wall=pick(vec3(.76,.71,.61),vec3(.73,.68,.58),vec3(.78,.74,.65),vec3(.70,.66,.58),r); roof=vec3(.42,.43,.45); fh=5.2; ww=3.7; wf=.34; wfh=.6; }
  else { wall=pick(vec3(.56,.55,.53),vec3(.64,.60,.55),vec3(.40,.38,.37),vec3(.58,.40,.31),r); roof=vec3(.52,.51,.49); fh=3.4; ww=2.1; wf=.6; wfh=.62; glass=.35; }
  if(tint==2){ wall=vec3(.13,.21,.30); fh=3.8; ww=1.5; wf=.97; wfh=.9; glass=1.; }
  if(tint==9){ wall=vec3(.84,.84,.82); roof=vec3(.80,.80,.78); }
  ${'' /* roofs a city's records name: 4 zinc, 7 clay tile, 8 slate. 32 and up is a mapped colour, a 6 by 6 by 6 cube (tools/bake/roofs.py) */}
  if(tint==4) roof=mix(vec3(.43,.47,.52),vec3(.55,.58,.61),r2); else if(tint==7) roof=mix(vec3(.50,.27,.18),vec3(.60,.38,.27),r2); else if(tint==8) roof=mix(vec3(.20,.22,.26),vec3(.29,.31,.35),r2);
  ${'' /* 10: open ironwork, painted brown by day and floodlit gold from dusk until a quarter to midnight, with five minutes of sparkle on the hour */}
  if(tint==10) wall=roof=vec3(.27,.185,.12);
  if(tint==12){ wall=vec3(.64,.59,.51); roof=vec3(.47,.26,.18); wf=0.; }
  ${'' /* 13: weathered copper all over, for domes and spires; 14: the same on the roof only; 15: a steep roof in zigzags of glazed tile; 16: ochre render */}
  if(tint==13||tint==14){ roof=mix(vec3(.24,.37,.31),vec3(.33,.45,.38),r2); if(tint==13){ wall=roof; wf=0.; } } if(tint==15) roof=vec3(.33,.34,.31); if(tint==16) wall=vec3(.80,.62,.31);
  if(tint>=32){ int c=tint-32; vec3 m=vec3(float(c/36),float((c/6)-(c/36)*6),float(c-(c/6)*6))/5.; wall=roof=m*m; }
  wall=mix(vec3(dot(wall,vec3(.333))),wall,.92); wall*=.92+.18*r3;
  float hr=uHour, home=smoothstep(16.,19.5,hr)*(1.-smoothstep(21.8,25.,hr))+(1.-smoothstep(0.,1.2,hr))*.28+smoothstep(5.2,7.,hr)*(1.-smoothstep(7.5,9.5,hr))*.6, off=smoothstep(6.,8.5,hr)*(1.-smoothstep(17.5,21.5,hr))+.11;
  float up=N.y, spec=0.; vec3 alb; vec3 emit=vec3(0.); float ao=1.;
  if(up>.32){ alb=roof*(.9+.2*r3); float pitched=1.-smoothstep(.93,.985,up); alb*=.94+.1*noise(vP.xz*.07+r);
    if(pitched>.5){ vec2 hz=normalize(vec2(-N.z,N.x)+1e-5); float ru=dot(vP.xz,hz);
      ${'' /* zinc is laid in strips with standing seams; slate and tile in courses */}
      if(tint==15){ float z=fract((abs(fract(ru/7.)-.5)*9.+vP.y)/8.), k=smoothstep(2.2,.6,px); alb=mix(alb,z<.28?vec3(.62,.50,.20):z<.5?vec3(.16,.27,.18):z<.78?vec3(.66,.64,.56):vec3(.11,.12,.12),k); }
      if(tint==4) alb*=1.-.17*step(fract(ru/.62),.17)*smoothstep(.45,.14,px); else if(px<.5) alb*=.93+.09*step(.5,fract(vP.y*3.2));
      ${'' /* dormer windows in the steep slope of a mansard, lit like the flats below */}
      if(up<.62&&(tint==4||tint==8)&&(st==3||st==11)&&H>13.){ float fu=ru/2.4, fx=fract(fu)-.5, hv=H-vH, k=smoothstep(.7,.25,px);
        float pane=step(abs(fx),.17)*step(1.05,hv)*step(hv,2.55), surround=step(abs(fx),.25)*step(.8,hv)*step(hv,2.8), cheek=step(abs(fx),.25)*step(2.8,hv)*step(hv,3.05);
        alb=mix(alb,wall*1.06,surround*k); alb=mix(alb,vec3(.13,.15,.17),pane*k); alb*=1.-.35*cheek*k;
        emit+=mix(vec3(1.,.58,.26),vec3(1.,.77,.50),h21(vec2(floor(fu),r*13.)))*pane*step(h21(vec2(floor(fu),r*57.+floor(atan(N.x,-N.z)*3.))),home*.4+.02)*uLamps*mix(.45,1.,k); }
    }
    if(pitched<.5&&st!=0&&st<8&&tint!=4&&tint!=7&&tint!=8){ float g=h21(floor(vP.xz/5.)+r*91.); alb=mix(alb,alb*.72,step(.94,g)*smoothstep(3.,.8,px)); } ao=1.;
  } else {
    ${'' /* the facade tangent comes from a quantized bearing, so windows hold still however noisy the derivative normal is */}
    float th=floor(atan(N.x,-N.z)*162.97466+.5)/162.97466; vec2 tq=vec2(cos(th),sin(th)); float u=dot(vP.xz,tq); float v=vH; alb=wall;
    float win=0., lum=0., id=0.; float top=step(v,H-.5);
    if(wf>.01&&v>0.){
      float fu=u/ww, fv=v/fh; vec2 ce=floor(vec2(fu,fv)); vec2 fr=fract(vec2(fu,fv))-.5; float ax=px/ww, ay=px/fh; float lod=smoothstep(.95,.34,max(ax,ay*.8)), lodF=smoothstep(1.25,.5,ay);
      float wx=smoothstep(wf*.5+ax*.5,wf*.5-ax*.5,abs(fr.x)), wy=smoothstep(wfh*.5+ay*.5,wfh*.5-ay*.5,abs(fr.y-.04)); if(st==10){ float ry=(fr.y-.04)*fh-(wfh*fh*.5-wf*ww*.5); if(ry>0.) wx=smoothstep(wf*.5+ax*.5,wf*.5-ax*.5,length(vec2(fr.x,ry/ww))); } if(st==5&&r2<.4) wx=1.; if(st==4&&r2>.6) wx=1.;
      ${'' /* too far to resolve windows, a facade still shows its floors as bands of glazing */}
      win=mix(mix(wf*wfh*.92,wy*wf*.96,lodF),wx*wy,lod)*top; id=h21(ce+vec2(r*311.,floor(th*20.)));
      vec3 gl=mix(vec3(.13,.15,.17),vec3(.26,.31,.35),r3); if(st==5) gl=mix(gl,pick(vec3(.07,.17,.25),vec3(.10,.22,.24),vec3(.16,.15,.12),vec3(.09,.13,.20),r),.75); alb=mix(alb,mix(gl,wall*.55,glass*.35),win*(.86));
      if(st!=5&&tint!=2&&lod>.5){ float rx=fr.x/wf, ry=(fr.y-.04)/wfh, sd=dot(uSunDir.xz,tq), sx=sd<0.?-1.:1., day=step(0.,dot(N,uSunDir))*clamp(dot(uSunCol,vec3(.2)),0.,1.);
        float rec=max(.75*(1.-smoothstep(0.,.26,.5-ry)),day*(1.-smoothstep(0.,.08+.5*abs(sd),.5-rx*sx))); alb*=1.-.55*rec*win*smoothstep(.34,.12,px);
        float bar=max(smoothstep(.06,.025,abs(rx)),smoothstep(.05,.02,abs(ry-.18)))*smoothstep(.15,.06,px); alb=mix(alb,wall*1.1,bar*win*(st==3||st>=10?.8:.45)); }
      if(st!=5&&px<.45&&lod>.5) alb*=1.-.18*smoothstep(wf*.5+.06,wf*.5,abs(fr.x))*smoothstep(wfh*.5+.02,wfh*.5+.10,-(fr.y-.04)+.02)*(1.-win);
      ${'' /* who is awake: homes peak in the evening, offices in the day with a sparse late floor */}
      
      bool office=H>42.||st==5||st==4||st==7||st==6; float occ=office?off*.56+.06:home*.42+.03; if(st==6) occ*=.35; if(st>=10) occ*=.1; if(st==3) occ*=.8;
      occ*=mix(.12,1.15,smoothstep(.12,.55,fract(r*29.3))); ${'' /* some buildings are simply dark tonight */}
      float fl=h21(vec2(ce.y,r*97.)); float oc=office?occ*(.25+1.15*step(.45,fl)*fl)*(.45+.75*r3):occ*(.5+r3); float on=step(id,oc); float flick=h21(ce+r*13.);
      vec3 lc=office?mix(vec3(1.,.83,.60),vec3(.80,.89,1.),step(.62,h21(vec2(ce.y*.37,r*71.)))*.85):mix(vec3(1.,.58,.26),vec3(1.,.77,.50),flick); if(flick>.965&&!office) lc=vec3(.45,.6,1.);
      float blk=h21(floor(vec2(u/11.,v/(fh*3.)))+r*53.); float Lf=office?step(h21(vec2(ce.y,r*191.)),oc*1.15)*(.3+.6*blk):oc*(.3+1.2*blk*blk);
      float L=mix(mix(oc*(.25+1.3*blk*blk),Lf,lodF),on*(.35+1.1*flick*flick),lod); lum=win*L*uLamps*(tint==2?.4:1.); emit+=lc*lum*(office?.95:1.05);
      float floorLine=smoothstep(.06,.0,abs(fract(fv)-.02))*lod; if(st==4||st==3||st==9) alb*=1.-.1*floorLine; if(st==11) alb*=1.-.2*floorLine;
      ${'' /* ground-floor glow for shops */}
      if((st==1||st==3||st==9||st==5)&&v<4.&&r3>.45) emit+=vec3(1.,.78,.5)*uLamps*.3*smoothstep(.2,1.,v)*(h21(vec2(floor(u/7.),r*31.))>.45?1.:.1)*(1.-smoothstep(1.5,6.,px)*.6);
      spec=win*(.35+glass*.5);
    }
    if((st==3||st==11)&&H>14.&&tint!=9&&r3>.2&&v>0.){ float k=smoothstep(.55,.2,px), y2=v-fh*2., y5=v-fh*(floor(H/fh)-1.);
      float rail=max(step(0.,y2)*step(y2,.95),step(0.,y5)*step(y5,.95)), slab=max(step(-.26,y2)*step(y2,0.),step(-.26,y5)*step(y5,0.)), under=max(step(-.8,y2)*step(y2,-.26),step(-.8,y5)*step(y5,-.26));
      alb=mix(alb,vec3(.06,.065,.07),rail*mix(.5,step(.4,fract(u/.15)),smoothstep(.09,.035,px))*.62*k); alb=mix(alb,wall*1.16,slab*k); alb*=1.-.22*under*k; }
    if((st==3||st>=10)&&v>0.&&v<fh&&px<.3) alb*=1.-.07*step(.86,fract(v/.48));
    if(st==0&&px<.25) alb*=.95+.07*step(.5,fract(v*4.));
    if(st==2&&v<1.4) alb*=.85; if(v>H-.7&&st!=0&&st!=8&&H>6.) alb*=1.1;
    ao=mix(.52,1.,smoothstep(-1.,9.,v)); if(glass>.5) ao=mix(ao,1.,.3);
  }
  ${'' /* floodlights at the foot of the great monuments, put out at a quarter to midnight */}
  if(st>=10&&up<=.32) emit+=alb*vec3(1.,.70,.40)*uLamps*(uHour>23.75||uHour<5.?.08:1.)*(.09+.36*exp(-max(vH,0.)/13.))*(.8+.4*noise(vP.xz*.021+vP.y*.013));
  if(tint==1&&H>40.&&up>.12&&up<.93&&vH>H*.72){ alb=vec3(.93,.66,.17); spec=.6; emit+=vec3(1.,.72,.28)*uLamps*.3; } ${'' /* only the curved dome is gilded */}
  if(tint==3&&vH>H*.6){ alb=vec3(.88,.87,.83); emit*=0.; spec=0.; }
  if(tint==5&&up<=.32) alb=mix(alb,vec3(.09,.23,.16),.85);
  if(tint==10){ float on=uLamps*(uHour>23.75||uHour<5.?0.:1.); spec=0.; emit=vec3(1.,.56,.18)*on*(.55+.35*noise(vP.xy*.13+vP.z*.13)); vec3 q=floor(vP/2.2);
    if(fract(uHour)<.0834) emit+=vec3(1.,.95,.85)*on*4.*step(.965,h21(q.xz*7.3+q.y*3.1+floor(uTime*7.))); }
  if(tint==6){ alb=vec3(.92,.92,.94); emit=mix(vec3(1.,.96,.92),vec3(1.,.12,.08),smoothstep(.22,.3,abs(vH/max(H,1.)-.55)))*uLamps*1.4; }
  if(st==8){ ao=.95; if(up>.93&&tint<10){ alb=mix(alb,vec3(.235,.235,.24),.72); emit+=vec3(1.,.72,.42)*uLamps*.12*(.6+.8*noise(vP.xz*.02)); } else if(tint!=10) emit+=vec3(1.,.8,.55)*uLamps*(tint==9?.09:.03); }
  if(uPlain>0.){ vec3 pc=up>.32?vec3(.80,.78,.73):vec3(.72,.70,.65); alb=mix(alb,pc,uPlain); spec*=1.-uPlain; }
  float sn=uSnow*smoothstep(.45,.8,up)*(st==8?.3:.94); alb=mix(alb,vec3(.88,.90,.94),sn); alb*=1.-.2*uWet*(1.-sn);
  vec3 c=lit(alb,N,vW,ao);
  if(spec>.01){ vec3 R=reflect(-V,N); float cw=step(.5,glass)*step(up,.32), ry=mix(R.y,abs(R.y)*.7+.06,cw); /* a curtain wall is coated to mirror a third of the light head on, and from above it still reads as sky, not as the pavement it would show */
    float fr=.06+.27*cw+(.82-.27*cw)*pow(1.-max(dot(N,V),0.),4.); vec3 s=sky(vec3(R.x,max(ry,.02),R.z)); float skyK=mix(.55,1.,smoothstep(-.1,.4,ry)); s=mix(uGndCol*1.2,s,skyK);
    c=mix(c,s*(.75+.25*r3),spec*fr*(st==5?.95:.6)); c+=uSunCol*pow(max(dot(R,uSunDir),0.),90.)*spec*.55*(1.-uCloud); }
  c+=emit*1.15;
  ${'' /* aviation beacons on the tallest roofs */}
  if(H>120.&&vH>H-3.5&&up<.5) c+=vec3(1.,.05,.02)*uLamps*.22*(.35+.65*smoothstep(-.2,.8,sin(uTime*1.6+r*20.)));
  if(uXray>.01){ c=mix(c,c*.28+vec3(.012,.018,.026),uXray); }
  gl_FragColor=vec4(fog(c,vW,cameraPosition),1.);
}`;
export function buildingMaterial(far: boolean) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uMode: { value: far ? 2 : 0 }, uMaskLo: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
}

/** Depth-only material used by the shadow pass for static meshes. */
export const depthMaterial = new THREE.ShaderMaterial({
  uniforms: { uYear: U.uYear }, vertexShader: 'attribute vec4 pos4; attribute vec4 yr4; uniform float uYear; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(pos4.xyz,1.); if(floor(yr4.x*255.+.5)+floor(yr4.y*255.+.5)*256.>uYear) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){}', side: THREE.DoubleSide, colorWrite: false,
  polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 2,
});
