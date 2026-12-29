// 街・エフェクト・音
const T = window.THREE;
const $ = id => document.getElementById(id);
if (!T) { $('load').textContent = '読み込みに失敗しました。通信を確認して開き直してください。'; throw new Error('three.js missing'); }
T.ColorManagement.enabled = false;
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const col = h => new T.Color(h);

const STAGES = [
  { name: 'ノイズ', sub: '騒音の番人', place: '高架下', mural: '爆音', a: '#ff2f7d', b: '#1fe0ff', c: '#e6ff2a', sky: ['#07131d', '#0d3a4a'], hint: '音の波は、回避かジャンプで抜けられる' },
  { name: 'シグナル', sub: '赤しか知らない剣士', place: '交差点', mural: '全進', a: '#ff5a1f', b: '#2dff9a', c: '#ffe02e', sky: ['#160b12', '#56202a'], hint: '最後の一撃だけ、遅れてくる' },
  { name: 'ミカド', sub: '夜を独り占めする王', place: '屋上', mural: '夜明', a: '#1fe0ff', b: '#ff3fa8', c: '#fff04a', sky: ['#06141c', '#0a5a66'], hint: '足元が光ったら、看板が落ちてくる' }
];

const canvas = $('c');
const ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
ren.outputColorSpace = T.LinearSRGBColorSpace;
let pr = Math.min(devicePixelRatio || 1, 2);
ren.setPixelRatio(pr);
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(36, 1, .5, 300);

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+7.)*.15;}`;
const U = { t: { value: 0 }, slow: { value: 0 }, A: { value: col('#fff') }, B: { value: col('#fff') }, C: { value: col('#fff') }, S0: { value: col('#000') }, S1: { value: col('#000') }, reveal: { value: 0 }, kind: { value: 0 } };
const shader = (vs, fs, o = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: NOISE + fs }, o));

// ---- 空 ----
const sky = new T.Mesh(new T.PlaneGeometry(2, 2), shader(
  `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}`,
  `varying vec2 v;uniform vec3 S0,S1,A;uniform float t;
  void main(){float h=smoothstep(.3,.95,v.y);vec3 c=mix(S1,S0,h);
  float cl=fbm(vec2(v.x*3.+t*.01,v.y*7.));c=mix(c,c*1.5+A*.06,step(.56,cl)*(1.-h)*.6);
  float d=hash(floor(gl_FragCoord.xy/3.));c+=step(.9985,d)*h*.8;gl_FragColor=vec4(c,1.);}`,
  { uniforms: { S0: U.S0, S1: U.S1, A: U.A, t: U.t }, depthWrite: false, depthTest: false }));
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

// ---- 月(網点) ----
const moon = new T.Mesh(new T.PlaneGeometry(26, 26), shader(
  `varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  `varying vec2 v;uniform vec3 C,A;void main(){float r=length(v);if(r>1.)discard;
  vec2 g=fract(v*16.)-.5;float sh=smoothstep(-.7,.9,v.x*.7-v.y*.8);float d=step(length(g),sh*.62);
  float cr=step(.62,fbm(v*3.+5.));vec3 c=mix(C,A,d*.85);c=mix(c,c*.86,cr);gl_FragColor=vec4(c,1.);}`,
  { uniforms: { C: U.C, A: U.A }, transparent: true, depthWrite: false }));
moon.position.set(13, 27, -90); moon.renderOrder = -9; scene.add(moon);

// ---- ビル群 ----
const bldMat = shader(
  `varying vec3 w,n;varying float id;void main(){vec4 p=instanceMatrix*vec4(position,1.);w=p.xyz;n=normal;id=instanceMatrix[3][0]*7.3+instanceMatrix[3][2];gl_Position=projectionMatrix*modelViewMatrix*p;}`,
  `varying vec3 w,n;varying float id;uniform vec3 A,B,C,S0,S1;uniform float t;
  void main(){float far=clamp(-(w.z+8.)/62.,0.,1.);vec3 base=mix(vec3(.035,.05,.07),S1*.85,far*.9);
  vec2 q=abs(n.x)>.5?w.zy:w.xy;vec2 s=vec2(1.15,1.5);vec2 c=floor(q/s),f=fract(q/s);
  float on=step(.6,hash(c+floor(id)));float win=step(.16,f.x)*step(f.x,.84)*step(.2,f.y)*step(f.y,.78);
  float k=hash(c*1.7+id);vec3 wc=k<.62?mix(C,vec3(1.,.9,.7),.55):(k<.84?B:A);
  vec3 col=base;if(abs(n.y)<.5){col=mix(col,wc*mix(.72,.42,far),on*win);col=mix(col,base*.6,(1.-on)*win*.7);}
  if(abs(n.x)>.5)col*=.6;col+=A*.12*exp(-max(w.y,0.)*.25);gl_FragColor=vec4(col,1.);}`,
  { uniforms: { A: U.A, B: U.B, C: U.C, S0: U.S0, S1: U.S1, t: U.t } });

