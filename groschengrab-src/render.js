/* =====================================================================
   GROSCHENGRAB · render.js
   Alles Sichtbare: Material, Licht im Tagesverlauf, Instanzen,
   Kamera, Tilt-Shift und Leuchten. Liest nur aus dem Model.
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G, T = G.T, X = G.MODELS, C = G.C, PI = Math.PI, T2 = PI * 2;
const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, floor = Math.floor, hypot = Math.hypot;
const V3 = THREE.Vector3, M4 = THREE.Matrix4, Col = THREE.Color;
const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const angLerp = (a, b, t) => { let d = (b - a) % T2; if (d > PI) d -= T2; if (d < -PI) d += T2; return a + d * t; };

const U = { uTime: { value: 0 }, uNight: { value: 0 }, uDunst: { value: new THREE.Color('#cfe6e4') }, uWolk: { value: .2 } };
/* Dunst am Rand der Welt und ziehende Wolkenschatten, für alles unter freiem Himmel */
const F_LUFT = `uniform vec3 uDunst; uniform float uWolk;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
float dunst(vec2 p){ return smoothstep(14.,44.,length(max(abs(p-vec2(26.,23.))-vec2(30.,28.),0.))); }
float wolke(vec2 p){ vec2 q=p*.034+vec2(uTime*.011,uTime*.004); return 1.-uWolk*smoothstep(.48,.7,vn(q)*.65+vn(q*2.3+7.)*.35); }`;

/* ---------- Spielzeug-Material ------------------------------------------ */
const V_DECL = `
attribute vec3 aFx; varying vec3 vFx; varying vec4 vDat; varying vec3 vW;
#ifdef USE_INSTANCING
attribute vec3 iTint; attribute vec4 iData;
#endif
`;
const V_MAIN = `
vFx = aFx;
#ifdef USE_INSTANCING
  vDat = iData; vW = (instanceMatrix * vec4(transformed,1.)).xyz;
  #ifdef USE_COLOR
    vColor.rgb *= mix(vec3(1.), iTint, aFx.z);
  #endif
#else
  vDat = vec4(0.,1.,0.,0.); vW = transformed;
#endif
#ifdef USE_MAP
  if(aFx.y>6.5) vMapUv.x += vDat.z*0.0996094;
#endif
`;
const F_DECL = `uniform float uTime, uNight; ${F_LUFT} varying vec3 vFx; varying vec4 vDat; varying vec3 vW; float gMask = 0.;`;
const F_GLOW = `
{ float fx=vFx.y, g=vFx.x*vDat.y, k=1.; vec3 e=diffuseColor.rgb;
  if(g>.001){
    float lo=.34, hi=1.35;
    if(fx>6.5||(fx>1.5&&fx<2.5)){ k=.9+.1*sin(uTime*9.+vDat.x*40.+vW.y*60.); lo=.62; hi=1.05; }
    else if(fx>2.5&&fx<3.5){ float q=fract(uTime*.85+vDat.x-(vW.x+vW.z)*.42-vW.y*.55); k=.45+.85*smoothstep(.45,.55,q)*(1.-smoothstep(.92,1.,q)); }
    else if(fx>3.5&&fx<4.5){ float r=fract(sin(dot(floor(vW.xz*1.7+vW.y*2.3),vec2(12.9,78.2)))*437.5); e=mix(vec3(1.,.72,.34),vec3(1.,.86,.6),r); k=step(.3,r)*(.7+.5*r); lo=0.; hi=.95; }
    else if(fx>4.5&&fx<5.5) k=.72+.28*sin(uTime*3.4+vDat.x*30.+vW.y*2.);
    else if(fx>5.5) { lo=1.2; hi=1.6; }
    float a=g*k*mix(lo,hi,uNight); totalEmissiveRadiance+=e*a; diffuseColor.rgb*=1.-.55*min(1.,a);
    gMask=min(1.,g*k*mix(.10,.62,uNight)*(fx>3.5&&fx<4.5?uNight*.7:1.));
  }
  totalEmissiveRadiance+=vec3(1.,.86,.5)*vDat.w*.22;
}`;
function patchToy(m, key) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V_DECL).replace('#include <project_vertex>', V_MAIN + '\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F_DECL).replace('#include <emissivemap_fragment>', F_GLOW).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { float dn=dunst(vW.xz); gl_FragColor.rgb=mix(gl_FragColor.rgb*wolke(vW.xz),uDunst,dn); gl_FragColor.a = gMask*(1.-dn); }');
  };
  m.customProgramCacheKey = () => 'toy' + key; return m;
}
const keepA = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const addA = { ...keepA, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor };

/* ---------- Lage eines beweglichen Teils -------------------------------- */
class Loc {
  constructor() { this.reset(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._q = new THREE.Quaternion(); this._p = new V3(); this._s = new V3(); this._a = new V3(); this._b = new V3(); this._c = new V3(); }
  reset() { this.x = this.y = this.z = this.rx = this.ry = this.rz = 0; this.sx = this.sy = this.sz = 1; this.hid = false; this.pose = null; this.fr = null; this.off = null; this.f = null; return this; }
  set(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) { this.x = x; this.y = y; this.z = z; this.ry = ry; this.rx = rx; this.rz = rz; this.sx = sx; this.sy = sy; this.sz = sz; this.hid = false; return this; }
  hide() { this.hid = true; return this; }
  basis(a, b, q) { this.fr = [a, b, q]; this.hid = false; return this; }
  mat(m, sc = 1) {
    if (this.fr) { const [a, b, q] = this.fr, p = this._p.copy(a.p).lerp(b.p, q), d = this._a.copy(a.d).lerp(b.d, q).normalize(), u = this._b.copy(a.up).lerp(b.up, q), s = this._c.crossVectors(u, d).normalize(); u.crossVectors(d, s); if (this.off) p.addScaledVector(s, this.off[0]).addScaledVector(u, this.off[1]).addScaledVector(d, this.off[2]); m.makeBasis(s, u, d); if (sc !== 1) m.scale(this._s.set(sc, sc, sc)); m.setPosition(p); return m; }
    this._q.setFromEuler(this._e.set(this.rx, this.ry, this.rz, 'YXZ')); return m.compose(this._p.set(this.x, this.y, this.z), this._q, this._s.set(this.sx * sc, this.sy * sc, this.sz * sc));
  }
}

/* ---------- wachsende Instanzliste --------------------------------------- */
class Inst {
  constructor(v, geo, mat, cap, o = {}) { this.v = v; this.geo = geo; this.mat = mat; this.o = o; this.n = 0; this.make(cap); }
  make(cap) {
    const old = this.mesh; this.cap = cap; const g = this.geo.clone ? new THREE.BufferGeometry() : this.geo; for (const k in this.geo.attributes) g.setAttribute(k, this.geo.attributes[k]); g.setIndex(this.geo.index);
    const at = this.o.attrs || { iTint: 3, iData: 4 }; this.a = {}; for (const k in at) { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * at[k]), at[k]); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); this.a[k] = b; }
    const m = this.mesh = new THREE.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.castShadow = this.o.cast !== false; m.receiveShadow = this.o.recv !== false; if (this.o.depth) m.customDepthMaterial = this.o.depth; if (this.o.order) m.renderOrder = this.o.order;
    if (old) { this.v.scene.remove(old); old.dispose(); } this.v.scene.add(m);
  }
  need(n) { if (n > this.cap) { this.make(Math.ceil(n * 1.6)); } }
  begin(n) { if (n) this.need(n); this.n = 0; }
  add(m) { if (this.n >= this.cap) return -1; this.mesh.setMatrixAt(this.n, m); return this.n++; }
  addG(m) { if (this.n >= this.cap) { const M = this.mesh.instanceMatrix.array, A = {}; for (const k in this.a) A[k] = this.a[k].array; const n = this.n; this.make(Math.ceil(n * 1.7) + 2); this.mesh.instanceMatrix.array.set(M.subarray(0, n * 16)); for (const k in A) this.a[k].array.set(A[k]); } return this.add(m); }
  v3(k, i, a) { const b = this.a[k].array; b[i * 3] = a[0]; b[i * 3 + 1] = a[1]; b[i * 3 + 2] = a[2]; }
  v4(k, i, a, b, c, d) { const q = this.a[k].array, o = i * 4; q[o] = a; q[o + 1] = b; q[o + 2] = c; q[o + 3] = d; }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; m.instanceMatrix.needsUpdate = true; for (const k in this.a) this.a[k].needsUpdate = true; }
}

const softTex = (fn, n = 128) => { const c = document.createElement('canvas'); c.width = c.height = n; fn(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); return t; };