// ---- 地面 ----
const ground = new T.Mesh(new T.PlaneGeometry(120, 44).rotateX(-Math.PI / 2).translate(0, 0, 13), shader(
  `varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  `varying vec3 w;uniform vec3 A,B,C,S1;uniform float t,slow,kind;
  void main(){vec2 p=w.xz;float n=fbm(p*1.6);vec3 c=mix(vec3(.05,.065,.085),vec3(.1,.12,.15),n);
  if(kind<.5){vec2 g=abs(fract(p/vec2(3.,3.))-.5);c*=1.-.45*step(.487,max(g.x,g.y));}
  else if(kind<1.5){float z=step(.5,fract(p.x/2.2))*step(1.6,p.y)*step(p.y,9.);c=mix(c,vec3(.72,.74,.74)*(.75+.3*n),z*step(.22,vn(p*5.)));}
  else{vec2 g=abs(fract(p/vec2(1.6,1.6))-.5);c=mix(c,S1*.5,.35);c*=1.-.4*step(.47,max(g.x,g.y));}
  float wet=smoothstep(.42,.6,fbm(p*vec2(.45,.7)+9.));
  float s1=pow(vn(vec2(p.x*.7+sin(p.y*3.+t)*.06,1.)),3.),s2=pow(vn(vec2(p.x*.55+20.+sin(p.y*4.-t)*.06,4.)),3.),s3=pow(vn(vec2(p.x*.8+50.,8.)),4.);
  float fade=smoothstep(15.,-4.,p.y);c+=(A*s1*1.5+B*s2*1.4+C*s3*1.1)*fade*(.28+wet*.8);
  c+=A*.22*exp(-abs(p.y+4.6)*.8);
  float bx=smoothstep(9.,24.,abs(p.x));c*=1.-bx*.6;
  c=mix(c,mix(A*.35,B*.8,step(.5,fract(p.x*.5+p.y*.5))*step(.5,vn(p*2.))),slow*.75);
  gl_FragColor=vec4(c,1.);}`,
  { uniforms: { A: U.A, B: U.B, C: U.C, S1: U.S1, t: U.t, slow: U.slow, kind: U.kind } }));
ground.renderOrder = -5; scene.add(ground);

// ---- 文字テクスチャ ----
const DISP = '"Dela Gothic One","Hiragino Kaku Gothic StdN","Noto Sans CJK JP",sans-serif';
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c) { const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; }
function splatPath(x, r, cx, cy, n = 11) {
  x.beginPath(); x.arc(cx, cy, r * .55, 0, 7); x.fill();
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-.25, .25), l = r * rnd(.55, 1), w = r * rnd(.07, .17); x.beginPath(); x.moveTo(cx + Math.cos(a - .3) * r * .5, cy + Math.sin(a - .3) * r * .5); x.quadraticCurveTo(cx + Math.cos(a) * l * .6, cy + Math.sin(a) * l * .6, cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.quadraticCurveTo(cx + Math.cos(a) * l * .6, cy + Math.sin(a) * l * .6, cx + Math.cos(a + .3) * r * .5, cy + Math.sin(a + .3) * r * .5); x.fill(); x.beginPath(); x.arc(cx + Math.cos(a) * l * .93, cy + Math.sin(a) * l * .93, w * .7, 0, 7); x.fill(); }
}
function muralTex(s) {
  const W = 1024, H = 512, [c, x] = cv(W, H);
  x.fillStyle = s.b; splatPath(x, 235, 190, 270, 15); x.fillStyle = s.c; splatPath(x, 240, 830, 250, 15); x.fillStyle = s.a; splatPath(x, 225, 520, 250, 17);
  x.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(rnd(W), rnd(H), rnd(2, 10), 0, 7); x.fill(); }
  // 網点
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#0a0d1455'; for (let i = 0; i < 64; i++)for (let j = 0; j < 32; j++) { const r = 7 * clamp((j - 14) / 16, 0, 1); if (r > .5) { x.beginPath(); x.arc(i * 16 + (j % 2) * 8, j * 16, r, 0, 7); x.fill(); } }
  x.globalCompositeOperation = 'source-over'; x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  [...s.mural].forEach((ch, i) => {
    x.save(); x.translate(300 + i * 415, 258 + (i ? 18 : -12)); x.rotate(i ? .09 : -.12); x.transform(1, 0, -.14, 1, 0, 0); x.font = '360px ' + DISP;
    x.strokeStyle = '#0a0d14'; x.lineWidth = 74; x.strokeText(ch, 16, 18); x.strokeStyle = '#fff'; x.lineWidth = 50; x.strokeText(ch, 0, 0); x.strokeStyle = '#0a0d14'; x.lineWidth = 26; x.strokeText(ch, 0, 0);
    const g = x.createLinearGradient(0, -170, 0, 170); g.addColorStop(0, s.c); g.addColorStop(.48, s.c); g.addColorStop(.5, s.a); g.addColorStop(1, s.a); x.fillStyle = g; x.fillText(ch, 0, 0);
    x.globalAlpha = .9; x.strokeStyle = '#fff'; x.lineWidth = 7; x.setLineDash([60, 900]); x.strokeText(ch, -5, -7); x.setLineDash([]); x.restore();
  });
  for (let i = 0; i < 16; i++) { const X = rnd(70, 950), l = rnd(30, 120); x.fillStyle = pick([s.a, s.c, s.b]); x.beginPath(); x.roundRect(X, 390, 9, l, 5); x.fill(); x.beginPath(); x.arc(X + 4.5, 390 + l, 8, 0, 7); x.fill(); }
  x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineCap = 'round'; x.beginPath(); x.moveTo(420, 70); x.lineTo(450, 22); x.lineTo(482, 58); x.lineTo(512, 12); x.lineTo(542, 58); x.lineTo(574, 22); x.lineTo(604, 70); x.closePath(); x.stroke();
  return tex(c);
}
const mural = new T.Mesh(new T.PlaneGeometry(14.4, 7.2), shader(
  `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  `varying vec2 v;uniform sampler2D m;uniform float reveal,slow;void main(){vec4 c=texture2D(m,v);
  float n=fbm(v*vec2(7.,3.5)+2.)*.75+v.x*.25;float e=reveal*1.05;float on=step(n,e);float edge=step(n,e+.02)-on;
  float l=dot(c.rgb,vec3(.33));vec3 ghost=vec3(.5,.6,.68)*(.16+l*.14);vec3 o=mix(ghost,c.rgb,on)+edge*step(.01,reveal);
  gl_FragColor=vec4(o,c.a*mix(.5,1.,on));}`,
  { uniforms: { m: { value: null }, reveal: U.reveal, slow: U.slow }, transparent: true, depthWrite: false }));
mural.position.set(0, 4.1, -4.9); scene.add(mural);

const basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o));
const [gc, gx] = cv(128, 128); { const g = gx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#ffffff66'); g.addColorStop(1, '#fff0'); gx.fillStyle = g; gx.fillRect(0, 0, 128, 128); }
const glowTex = tex(gc);
function glow(c, w, h, x, y, z, o = .5) { const m = new T.Mesh(new T.PlaneGeometry(w, h), basic(c, { map: glowTex, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); return m; }
function sign(txt, vert, bg, fg, h) {
  const n = [...txt], u = 128, [c, x] = vert ? cv(u + 40, u * n.length + 40) : cv(u * n.length + 40, u + 40);
  x.fillStyle = '#0a0d14'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 22); x.fill(); x.fillStyle = bg; x.beginPath(); x.roundRect(10, 10, c.width - 20, c.height - 20, 16); x.fill();
  x.strokeStyle = fg; x.lineWidth = 5; x.beginPath(); x.roundRect(20, 20, c.width - 40, c.height - 40, 10); x.stroke();
  x.fillStyle = fg; x.font = '100px ' + DISP; x.textAlign = 'center'; x.textBaseline = 'middle';
  n.forEach((ch, i) => { const a = 20 + u * (i + .5), b = 20 + u / 2; if (vert && ch === 'ー') { x.save(); x.translate(b, a); x.rotate(Math.PI / 2); x.scale(1, -1); x.fillText(ch, 0, 0); x.restore(); } else vert ? x.fillText(ch, b, a + 5) : x.fillText(ch, a, b + 5); });
  const g = new T.Group(), H = h, W = h * c.width / c.height; g.add(new T.Mesh(new T.PlaneGeometry(W, H), basic('#fff', { map: tex(c), transparent: true }))); const gl = glow(bg === '#0a0d14' ? fg : bg, W * 2.6, H * 1.7, 0, 0, -.1, .45); g.add(gl);
  const side = new T.Mesh(new T.BoxGeometry(W * .96, H * .97, .5), basic('#11161f')); side.position.z = -.3; g.add(side); return g;
}
const stageGroup = new T.Group(); scene.add(stageGroup);
let train = null, blink = [], murals = [];
function box(w, h, d, x, y, z, c) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), basic(c)); m.position.set(x, y, z); stageGroup.add(m); return m; }
const wallMat = shader(`varying vec3 w,n;void main(){w=(modelMatrix*vec4(position,1.)).xyz;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  `varying vec3 w,n;uniform vec3 A,B,S1;uniform float kind;void main(){vec3 c;float g=fbm(w.xy*1.3);
  if(kind<.5){c=mix(vec3(.13,.16,.19),vec3(.21,.24,.27),g);vec2 q=abs(fract(w.xy/vec2(4.,2.6))-.5);c*=1.-.4*step(.488,max(q.x,q.y));}
  else{float r=fract(w.y*3.);c=mix(vec3(.12,.12,.15),vec3(.24,.22,.25),smoothstep(0.,.8,r))*(.8+.3*g);c*=1.-.6*step(.965,fract(w.x/5.));}
  c+=A*.3*exp(-w.y*.5)+B*.12*exp(-abs(w.x-7.)*.4);c*=smoothstep(26.,6.,abs(w.x))*.75+.25;if(n.y>.5)c*=1.6;gl_FragColor=vec4(c,1.);}`, { uniforms: { A: U.A, B: U.B, S1: U.S1, kind: U.kind } });

function buildStage(i) {
  const s = STAGES[i];
  stageGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== bldMat && o.material !== wallMat) { if (o.material.map && o.material.map !== glowTex) o.material.map.dispose(); o.material.dispose(); } }); stageGroup.clear(); blink = []; train = null;
  U.A.value.set(s.a); U.B.value.set(s.b); U.C.value.set(s.c); U.S0.value.set(s.sky[0]); U.S1.value.set(s.sky[1]); U.kind.value = i; U.reveal.value = 0;
  document.documentElement.style.setProperty('--stage', s.a);
  mural.material.uniforms.m.value = murals[i] || (murals[i] = muralTex(s));
  const base = i === 2 ? -14 : 0, N = 64, im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bldMat, N), m = new T.Matrix4();
  for (let k = 0; k < N; k++) { const row = k % 4, z = -11 - row * 15 - rnd(4), w = rnd(4, 8), h = (i === 2 ? rnd(10, 21) : rnd(8, 20)) + row * 5, x = ((k / 4 | 0) - 7.5) * (6.4 + row * 1.4) + rnd(-1.5, 1.5); m.makeScale(w, h, 5).setPosition(x, base + h / 2, z); im.setMatrixAt(k, m); }
  im.frustumCulled = false; stageGroup.add(im);
  const S = [['電波堂', 1, s.a, '#fff'], ['麺', 0, s.c, '#0a0d14'], ['喫茶ヨル', 1, '#0a0d14', s.b], ['ゲーム', 1, s.b, '#0a0d14'], ['24時', 0, '#0a0d14', s.a], ['酒場', 1, s.c, '#0a0d14']];
  const sp = [[-6.3, 11.4], [-2.3, 9.6], [6.4, 11.8], [2.9, 13.6], [-9.6, 9.4], [11, 10.6]];
  S.forEach((q, k) => { const g = sign(q[0], q[1], q[2], q[3], q[1] ? 1.25 * [...q[0]].length : 1.7); g.position.set(sp[k][0], sp[k][1] - (i === 2 ? 1.5 : 0), -7.6 - (k % 3)); g.rotation.y = k % 2 ? -.22 : .22; stageGroup.add(g); if (k === 1 || k === 4) blink.push(g); });
  if (i < 2) {
    const w = new T.Mesh(new T.BoxGeometry(60, i ? 7.6 : 8.2, 1), wallMat); w.position.set(0, (i ? 7.6 : 8.2) / 2, -5.5); stageGroup.add(w);
    box(60, .3, 1.5, 0, i ? 7.7 : 8.3, -5.3, '#0b1017'); const tube = box(60, .1, .12, 0, i ? 7.48 : 8.06, -4.6, s.b); stageGroup.add(glow(s.b, 60, 2.6, 0, tube.position.y, -4.55, .4));
    box(60, .5, 1.2, 0, .25, -4.7, '#1a2028');
  }
  if (i === 0) {
    for (const x of [-10.5, 10.5]) { box(1.5, 17, 1.6, x, 8.5, -3.4, '#1c252e'); box(.16, 17, .1, x - .55, 8.5, -2.55, s.a); stageGroup.add(glow(s.a, 2.4, 17, x - .55, 8, -2.5, .35)); for (let k = 0; k < 3; k++)box(1.52, .3, 1.62, x, .9 + k * .75, -3.4, k % 2 ? '#0a0d14' : s.c); }
    box(70, 1.5, 5, 0, 17, -4.5, '#121a22'); for (let k = -12; k < 13; k++)box(.35, 1.9, .3, k * 2.6, 16.9, -1.9, '#1f2b36'); box(70, .12, .1, 0, 16.2, -1.8, s.a); stageGroup.add(glow(s.a, 70, 3, 0, 16.2, -1.75, .4));
    train = new T.Group(); for (let k = 0; k < 5; k++) { const b = new T.Mesh(new T.BoxGeometry(9.6, 2.5, 2), basic('#dfe8ea')); b.position.set(k * 10, 19.1, -4.5); train.add(b); const l = new T.Mesh(new T.PlaneGeometry(9.6, .35), basic(s.a)); l.position.set(k * 10, 18.3, -3.48); train.add(l); for (let j = 0; j < 5; j++) { const q = new T.Mesh(new T.PlaneGeometry(1.4, .95), basic(s.c)); q.position.set(k * 10 - 3.6 + j * 1.8, 19.3, -3.47); train.add(q); } } stageGroup.add(train);
    for (const x of [-8.3, 8.4]) for (let k = 0; k < 2; k++) { box(1.7, 1.7, 1.2, x + k * .15, .85 + k * 1.72, -3.4, '#10161e'); const r = new T.Mesh(new T.RingGeometry(.32, .62, 28), basic(k ? s.b : s.a)); r.position.set(x + k * .15, .85 + k * 1.72, -2.78); stageGroup.add(r); blink.push(r); }
  }
  if (i === 1) {
    for (const x of [-7.8, 8]) { box(.22, 9.4, .22, x, 4.7, -3, '#2a323c'); box(3, .16, .16, x + (x < 0 ? 1.4 : -1.4), 9.2, -3, '#2a323c'); const bx = x + (x < 0 ? 2.2 : -2.2); box(2.4, .95, .5, bx, 8.6, -2.9, '#0d1219');['#2dff9a', '#ffd52e', '#ff3b30'].forEach((c, k) => { const d = new T.Mesh(new T.CircleGeometry(.31, 24), basic(k === 2 ? c : '#26303a')); d.position.set(bx - .72 + k * .72, 8.6, -2.63); stageGroup.add(d); }); stageGroup.add(glow('#ff3b30', 3.4, 3.4, bx + .72, 8.6, -2.5, .7)); }
    for (let k = 0; k < 4; k++) { const c = box(28, .05, .05, -14 + rnd(6), 11 + k * .7, -3.2, '#05070b'); c.rotation.z = .05 - k * .03; }
    for (const x of [-10, 10.4]) { box(1.5, 2.5, 1, x, 1.25, -3.4, x < 0 ? s.a : '#e9eef0'); box(1.2, 1.3, .1, x, 1.7, -2.87, s.b); stageGroup.add(glow(s.b, 5, 5, x, 1.6, -2.7, .35)); }
  }
  if (i === 2) {
    box(60, 1.1, .4, 0, .55, -5.5, '#16232b'); box(60, .14, .5, 0, 1.15, -5.5, s.a); stageGroup.add(glow(s.a, 60, 2, 0, 1.15, -5.2, .35));
    box(15.2, 7.9, .4, 0, 4.2, -5.4, '#1a2b33'); box(15.6, .25, .6, 0, 8.2, -5.3, s.b); box(15.6, .25, .6, 0, .3, -5.3, s.b); stageGroup.add(glow(s.b, 19, 3, 0, 8.2, -5, .5));
    for (const x of [-6, -2, 2, 6]) box(.25, 1.6, .25, x, 9, -5.3, '#0c1318');
    const tank = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 2.6, 20), wallMat); tank.position.set(-10.6, 4, -4.4); stageGroup.add(tank); for (const x of [-11.6, -9.6]) box(.2, 2.8, .2, x, 1.4, -4, '#0c1318'); box(.12, 7, .12, 10.6, 3.5, -4.4, '#22323a'); box(1.8, .08, .08, 10.6, 6, -4.4, '#22323a'); box(1.2, .08, .08, 10.6, 5.3, -4.4, '#22323a');
  }
  clearDecals();
}

// ---- スロー中の世界(網点と集中線) ----
const pop = new T.Mesh(new T.PlaneGeometry(90, 60), shader(
  `varying vec2 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xy;gl_Position=projectionMatrix*viewMatrix*p;}`,
  `varying vec2 w;uniform vec2 c;uniform float r,t,full;uniform vec3 A,B,C;void main(){vec2 d=w-c;float l=length(d),a=atan(d.y,d.x);
  float e=r+fbm(vec2(a*3.,t*2.))*1.6-(vn(vec2(a*9.,3.))*1.4);if(l>e)discard;
  vec3 o=mix(A,A*.62,step(.5,fract(l*.12-t*.25)));
  vec2 g=fract(mat2(.8,.6,-.6,.8)*w*2.1)-.5;o=mix(o,B,step(length(g),clamp((l-2.)*.055,0.,.46)));
  float ray=step(.76,vn(vec2(a*16.,floor(t*14.))))*smoothstep(3.5,8.,l);o=mix(o,vec3(.04,.05,.08),ray*.9);
  if(l>e-.35)o=vec3(1.);if(full>.5&&full<1.5)o=mix(o.bgr,C,step(.5,fract(a*3.82+t*.4))*.75);
  if(full>1.5&&full<2.5){vec2 q=mat2(.978,.208,-.208,.978)*d;float s=vn(vec2(q.x*.12-t*9.,q.y*5.));o=mix(C,vec3(1.),step(.66,s));o=mix(o,vec3(.04,.05,.08),step(.8,vn(vec2(q.x*.08-t*6.+40.,q.y*3.)))*step(1.1,abs(q.y)));}
  if(full>2.5){float z=a*13./6.2832,k=abs(fract(z)-.5)*2.,j=hash(vec2(mod(floor(z),13.),2.));float R=2.1+j*1.5+k*(2.6+j*2.6)+sin(t*9.+j*20.)*.12;vec2 h=fract(mat2(.8,.6,-.6,.8)*w*2.6)-.5;
   o=mix(vec3(.04,.05,.08),B*.42,step(length(h),clamp((l-4.)*.07,0.,.42)));o=mix(o,C,step(l,R+.28));o=mix(o,A,step(l,R));o=mix(o,A*.66,step(l,R)*step(length(h),clamp((l-1.4)*.12,0.,.4)));
   float sp=vn(vec2(a*22.,l*.55-t*13.)),s2=vn(vec2(a*31.+9.,l*.4-t*17.));o=mix(o,vec3(1.),step(.77,sp)*step(1.5,l));o=mix(o,vec3(.04,.05,.08),step(.79,s2)*step(1.1,l));}gl_FragColor=vec4(o,1.);}`,
  { uniforms: { c: { value: new T.Vector2() }, r: { value: 0 }, t: U.t, full: { value: 0 }, A: U.A, B: U.B, C: U.C } }));
pop.position.set(0, 28, -1.7); pop.visible = false; scene.add(pop);

// ---- ペイント ----
const [sc, sx] = cv(256, 256); sx.fillStyle = '#fff'; splatPath(sx, 122, 128, 128, 13); const splatTex = tex(sc);
const DN = 110, decal = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic('#fff', { map: splatTex, transparent: true, alphaTest: .3, depthWrite: false }), DN);
decal.frustumCulled = false; decal.renderOrder = -4; scene.add(decal); let di = 0; const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
function clearDecals() { _m.makeScale(0, 0, 0); for (let i = 0; i < DN; i++) { decal.setMatrixAt(i, _m); decal.setColorAt(i, _c.set('#fff')); } decal.instanceMatrix.needsUpdate = true; }
function addDecal(x, z, s, c) { _m.compose(_p.set(x, .012 + di * .0003, z), _q.setFromEuler(_e.set(0, rnd(6.28), 0)), _s.set(s, 1, s)); decal.setMatrixAt(di, _m); decal.setColorAt(di, _c.set(c)); di = (di + 1) % DN; decal.instanceMatrix.needsUpdate = decal.instanceColor.needsUpdate = true; }
const PN = 260, blobs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), basic('#fff'), PN), bp = []; blobs.frustumCulled = false; scene.add(blobs);
for (let i = 0; i < PN; i++) { bp.push({ l: 0 }); _m.makeScale(0, 0, 0); blobs.setMatrixAt(i, _m); blobs.setColorAt(i, _c.set('#fff')); }
let bi = 0, blobG = 20;
function burst(x, y, n, c, pw = 6, dir = 0) { for (let i = 0; i < n; i++) { const b = bp[bi], a = rnd(6.283), v = rnd(.3, 1) * pw; b.x = x; b.y = y; b.z = rnd(-.2, .2); b.vx = Math.cos(a) * v + dir * pw * .8; b.vy = Math.sin(a) * v * .8 + pw * .5; b.vz = rnd(-.45, .5) * pw; b.s = rnd(.04, .15) * (pw > 9 ? 1.5 : 1); b.l = 2; b.c = Array.isArray(c) ? pick(c) : c; blobs.setColorAt(bi, _c.set(b.c)); bi = (bi + 1) % PN; } blobs.instanceColor.needsUpdate = true; }
function stepBlobs(dt) {
  for (let i = 0; i < PN; i++) {
    const b = bp[i]; if (b.l <= 0) continue; b.l -= dt; b.vy -= blobG * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < 0 && b.z < 9 && b.z > -4.4) { if (b.s > .07) addDecal(b.x, b.z, b.s * rnd(5, 11), b.c); b.l = 0; }
    if (b.l <= 0) _m.makeScale(0, 0, 0); else { const sp = Math.min(3, 1 + Math.hypot(b.vx, b.vy) * .12); _m.compose(_p.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(0, 0, Math.atan2(b.vy, b.vx))), _s.set(b.s * sp, b.s, b.s)); }
    blobs.setMatrixAt(i, _m);
  } blobs.instanceMatrix.needsUpdate = true;
}
// ---- 斬撃の弧 ----
const arcGeo = (() => { const g = new T.BufferGeometry(), p = [], u = [], ix = [], n = 36; for (let i = 0; i <= n; i++) { const a = i / n * 3.9 - 1.95; for (const r of [.42, 1]) { p.push(Math.cos(a) * r, Math.sin(a) * r, 0); u.push(i / n, (r - .42) / .58); } if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; })();
const arcs = []; for (let i = 0; i < 16; i++) {
  const m = new T.Mesh(arcGeo, shader(`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    `varying vec2 v;uniform float k,sd;uniform vec3 c;void main(){float head=smoothstep(0.,.45,k)*1.15,tail=smoothstep(.2,1.,k)*1.15;
    float w=sin(clamp((v.x-tail)/max(head-tail,.01),0.,1.)*3.1416);float br=vn(vec2(v.x*4.+sd,v.y*15.));
    float a=step(v.x,head)*step(tail,v.x)*step(1.-w*.95,v.y+.12)*step(k*.75,br+.35);if(a<.5)discard;
    vec3 o=v.y>.86?vec3(.04,.05,.08):mix(c,vec3(1.),step(.62,v.y)*step(.35,br));gl_FragColor=vec4(o,1.);}`,
    { uniforms: { k: { value: 0 }, sd: { value: 0 }, c: { value: col('#fff') } }, side: T.DoubleSide }));
  m.visible = false; m.life = 0; scene.add(m); arcs.push(m);
}
let ai = 0;
function slash(x, y, r, rot, face, c, o = {}) { const m = arcs[ai = (ai + 1) % arcs.length]; m.position.set(x, y, o.z || .35); m.rotation.set(o.tx || 0, 0, rot * face); m.scale.set(r * face, r * (o.up ? 1 : -1), r); m.material.uniforms.c.value.set(c); m.material.uniforms.sd.value = rnd(99); m.life = m.max = o.t || .26; m.visible = true; }
// ---- 輪・星 ----
const rings = []; for (let i = 0; i < 10; i++) { const m = new T.Mesh(new T.PlaneGeometry(2, 2), shader(`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 v;uniform float k;uniform vec3 c;void main(){float l=length(v),a=atan(v.y,v.x);float w=.34*(1.-k);float o=.98-vn(vec2(a*5.,2.))*.1;if(l>o||l<o-w)discard;gl_FragColor=vec4(c,1.);}`, { uniforms: { k: { value: 0 }, c: { value: col('#fff') } }, side: T.DoubleSide })); m.visible = false; m.life = 0; scene.add(m); rings.push(m); }
let ri = 0; function ring(x, y, r, c, t = .35, flat) { const m = rings[ri = (ri + 1) % rings.length]; m.position.set(x, flat ? .05 : y, flat ? 0 : .3); m.rotation.x = flat ? -Math.PI / 2 : 0; m.r = r; m.life = m.max = t; m.material.uniforms.c.value.set(c); m.visible = true; }
const [tc, tx] = cv(256, 256); tx.fillStyle = '#fff'; tx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 17 : 126; tx.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } tx.fill();
const star = new T.Mesh(new T.PlaneGeometry(1, 1), basic('#fff', { map: tex(tc), transparent: true, alphaTest: .4, depthTest: false })); star.renderOrder = 20; star.visible = false; star.life = 0; scene.add(star);
function stepFx(dt) {
  for (const m of arcs) if (m.visible) { m.life -= dt; m.material.uniforms.k.value = 1 - m.life / m.max; if (m.life <= 0) m.visible = false; }
  for (const m of rings) if (m.visible) { m.life -= dt; const k = 1 - m.life / m.max; m.material.uniforms.k.value = k; m.scale.setScalar(m.r * (1 - (1 - k) ** 3) + .01); if (m.life <= 0) m.visible = false; }
}
function stepStage(dt, tt) { if (train) { train.position.x = ((tt * 17) % 190) - 110; } blink.forEach((b, i) => { b.visible = Math.sin(tt * (9 + i * 3)) > -.94 || Math.sin(tt * 1.3 + i) > 0; }); }