/* ==================================================================== */
class View {
  constructor(canvas, q = 2) {
    this.canvas = canvas; this.time = 0; this.quality = q;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1.4, 1, 260);
    this.c = { x: 22.5, z: 36.5, d: 24, yaw: 0, tx: 22.5, tz: 36.5, td: 24, tyaw: 0, vx: 0, vz: 0, y: 0 };
    this.tint = {}; this.pops = new Map(); this.rec = new Map(); this.recC = new Map(); this.locs = new Map(); this.parts = []; this.coins = []; this.sel = 0; this.ghost = null; this.marks = []; this.players = [];
    this.J = new Float32Array(8); this.l = new Loc(); this.M = new M4(); this.Q = new M4(); this.W = new M4(); this.V = new V3(); this.traffic = []; this.busT = -1; this.trainS = 0; this.trueb = 0; this.nass = this.flock = 0;
    G.atlas.build();
    this.materials(); this.lights(); this.post(); this.selfTest(); this.statics(); this.fxSetup();
    this.resize();
  }

  materials() {
    const base = { vertexColors: true, roughness: .5, metalness: 0 };
    this.mToy = patchToy(new THREE.MeshStandardMaterial({ ...base, map: G.atlas.tex }), 'a');
    this.mTown = patchToy(new THREE.MeshStandardMaterial({ ...base, roughness: .72, map: G.atlas.tex }), 'a');
    this.mGhost = patchToy(new THREE.MeshStandardMaterial({ ...base, map: G.atlas.tex, transparent: true, opacity: .82 }), 'g'); Object.assign(this.mGhost, keepA); this.mGhost.onBeforeCompile = (f => s => { f(s); s.fragmentShader = s.fragmentShader.replace('gl_FragColor.a = gMask;', 'gl_FragColor.a = .82;'); })(this.mGhost.onBeforeCompile);
    this.mGlass = new THREE.MeshStandardMaterial({ color: '#e8f8ff', roughness: .08, metalness: 0, transparent: true, opacity: .16, depthWrite: false, vertexColors: false }); Object.assign(this.mGlass, keepA); this.mGlass.opacity = .16;
    const P = G.personShader, mp = this.mFolk = new THREE.MeshStandardMaterial({ ...base, roughness: .62 });
    const vp = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + P.DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + P.POS); };
    mp.onBeforeCompile = s => { vp(s); s.uniforms.uNight = U.uNight; s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + P.NRM).replace('#include <color_vertex>', '#include <color_vertex>\n' + P.COL).replace('#include <common>', '#include <common>\nattribute vec3 aFx; varying float vG;').replace('#include <project_vertex>', 'vG=aFx.x;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG; uniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vG*mix(.3,1.2,uNight);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = min(1.,vG*uNight*.6);'); };
    mp.customProgramCacheKey = () => 'folk';
    this.toys = [this.mToy, this.mTown, this.mGhost, this.mFolk, this.mGlass]; this.boeden = []; this.tepT = new Map();
    /* Gelände: gemalte Karte, dazu feine Körnung aus der Nähe */
    this.mBoden = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); this.mBoden.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', 'vW=transformed;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime,uNight; varying vec3 vW;\n' + F_LUFT).replace('#include <map_fragment>', '#include <map_fragment>\n { float a=vn(vW.xz*1.7),b=vn(vW.xz*7.3+3.),c=vn(vW.xz*23.); diffuseColor.rgb*=.93+.07*a+.06*b+.05*c; }').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor=vec4(mix(gl_FragColor.rgb*wolke(vW.xz),uDunst,dunst(vW.xz)),0.);'); }; this.mBoden.customProgramCacheKey = () => 'boden'; this.toys.push(this.mBoden);
    this.mWasser = new THREE.ShaderMaterial({ uniforms: { ...U, flach: { value: new Col('#7fd3d6') }, tief: { value: new Col('#2f86ad') } }, vertexShader: 'attribute float aT; varying vec3 w; varying float t; void main(){ w=position; t=-.42-aT; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uTime,uNight; uniform vec3 flach,tief; varying vec3 w; varying float t; ${F_LUFT}
      void main(){ vec2 p=w.xz; float T=uTime; float n=vn(p*.9+vec2(T*.35,T*.12))*.6+vn(p*2.3-vec2(T*.3,-T*.42))*.4; float d=clamp(t/2.1,0.,1.); vec3 c=mix(flach,tief,smoothstep(.05,.85,d+(n-.5)*.14)); c*=.9+.2*n; float sp=smoothstep(.6,.86,vn(p*vec2(3.2,8.5)+vec2(-T*.5,T*.7))*.62+n*.42); c+=vec3(1.,.98,.9)*sp*.2*(1.-uNight*.6);
        float s=t+(n-.5)*.22+sin(T*.9+p.x*.12)*.07, f=(1.-smoothstep(.05,.16,abs(s-.12)))*.9+(1.-smoothstep(.0,.07,abs(s-.42-.1*sin(T*.7))))*.35; c=mix(c,vec3(1.),clamp(f,0.,1.)*.85); c*=mix(vec3(1.),vec3(.26,.28,.5),uNight); gl_FragColor=vec4(mix(c*wolke(p),uDunst,dunst(p)),0.); }` });
  }

  lights() {
    const s = this.sun = new THREE.DirectionalLight('#fff', 3); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .035; this.scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#caa', 1); this.scene.add(this.hemi);
    // Studio-Softboxen als Umgebungslicht: macht aus flachen Farben lackierten Kunststoff
    const e = new THREE.Scene(), B = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new Col(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    e.add(new THREE.Mesh(new THREE.SphereGeometry(30, 16, 12), new THREE.MeshBasicMaterial({ color: new Col('#8f8a94').multiplyScalar(.55), side: THREE.BackSide })));
    B('#ffffff', 7, 0, 14, 0, 14, .2, 9); B('#fff0dc', 5, -14, 7, 6, .2, 8, 10); B('#dfeaff', 3.4, 13, 6, -6, .2, 8, 12); B('#ffe2c4', 2.2, 0, 5, 16, 16, 5, .2); B('#7a6a5c', .8, 0, -8, 0, 40, .2, 40);
    const p = new THREE.PMREMGenerator(this.r); this.env = p.fromScene(e, .04).texture; p.dispose(); this.scene.environment = this.env;
  }

  /* ---------- feste Dinge ---------- */
  statics() {
    const s = this.scene; this.backCol = U.uDunst.value;
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({ uniforms: { c: { value: this.backCol }, n: U.uNight }, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float n; varying vec3 w; void main(){ gl_FragColor=vec4(c,0.); }' }));
    this.back.rotation.x = -PI / 2; this.back.position.set(26, -7, 25); this.back.renderOrder = -5; s.add(this.back);
    this.town = new THREE.Mesh(new THREE.BufferGeometry(), this.mTown); this.town.castShadow = this.town.receiveShadow = true; s.add(this.town);
    this.hall = new THREE.Mesh(new THREE.BufferGeometry(), this.mTown); this.hall.castShadow = this.hall.receiveShadow = true; s.add(this.hall);
    this.floorG = new THREE.Group(); s.add(this.floorG); this.landG = new THREE.Group(); s.add(this.landG);
    // Ladenschild mit eigenem Namen
    const sc = this.signC = document.createElement('canvas'); sc.width = 768; sc.height = 144; this.signT = new THREE.CanvasTexture(sc); this.signT.colorSpace = THREE.SRGBColorSpace; this.signT.anisotropy = 4;
    this.signM = new THREE.MeshStandardMaterial({ map: this.signT, emissiveMap: this.signT, emissive: '#fff', emissiveIntensity: .5, roughness: .6 }); this.signM.onBeforeCompile = q => { q.uniforms.uNight = U.uNight; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = dot(totalEmissiveRadiance,vec3(.3))*uNight*.8;'); };
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(3.98, .746), this.signM); { const a = -.42, y = .43, z = .085; this.sign.position.set(G.DOOR.x + 1, 1.5 + y * cos(a) - z * sin(a), 40.14 + y * sin(a) + z * cos(a)); this.sign.rotation.x = a; } s.add(this.sign);
    // Bauplätze: gestrichelter Rahmen mit Pluszeichen
    const sp = new THREE.PlaneGeometry(1, 1); sp.rotateX(-PI / 2); this.mSlot = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iS; attribute vec4 iF; varying vec2 u; varying vec4 s,f; void main(){ u=uv; s=iS; f=iF; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: `uniform float uTime; varying vec2 u; varying vec4 s,f;
      void main(){ vec2 h=s.xy*.5, q=(u-.5)*s.xy; float r=min(.34,min(h.x,h.y)*.5); vec2 e=abs(q)-h+r+.05; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-r; float w=fwidth(d)+.012;
        float line=1.-smoothstep(s.z-w*.5,s.z+w*.5,abs(d+s.z)); float a=abs(q.x)/h.x>abs(q.y)/h.y?q.y:q.x; float dash=smoothstep(.32,.40,abs(fract((a+uTime*.25*s.w)*1.6)-.5)*2.); float in_=1.-smoothstep(-w,w,d);
        float k=min(.62,min(h.x,h.y)*.62), t=k*.24; vec2 g=abs(q); float plus=(1.-smoothstep(t-w,t+w,min(g.x,g.y)))*(1.-smoothstep(k-w,k+w,max(g.x,g.y))); float al=max(max(line*mix(dash,1.,step(.5,s.w)),plus*step(.5,f.w)),in_*(.10+.16*s.w)); gl_FragColor=vec4(f.rgb,al*mix(.62,.95,s.w)); }` }); Object.assign(this.mSlot, keepA);
    this.slotI = new Inst(this, sp, this.mSlot, 60, { attrs: { iS: 4, iF: 4 }, cast: false, recv: false, order: 3 }); this.slotMode = null;
    // Instanzen
    this.items = {}; for (const k of G.ORDER) { const d = X[k], m = new G.Mold(); d.build(m); const e = this.items[k] = { geo: m.geo(), parts: [] }; e.inst = new Inst(this, e.geo, this.mToy, 4); if (d.glass) { const q = new G.Mold(); d.glass(q); e.glass = new Inst(this, q.geo(), this.mGlass, 4, { attrs: {}, cast: false, recv: false, order: 4 }); }
      for (const p of d.parts || []) { const q = new G.Mold(); p.build(q); e.parts.push({ p, inst: new Inst(this, q.geo(), this.mToy, 4 * p.n) }); } }
    this.umb = new Map(); this.bau = G.BAU.map(f => { const m = new G.Mold(); f(m); return new Inst(this, m.geo(), this.mToy, 1); }); { const m = new G.Mold(); G.BAUKRAN.build(m); this.kran = new Inst(this, m.geo(), this.mToy, 1); const q = new G.Mold(); G.FUNKE(q); this.funke = new Inst(this, q.geo(), this.mToy, 60, { cast: false, recv: false }); }
    const PG = G.personGeo(), PA = { iJ1: 4, iJ2: 4, iC1: 4, iC2: 4, iC3: 4, iC4: 4 }; this.folk = new Inst(this, PG[0], this.mFolk, 190, { attrs: PA, cast: false }); this.acc = {}; for (const k in PG) if (+k > 0) this.acc[k] = new Inst(this, PG[k], this.mFolk, 8, { attrs: PA, cast: false });
    this.folkS = new Inst(this, PG.shadow, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 190, { attrs: {}, recv: false });
    const g = c => { const m = new G.Mold(); c(m); return m.geo(); };
    this.car = new Inst(this, G.carGeo(), this.mToy, 14); this.zug = [0, 1].map(k => new Inst(this, G.trainGeo(k), this.mToy, 6)); this.bus = new Inst(this, G.busGeo(), this.mToy, 1);
    this.trashI = [m => m.cyl(0, 0, 0, .06, .08, .15, C.rot, { s: 8, b: .01, top: '#fff' }).torus(0, .15, 0, .078, .008, '#fff', { s: 8, q: 4 }), m => m.ball(0, .06, 0, .09, '#fbf7f0', { s: 5, t: 4, sy: .75 }), m => { for (let i = 0; i < 3; i++) { m.push(0, .02, 0, i * 2.1, .35); m.box(0, 0, .09, .06, .025, .18, C.gelb, { b: .01 }); m.pop(); } }, m => { m.push(0, .05, 0, .5, 0, PI / 2); m.cyl(0, -.08, 0, .05, .05, .16, '#59c9e0', { s: 8, b: .012 }); m.pop(); }].map(f => new Inst(this, g(f), this.mToy, 24));
    this.coinI = new Inst(this, g(m => { m.push(0, 0, 0, 0, PI / 2); m.cyl(0, -.02, 0, .13, .13, .04, C.gold, { s: 14, b: .012, bottom: 1, g: .25 }); m.pop(); }), this.mToy, 60);
    this.bigCoin = new Inst(this, g(m => { m.push(0, .46, 0, PI / 2, PI / 2); m.cyl(0, -.07, 0, .44, .44, .14, C.gold, { s: 26, b: .035, g: .45 }); m.torus(0, .07, 0, .33, .025, '#fff0b0', { s: 24, q: 5, g: .6 }).torus(0, -.07, 0, .33, .025, '#fff0b0', { s: 24, q: 5, g: .6 }); m.pop(); }), this.mToy, 1);
    this.bits = new Inst(this, g(m => m.box(0, -.05, 0, .1, .1, .1, '#fff', { p: 1, b: .02, ao: 0, bottom: 1 })), this.mToy, 340, { recv: false });
  }

  fxSetup() {
    const blob = softTex((c, n) => { const im = c.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = max(0, abs(x / (n - 1) - .5) * 2 - .62) / .38, b = max(0, abs(y / (n - 1) - .5) * 2 - .62) / .38, d = 1 - min(1, hypot(a, b)); im.data[(y * n + x) * 4 + 3] = 255 * d * d * (3 - 2 * d); } c.putImageData(im, 0, 0); }, 64);
    const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-PI / 2); flat.setAttribute('aFx', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    const mb = new THREE.MeshBasicMaterial({ map: blob, color: '#1d0c22', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }); Object.assign(mb, keepA); this.blob = new Inst(this, flat, mb, 60, { attrs: {}, cast: false, recv: false, order: 1 });
    const gl = softTex((c, n) => { const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (let i = 0; i <= 10; i++) { const q = i / 10; g.addColorStop(q, `rgba(255,255,255,${Math.pow(1 - q, 2.2).toFixed(3)})`); } c.fillStyle = g; c.fillRect(0, 0, n, n); });
    const mg = this.mPool = new THREE.ShaderMaterial({ uniforms: { t: { value: gl }, n: U.uNight }, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iTintA; varying vec2 u; varying vec4 c; void main(){ u=uv; c=iTintA; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D t; uniform float n; varying vec2 u; varying vec4 c; void main(){ float a=texture2D(t,u).a*c.a*n; gl_FragColor=vec4(c.rgb,a); }' }); Object.assign(mg, addA); this.pool = new Inst(this, flat, mg, 120, { attrs: { iTintA: 4 }, cast: false, recv: false, order: 2 });
    this.iconTex(); const quad = new THREE.PlaneGeometry(1, 1);
    this.mIcon = new THREE.ShaderMaterial({ uniforms: { t: { value: this.icT } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute vec4 iPos; attribute vec2 iIc; varying vec2 u; void main(){ float k=iIc.x; u=(uv+vec2(mod(k,4.),3.-floor(k/4.)))/4.; vec4 p=modelViewMatrix*vec4(iPos.xyz,1.); p.xy+=(position.xy+vec2(0.,.5))*iPos.w; gl_Position=projectionMatrix*p; }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ vec4 c=texture2D(t,u); if(c.a<.02) discard; gl_FragColor=vec4(c.rgb/max(c.a,.001),c.a); }' }); Object.assign(this.mIcon, keepA);
    this.icons = new Inst(this, quad, this.mIcon, 90, { attrs: { iPos: 4, iIc: 2 }, cast: false, recv: false, order: 9 });
    const selT = softTex((c, n) => { c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; const e = 10, l = 26; for (const [x, y, a, b] of [[e, e, 1, 1], [n - e, e, -1, 1], [n - e, n - e, -1, -1], [e, n - e, 1, -1]]) { c.beginPath(); c.moveTo(x + a * l, y); c.lineTo(x, y); c.lineTo(x, y + b * l); c.stroke(); } });
    this.selM = new THREE.MeshBasicMaterial({ map: selT, transparent: true, depthWrite: false, color: '#ffffff' }); Object.assign(this.selM, keepA); this.selQ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.selM); this.selQ.rotation.x = -PI / 2; this.selQ.renderOrder = 5; this.selQ.visible = false; this.scene.add(this.selQ);
    // Regen und Schnee fallen nur im Blickfeld
    const drop = new G.Mold(); drop.box(0, 0, 0, .018, .62, .018, '#dcecff', { b: 0, ao: 0, g: .35 }); const flake = new G.Mold(); flake.ball(0, 0, 0, .05, '#ffffff', { s: 5, t: 3, g: .5 });
    this.regen = new Inst(this, drop.geo(), this.mTown, 260, { cast: false, recv: false }); this.schnee = new Inst(this, flake.geo(), this.mTown, 260, { cast: false, recv: false }); this.nass = 0; this.flock = 0;
  }
  iconTex() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const x = c.getContext('2d');
    const cell = (i, bg, fn) => { x.save(); x.translate((i % 4) * S + S / 2, floor(i / 4) * S + S / 2 - 6); x.fillStyle = 'rgba(43,22,48,.28)'; x.beginPath(); x.arc(0, 5, 48, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(0, 0, 47, 0, 7); x.fill(); x.beginPath(); x.moveTo(-14, 40); x.lineTo(14, 40); x.lineTo(0, 62); x.fill(); x.lineCap = x.lineJoin = 'round'; fn(x); x.restore(); };
    const W = '#ffffff', I = '#2b1630', R = '#e3342b';
    const face = (m, brow) => x => { x.fillStyle = I; x.beginPath(); x.arc(-15, -8, 6, 0, 7); x.arc(15, -8, 6, 0, 7); x.fill(); x.strokeStyle = I; x.lineWidth = 7; x.beginPath(); if (m > 0) x.arc(0, 4, 20, .25, PI - .25); else x.arc(0, 32, 20, PI + .3, -.3); x.stroke(); if (brow) { x.beginPath(); x.moveTo(-26, -26); x.lineTo(-10, -20); x.moveTo(26, -26); x.lineTo(10, -20); x.stroke(); } };
    const heart = (x, s, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 26 * s); x.bezierCurveTo(-44 * s, -4 * s, -24 * s, -34 * s, 0, -13 * s); x.bezierCurveTo(24 * s, -34 * s, 44 * s, -4 * s, 0, 26 * s); x.fill(); };
    cell(0, W, () => { }); cell(1, W, x => heart(x, 1, R)); cell(2, '#ffd23f', face(1));
    cell(3, R, x => { x.rotate(PI / 4); x.fillStyle = W; x.fillRect(-7, -14, 14, 46); x.beginPath(); x.arc(0, -20, 18, 0, 7); x.fill(); x.fillStyle = R; x.fillRect(-7, -42, 14, 22); });
    cell(4, W, x => { x.strokeStyle = I; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 25, 0, 7); x.stroke(); x.beginPath(); x.moveTo(0, -15); x.lineTo(0, 1); x.lineTo(11, 8); x.stroke(); }); cell(5, '#ff7a59', face(-1, 1)); cell(6, '#ffd23f', x => { face(1)(x); });
    cell(7, W, x => { x.fillStyle = '#ffc83d'; for (let i = 0; i < 5; i++) x.fillRect(-20 + i * 9, -30 + (i % 2) * 6, 6, 32); x.fillStyle = R; x.beginPath(); x.moveTo(-24, -4); x.lineTo(24, -4); x.lineTo(17, 30); x.lineTo(-17, 30); x.fill(); });
    cell(8, W, x => { x.strokeStyle = I; x.lineWidth = 5; x.beginPath(); x.moveTo(4, -14); x.lineTo(12, -36); x.stroke(); x.fillStyle = '#1d56d8'; x.beginPath(); x.moveTo(-20, -14); x.lineTo(20, -14); x.lineTo(14, 32); x.lineTo(-14, 32); x.fill(); x.fillStyle = W; x.fillRect(-16, 0, 32, 9); });
    cell(9, '#1d56d8', x => { x.fillStyle = W; x.font = '900 40px "Anybody", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WC', 0, 3, 74); });
    cell(10, R, x => { x.fillStyle = W; x.fillRect(-28, -8, 56, 16); }); cell(11, '#ffc83d', x => { x.fillStyle = I; x.beginPath(); x.moveTo(0, -28); x.lineTo(26, 2); x.lineTo(10, 2); x.lineTo(10, 28); x.lineTo(-10, 28); x.lineTo(-10, 2); x.lineTo(-26, 2); x.fill(); });
    cell(12, R, x => { x.fillStyle = W; x.beginPath(); x.moveTo(8, -34); x.lineTo(-20, 6); x.lineTo(-2, 6); x.lineTo(-8, 34); x.lineTo(20, -8); x.lineTo(2, -8); x.fill(); });
    cell(13, '#ffc83d', x => { x.rotate(-.35); x.fillStyle = I; x.beginPath(); x.roundRect ? x.roundRect(-30, -17, 60, 34, 5) : x.rect(-30, -17, 60, 34); x.fill(); x.fillStyle = '#ffc83d'; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 30, 0, 8, 0, 7); x.fill(); } x.fillRect(-14, -4, 28, 8); });
    cell(14, '#ff9a3d', x => { x.fillStyle = I; x.fillRect(-26, 8, 52, 10); x.fillRect(-20, -8, 40, 10); x.fillRect(-14, -24, 28, 10); });
    cell(15, '#7dffb0', x => { x.fillStyle = I; x.fillRect(-7, -27, 14, 54); x.fillRect(-27, -7, 54, 14); });
    this.icT = new THREE.CanvasTexture(c); this.icT.anisotropy = 2; this.icT.premultiplyAlpha = true;
  }

  /* ---------- Nachbearbeitung ---------- */
  post() {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.pMesh = new THREE.Mesh(q, null); this.pMesh.frustumCulled = false; this.pScene = new THREE.Scene(); this.pScene.add(this.pMesh);
    const vs = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', mk = (un, fs) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false });
    this.pCopy = mk({ t: { value: null } }, 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb,1.); }');
    this.pGlow = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; varying vec2 u; vec3 s(vec2 o){ vec4 c=texture2D(t,u+o*px); return c.rgb*c.a; } void main(){ gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25,1.); }');
    const band = 'float bd(float y){ return smoothstep(.3,.72,abs(y-foc)*(y<foc?.92:1.)); }';
    this.pBlur = mk({ t: { value: null }, d: { value: new THREE.Vector2() }, foc: { value: .5 }, tilt: { value: 0 } }, `uniform sampler2D t; uniform vec2 d; uniform float foc,tilt; varying vec2 u; ${band} void main(){ vec2 o=d*mix(1.,bd(u.y),tilt); vec3 c=texture2D(t,u).rgb*.1964; c+=(texture2D(t,u+o*1.41).rgb+texture2D(t,u-o*1.41).rgb)*.2969; c+=(texture2D(t,u+o*3.29).rgb+texture2D(t,u-o*3.29).rgb)*.0945; c+=(texture2D(t,u+o*5.18).rgb+texture2D(t,u-o*5.18).rgb)*.0104; gl_FragColor=vec4(c,1.); }`);
    this.pOut = mk({ t: { value: null }, b: { value: null }, g: { value: null }, foc: { value: .5 }, tilt: { value: 1 }, glow: { value: 1 }, n: U.uNight, dim: { value: 0 }, sat: { value: 1.08 }, tm: U.uTime }, `uniform sampler2D t,b,g; uniform float foc,tilt,glow,n,dim,sat,tm; varying vec2 u; ${band}
      vec3 enc(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c)); }
      void main(){ vec3 c=texture2D(t,u).rgb; if(tilt>.01) c=mix(c,texture2D(b,u).rgb,smoothstep(.0,.35,bd(u.y))*tilt); c+=texture2D(g,u).rgb*glow;
        c=c*(1.+c*.12)/(1.+c*.34)*1.17; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,sat)); c=mix(c,c*vec3(.94,.95,1.08),n*.35);
        vec2 q=(u-.5)*vec2(1.05,1.); c*=1.-dot(q,q)*mix(.26,.5,n); c*=1.-dim*.55; c=enc(c); c+=(fract(sin(dot(u*vec2(917.,613.),vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
  }
  /* Selbsttest: manche iOS-Versionen patzen bei geglätteten sRGB-Zielen. Dann auf eine sichere Variante ausweichen. */
  selfTest() {
    const m = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(.5,.25,.5,1.); }', depthTest: false, depthWrite: false }), px = new Uint8Array(4);
    const ok = (samples, cs) => { try { const t = new THREE.WebGLRenderTarget(8, 8, { samples, colorSpace: cs, type: THREE.UnsignedByteType }); this.pass(m, t); px.fill(0); this.r.readRenderTargetPixels(t, 4, 4, 1, 1, px); this.r.setRenderTarget(null); t.dispose(); const w = cs === THREE.SRGBColorSpace ? 188 : 128; return abs(px[0] - w) < 14; } catch (e) { return false; } };
    this.msaa = 4; this.half = false; if (ok(4, THREE.SRGBColorSpace)) { } else if (ok(0, THREE.SRGBColorSpace)) this.msaa = 0; else { this.msaa = 0; this.half = true; } m.dispose();
  }
  pass(m, rt) { this.pMesh.material = m; this.r.setRenderTarget(rt); this.r.render(this.pScene, this.pCam); }
  targets(w, h) {
    for (const k of ['rt', 'h0', 'h1', 'q0', 'q1']) if (this[k]) this[k].dispose();
    const o = { type: this.half ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: this.half ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.quality > 0 ? this.msaa : 0 });
    const hw = max(2, w >> 1), hh = max(2, h >> 1), qw = max(2, w >> 2), qh = max(2, h >> 2); this.h0 = new THREE.WebGLRenderTarget(hw, hh, o); this.h1 = new THREE.WebGLRenderTarget(hw, hh, o); this.q0 = new THREE.WebGLRenderTarget(qw, qh, o); this.q1 = new THREE.WebGLRenderTarget(qw, qh, o);
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, cap = [1, 1.35, 1.75][this.quality], d = min(devicePixelRatio || 1, cap) * (this.dyn || 1);
    this.w = w; this.h = h; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.targets(max(2, floor(w * d)), max(2, floor(h * d))); this.cam.aspect = w / h; this.cam.fov = w < h ? 38 : 30; this.cam.updateProjectionMatrix();
    const sm = [1024, 1536, 2048][this.quality]; if (this.sun.shadow.mapSize.x !== sm) { this.sun.shadow.mapSize.set(sm, sm); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
  }
  setQuality(q) { this.quality = q; this.dyn = 1; this.resize(); }

  /* ---------- Welt neu aufbauen ---------- */
  setSim(sim) { this.sim = sim; this.ver = -1; this.townKey = ''; this.rec.clear(); this.recC.clear(); this.locs.clear(); this.pops.clear(); this.world(); }
  world() {
    const s = this.sim.s, key = s.city + ':' + s.plots.slice().sort().join();
    if (key !== this.townKey) { if (this.city !== s.city) { this.city = s.city; this.traffic = []; this.nass = this.flock = 0; this.locs.clear(); this.pops.clear(); }
      this.townKey = key; const th = this.th = G.THEMES[s.city], t = G.buildTown(s.city, new Set(s.plots)); this.town.geometry.dispose(); this.town.geometry = t.geo; if (this.landCity !== s.city + ':' + (this.quality ? 1 : 0)) this.land(s.city);
      const h = G.buildHall(this.sim, s.city, s.name); this.hall.geometry.dispose(); this.hall.geometry = h.geo; this.floorG.children.slice().forEach(c => { this.floorG.remove(c); c.geometry.dispose(); });
      this.boeden.forEach(m => { m.dispose(); this.toys.splice(this.toys.indexOf(m), 1); }); this.boeden = h.floors.map(f => { const M = this.boden(th, f), g = new THREE.PlaneGeometry(f.w, f.d); g.rotateX(-PI / 2); const p = g.attributes.position, u = g.attributes.uv, e = new Float32Array(16); for (let i = 0; i < 4; i++) { const X = p.getX(i) + f.w / 2, Z = p.getZ(i) + f.d / 2; u.setXY(i, (X + f.x) / 2, -(Z + f.z) / 2); e.set([X, f.w - X, Z, f.d - Z], i * 4); } g.setAttribute('aE', new THREE.BufferAttribute(e, 4)); const m = new THREE.Mesh(g, M); m.position.set(f.x + f.w / 2, .05, f.z + f.d / 2); m.receiveShadow = true; this.floorG.add(m); return M; }); this.toys.push(...this.boeden);
    }
    if (this.signTxt !== s.name + s.city) this.drawSign(s.name);
    this.ver = this.sim.ver;
  }
  /* Bodenbelag eines Raums: ruhiges Muster, Kante in der Farbe des Raumthemas */
  boden(th, f) {
    const hof = f.hof, F = hof ? th.hof : th.tep[f.i % 3], k = th.id + (hof ? 'h' : f.i % 3); let t = this.tepT.get(k); if (!t) this.tepT.set(k, t = G.teppich(th.mu, F, hof));
    const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0, roughness: .95 }); m.userData = { i: f.i, std: new Col(F[2]), kante: { value: new Col(F[2]) }, hof: { value: hof ? 1 : 0 } };
    m.onBeforeCompile = s => { s.uniforms.kante = m.userData.kante; s.uniforms.hof = m.userData.hof; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aE; varying vec4 vE;').replace('#include <project_vertex>', 'vE=aE;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 kante; uniform float hof; varying vec4 vE; float kA=0.;').replace('#include <map_fragment>', `#include <map_fragment>
      { float d=min(min(vE.x,vE.y),min(vE.z,vE.w)), w=fwidth(d)*.8+.004; float a=smoothstep(.2-w,.2+w,d)*(1.-smoothstep(.32-w,.32+w,d)), b=smoothstep(.4-w,.4+w,d)*(1.-smoothstep(.43-w,.43+w,d)); kA=max(a,b*.7); diffuseColor.rgb=mix(diffuseColor.rgb,kante,kA*mix(.85,.6,hof)); diffuseColor.rgb*=mix(1.,.74+.26*smoothstep(0.,.75,d),1.-hof*.6); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance=mix(totalEmissiveRadiance,kante*emissive*1.2,kA);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 0.;'); }; m.customProgramCacheKey = () => 'belag'; return m;
  }
  /* Umgebung einer Stadt aufbauen, die alte wegräumen */
  land(city) {
    this.landCity = city + ':' + (this.quality ? 1 : 0); this.landG.children.slice().forEach(c => { this.landG.remove(c); c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); }); if (this.mBoden.map) this.mBoden.map.dispose();
    const L = this.L = G.buildLand(city, this.quality ? 1 : 0); this.lamps = L.lamps; this.mBoden.map = L.bild; this.mBoden.needsUpdate = true; const add = (g, m, sch) => { const q = new THREE.Mesh(g, m); g.computeBoundingSphere(); q.receiveShadow = true; q.castShadow = !!sch; this.landG.add(q); return q; };
    add(L.boden, this.mBoden); if (L.wasser) { const w = add(L.wasser, this.mWasser); w.renderOrder = -1; const F = [['#8fc9bb', '#3f8a94'], ['#8fe0dc', '#2f8fbe'], 0, ['#8fc4bd', '#417f8c'], ['#8ff0ec', '#2f9fc4']][city]; if (F) { this.mWasser.uniforms.flach.value.set(F[0]); this.mWasser.uniforms.tief.value.set(F[1]); } } for (const g of L.stuecke) add(g, this.mTown, 1);
    const E = new THREE.Euler(), q = new THREE.Quaternion(), P = new V3(), S = new V3(), M = this.Q; for (const k in L.inst) { const A = L.inst[k]; let g; if (k === 'auto') g = G.carGeo(); else { const m = new G.Mold(); G.PFLANZE[k](m); g = m.geo(); } const n = A.length, a = new Float32Array(n * 3), b = new Float32Array(n * 4), I = new THREE.InstancedMesh(g, this.mToy, n); A.forEach(([x, y, z, ry, s, c], i) => { M.compose(P.set(x, y, z), q.setFromEuler(E.set(0, ry, 0)), S.set(s, s * (.92 + (i * .37 % 1) * .16), s)); I.setMatrixAt(i, M); a.set(c || [1, 1, 1], i * 3); b.set([i * .13 % 1, 1, 0, 0], i * 4); }); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('iData', new THREE.InstancedBufferAttribute(b, 4)); I.frustumCulled = false; I.receiveShadow = true; I.castShadow = !['gras', 'blume'].includes(k); this.landG.add(I); }
    this.traffic = []; this.trainS = 0; this.railLen = 0; for (const B of L.bew) if (B.P) { B.l = [0]; for (let i = 1; i < B.P.length; i++) B.l.push(B.l[i - 1] + hypot(B.P[i].x - B.P[i - 1].x, B.P[i].z - B.P[i - 1].z)); }
  }
  /* Boote, Gondeln, Vögel, Mühlenflügel, Wasserspiele */
  doLand(t) {
    const L = this.L; if (!L) return; const B = this.bewI || (this.bewI = Object.fromEntries([['boot', G.BOOT], ['vogel', G.VOGEL], ['gondel', G.GONDEL], ['fluegel', G.FLUEGEL], ['strahl', m => { m.cyl(0, 0, 0, .16, .05, .7, '#dff8ff', { s: 7, b: 0, ao: 0, g: .8 }).cyl(0, .7, 0, .05, .24, .3, '#ffffff', { s: 7, b: 0, ao: 0, g: .9, cap: 0 }); }]].map(([k, f]) => { const m = new G.Mold(); f(m); return [k, new Inst(this, m.geo(), this.mToy, 6, { cast: k !== 'strahl' })]; })));
    for (const k in B) B[k].begin(); const E = this._be || (this._be = new THREE.Euler(0, 0, 0, 'YXZ')), q = this._bq || (this._bq = new THREE.Quaternion()), P = this._bp || (this._bp = new V3()), S = this._bs || (this._bs = new V3());
    for (const b of L.bew) { let c = [1, 1, 1], s = b.s || 1, sy = 1; E.set(0, 0, 0); if (b.k === 'fluegel') { P.set(b.x, b.y, b.z); E.set(0, b.ry, t * b.v); }
      else if (b.k === 'vogel') { const a = t * b.v + b.t; P.set(b.x + cos(a) * b.R, b.y + sin(t * .4 + b.t) * .8, b.z + sin(a) * b.R * .7); E.set(0, -a, -.25); sy = sin(t * (6 + b.v * 9) + b.t) * 1.5; s = 1.1; }
      else if (b.k === 'boot') { const l = b.l[b.l.length - 1], u = (t * b.v + b.t) % l; let i = 1; while (i < b.l.length - 1 && b.l[i] < u) i++; const f = (u - b.l[i - 1]) / (b.l[i] - b.l[i - 1] || 1), A = b.P[i - 1], C = b.P[i]; P.set(mix(A.x, C.x, f), -.42 + sin(t * 1.3 + b.t) * .05, mix(A.z, C.z, f)); E.set(sin(t * .9 + b.t) * .05, Math.atan2(C.x - A.x, C.z - A.z), sin(t * 1.1 + b.t) * .07 + .05); c = b.t % 2 ? [1, .62, .5] : [1, 1, 1]; s *= min(1, min(u, l - u) / 3); }
      else if (b.k === 'gondel') { const n = b.L.length - 1, a = ((t * .018 + b.t) % 1) * 2, d = a < 1 ? 1 : -1, u = (a < 1 ? a : 2 - a) * n, i = min(n - 1, floor(u)), f = u - i, A = b.L[i], C = b.L[i + 1]; P.set(A[0] + d * .75, mix(A[1], C[1], f), mix(A[2], C[2], f)); c = G.lin(b.c); }
      else { sy = .15 + 2.4 * Math.pow(.5 + .5 * sin(t * 1.1 + b.t * 6.28), 2) * (b.s ? 1.5 : 1); P.set(b.x, -.45, b.z); s = 1.3; }
      this.Q.compose(P, q.setFromEuler(E), S.set(s, s * sy, s)); const I = B[b.k], o = I.addG(this.Q); I.v3('iTint', o, c); I.v4('iData', o, (b.t || 0) % 1, 1, 0, 0); }
    for (const k in B) B[k].end();
    for (const m of this.boeden) { const R = this.sim.raum[m.userData.i], f = R && R.themen[0]; m.userData.kante.value.lerp(f ? this.tcol(G.FAMCOL[f]) : m.userData.std, .08); }
  }
  tcol(h) { return (this._tc || (this._tc = new Col())).set(h); }
  drawSign(n) {
    this.signTxt = n + this.sim.s.city; const c = this.signC.getContext('2d'), W = 768, H = 144; c.fillStyle = '#2b1630'; c.fillRect(0, 0, W, H); let f = 104; const F = z => c.font = `900 expanded ${z}px "Anybody", "Archivo Black", Impact, sans-serif`; F(f); c.textAlign = 'center'; c.textBaseline = 'middle'; const t = n.toUpperCase(); const m = c.measureText(t).width; if (m > W * .92) { f *= W * .92 / m; F(f); }
    c.fillStyle = '#e3342b'; c.fillText(t, W / 2 + 4, H * .53 + 6); c.fillStyle = '#ffe9a8'; c.fillText(t, W / 2, H * .53); this.signT.needsUpdate = true;
  }

  /* ---------- Tageslicht ---------- */
  daylight(h) {
    const K = [[0, 3, 1], [5, 3, .95], [6.6, 1, .4], [8.2, 0, .02], [16.8, 0, 0], [19, 1, .28], [20.6, 2, .78], [22, 3, 1], [24, 3, 1]]; let i = 0; while (i < K.length - 2 && h >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], q = ss(0, 1, (h - a[0]) / (b[0] - a[0])), sky = this.th.sky, n = mix(a[2], b[2], q); this.backCol.set(sky[a[1]]).lerp(new Col(sky[b[1]]), q);
    this.backCol.lerp(new Col('#8f97b0'), this.trueb * .5); U.uNight.value = n; const day = cl((h - 6) / 14), el = sin(cl((h - 5.5) / 15) * PI), low = 1 - ss(.1, .55, el);
    const sd = this.sd || (this.sd = new V3()); { const az = n > .72 ? -.8 : mix(-1.32, -.62, day), E = n > .72 ? .95 : mix(.36, .86, el); sd.set(sin(az) * cos(E), sin(E), cos(az) * cos(E)); } if (this.sdN) this.sdN.lerp(sd.normalize(), .04).normalize(); else this.sdN = sd.clone().normalize();
    const c = this._sc || (this._sc = new Col()); c.set('#fff2dc').lerp(new Col('#ff9a55'), low * .75).lerp(new Col('#9fa8ff'), ss(.45, .95, n)); this.sun.color.copy(c); U.uWolk.value = [.2, .16, .1, .14, 0, 0][this.city] * (1 - n); this.sun.intensity = mix(3.0, .55, ss(.25, .9, n)) * (1 - .55 * this.trueb); this.hemi.color.set('#fff6ea').lerp(new Col('#8f7fd8'), n); this.hemi.groundColor.set('#d9b89c').lerp(new Col('#4a2a5a'), n); this.hemi.intensity = mix(.62, .5, n);
    const e = mix(.36, .17, n); this.toys.forEach(m => { m.envMapIntensity = e; }); this.mGlass.envMapIntensity = 1.6; this.boeden.forEach(m => { m.emissiveIntensity = n * .22; m.envMapIntensity = e * .55; }); this.mBoden.envMapIntensity = e * .7; this.signM.emissiveIntensity = mix(.35, 1.15, n);
  }

  /* ---------- Kamera ---------- */
  camera(dt) {
    const c = this.c, k = 1 - Math.exp(-dt * 11); if (this.fly) { const f = this.fly; f.t += dt; const q = ss(0, 1, f.t / f.d); c.tx = mix(f.a.x, f.b.x, q); c.tz = mix(f.a.z, f.b.z, q); c.td = mix(f.a.d, f.b.d, q); c.tyaw = mix(f.a.yaw, f.b.yaw, q); if (q >= 1) this.fly = null; }
    if (!this.drag) { c.tx += c.vx * dt; c.tz += c.vz * dt; const f = Math.exp(-dt * 5.5); c.vx *= f; c.vz *= f; }
    c.td = cl(c.td, 7, this.maxD()); c.tx = cl(c.tx, 0, 52); c.tz = cl(c.tz, 1, 48); c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.d += (c.td - c.d) * k; c.yaw += (c.tyaw - c.yaw) * k;
    this.place(c.x, c.z, c.d, c.yaw);
  }
  maxD() { return this.w < this.h ? 124 : 96; }
  pitch(d) { return mix(.72, 1.02, ss(8, 60, d)); }
  place(x, z, d, yaw) { const p = this.pitch(d), oy = this.c.y || 0; const up = this.shift || 0; this.cam.position.set(x + sin(yaw) * cos(p) * d, sin(p) * d + .4 + oy, z + cos(yaw) * cos(p) * d); this.cam.lookAt(x, .4 + oy, z); if (up) { this.cam.setViewOffset(this.w, this.h, 0, up, this.w, this.h); } else if (this.cam.view) this.cam.clearViewOffset(); this.cam.updateMatrixWorld(); }
  flyTo(x, z, d, yaw, t = .9) { const c = this.c; this.fly = { t: 0, d: t, a: { x: c.tx, z: c.tz, d: c.td, yaw: c.tyaw }, b: { x, z, d: d || c.td, yaw: yaw === undefined ? c.tyaw : yaw } }; c.vx = c.vz = 0; }
  /* Bildschirm -> Boden */
  ground(px, py, y = 0) { const v = this.V.set(px / this.w * 2 - 1, -(py / this.h) * 2 + 1, .5).unproject(this.cam), o = this.cam.position; const dy = v.y - o.y; if (abs(dy) < 1e-6) return null; const t = (y - o.y) / dy; return t < 0 ? null : { x: o.x + (v.x - o.x) * t, z: o.z + (v.z - o.z) * t }; }
  screen(x, y, z, out) { const v = this.V.set(x, y, z).project(this.cam); out.x = (v.x * .5 + .5) * this.w; out.y = (-v.y * .5 + .5) * this.h; out.in = v.z < 1 && abs(v.x) < 1.15 && abs(v.y) < 1.15; return out; }
  /* Was liegt unter dem Finger? Kleine, wichtige Dinge zählen nach Abstand auf dem Schirm, Geräte nach dem Strahl. */
  pick(px, py, finger = 1) {
    const o = this.cam.position, v = new V3(px / this.w * 2 - 1, -(py / this.h) * 2 + 1, .5).unproject(this.cam).sub(o).normalize(), S = this.sim, q = {}, f = finger ? 1 : .7;
    const ppu = this.h / (2 * Math.tan(this.cam.fov * PI / 360) * this.c.d), nah = (x, y, z, r) => { this.screen(x, y, z, q); if (!q.in) return 1e9; const d = hypot(q.x - px, q.y - py); return d < r * f ? d : 1e9; };
    if (S.coin && this.coinPos && nah(this.coinPos[0], .55, this.coinPos[1], cl(ppu * .95, 46, 84)) < 1e9) return { coin: 1 };
    if (S.s.black > 0 && nah(G.FUSE[0], .8, G.FUSE[1], cl(ppu * .8, 40, 70)) < 1e9) return { fuse: 1 };
    let best = null, bt = 1e9;
    const box = (x0, y0, z0, x1, y1, z1) => { let a = 0, b = 1e9; for (const [p, d, l, h] of [[o.x, v.x, x0, x1], [o.y, v.y, y0, y1], [o.z, v.z, z0, z1]]) { if (abs(d) < 1e-9) { if (p < l || p > h) return -1; continue; } let t0 = (l - p) / d, t1 = (h - p) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = max(a, t0); b = min(b, t1); if (a > b) return -1; } return a; };
    const hit = (t, r) => { if (t >= 0 && t < bt) { bt = t; best = r; } };
    for (const it of S.s.items) { const D = S.D.get(it.id); if (!D) continue; const h = it.ph && it.ph < 4 ? 1.4 : T[it.t].h * (T[it.t].k || 1), big = D.w * D.d > 20, p = it.b ? .12 : 0; hit(box(D.c[0] - D.w / 2 - p, 0, D.c[1] - D.d / 2 - p, D.c[0] + D.w / 2 + p, big ? min(h, 1.6) : h, D.c[1] + D.d / 2 + p), { item: it }); }
    const g = this.ground(px, py), gt = g ? hypot(g.x - o.x, o.y, g.z - o.z) : 1e9, leer = g && S.slots.find(p => S.s.plots.includes(p.plot) && !S.auf.has(p.id) && g.x >= p.x - .15 && g.x < p.x + p.w + .15 && g.z >= p.z - .15 && g.z < p.z + p.d + .15);
    if (!this.slotMode) { // Liegt ein Gerät unter dem Finger, müssen Müll und Personal schon genauer getroffen sein, Gäste treten ganz zurück
      const eng = best || leer ? 1 : 0, vorn = (x, y, z) => !best || hypot(x - o.x, y - o.y, z - o.z) < bt + .25; let b = null, bd = 1e9; const tr = cl(ppu * .42, 13, 34) * (eng ? .7 : 1); for (const e of S.s.trash) { const d = nah(e[1], .12, e[2], tr); if (d < bd && vorn(e[1], .12, e[2])) { bd = d; b = { trash: e }; } }
      const cr = cl(ppu * .4, 12, 34) * (eng ? .4 : 1); for (const c of S.crew) { const r = this.recC.get(c.id); if (!r) continue; const d = nah(r.x, r.y + .5, r.z, cr) * .8; if (d < 1e6 && d < bd && vorn(r.x, r.y + .5, r.z)) { bd = d; b = { crew: c }; } } if (b) return b;
      if (!eng) for (const e of S.vis) { const r = this.rec.get(e.id); if (r) hit(box(r.x - .22, r.y, r.z - .22, r.x + .22, r.y + .85, r.z + .22), { vis: e }); }
    }
    if (g && best && gt < bt - 1.2) best = null; if (leer && (!best || best.vis)) return { slot: leer, g };
    if (best) return best; if (!g) return null; for (let i = 0; i < G.PLOTS.length; i++) { const [x, z, w, d] = G.PLOTS[i].r; if (g.x >= x && g.x < x + w && g.z >= z && g.z < z + d) return S.s.plots.includes(i) ? { raum: i, g } : { plot: i, g }; } return { g };
  }
  frame(dt, k) {
    const S = this.sim; if (!S) return; dt = min(dt, .1); this.time += dt; const t = U.uTime.value = this.time; if (S.ver !== this.ver) this.world();
    { const q = this.todShow === undefined || this.todShow === null ? S.s.tod : this.todShow; let d = q - (this.todV === undefined ? q : this.todV); if (d < -12) d += 24; if (d > 12) d -= 24; this.todV = ((this.todV === undefined ? q : this.todV) + (abs(d) < .06 ? d : d * min(1, dt * 2.6)) + 24) % 24; } this.daylight(this.todV); this.camera(dt); this.shadowBox(); this.doItems(t, dt); this.doFolk(t, dt, k); this.doStreet(t, dt); this.doFx(t, dt, k); this.doBuild(t); this.wetter(t, dt);
    this.render();
  }
  shadowBox() {
    /* Der Schatten zeichnet die ganze Halle ein zweites Mal. Auf schwächeren Stufen reicht jedes zweite oder dritte Bild. */
    { const n = 3 - this.quality, w = this.sun.shadow; this.schN = ((this.schN || 0) + 1) % n; w.autoUpdate = n === 1; if (n > 1 && (!this.schN || !w.map)) w.needsUpdate = true; }
    const c = this.c, R = cl(c.d * (this.w < this.h ? .5 : .62), 7, 58), s = this.sun, cam = s.shadow.camera; if (abs(cam.right - R) > .01) { cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 1; cam.far = 170; cam.updateProjectionMatrix(); }
    const tx = R * 2 / s.shadow.mapSize.x * 8, x = Math.round(c.x / tx) * tx, z = Math.round((c.z - c.d * .06) / tx) * tx; s.target.position.set(x, 0, z); s.position.copy(this.sdN).multiplyScalar(90).add(s.target.position); s.target.updateMatrixWorld();
  }
  render() {
    const r = this.r; r.info.reset(); const hi = this.quality > 0; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
    const n = U.uNight.value, w = this.rt.width, h = this.rt.height, out = this.pOut.uniforms, bl = this.pBlur.uniforms; const tilt = this.quality > 0 ? (this.noTilt ? 0 : 1) : 0;
    out.t.value = this.rt.texture; out.foc.value = bl.foc.value = .5 + (this.shift || 0) / this.h * .5; out.tilt.value = tilt * .6;
    if (tilt) { this.pCopy.uniforms.t.value = this.rt.texture; this.pass(this.pCopy, this.h0); bl.tilt.value = 1; const s = 1.25 * h / 1100; for (const m of [1, 1.7]) { bl.t.value = this.h0.texture; bl.d.value.set(m * s / this.h0.width * 1, 0); this.pass(this.pBlur, this.h1); bl.t.value = this.h1.texture; bl.d.value.set(0, m * s / this.h0.height); this.pass(this.pBlur, this.h0); } }
    if (hi || n > .1) { this.pGlow.uniforms.t.value = this.rt.texture; this.pGlow.uniforms.px.value.set(1 / w, 1 / h); this.pass(this.pGlow, this.q0); bl.tilt.value = 0; for (const m of (hi ? [1, 2.3] : [1.6])) { bl.t.value = this.q0.texture; bl.d.value.set(m / this.q0.width, 0); this.pass(this.pBlur, this.q1); bl.t.value = this.q1.texture; bl.d.value.set(0, m / this.q0.height); this.pass(this.pBlur, this.q0); } }
    out.b.value = tilt ? this.h0.texture : this.rt.texture; out.g.value = this.q0.texture; out.glow.value = mix(.5, 1.7, n); out.dim.value += ((this.sim.s.black > 0 ? 1 : 0) - out.dim.value) * .12;
    this.pass(this.pOut, null);
  }

  /* ---------- Geräte ---------- */
  rt_(it, dt) {
    let q = this.locs.get(it.id); if (!q) this.locs.set(it.id, q = { seed: (G.hash(it.id) % 997) / 997, e: -1, on: 0, dur: T[it.t].dur, ok: 1 }); const r = this.sim.R.get(it.id); if (r) { q.on = it.b || this.sim.s.black > 0 ? 0 : r.on; const e = r.e; if (e < 0) q.e = -1; else if (q.e < 0) q.e = e; else { q.e += dt; const d = e - q.e; q.e += abs(d) > .4 ? d : d * .12; } } q.ok = it.b || (this.sim.s.black > 0 && T[it.t].pay) ? 0 : 1; return q;
  }
  itemMat(it, out, t) {
    const D = this.sim.D.get(it.id), T0 = T[it.t], k = T0.k || 1; let sc = 1, sy = 1, y = .05, p = this.pops.get(it.id); if (p) { const e = t - p.t; if (p.k === 'build') { if (e < .32) { y += (1 - e / .32) ** 2 * 3.2; } else { const q = (e - .32) / .5; if (q >= 1) this.pops.delete(it.id); else { const b = Math.exp(-q * 4) * sin(q * 15) * .16; sy = 1 - b; sc = 1 + b * .5; } } } else if (p.k === 'tier') { const q = e / 1.15; if (q >= 1) this.pops.delete(it.id); else { const u = ss(0, .3, q) * (1 - ss(.62, .8, q)), b = q > .78 ? Math.exp(-(q - .78) * 16) * sin((q - .78) * 60) * .14 : 0; y += u * .5; sc = 1 + u * .07 + b * .4; sy = 1 + u * .07 - b; this.dreh = ss(.08, .72, q) * T2; } } else { const q = e / .55; if (q >= 1) this.pops.delete(it.id); else { const b = Math.exp(-q * 3.5) * sin(q * 17) * (p.k === 'tap' ? .07 : .13); sy = 1 + b; sc = 1 - b * .4; } } }
    out.makeRotationY((T0.turn || 0) * PI / 2 + (p && p.k === 'tier' && T0.s !== 'l' && T0.s !== 'x' && T0.s !== 'xl' && this.dreh ? this.dreh : 0)); this.dreh = 0; out.scale(this.V.set(sc * k, sy * k, sc * k)); if (D) out.setPosition(D.c[0], y, D.c[1]); return out;
  }
  /* Umbauteile bis zur Stufe n, einmal gebaut und dann gemerkt */
  umbau(t, n) { const k = t + n; let I = this.umb.get(k); if (!I) { const d = T[t], L = this.umL || (this.umL = {}), F = L[t] || (L[t] = G.umbau(d.w, d.d, d.h)), m = new G.Mold(); for (let i = 2; i <= n; i++) if (F[i]) F[i](m); I = new Inst(this, m.geo(), this.mToy, 2); this.umb.set(k, I); } return I; }
  lack(it) { const d = X[it.t], n = G.tier(it.l), h = G.hash(it.id * 3 + 1); return G.lin(n && T[it.t].pay ? G.lackVon(h, n) : d.tints[h % d.tints.length]); }
  doItems(t, dt) {
    const S = this.sim, by = {}; for (const it of S.s.items) (by[it.t] || (by[it.t] = [])).push(it); const l = this.l, gh = this.ghost; const n = S.s.items.length; this.blob.begin(n + 4); this.pool.begin(n * 2 + (this.lamps ? this.lamps.length : 0) + 8);
    this.umb.forEach(I => I.begin()); this.bau.forEach(I => I.begin()); this.kran.begin(); let fk = 0; this.funke.begin();
    for (const k of G.ORDER) {
      const e = this.items[k], L = by[k] || [], d = X[k], def = T[k]; e.inst.begin(L.length); if (e.glass) e.glass.begin(L.length); for (const p of e.parts) p.inst.begin(L.length * p.p.n); if (!L.length) { e.inst.end(); if (e.glass) e.glass.end(); for (const p of e.parts) p.inst.end(); continue; }
      const P = d.pool, pc = P && G.lin(P[0]), kk = def.k || 1;
      for (const it of L) {
        const D = S.D.get(it.id); if (!D || gh && gh.id === it.id) continue; const q = this.rt_(it, dt), hl = this.sel === it.id ? .7 + .3 * sin(t * 6) : 0, cx = D.c[0], cz = D.c[1];
        if (it.ph && it.ph < 4) { const B = this.bau[it.ph - 1]; this.Q.makeTranslation(D.p.x + D.p.w / 2, .05, D.p.z + D.p.d / 2); let o = B.add(this.Q); if (o >= 0) { B.v3('iTint', o, [1, 1, 1]); B.v4('iData', o, .3, 1, 0, hl); } this.W.makeRotationY(sin(t * .23) * 1.3 + .4); this.W.setPosition(6.2, 6.9, -3.7); this.W.premultiply(this.Q); o = this.kran.add(this.W); if (o >= 0) { this.kran.v3('iTint', o, [1, 1, 1]); this.kran.v4('iData', o, .3, 1, 0, 0); } continue; }
        const M = this.itemMat(it, this.M, t), i = e.inst.add(M), tint = this.lack(it), tn = def.pay ? G.tier(it.l) : 0; e.inst.v3('iTint', i, tint); e.inst.v4('iData', i, q.seed, q.ok, d.screens ? floor(q.seed * d.screens) : 0, hl); if (e.glass) e.glass.add(M);
        for (const p of e.parts) for (let j = 0; j < p.p.n; j++) { l.reset(); p.p.upd(l, t, q, j); if (l.hid) continue; l.mat(this.Q); this.W.multiplyMatrices(M, this.Q); const o = p.inst.add(this.W); if (o < 0) continue; p.inst.v3('iTint', o, p.p.tint ? G.lin(p.p.tint(j)) : tint); p.inst.v4('iData', o, q.seed, q.ok, 0, hl); }
        if (tn > 1) { const I = this.umbau(k, tn), o = I.addG(M); I.v3('iTint', o, tint); I.v4('iData', o, q.seed, q.ok, 0, hl); }
        if (tn >= G.TIERS && q.ok) for (let j = 0; j < 7; j++) { const a = t * (.8 + (j & 1) * .25) + j * T2 / 7 + q.seed * 9, r = .22, y = min(def.h * kk, 3.2) * (.35 + .5 * (.5 + .5 * sin(t * 1.3 + j * 2.1))); this.Q.makeScale(1.1, 1.1, 1.1); this.Q.setPosition(cx + cos(a) * (D.w / 2 + r), y, cz + sin(a) * (D.d / 2 + r)); const o = this.funke.addG(this.Q); this.funke.v3('iTint', o, [1, 1, 1]); this.funke.v4('iData', o, j * .13, 1, 0, 0); fk++; }
        const w = D.w, dd = D.d; if (w * dd < 30) { this.Q.makeScale(w * 1.34, 1, dd * 1.34); this.Q.setPosition(cx, .062, cz); this.blob.add(this.Q); }
        if (P && q.ok) { const s = 1.5 + max(w, dd) * 1.25 + tn * .12, sz = 1.5 + min(w, dd) * 1.25 + tn * .12, oz = def.cap && w * dd < 9 ? dd * .35 : 0; this.Q.makeScale(w >= dd ? s : sz, 1, w >= dd ? sz : s); this.Q.setPosition(cx, .09 + (w * dd > 20 ? .06 : 0), cz + oz); const o2 = this.pool.add(this.Q); if (o2 >= 0) this.pool.v4('iTintA', o2, pc[0], pc[1], pc[2], P[1] * (.5 + tn * .035)); if (tn >= 8) { this.Q.makeScale(w + 1.5, 1, dd + 1.5); this.Q.setPosition(cx, .1, cz); const o3 = this.pool.add(this.Q); if (o3 >= 0) this.pool.v4('iTintA', o3, 1, .72, .2, .7); } }
      }
      e.inst.end(); if (e.glass) e.glass.end(); for (const p of e.parts) p.inst.end();
    }
    for (const q of this.lamps || []) { this.Q.makeScale(q[4] * 6, 1, q[4] * 6); this.Q.setPosition(q[0], .1, q[1]); const o = this.pool.add(this.Q), c = G.lin(q[3]); if (o >= 0) this.pool.v4('iTintA', o, c[0], c[1], c[2], .55); }
    this.umb.forEach(I => I.end()); this.bau.forEach(I => I.end()); this.kran.end(); this.funke.end(); this.blob.end(); this.pool.end();
  }

  /* ---------- Figuren ---------- */
  person(M, look, pose, ph, prop) { this.put(this.folk, M, look); this.folkS.add(M); if (look.style) this.put(this.acc[look.style], M, look); if (look.hat) this.put(this.acc[look.hat], M, look); if (prop) this.put(this.acc[prop], M, look); }
  put(F, M, look) { if (F.n >= F.cap) return; const i = F.add(M), J = this.J, a = look; F.v4('iJ1', i, J[0], J[1], J[2], J[3]); F.v4('iJ2', i, J[4], J[5], J[6], J[7]); F.v4('iC1', i, a.shirt[0], a.shirt[1], a.shirt[2], 0); F.v4('iC2', i, a.pants[0], a.pants[1], a.pants[2], 0); F.v4('iC3', i, a.skin[0], a.skin[1], a.skin[2], 0); F.v4('iC4', i, a.hair[0], a.hair[1], a.hair[2], 0); }
  doFolk(t, dt, k) {
    const S = this.sim, l = this.l, F = this.folk, A = G.ACC, PR = { hammer: A.hammer, cue: A.queue, putt: A.golf, vr: A.vr, laser: A.blaster, sweep: A.besen, repair: A.schluessel, tray: A.laden }; const N = S.vis.length + S.crew.length + 4; F.begin(N); this.folkS.begin(N); for (const q in this.acc) { const I = this.acc[q]; I.begin(I.want ? I.want + 6 : 0); } this.icons.begin(90); const zoomI = this.c.d < 46; const seenV = this.seenV || (this.seenV = new Set()); seenV.clear(); this.sc = this.sc || {};
    for (const v of S.vis) {
      if (v.t < 0 && v.st === 'come') continue; seenV.add(v.id); let r = this.rec.get(v.id); if (!r) { r = { x: v.x, y: .08, z: v.z, a: v.f, key: 0, b: 1, look: G.lookOf(v.id, v.k), ph: (v.id * 1.7) % 9, born: t }; if (S.s.city === 5 && !r.look.hat) r.look.hat = A.glocke; else if (S.s.city === 2 && !r.look.hat && v.id % 3 && r.look.style !== A.kappe) { r.look.style = A.muetze; r.look.hair = G.lin(['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f2679b'][v.id % 5]); } this.rec.set(v.id, r); }
      const play = v.it && (v.st === 'play' || v.st === 'ride') && S.byId.get(v.it), key = play ? v.it * 64 + v.seat + 1 : 0; if (key !== r.key) { r.key = key; r.b = 0; r.fx = r.x; r.fy = r.y; r.fz = r.z; r.fa = r.a; } r.b = min(1, r.b + dt * 2.2); let pose = v.pose, y = .06, x, z, a = v.f, full = false;
      if (play) {
        const it = play, q = this.locs.get(it.id) || this.rt_(it, 0), D = X[it.t], se = T[it.t].seats[v.seat] || T[it.t].seats[0]; l.reset().set(se[0], se[4], se[1], se[2]); if (D.seat) D.seat(l, t, q, v.seat); pose = l.pose || se[3]; if (T[it.t].batch && q.e < 0 && (pose === 'laser')) pose = 'stand'; if (it.t === 'kino' && q.e < 0) pose = 'sit';
        if (pose === 'hide') continue; this.itemMat(it, this.M, t); l.mat(this.Q, r.look.scale / (T[it.t].k || 1)); this.W.multiplyMatrices(this.M, this.Q); full = true; const e = this.W.elements; x = e[12]; y = e[13]; z = e[14];
      } else { x = mix(v.px, v.x, k); z = mix(v.pz, v.z, k); if (z > 40.05) y = .085; }
      const b = ss(0, 1, r.b); if (b < 1) { const hop = sin(b * PI) * min(.5, .1 + abs(y - r.fy) * .3); x = mix(r.fx, x, b); y = mix(r.fy, y, b) + hop; z = mix(r.fz, z, b); if (full) { const e = this.W.elements; e[12] = x; e[13] = y; e[14] = z; } }
      if (!full) { r.a = angLerp(r.a, a, 1 - Math.exp(-dt * 12)); } else r.a = Math.atan2(this.W.elements[8], this.W.elements[10]); const ph = t * (play && (pose === 'hammer' || pose === 'throw' || pose === 'bowl' || pose === 'putt') ? 1 : .94 + (v.id % 7) * .02) + (play && (pose === 'hammer' || pose === 'throw' || pose === 'bowl' || pose === 'putt') ? 0 : r.ph);
      let pp = ph; if (play && pose === 'hammer') pp = t + this.locs.get(play.id).seed / .62; if (play && pose === 'throw') pp = t + this.locs.get(play.id).seed / .7; if (play && pose === 'bowl') pp = t + (this.locs.get(play.id).seed + (v.seat >> 1) * .43) / .28; if (play && pose === 'putt') pp = t + (this.locs.get(play.id).seed + v.seat * .27) / .22;
      if (v.pose === 'walk' && !play && hypot(v.x - v.px, v.z - v.pz) < .004) pose = 'stand';
      const lift = G.pose(this.J, pose, pp); r.x = x; r.y = y; r.z = z; if (!full) { const s = r.look.scale * ss(0, .5, t - r.born + .1); this.W.makeRotationY(r.a); this.W.scale(this.V.set(s, s, s)); this.W.setPosition(x, y + lift, z); } else if (lift) this.W.elements[13] += lift;
      this.person(this.W, r.look, pose, pp, PR[pose] || (v.k === 'party' && !play && v.id % 2 ? A.ballon : 0)); if (v.ic && zoomI && this.icons.n < 80) this.iconAt(x, y + .95 * r.look.scale, z, v.ic, .42);
    }
    if (this.rec.size > seenV.size + 30) for (const id of this.rec.keys()) if (!seenV.has(id)) this.rec.delete(id);
    for (const c of S.crew) {
      let r = this.recC.get(c.id); if (!r) this.recC.set(c.id, r = { x: c.x, y: .06, z: c.z, a: c.f, look: G.staffLook(c.r, c.id), ph: c.id * 2.1 }); const x = mix(c.px, c.x, k), z = mix(c.pz, c.z, k); let pose = c.pose; if ((pose === 'walk' || pose === 'tray') && hypot(c.x - c.px, c.z - c.pz) < .004) pose = c.r === 'kellner' ? 'tray' : 'stand'; r.x = x; r.z = z; r.y = z > 40.05 ? .085 : .06; r.a = angLerp(r.a, c.f, 1 - Math.exp(-dt * 12)); const lift = G.pose(this.J, pose, t + r.ph), s = r.look.scale; if (pose === 'tray' && hypot(c.x - c.px, c.z - c.pz) < .004) this.J[0] = this.J[1] = 0; this.W.makeRotationY(r.a); this.W.scale(this.V.set(s, s, s)); this.W.setPosition(x, r.y + lift, z); this.person(this.W, r.look, pose, t, PR[pose] || (c.r === 'kellner' ? A.laden : c.r === 'putz' ? A.besen : 0)); if (this.selC === c.id) this.iconAt(x, r.y + 1, z, 6, .4);
      if (c.r === 'anim' && c.st === 'show') { const q = 1.15 + (t * .7 + c.id * .37) % 1 * .9, R = q; this.Q.makeScale(R * 2, 1, R * 2); this.Q.setPosition(x, .1, z); this.auraN = (this.auraN || 0); if (!this.aura) { const gg = new THREE.RingGeometry(.47, .5, 48).rotateX(-PI / 2); this.auraM = new THREE.MeshBasicMaterial({ color: '#ffc83d', transparent: true, opacity: .4, depthWrite: false }); Object.assign(this.auraM, keepA); this.aura = new Inst(this, gg, this.auraM, 6, { attrs: {}, cast: false, recv: false, order: 2 }); } (this.auraQ || (this.auraQ = [])).push(this.Q.clone()); }
    }
    if (this.aura) { this.aura.begin(); (this.auraQ || []).forEach(m => this.aura.add(m)); this.aura.end(); this.auraQ = []; } F.end(); this.folkS.end(); for (const q in this.acc) { const I = this.acc[q]; I.want = I.n; I.end(); }
  }
  iconAt(x, y, z, i, s) { const o = this.icons.add(this.Q.identity()); if (o < 0) return; this.icons.v4('iPos', o, x, y, z, s); const b = this.icons.a.iIc.array; b[o * 2] = i; b[o * 2 + 1] = 0; }

  /* ---------- Straße, Bus, Eisenbahn ---------- */
  doStreet(t, dt) {
    const city = this.sim.s.city, moon = city === 5, L = this.traffic, X0 = -46, X1 = 98; if (!L.length) for (let i = 0; i < 18; i++) L.push({ l: i % 2, x: X0 + 4 + i * 7.9, v: 3, c: i % 9, i, sp: 2.7 + (i * 7 % 5) * .22 });
    const rc = G.railCurve(city), len = this.railLen || (this.railLen = rc.getLength()); this.trainS = (this.trainS + dt * 4.4) % len; const V = this.V, at = s => { rc.getPointAt(((s / len) % 1 + 1) % 1, V); return [V.x, V.z]; }, ry = G.RAILY[city];
    const pos = []; for (let i = 0; i < 6; i++) { const a = at(this.trainS - i * 2.02 + .55), b = at(this.trainS - i * 2.02 - .55); pos.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[0] - b[0], a[1] - b[1])]); } const zu = this.L.schranken.filter(x => pos.some(p => abs(p[0] - x) < 6 && abs(p[1] - 44.5) < 8));
    this.zug[0].begin(1); this.zug[1].begin(6); pos.forEach((p, i) => { const I = this.zug[i || ry ? 1 : 0]; this.Q.makeRotationY(p[2]); this.Q.setPosition(p[0], .12 + (ry ? ry - .02 : 0), p[1]); const o = I.addG(this.Q); I.v3('iTint', o, G.lin(ry ? ['#e4e9f2', '#59c9b0', '#e4e9f2'][city - 3] : ['#e3342b', '#1d56d8', '#ffc83d', '#1aa6a0', '#f58024', '#7a3fb3'][i])); I.v4('iData', o, .3, 1, 0, 0); }); this.zug.forEach(z => z.end());
    if (this.busT >= 0) this.busT += dt; const bt = this.busT; let bx = null; if (bt >= 0) { bx = bt < 4 ? mix(84, 25.8, 1 - (1 - bt / 4) ** 2.2) : bt < 12 ? 25.8 : 25.8 - (bt - 12) ** 2 * 1.6; if (bx < -40) { this.busT = -1; bx = null; } }
    this.car.begin(L.length); for (const c of L) { const d = c.l ? -1 : 1; let v = c.sp; for (const o of L) if (o !== c && o.l === c.l) { const g = (o.x - c.x) * d; if (g > 0 && g < 2.9) v = min(v, max(0, (g - 2.1) * 3)); } if (bx !== null && c.l) { const g = (bx + 2.2 - c.x) * -1; if (g > 0 && g < 3.4) v = min(v, max(0, (g - 1.6) * 2)); }
      for (const x of zu) { const g = (x - c.x) * d; if (g > 1.4 && g < 4) v = min(v, max(0, (g - 2.4) * 3)); } c.v += (v - c.v) * min(1, dt * 5); c.x += c.v * d * dt; if (d > 0 ? c.x > X1 : c.x < X0) c.x = d > 0 ? X0 : X1; if (moon && c.i % 4) continue; this.Q.makeRotationY(d * PI / 2); this.Q.setPosition(c.x, .034, c.l ? 43.35 : 45.65); const o = this.car.addG(this.Q); this.car.v3('iTint', o, G.lin(city === 3 && c.i % 3 === 0 ? '#ffc83d' : ['#c93c32', '#fbf7f0', '#2f5fb8', '#e8b43a', '#2f9a94', '#8f8996', '#e07a34', '#6f4a9a', '#57a6d0'][c.c])); this.car.v4('iData', o, .2, 1, 0, 0); } this.car.end();
    this.bus.begin(); if (bx !== null) { this.Q.makeRotationY(-PI / 2); this.Q.setPosition(bx, .034, 43.25); const o = this.bus.add(this.Q); this.bus.v3('iTint', o, G.lin('#e3342b')); this.bus.v4('iData', o, .5, 1, 0, 0); } this.bus.end(); this.doLand(t);
  }

  /* ---------- Münzen, Konfetti, Müll, Symbole ---------- */
  burst(x, y, z, n, cols, o = {}) { for (let i = 0; i < n && this.parts.length < 330; i++) { const a = Math.random() * T2, v = (o.v || 2) * (.4 + Math.random() * .8); this.parts.push({ x, y, z, vx: cos(a) * v, vz: sin(a) * v, vy: (o.up || 3) * (.5 + Math.random() * .8), l: 0, d: (o.d || .9) * (.7 + Math.random() * .6), s: (o.s || 1) * (.5 + Math.random() * .8), c: G.lin(cols[Math.random() * cols.length | 0]), g: o.g === undefined ? 9 : o.g, w: Math.random() * 9 }); } }
  event(e) {
    const S = this.sim, it = e.i && S.byId.get(e.i), t = this.time; const c = it && S.D.get(it.id) && S.D.get(it.id).c;
    if (e.k === 'pay') { const x = c ? c[0] : e.x, z = c ? c[1] : e.z, h = it ? min(T[it.t].h, 2.4) + .1 : 1; if (x !== undefined && this.coins.length < 54) this.coins.push({ x: x + (Math.random() - .5) * .3, y: h, z: z + (Math.random() - .5) * .3, l: 0 }); }
    else if (e.k === 'build' && it) { this.pops.set(it.id, { k: 'build', t }); setTimeout(() => { const D = S.D.get(it.id); if (!D) return; const w = D.w, d = D.d, x0 = D.c[0] - w / 2, z0 = D.c[1] - d / 2; for (let i = 0; i < 12 + min(60, w * d); i++) { const s = Math.random() < .5; this.burst(x0 + (s ? Math.random() * w : (Math.random() < .5 ? 0 : w)), .1, z0 + (s ? (Math.random() < .5 ? 0 : d) : Math.random() * d), 1, ['#f3e6cf', '#d8cfca', '#fff'], { v: .9, up: .8, d: .5, s: .9, g: 2 }); } this.shake = .35; }, 320); }
    else if (e.k === 'moved' && it) this.pops.set(it.id, { k: 'build', t: t - .2 });
    else if (e.k === 'up' && it && e.m && !(it.l % G.STEP)) { const c1 = c, F = () => { const L = ['#' + new Col().setRGB(...this.lack(it)).getHexString(THREE.SRGBColorSpace), '#ffc83d', '#fff']; for (let i = 0; i < 3; i++) this.burst(c1[0] + (i - 1) * .3, min(T[it.t].h, 2) * .7, c1[1], 24, L, { v: 3, up: 4.6, d: 1.2 }); this.shake = max(this.shake, .3); }; this.pops.set(it.id, { k: 'tier', t }); this.burst(c[0], .3, c[1], 16, ['#ffc83d', '#fff0b0'], { v: 1.8, up: 2.2 }); setTimeout(F, 860); }
    else if ((e.k === 'bau' || e.k === 'projekt') && it) { const D = S.D.get(it.id); if (D) for (let i = 0; i < (e.k === 'projekt' ? 12 : 5); i++) this.burst(D.c[0] + (Math.random() - .5) * D.w, .8, D.c[1] + (Math.random() - .5) * D.d, 24, e.k === 'projekt' ? ['#ffc83d', '#e3342b', '#fff', '#59f0c8', '#f2679b'] : ['#d8cfca', '#ffc83d', '#fff'], { v: 2.6, up: 5, d: 1.5, s: 1.4 }); this.shake = .8; if (e.k === 'projekt') this.pops.set(it.id, { k: 'build', t }); }
    else if (e.k === 'spec' && it) { this.pops.set(it.id, { k: 'up', t }); this.burst(c[0], min(T[it.t].h, 2), c[1], 40, ['#59f0c8', '#fff', '#ffc83d'], { v: 2.4, up: 4.4 }); }
    else if (e.k === 'fund' && this.coinPos) { }
    else if (e.k === 'up' && it) { this.pops.set(it.id, { k: 'up', t }); this.burst(c[0], min(T[it.t].h, 2), c[1], e.m ? 46 : 10, e.m ? ['#ffc83d', '#e3342b', '#1d56d8', '#fff', '#f2679b'] : ['#ffc83d', '#fff0b0'], { v: e.m ? 2.8 : 1.4, up: e.m ? 5 : 2.6 }); }
    else if (e.k === 'tap' && it) { this.pops.set(it.id, { k: 'tap', t }); this.burst(c[0], .9, c[1], 6, ['#ffc83d', '#ff8a3d'], { v: 1.6, up: 2, d: .4, s: .6 }); }
    else if (e.k === 'fixed' && it) { this.pops.set(it.id, { k: 'up', t }); this.burst(c[0], 1, c[1], 14, ['#59f0c8', '#fff', '#ffc83d'], { v: 1.5, up: 2.8 }); }
    else if (e.k === 'sold') this.burst(e.x, .5, e.z, 24, ['#ffc83d', '#fff0b0', '#e3ac3c'], { v: 1.8, up: 3.4 });
    else if (e.k === 'clean') this.burst(e.x, .1, e.z, 5, ['#bfe9ff', '#fff'], { v: .8, up: 1.4, d: .5, s: .6, g: 3 });
    else if (e.k === 'coinget') this.burst(e.x, .6, e.z, 40, ['#ffc83d', '#ffe9a8', '#e3ac3c'], { v: 2.6, up: 5, d: 1.1 });
    else if (e.k === 'plot') { const [x, z, w, d] = G.PLOTS[e.p].r; for (let i = 0; i < 9; i++) this.burst(x + Math.random() * w, .6, z + Math.random() * d, 14, ['#f3e6cf', '#d8cfca', '#ffc83d', '#e3342b', '#fff'], { v: 2.6, up: 4.6, d: 1.3, s: 1.6 }); this.shake = .8; }
    else if (e.k === 'level') { for (let i = 0; i < 4; i++) this.burst(this.c.x + (Math.random() - .5) * 8, 2.6, this.c.z + (Math.random() - .5) * 6, 26, ['#ffc83d', '#e3342b', '#1d56d8', '#fff', '#f2679b', '#1aa6a0'], { v: 2.8, up: 4, d: 1.7 }); }
    else if (e.k === 'bus') this.busT = 0;
  }
  doFx(t, dt, k) {
    const S = this.sim, q = this.Q, V = this.V; if (this.shake > 0) { this.shake = max(0, this.shake - dt * 2.4); if (!this.calm) { this.cam.position.y += sin(t * 70) * this.shake * .08; this.cam.updateMatrixWorld(); } }
    this.coinI.begin(); for (let i = this.coins.length - 1; i >= 0; i--) { const c = this.coins[i]; c.l += dt; const p = c.l / .75; if (p >= 1) { this.coins.splice(i, 1); continue; } const s = p < .15 ? p / .15 : p > .75 ? (1 - p) * 4 : 1, z = cl(this.c.d / 26, 1, 2.4) * s; q.makeRotationY(c.l * 11); q.scale(V.set(z, z, z)); q.setPosition(c.x, c.y + sin(min(1, p * 1.25) * PI * .5) * .85, c.z); const o = this.coinI.add(q); if (o >= 0) { this.coinI.v4('iData', o, 0, 1, 0, 0); } } this.coinI.end();
    this.bits.begin(); for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.l += dt; if (p.l >= p.d) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .07) { p.y = .07; p.vy *= -.35; p.vx *= .7; p.vz *= .7; } const s = p.s * (1 - (p.l / p.d) ** 3); q.makeRotationFromEuler(this.eu || (this.eu = new THREE.Euler())); this.eu.set(p.w + p.l * 7, p.w * 2 + p.l * 5, 0); q.scale(V.set(s, s, s)); q.setPosition(p.x, p.y, p.z); const o = this.bits.add(q); if (o < 0) continue; this.bits.v3('iTint', o, p.c); this.bits.v4('iData', o, 0, 1, 0, 0); } this.bits.end();
    const by = [0, 0, 0, 0]; for (const I of this.trashI) I.begin(60); for (const p of S.s.trash) { const I = this.trashI[p[3] & 3]; q.makeRotationY(p[0] * 2.3); q.scale(V.set(1.25, 1.25, 1.25)); q.setPosition(p[1], .06, p[2]); const o = I.add(q); if (o >= 0) { I.v3('iTint', o, [1, 1, 1]); I.v4('iData', o, 0, 1, 0, 0); } } for (const I of this.trashI) I.end();
    this.bigCoin.begin(); if (S.coin) { const c = S.coin, x = mix(c.px, c.x, k), z = mix(c.pz, c.z, k), a = Math.atan2(c.x - c.px, c.z - c.pz); this.coinA = angLerp(this.coinA || 0, hypot(c.x - c.px, c.z - c.pz) > .001 ? a : this.coinA || 0, .2); this.coinPos = [x, z]; q.makeRotationY(this.coinA); q.multiply(this.M.makeTranslation(0, .46, 0)); q.multiply(this.M.makeRotationX(t * 2.7)); q.multiply(this.M.makeTranslation(0, -.46, 0)); const e = q.elements; e[12] += x; e[13] += .06; e[14] += z; const o = this.bigCoin.add(q); this.bigCoin.v4('iData', o, 0, 1, 0, .3 + .3 * sin(t * 8)); this.iconAt(x, 1.25 + sin(t * 5) * .06, z, 12, 0); } else this.coinPos = null; this.bigCoin.end();
    // Hinweise über Geräten
    const bob = sin(t * 4.5) * .05, zs = cl(this.c.d / 30, .8, 2.3); for (const it of S.s.items) { const d = S.D.get(it.id); if (!d) continue; const h = min(T[it.t].h * (T[it.t].k || 1), 3.4) + .25 + bob; if (it.ph && it.ph < 4) this.iconAt(d.c[0], 3.2 + bob, d.c[1], 14, 1.1 * zs); else if (it.b) this.iconAt(d.c[0], h, d.c[1], 3, .62 * zs); else if (!d.reach) this.iconAt(d.c[0], h, d.c[1], 10, .55 * zs); }
    if (this.hint) { const d = S.D.get(this.hint), it = S.byId.get(this.hint); if (d && it) this.iconAt(d.c[0], T[it.t].h * (T[it.t].k || 1) + .3 + bob * 2, d.c[1], 11, .8 * zs); }
    if (S.s.black > 0) this.iconAt(G.FUSE[0], 1.5 + bob * 2, G.FUSE[1], 12, 1.0 * zs); this.icons.end();
  }

  /* ---------- Baumodus ---------- */
  setGhost(g) {
    this.ghost = g; if (g && (!this.gm || this.gm.t !== g.t)) { if (this.gm) { this.scene.remove(this.gm.o); } const e = this.items[g.t], o = new THREE.Group(); const mk = (geo, d) => { const at = geo.clone(), m = new THREE.InstancedMesh(at, this.mGhost, 1); at.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(G.lin(d)), 3)); at.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array([.4, 1, 0, 0]), 4)); m.setMatrixAt(0, new M4()); m.frustumCulled = false; m.renderOrder = 6; m.castShadow = true; return m; }; const D = X[g.t]; o.add(mk(e.geo, D.tints[0])); this.scene.add(o); this.gm = { t: g.t, o, parts: [] }; for (const p of e.parts) for (let j = 0; j < p.p.n; j++) { const m = mk(p.inst.geo, p.p.tint ? p.p.tint(j) : D.tints[0]); this.gm.parts.push([m, p.p, j]); o.add(m); } }
    if (!g && this.gm) { this.scene.remove(this.gm.o); this.gm.o.traverse(m => { if (m.isInstancedMesh) { m.geometry.dispose(); m.dispose(); } }); this.gm = null; }
  }
  /* Plätze zeigen. slotMode: { s: Größe, t: Gerät, ziel: Platz-Id, von: Platz-Id, tausch: 1 } */
  doBuild(t) {
    const S = this.sim, g = this.ghost, M = this.slotMode, I = this.slotI; I.begin(); const zoom = cl((70 - this.c.d) / 30, .25, 1);
    if (g) { const p = S.slot.get(g.p), d = T[g.t], L = p && G.lage(g.t, p); if (L) { const o = this.gm.o, k = d.k || 1; g.vx = g.vx === undefined ? L.c[0] : g.vx + (L.c[0] - g.vx) * .3; g.vz = g.vz === undefined ? L.c[1] : g.vz + (L.c[1] - g.vz) * .3; o.position.set(g.vx, .16 + sin(t * 4) * .04, g.vz); o.rotation.y = (d.turn || 0) * PI / 2; o.scale.setScalar(k); const q = { e: -1, on: 0, seed: .3, dur: 10, ok: 1 }; for (const [m, p, j] of this.gm.parts) { this.l.reset(); p.upd(this.l, t, q, j); m.visible = !this.l.hid; this.l.mat(this.Q); m.setMatrixAt(0, this.Q); m.instanceMatrix.needsUpdate = true; } } }
    for (const p of S.slots) {
      if (!S.s.plots.includes(p.plot)) continue; const it = S.auf.get(p.id), frei = !it || M && M.von === p.id; let on = 0, c = [1, 1, 1], pl = 1;
      if (M) { if (M.s && M.s !== p.s) { if (it) continue; on = 0; c = [.55, .5, .6]; pl = 0; } else if (frei) { on = 1; c = M.ziel === p.id ? [1, .78, .24] : [.35, 1, .6]; } else if (M.tausch && !(it.ph)) { on = 1; c = M.ziel === p.id ? [1, .78, .24] : [.45, .75, 1]; pl = 0; } else continue; if (M.ziel === p.id && g) pl = 0; }
      else if (it) continue;
      const e = on ? .1 + .05 * sin(t * 5) : 0; this.Q.makeScale(p.w + e, 1, p.d + e); this.Q.setPosition(p.x + p.w / 2, it && !frei ? .1 : .07, p.z + p.d / 2); const o = I.addG(this.Q); I.v4('iS', o, p.w + e, p.d + e, .035 + on * .015 + (1 - zoom) * .03, on); I.v4('iF', o, c[0], c[1], c[2], pl);
    }
    I.end();
    const s = this.sel && !g && S.byId.get(this.sel), D = s && S.D.get(s.id); this.selQ.visible = !!D; if (D) { const p = 1.1 + sin(t * 5) * .025; this.selQ.position.set(D.c[0], .1, D.c[1]); this.selQ.scale.set(D.w * p + .15, D.d * p + .15, 1); }
  }
  /* Wetter und Schnee: fällt um die Kamera herum, wird vom Dach nicht aufgehalten (die Halle ist offen gebaut) */
  wetter(t, dt) {
    const s = this.sim.s, r = s.rg || {}, regen = s.city === 1 && r.w === 'regen', wolken = s.city === 1 && r.w === 'wolken', flock = s.city === 2 ? (r.p === 2 ? 1 : r.p === 1 ? .5 : .25) : 0, k = min(1, dt * .8);
    this.nass += ((regen ? 1 : 0) - this.nass) * k; this.flock += (flock - this.flock) * k; this.trueb += ((regen ? .9 : wolken ? .55 : 0) - this.trueb) * k; const c = this.c, R = cl(c.d * .75, 9, 34), f = this.quality ? 1 : .5;
    const los = (I, n, v, dx, h, gr) => { I.begin(); for (let i = 0; i < n; i++) { const a = (i * 127.1) % 1, b = (i * .6180339) % 1, e = (i * .7548777) % 1, y = h - ((t * v * (.85 + a * .3) + e * h) % h), x = c.x + ((b + (h - y) * dx / (2 * R) + (gr ? sin(t * .8 + i) * .01 : 0)) % 1 - .5) * 2 * R, z = c.z + (((i * .3819) % 1) - .5) * 2 * R; this.Q.makeScale(gr || 1, gr || 1, gr || 1); this.Q.setPosition(x, y, z); const o = I.add(this.Q); if (o < 0) break; I.v3('iTint', o, [1, 1, 1]); I.v4('iData', o, a, 1, 0, 0); } I.end(); };
    los(this.regen, this.nass > .02 ? floor(this.nass * 250 * f) : 0, 15, .6, min(13, c.d * .5)); los(this.schnee, this.flock > .02 ? floor(this.flock * 250 * f) : 0, 1.7, .9, min(13, c.d * .5), cl(c.d / 26, .8, 1.9));
  }

  /* ---------- Katalogbilder ---------- */
  /* Fotostudio für Karten: Szene mit Licht, mk() stellt ein Teil hinein */
  studio() { const sc = new THREE.Scene(); sc.environment = this.env; const sun = new THREE.DirectionalLight('#fff4e0', 2.6); sun.position.set(-4, 8, 6); sc.add(sun, new THREE.HemisphereLight('#fff', '#d9b89c', 1.2)); const mk = (geo, c, M) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) if (k !== 'iTint' && k !== 'iData') g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(G.lin(c)), 3)); g.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array([.2, 1, 0, 0]), 4)); const m = new THREE.InstancedMesh(g, this.mToy, 1); m.setMatrixAt(0, M || new M4()); m.frustumCulled = false; sc.add(m); }; return { sc, mk }; }
  thumb(t, w, h, bg, stufe = 0) {
    const D = X[t], def = T[t], { sc, mk } = this.studio(); 
    const e = this.items[t], tn = def.pay ? stufe : 0, tc = tn ? G.lackVon(0, tn) : D.tints[0], oben = tn > 5 ? .62 : tn > 2 ? .42 : 0, hh = def.h + oben * (def.w <= 1.05 ? 1 : min(2.1, .8 + def.w * .17)); mk(e.geo, tc); if (tn > 1) mk(this.umbau(t, tn).geo, tc); for (const p of e.parts) for (let j = 0; j < p.p.n; j++) { this.l.reset(); p.p.upd(this.l, 3.3, { e: def.batch && t !== 'rakete' ? def.dur * .3 : -1, on: 1, seed: .3, dur: def.dur || 10, ok: 1 }, j); if (this.l.hid) continue; mk(p.inst.geo, p.p.tint ? p.p.tint(j) : tc, this.l.mat(new M4())); }
    return this.foto(sc, def.w, def.d, hh, w, h, bg, def.n);
  }
  /* Kleinteil aus einem Bauplan: [bauen, Breite, Tiefe, Höhe] */
  klein(P, w, h, bg) { const { sc, mk } = this.studio(), m = new G.Mold(); P[0](m); mk(m.geo(), '#ffffff'); return this.foto(sc, P[1], P[2], P[3], w, h, bg, ''); }
  foto(sc, bw, bd, hh, w, h, bg, name) {
    const gross = bw * bd > 20;
    const R = hypot(bw, bd, hh) / 2, cam = new THREE.PerspectiveCamera(24, w / h, .1, 200), a = .55, b = gross ? .72 : .5, dist = R / Math.tan(12 * PI / 180) * (gross ? .92 : 1.02); cam.position.set(sin(a) * cos(b) * dist, sin(b) * dist + hh * .44, cos(a) * cos(b) * dist); cam.lookAt(0, hh * .44, 0); cam.updateMatrixWorld();
    const q = 2, rt = new THREE.WebGLRenderTarget(w * q, h * q, { samples: this.msaa, colorSpace: THREE.SRGBColorSpace, type: THREE.UnsignedByteType }), n0 = U.uNight.value, ei = this.mToy.envMapIntensity; U.uNight.value = .15; this.mToy.envMapIntensity = .4; sc.background = new Col(bg); this.r.setRenderTarget(rt); this.r.clear(); this.r.render(sc, cam); const px = new Uint8Array(w * q * h * q * 4); this.r.readRenderTargetPixels(rt, 0, 0, w * q, h * q, px); this.r.setRenderTarget(null); rt.dispose(); U.uNight.value = n0; this.mToy.envMapIntensity = ei; sc.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
    const c = document.createElement('canvas'); c.width = w * q; c.height = h * q; const x = c.getContext('2d'), im = x.createImageData(w * q, h * q); for (let y = 0; y < h * q; y++) { const s = (h * q - 1 - y) * w * q * 4; im.data.set(px.subarray(s, s + w * q * 4), y * w * q * 4); } let any = 0; for (let i = 3; i < im.data.length; i += 4) { im.data[i] = 255; any |= im.data[i - 1] | im.data[i - 2]; } if (any) x.putImageData(im, 0, 0); else { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#2b1630'; x.font = '700 34px Archivo, sans-serif'; x.textAlign = 'center'; x.fillText(name || '', c.width / 2, c.height / 2, c.width * .9); } return c;
  }
}

G.View = View; G.Loc = Loc; G.U = U;
})();