// ---- 音 ----
const Snd = {
  ac: null, on: true, step: 0, next: 0, song: 0, playing: false, slow: 0,
  init() { if (this.ac) { this.ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (A) { const a = new A(); this.build(a, a.destination); } },
  // 音の通り道: 音楽 / 効果音(小) / 効果音(大・残響つき) / 歪み
  build(a, dest) {
    this.ac = a; const g = (v, to) => { const n = a.createGain(); n.gain.value = v; n.connect(to); return n; };
    const cp = a.createDynamicsCompressor(); cp.threshold.value = -9; cp.ratio.value = 9; cp.attack.value = .002; cp.release.value = .14; const lim = a.createWaveShaper(), lc = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2; lc[i] = Math.tanh(x * 1.05) * .92; } lim.curve = lc; const pre = g(.5, lim); cp.connect(pre); lim.connect(dest); this.out = g(this.on ? .62 : 0, cp);
    this.lp = a.createBiquadFilter(); this.lp.frequency.value = 15000; this.lp.connect(this.out); this.duckG = g(1, this.lp); this.mus = g(1.05, this.duckG); this.pump = g(1, this.mus); const pf = a.createBiquadFilter(); pf.frequency.value = 5200; pf.connect(this.pump); this.pad = pf; const w = a.createDelay ? a.createDelay(.6) : null; this.lead = g(1, this.pump); if (w) { w.delayTime.value = .3; const fb = g(.32, w); w.connect(fb); w.connect(g(.32, this.pump)); this.lead.connect(w); }
    const n = this.nb = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const L = a.sampleRate * 1.7 | 0, ir = a.createBuffer(2, L, a.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let y = 0; for (let i = 0; i < L; i++) { const k = i / L; y += ((Math.random() * 2 - 1) - y) * (.75 - k * .55); q[i] = y * (1 - k) ** 3.2 * (i < 400 ? i / 400 : 1); } }
    const cv = a.createConvolver(); cv.buffer = ir; cv.connect(this.out); this.sm = g(1.5, this.out); this.sm.connect(g(.14, cv)); this.bg = g(.95, this.out); this.bg.connect(g(.6, cv));
    const ws = a.createWaveShaper(), cu = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; cu[i] = Math.tanh(x * 4.5) * .8; } ws.curve = cu; ws.connect(this.bg); this.dr = g(1, ws);
  },
  duck(v, d) { const p = this.duckG.gain, t = this.ac.currentTime; p.setValueAtTime(v, t); p.linearRampToValueAtTime(1, t + d); },
  pan(v, to) { const a = this.ac; if (!a.createStereoPanner) return to; const p = a.createStereoPanner(); p.pan.value = v; p.connect(to); return p; },
  mute(v) { this.on = !v; if (this.ac) this.out.gain.setTargetAtTime(v ? 0 : .62, this.ac.currentTime, .02); },
  setSlow(v) { if (!this.ac) return; this.slow = v; this.lp.frequency.setTargetAtTime(v ? 420 : 15000, this.ac.currentTime, v ? .04 : .12); },
  tone(f, f2, d, type, g, t = 0, bus) { const a = this.ac; if (!a) return; t = Math.max(t, a.currentTime); const o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v); v.connect(bus || this.out); o.start(t); o.stop(t + d + .02); },
  nz(d, f, f2, g, type = 'bandpass', t = 0, bus, q = 1) { const a = this.ac; if (!a) return; t = Math.max(t, a.currentTime); const s = a.createBufferSource(), fl = a.createBiquadFilter(), v = a.createGain(); s.buffer = this.nb; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(fl); fl.connect(v); v.connect(bus || this.out); s.start(t, Math.random() * .5); s.stop(t + d + .02); },
  fx(k) {
    const a = this.ac; if (!a) return; const n = a.currentTime, S = this.sm, B = this.bg, D = this.dr, R = rnd(.94, 1.06), T = (f, f2, d, ty, g, o = 0, b = S) => this.tone(f, f2, d, ty, g, n + o, b), N = (d, f, f2, g, ty = 'bandpass', o = 0, b = S, q = 1) => this.nz(d, f, f2, g, ty, n + o, b, q);
    const metal = (f, d, g, b, o = 0) => [1, 1.507, 2.13, 2.76, 3.89].forEach((m, i) => T(f * m, f * m * .995, d * (1 - i * .13), i % 2 ? 'sine' : 'triangle', g / (1 + i * .7), o, b));
    const splat = (c, g, o, sp) => { for (let i = 0; i < c; i++) { const q = o + rnd(sp), f = rnd(180, 620); T(f, f * rnd(1.8, 3.2), rnd(.05, .11), 'sine', g * rnd(.4, 1), q, this.pan(rnd(-.8, .8), B)); if (i % 2) N(.05, rnd(1500, 5000), 700, g * .7, 'bandpass', q, B, 2); } };
    ({
      swing: () => { const p = this.pan(rnd(-.4, .4), S); N(.2, 600 * R, 6000, 1.9, 'bandpass', 0, p, 1.3); N(.14, 5000, 9000, .5, 'highpass', .04, p); N(.12, 1800, 500, .8, 'bandpass', .06, p); T(420 * R, 110, .13, 'triangle', .3); },
      // 連続で当てるほど音程が上がる
      hit: () => { this.ch = n - (this.lh || -9) < .5 ? Math.min((this.ch || 0) + 1, 14) : 0; this.lh = n; const u = 2 ** (this.ch / 12); N(.02, 7000, 5000, .7, 'highpass', 0, D); N(.12, 3200, 350, .75, 'lowpass', 0, D); T(240 * u * R, 60, .15, 'square', .4, 0, D); T(130, 42, .16, 'sine', .8, 0, B); metal(980 * u, .2, .11, B, .008); if (Math.random() < .6) splat(2, .22, .03, .08); },
      heavy: () => { this.duck(.55, .35); N(.03, 9000, 6000, .9, 'highpass', 0, D); N(.42, 5200, 110, 1, 'lowpass', 0, D); T(190, 34, .4, 'sawtooth', .6, 0, D); T(125, 26, .75, 'sine', 1.15, 0, B); metal(620 * R, .5, .15, B, .01); N(.55, 9000, 3000, .22, 'highpass', .04, B); splat(6, .3, .06, .28); },
      boom: () => { this.duck(.3, .8); N(.05, 9500, 7000, 1, 'highpass', 0, D); N(1.5, 7000, 50, 1.2, 'lowpass', 0, D); T(105, 19, 1.5, 'sine', 1.4, 0, B); T(70, 24, .9, 'sawtooth', .7, 0, D); N(.9, 900, 200, .6, 'bandpass', .09, D, .7); T(88, 22, .8, 'sine', .8, .13, B); for (let i = 0; i < 12; i++) N(.03, rnd(2500, 8000), 1500, rnd(.15, .45), 'bandpass', .12 + rnd(.75), this.pan(rnd(-1, 1), B), 3); splat(18, .34, .1, .9); N(1.3, 10000, 4000, .24, 'highpass', .03, B); },
      // 一閃: 抜刀の金属音→空気を裂く音→遅れて重低音
      iai: () => { this.duck(.05, 1); metal(1760, 1.3, .5, B); metal(2637, .9, .3, B, .02); T(1100, 200, .35, 'sawtooth', .4, .02, D); N(.34, 11000, 900, .95, 'bandpass', 0, D, 1.4); N(.2, 700, 9000, .6, 'bandpass', 0, this.pan(-.7, B), 2); N(.25, 9000, 800, .6, 'bandpass', .07, this.pan(.7, B), 2); T(2600, 90, .3, 'sawtooth', .3, 0, D); T(130, 22, 1, 'sine', 1.3, .05, B); },
      // キメ: 全部止まる瞬間の一撃
      kime: () => { this.duck(.2, 1.2); N(.04, 9500, 7000, 1, 'highpass', 0, D); N(.6, 6500, 90, 1.1, 'lowpass', 0, D); T(140, 24, 1.3, 'sine', 1.4, 0, B); [110, 164.8, 220, 329.6, 440].forEach((f, i) => { T(f, f * .998, .85, 'sawtooth', .17, 0, D); T(f * 1.006, f, 1, 'square', .05, 0, this.pan(i % 2 ? .6 : -.6, B)); }); metal(1320, 1.4, .3, B, .02); N(1.5, 11000, 6000, .3, 'highpass', .02, B); },
      dodge: () => { const s = rnd() < .5 ? -1 : 1; N(.22, 4500, 500, 1.5, 'bandpass', 0, this.pan(-.6 * s, S), 1.6); N(.24, 900, 5200, 1.2, 'bandpass', .05, this.pan(.7 * s, S), 1.8); T(180, 70, .14, 'sine', .4); },
      jump: () => { T(240 * R, 760, .15, 'triangle', .5); N(.15, 900, 4000, .8); T(120, 60, .08, 'sine', .4); },
      tell: () => { metal(2093, .5, .42, B); T(4186, 4180, .35, 'sine', .16, .05, B); N(.06, 9000, 9000, .3, 'highpass', 0, B); },
      // ジャスト回避: ガラスのような高音と、世界が沈む低音
      just: () => { this.duck(.3, .6); metal(1568, 1.2, .27, B); T(3136, 3130, .9, 'sine', .15, .06, B); T(1900, 38, .95, 'sawtooth', .3, 0, D); T(120, 21, 1.3, 'sine', 1.25, 0, B); N(.9, 9000, 130, .7, 'lowpass', 0, D); N(.25, 9000, 9000, .4, 'highpass', 0, B); },
      back: () => { N(.38, 200, 9000, 1.6, 'bandpass', 0, B, 1.2); T(60, 900, .36, 'sawtooth', .16, 0, D); T(110, 40, .3, 'sine', .8, .34, B); },
      hurt: () => { this.duck(.4, .4); T(360, 60, .32, 'sawtooth', .5, 0, D); N(.25, 1400, 150, .9, 'lowpass', 0, D); T(110, 35, .35, 'sine', .9, 0, B); },
      wave: () => { T(130, 62, .42, 'square', .34, 0, D); T(65, 40, .45, 'sine', .8, 0, B); T(520, 260, .3, 'triangle', .16, .03, B); },
      beam: () => { this.duck(.6, .4); T(1200, 160, .5, 'sawtooth', .4, 0, D); T(1212, 162, .5, 'square', .22, 0, D); N(.5, 7000, 1500, .5, 'bandpass', 0, B); T(90, 32, .55, 'sine', 1, 0, B); },
      spray: () => { N(.6, 8000, 4200, .75, 'highpass', 0, this.pan(-.35, B)); N(.5, 5000, 7500, .3, 'bandpass', .05, this.pan(.4, B)); splat(5, .2, .1, .4); }, ui: () => { T(660, 1320, .1, 'square', .3); metal(1760, .2, .09, B, .03); }
    })[k]();
  },
  tick() {
    const a = this.ac; if (!a || !this.playing || a.state !== 'running') return; if (this.next < a.currentTime - .2) this.next = a.currentTime + .05;
    const bpm = [142, 154, 166][this.song] * (this.slow ? .5 : 1), s16 = 15 / bpm;
    while (this.next < a.currentTime + .14) { this.play(this.step, this.next, s16); this.step++; this.next += s16; }
  },
  // 曲: 明るく駆け上がる進行(IV-V-iii-vi / IV-V-I-I)。ボスごとに調と速さとドラムが変わる
  play(n, t, d) {
    const M = this.mus, P = this.pump, S = this.song, s = n % 16, bar = (n / 16 | 0) % 16, b = bar % 8, f = m => 440 * 2 ** ((m + [0, 2, 3][S] - 69) / 12);
    const [root, ch] = [[41, [60, 65, 69]], [43, [62, 67, 71]], [40, [59, 64, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]], [43, [62, 67, 71]], [36, [60, 64, 67]], [36, [60, 64, 67]]][b];
    const LEAD = [[0, 81, 3, 3, 84, 3, 6, 83, 2, 8, 79, 4, 12, 81, 2, 14, 83, 2], [0, 86, 3, 3, 83, 3, 6, 79, 2, 8, 83, 4, 12, 84, 2, 14, 86, 2], [0, 88, 4, 4, 86, 2, 6, 83, 4, 10, 79, 2, 12, 83, 4], [0, 84, 3, 3, 83, 3, 6, 81, 6, 12, 76, 2, 14, 79, 2], [0, 81, 3, 3, 84, 3, 6, 83, 2, 8, 84, 4, 12, 86, 2, 14, 88, 2], [0, 91, 3, 3, 88, 3, 6, 86, 2, 8, 83, 4, 12, 86, 2, 14, 88, 2], [0, 88, 6, 6, 86, 2, 8, 84, 4, 12, 79, 4], [0, 84, 8, 10, 86, 2, 12, 88, 2, 14, 91, 2]][b];
    const fill = b === 7 && s >= 12, kick = S === 1 && bar % 4 === 3 ? 'x..x..x...x.x...' : 'x...x...x...x...';
    if (kick[s] === 'x' && !fill) { this.tone(175, 42, .2, 'sine', .95, t, M); this.nz(.012, 5000, 3000, .3, 'highpass', t, M); const g = P.gain; g.setValueAtTime(.38, t); g.linearRampToValueAtTime(1, t + d * 3); }
    if (s % 8 === 4) { this.nz(.16, 2600, 1300, .85, 'bandpass', t, M); this.nz(.09, 7000, 6000, .28, 'highpass', t, M); this.tone(240, 150, .09, 'triangle', .4, t, M); }
    if (fill) { this.nz(.08, 2200 + (s - 12) * 500, 1500, .4 + (s - 12) * .13, 'bandpass', t, M); this.tone(200 + (s - 12) * 40, 120, .07, 'triangle', .35, t, M); }
    this.nz(s % 4 === 2 ? .12 : .03, 9500, 8500, s % 4 === 2 ? .26 : s % 2 ? .07 : .11, 'highpass', t, M); if (b === 0 && s === 0) this.nz(1.3, 9000, 5000, .3, 'highpass', t, M);
    // ベース: 裏で跳ねるオクターブ
    if (s % 2 === 0) { const m = root + (s % 4 === 2 ? 12 : 0); this.tone(f(m), f(m), d * 1.7, 'sawtooth', .26, t, this.pad); this.tone(f(m), f(m), d * 1.8, 'square', .13, t, P); }
    // 和音の刻み(少しずらしたノコギリ波を重ねて厚くする)
    if ('x..x..x.x..x..x.'[s] === 'x') for (const c of ch) for (const q of [.994, 1.006]) this.tone(f(c) * q, f(c) * q, d * 2.4, 'sawtooth', .085, t, this.pad);
    // きらきらした分散和音
    if (bar % 8 >= 2 || S) { const a = [0, 1, 2, 1, 2, 0, 1, 2][s % 8], m = ch[a] + (s % 8 > 3 ? 24 : 12); this.tone(f(m), f(m), d * 1.3, 'square', .035, t, this.lead); }
    // 主旋律: 5小節目から。後半は1オクターブ下も重ねる
    if (bar >= 4) for (let i = 0; i < LEAD.length; i += 3) if (LEAD[i] === s) { const m = LEAD[i + 1], l = d * LEAD[i + 2] * 1.25; this.tone(f(m), f(m), l, 'sawtooth', .15, t, this.lead); this.tone(f(m) * 1.005, f(m) * 1.005, l, 'square', .075, t, this.lead); if (bar >= 8) this.tone(f(m - 12), f(m - 12), l, 'sawtooth', .1, t, this.lead); }
  }
};
