// キャラクターの体・関節・ポーズ
const INK = '#0a0d14';
const toonV = `attribute vec3 tint;attribute float lum;varying vec3 c,n,e;varying float g;void main(){c=tint;g=lum;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`;
const toonF = `varying vec3 c,n,e;varying float g;uniform vec3 rim,shade;uniform float flash,ph;uniform vec3 fc;
void main(){vec3 N=normalize(n);float d=dot(N,normalize(vec3(-.45,.75,.6)));
vec2 q=fract(gl_FragCoord.xy/ph*mat2(.8,.6,-.6,.8))-.5;float half_=step(length(q),clamp((.42-d)*.95,0.,.75));
vec3 o=mix(c,c*shade,max(step(d,-.05),half_));o+=c*.22*step(.82,d);
float r=1.-max(dot(N,e),0.);o=mix(o,rim,step(.68,r)*step(-.1,N.x));o=mix(o,c*1.1,g);o=mix(o,fc,flash);gl_FragColor=vec4(o,1.);}`;
const toon = rim => new T.ShaderMaterial({ vertexShader: toonV, fragmentShader: toonF, uniforms: { rim: { value: col(rim) }, shade: { value: col('#56608a') }, flash: { value: 0 }, fc: { value: col('#fff') }, ph: { value: 5 * pr } } });
const lineMat = new T.ShaderMaterial({ vertexShader: `attribute vec3 sn;uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*sn);p.xyz+=n*w*(-p.z)*.0017;gl_Position=projectionMatrix*p;}`, fragmentShader: `uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}`, uniforms: { w: { value: 1.7 }, c: { value: col('#05070c') } }, side: T.BackSide });

// 部品
const rb = (w, h, d, r = .05) => { const g = new T.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), k = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); k.set(clamp(v.x, r - w / 2, w / 2 - r), clamp(v.y, r - h / 2, h / 2 - r), clamp(v.z, r - d / 2, d / 2 - r)); v.sub(k); if (v.lengthSq() > 1e-9) v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, k.x + v.x * r, k.y + v.y * r, k.z + v.z * r); } return g; };
const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 12);
const sph = (r, a = 16) => new T.SphereGeometry(r, a, 12);
const cyl = (a, b, h, s = 16) => new T.CylinderGeometry(a, b, h, s);
const tor = (r, t, a = 6.284) => new T.TorusGeometry(r, t, 8, 22, a);
function P(g, c, x = 0, y = 0, z = 0, o = {}) { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...(o.r || [0, 0, 0]))), new T.Vector3(...(o.s || [1, 1, 1]))); return { g: g.applyMatrix4(m), c, lum: o.l ? 1 : 0 }; }
function merge(ps) {
  const pos = [], nor = [], tint = [], lum = [], sn = [];
  for (const { g, c, lum: l } of ps) {
    const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position.array, b = q.attributes.normal.array, k = col(c), map = {}, key = i => `${Math.round(a[i] * 500)},${Math.round(a[i + 1] * 500)},${Math.round(a[i + 2] * 500)}`;
    for (let i = 0; i < a.length; i += 3) { const s = map[key(i)] || (map[key(i)] = [0, 0, 0]); s[0] += b[i]; s[1] += b[i + 1]; s[2] += b[i + 2]; }
    for (let i = 0; i < a.length; i += 3) { pos.push(a[i], a[i + 1], a[i + 2]); nor.push(b[i], b[i + 1], b[i + 2]); tint.push(k.r, k.g, k.b); lum.push(l); const s = map[key(i)], L = Math.hypot(...s) || 1; sn.push(s[0] / L, s[1] / L, s[2] / L); }
  }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); G.setAttribute('tint', new T.Float32BufferAttribute(tint, 3)); G.setAttribute('lum', new T.Float32BufferAttribute(lum, 1)); G.setAttribute('sn', new T.Float32BufferAttribute(sn, 3)); return G;
}
// d: 寸法 {hip,sp,ua,fa,th,sh,sz(肩幅),hz}
function prep(d, parts) { const G = {}; for (const k in parts) G[k] = merge(parts[k]); return { d, G, scale: d.scale || 1 }; }
class Rig {
  constructor(spec, mat, outline = true) {
    const d = spec.d; this.d = d; this.mat = mat; this.root = new T.Group(); this.J = {}; this.cur = {};
    const add = (n, par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); this.J[n] = g; const ge = spec.G[n]; if (ge) { const m = new T.Mesh(ge, mat); g.add(m); if (outline) g.add(new T.Mesh(ge, lineMat)); } return g; };
    this.root.scale.setScalar(spec.scale);
    const b = add('body', this.root, 0, d.hip, 0), hip = add('hip', b, 0, 0, 0), sp = add('sp', hip, 0, .04, 0); add('nk', sp, d.nx || 0, d.sp, 0);
    for (const [s, z] of [['R', 1], ['L', -1]]) { const a = add('sh' + s, sp, 0, d.sp - (d.sd || .08), z * d.sz), e = add('el' + s, a, 0, -d.ua, 0); add('hd' + s, e, 0, -d.fa, 0); const t = add('th' + s, hip, 0, 0, z * d.hz), k = add('kn' + s, t, 0, -d.th, 0); add('ft' + s, k, 0, -d.sh, 0); }
    this.yaw = 0; this.apply({});
  }
  // 目標ポーズへ寄せる
  to(p, k, dt) { const c = this.cur; for (const n of KEYS) c[n] = damp(c[n] || 0, p[n] || 0, k, dt); this.apply(c); }
  apply(c) {
    const J = this.J, g = n => c[n] || 0; J.body.position.y = this.d.hip + g('hy'); J.body.rotation.set(0, g('tw'), g('rot')); J.sp.rotation.set(g('sx'), g('sy'), g('sp')); J.nk.rotation.set(0, g('ny') - g('sy') * .6, g('nk') - g('sp') * .6);
    for (const s of ['L', 'R']) { const m = s === 'R' ? 1 : -1; J['sh' + s].rotation.set(-m * (.16 + g('o' + s)), 0, g('sh' + s)); J['el' + s].rotation.z = g('el' + s); J['th' + s].rotation.set(-m * (.07 + g('w' + s)), 0, g('th' + s)); J['kn' + s].rotation.z = g('kn' + s); J['ft' + s].rotation.set(m * g('w' + s) * .9, 0, -(g('th' + s) + g('kn' + s)) * .75 + g('ft')); J['hd' + s].rotation.set(0, 0, g('hd' + s)); }
    this.cur = c;
  }
  // 刃を狙った向き(ワールド)へ向ける
  aim(x, y, z, k = 1) { const h = this.J.hdR, q = new T.Quaternion(); this.root.updateMatrixWorld(true); h.parent.getWorldQuaternion(q).invert(); const d = new T.Vector3(x, y, z).normalize().applyQuaternion(q), t = new T.Quaternion().setFromUnitVectors(new T.Vector3(Math.cos(-.57), Math.sin(-.57), 0), d); h.quaternion.slerp(t, k); this.root.updateMatrixWorld(true); }
  copy(r) { this.apply(Object.assign({}, r.cur)); this.root.position.copy(r.root.position); this.root.rotation.copy(r.root.rotation); this.root.scale.copy(r.root.scale); }
}
const KEYS = ['hy', 'tw', 'rot', 'sp', 'sy', 'nk', 'ny', 'shL', 'elL', 'shR', 'elR', 'oL', 'oR', 'thL', 'knL', 'thR', 'knR', 'ft', 'hdL', 'hdR', 'sx', 'wL', 'wR'];
const POSE = {
  idle: { hy: -.07, sp: -.14, sy: .2, thL: .5, knL: -.62, thR: -.22, knR: -.42, shL: .55, elL: 1.35, shR: -.45, elR: .55, oR: .2 },
  jump: { sp: -.1, thL: 1.25, knL: -1.7, thR: -.1, knR: -.75, shL: 1.5, elL: .9, shR: -1, elR: .5, oL: .5, oR: .5 },
  fall: { sp: -.2, thL: .75, knL: -1, thR: -.4, knR: -.6, shL: 2.2, elL: .4, shR: -1.9, elR: .4, oL: .6, oR: .5 },
  dodge: { hy: -.42, sp: -.75, sy: -.5, thL: 1.25, knL: -1.3, thR: -.95, knR: -.35, shL: .9, elL: 1.2, shR: -1.75, elR: .15, oR: .3, nk: .3 },
  back: { hy: -.2, sp: .3, sy: .4, thL: .95, knL: -.35, thR: .15, knR: -1.2, shL: 1.1, elL: .8, shR: -.6, elR: .9, nk: -.2 },
  a1w: { hy: -.05, sp: .25, sy: -.7, thL: .7, knL: -.6, thR: -.4, knR: -.3, shL: 1.3, elL: .5, shR: 3.7, elR: .8 },
  a1: { hy: -.22, sp: -.5, sy: .6, thL: .95, knL: -.95, thR: -.65, knR: -.2, shL: -.7, elL: .9, shR: .55, elR: .1 },
  a2w: { hy: -.2, sp: -.4, sy: .9, thL: .9, knL: -1, thR: -.5, knR: -.4, shL: .8, elL: 1.4, shR: -.9, elR: .4 },
  a2: { hy: 0, sp: .2, sy: -.5, thL: .5, knL: -.3, thR: -.55, knR: -.12, shL: -.9, elL: .5, shR: 2.7, elR: .15 },
  a3w: { hy: -.3, sp: -.3, sy: -1.2, thL: .9, knL: -1.2, thR: -.6, knR: -.8, shL: 1.5, elL: .4, shR: -1.6, elR: .5, oR: .6 },
  a3: { hy: -.24, sp: -.42, sy: .9, thL: 1.15, knL: -.95, thR: -.95, knR: -.08, shL: -1.5, elL: .2, shR: 1.6, elR: .02, oL: .6 },
  air: { sp: -.55, thL: 1, knL: -1.7, thR: .2, knR: -1.5, shL: -1, elL: .4, shR: .7, elR: .05 },
  hurt: { hy: -.12, sp: .55, thL: .8, knL: -.4, thR: .3, knR: -.7, shL: 1.9, elL: .5, shR: 1.6, elR: .4, nk: .35, oL: .5, oR: .4 },
  dead: { hy: -.62, rot: 1.45, sp: .1, thL: .3, knL: -.5, thR: .1, knR: -.2, shL: 2.4, elL: .2, shR: 2, elR: .3 },
  win: { hy: 0, sp: .06, sy: .5, thL: .12, knL: -.05, thR: -.12, knR: -.05, shL: -.5, elL: 1.5, shR: 2.85, elR: .1, nk: .12 },
  spw: { hy: -.38, sp: -.55, sy: -1.1, thL: 1.2, knL: -1.5, thR: -.8, knR: -.7, shL: 1.2, elL: 1.1, shR: -1.9, elR: .4 },
  // ボス
  bidle: { hy: -.08, sp: -.18, thL: .4, knL: -.55, thR: -.2, knR: -.4, shL: .35, elL: .85, shR: -.15, elR: .75, oL: .3, oR: .3 },
  pw: { hy: -.16, sp: .22, sy: -1, thL: .75, knL: -.6, thR: -.5, knR: -.5, shL: 1.2, elL: 1, shR: -1.5, elR: 1.6, oR: .3 },
  ps: { hy: -.24, sp: -.5, sy: .9, thL: 1, knL: -.9, thR: -.8, knR: -.1, shL: -.8, elL: 1, shR: 1.5, elR: 0 },
  p2w: { hy: -.16, sp: .15, sy: 1, thL: .4, knL: -.7, thR: .3, knR: -.7, shL: -1.5, elL: 1.6, shR: 1.1, elR: 1 },
  p2: { hy: -.24, sp: -.5, sy: -.9, thL: .9, knL: -.9, thR: -.7, knR: -.1, shL: 1.5, elL: 0, shR: -.8, elR: 1 },
  smw: { sp: .4, thL: 1.2, knL: -1.8, thR: .8, knR: -1.8, shL: 3.1, elL: .5, shR: 3.1, elR: .5 },
  sm: { hy: -.42, sp: -.85, thL: 1.3, knL: -1.7, thR: -.3, knR: -1.1, shL: .9, elL: 0, shR: .9, elR: 0 },
  crouch: { hy: -.36, sp: -.45, thL: 1.1, knL: -1.6, thR: .2, knR: -1.4, shL: -.8, elL: .5, shR: -.8, elR: .5 },
  roar: { hy: -.14, sp: .35, nk: .3, thL: .5, knL: -.6, thR: -.4, knR: -.4, shL: -.9, elL: .9, shR: -.9, elR: .9, oL: 1, oR: 1 },
  float: { sp: -.05, thL: .25, knL: -.5, thR: -.05, knR: -.75, shL: .3, elL: 1.6, shR: -.25, elR: .45, oL: .5, oR: .45, ft: -.6 },
  point: { sp: -.05, sy: .7, thL: .2, knL: -.4, thR: -.15, knR: -.6, shL: -.5, elL: .5, shR: 1.6, elR: 0, ft: -.6 },
  raise: { sp: .15, thL: .2, knL: -.5, thR: 0, knR: -.7, shL: 2.7, elL: .3, shR: 2.9, elR: .2, oL: .5, oR: .5, ft: -.6 },
  dive: { rot: -.7, sp: -.2, thL: .2, knL: -1.4, thR: -.2, knR: -.8, shL: 1.7, elL: .3, shR: 1.9, elR: 0 },
  down: { hy: -.45, sp: -.8, thL: 1.3, knL: -1.9, thR: -.2, knR: -1.4, shL: .5, elL: .2, shR: .3, elR: .2, nk: -.5 }
};
function runPose(ph, k = 1) { const s = Math.sin(ph), c = Math.cos(ph); return { hy: -.1 + Math.abs(c) * .07, sp: -.42 * k, sy: s * .35, thL: s * 1.05 + .2, knL: -.45 - Math.max(0, c) * 1.25, thR: -s * 1.05 + .2, knR: -.45 - Math.max(0, -c) * 1.25, shL: -s * 1.05, elL: 1.5, shR: -1.15 + s * .3, elR: .35, oR: .3 }; }

// ---- 主人公 ----
const HERO = (() => {
  const Y = '#e6ff2a', D = '#222a3c', K = '#141927', W = '#f3f6ff', H = '#ff2f7d', C = '#1fe0ff', S = '#ffcfae';
  const leg = () => [P(cap(.105, .3), D, 0, -.2, 0, { s: [1.15, 1, 1.1] }), P(rb(.05, .3, .02, .008), Y, 0, -.2, .118)];
  const shin = () => [P(cyl(.12, .155, .34), D, 0, -.18, 0), P(cyl(.1, .1, .08), W, 0, -.38, 0)];
  const shoe = () => [P(rb(.35, .13, .19, .05), H, .07, .0, 0), P(rb(.38, .07, .21, .03), W, .07, -.075, 0), P(rb(.1, .05, .2, .02), Y, .15, .06, 0)];
  const arm = c => [P(sph(.125), c, 0, -.02, 0), P(cap(.095, .2), c, 0, -.16, 0)];
  const fore = c => [P(cyl(.1, .125, .28), c, 0, -.14, 0), P(cyl(.128, .128, .05), Y, 0, -.26, 0)];
  return prep({ hip: .87, sp: .5, ua: .29, fa: .32, th: .42, sh: .4, sz: .235, hz: .11 }, {
    hip: [P(rb(.3, .24, .35, .09), D, 0, .02, 0), P(rb(.31, .06, .36, .02), Y, 0, .1, 0)],
    sp: [P(rb(.36, .5, .46, .13), W, 0, .27, 0), P(rb(.37, .16, .47, .06), H, 0, .2, 0), P(rb(.05, .46, .06, .02), K, .175, .27, 0), P(rb(.18, .36, .34, .06), K, -.2, .28, 0), P(cyl(.07, .07, .26), C, -.31, .3, .09, { l: 1 }), P(cyl(.07, .07, .26), Y, -.31, .3, -.09, { l: 1 }), P(tor(.15, .07), W, -.02, .52, 0, { r: [Math.PI / 2, 0, 0] })],
    nk: [P(sph(.185), S, .02, .17, 0), P(sph(.225, 20), Y, -.035, .205, 0, { s: [1, 1.02, 1.03] }), P(rb(.13, .1, .33, .04), K, .15, .2, 0), P(rb(.05, .05, .29, .02), C, .208, .205, 0, { l: 1 }), P(rb(.12, .1, .24, .04), K, .13, .085, 0), P(new T.ConeGeometry(.07, .2, 8), Y, -.1, .43, .11, { r: [.25, 0, .35] }), P(new T.ConeGeometry(.07, .2, 8), Y, -.1, .43, -.11, { r: [-.25, 0, .35] }), P(cyl(.09, .09, .07), H, -.01, .2, .235, { r: [Math.PI / 2, 0, 0] }), P(cyl(.05, .05, .09), C, -.01, .2, .24, { r: [Math.PI / 2, 0, 0], l: 1 }), P(cyl(.09, .09, .07), H, -.01, .2, -.235, { r: [Math.PI / 2, 0, 0] }), P(tor(.25, .025, Math.PI), K, -.01, .2, 0, { r: [0, Math.PI / 2, 0] })],
    shR: arm(W), shL: arm(W), elR: fore(H), elL: fore(W), hdL: [P(sph(.085), K)],
    hdR: [P(sph(.085), K), P(cyl(.06, .06, .22), W, .03, -.03, 0, { r: [0, 0, -.55] }), P(cyl(.063, .063, .07), H, .03, -.03, 0, { r: [0, 0, -.55] }), P(rb(1.32, .12, .035, .017), Y, .7, -.46, 0, { r: [0, 0, -.57], l: 1 }), P(rb(1.1, .035, .04, .015), '#ffffff', .62, -.37, 0, { r: [0, 0, -.57], l: 1 }), P(sph(.09), Y, .16, -.1, 0, { l: 1 })],
    thL: leg(), thR: leg(), knL: shin(), knR: shin(), ftL: shoe(), ftR: shoe()
  });
})();
// ---- ボス ----
const BOSS = [(() => { // ノイズ: 全身スピーカー
  const D = '#262d3d', K = '#121722', H = '#ff2f7d', C = '#1fe0ff', W = '#eef3ff', Y = '#e6ff2a';
  const cone = (x, y, z, r) => [P(cyl(r, r, .08), K, x, y, z, { r: [0, 0, Math.PI / 2] }), P(tor(r * .88, r * .12), H, x + .04, y, z, { r: [0, Math.PI / 2, 0], l: 1 }), P(sph(r * .4), C, x + .03, y, z, { l: 1 })];
  const scone = (z, r) => [P(cyl(r, r, .06), K, 0, .36, z, { r: [Math.PI / 2, 0, 0] }), P(tor(r * .88, r * .12), H, 0, .36, z + Math.sign(z) * .03, { l: 1 }), P(sph(r * .42), C, 0, .36, z, { l: 1 })];
  const arm = () => [P(sph(.2), H), P(cap(.12, .22), D, 0, -.2, 0)], fore = () => [P(cyl(.13, .2, .34), D, 0, -.17, 0), P(cyl(.21, .21, .06), Y, 0, -.3, 0)];
  const fist = () => [P(rb(.42, .4, .42, .11), W, .03, -.13, 0), P(rb(.1, .3, .38, .04), H, .22, -.13, 0), P(rb(.05, .08, .3, .02), C, .27, -.13, 0, { l: 1 })];
  const leg = () => [P(cap(.13, .2), D, 0, -.15, 0)], shin = () => [P(cyl(.12, .2, .3), K, 0, -.15, 0), P(cyl(.19, .2, .05), C, 0, -.24, 0, { l: 1 })], shoe = () => [P(rb(.46, .18, .32, .06), W, .06, 0, 0), P(rb(.48, .06, .34, .02), H, .06, -.07, 0)];
  return Object.assign(prep({ scale: 1.62, hip: .74, sp: .68, ua: .36, fa: .34, th: .33, sh: .33, sz: .5, hz: .19, sd: .12 }, {
    hip: [P(rb(.36, .24, .5, .09), K), P(rb(.38, .08, .52, .03), Y, 0, .06, 0)],
    sp: [P(rb(.56, .74, .84, .1), D, 0, .36, 0), P(rb(.58, .06, .86, .02), W, 0, .69, 0), P(rb(.58, .06, .86, .02), W, 0, .03, 0), ...cone(.28, .46, .2, .2), ...cone(.28, .46, -.2, .2), ...cone(.28, .17, .2, .11), ...cone(.28, .17, -.2, .11), ...scone(.43, .26), ...scone(-.43, .26)],
    nk: [P(rb(.32, .3, .56, .07), W, .05, .2, 0), P(rb(.05, .13, .46, .02), K, .205, .23, 0), P(rb(.04, .05, .13, .015), H, .235, .24, .13, { l: 1 }), P(rb(.04, .05, .13, .015), H, .235, .24, -.13, { l: 1 }), P(rb(.05, .045, .4, .015), H, .2, .11, 0), P(tor(.2, .03, Math.PI), K, 0, .34, 0, { r: [0, Math.PI / 2, 0] }), P(cyl(.012, .012, .5), Y, -.08, .5, .2, { r: [.35, 0, .25] }), P(sph(.045), Y, -.14, .74, .285, { l: 1 })],
    shL: arm(), shR: arm(), elL: fore(), elR: fore(), hdL: fist(), hdR: fist(), thL: leg(), thR: leg(), knL: shin(), knR: shin(), ftL: shoe(), ftR: shoe()
  }), { rim: '#1fe0ff', hp: 250, w: .75, h: 3.1 });
})(), (() => { // シグナル: 信号機の剣士
  const D = '#1d2430', K = '#0f141c', O = '#ff5a1f', Y = '#ffe02e', W = '#f4f2e8', G = '#2dff9a';
  const arm = () => [P(sph(.12), O), P(cap(.075, .26), D, 0, -.18, 0)], fore = () => [P(cyl(.08, .11, .34), W, 0, -.17, 0), P(cyl(.115, .115, .05), O, 0, -.3, 0)];
  const leg = () => [P(cap(.09, .36), D, 0, -.24, 0)], shin = () => [P(cyl(.09, .13, .42), W, 0, -.22, 0), P(cyl(.12, .125, .07), O, 0, -.32, 0)], shoe = () => [P(rb(.34, .13, .17, .05), K, .06, 0, 0)];
  const pole = [P(cyl(.06, .06, .26), K, .02, -.03, 0, { r: [0, 0, -.55] })]; for (let i = 0; i < 9; i++) { const l = .3 + i * .215, a = -1.0; pole.push(P(rb(.215, .1, .05, .012), i % 2 ? K : Y, .02 + Math.cos(a + .43) * l, -.03 + Math.sin(a + .43) * l, 0, { r: [0, 0, a + .43], l: i % 2 ? 0 : 1 })); }
  pole.push(P(sph(.07), '#ff3b30', .02 + Math.cos(-.57) * 2.2, -.03 + Math.sin(-.57) * 2.2, 0, { l: 1 }));
  return Object.assign(prep({ scale: 1.42, hip: 1.0, sp: .58, ua: .36, fa: .36, th: .5, sh: .48, sz: .26, hz: .11 }, {
    hip: [P(rb(.27, .24, .34, .08), D), P(rb(.29, .07, .36, .02), Y, 0, .08, 0), P(rb(.05, .5, .3, .02), O, -.15, -.18, 0, { r: [0, 0, -.2] }), P(rb(.05, .44, .28, .02), O, .15, -.15, 0, { r: [0, 0, .15] })],
    sp: [P(rb(.3, .56, .46, .1), W, 0, .29, 0), P(rb(.31, .1, .47, .03), O, 0, .36, 0), P(rb(.31, .05, .47, .02), Y, 0, .27, 0, { l: 1 }), P(rb(.31, .1, .47, .03), O, 0, .13, 0), P(cyl(.07, .07, .16), K, 0, .6, 0)],
    nk: [P(rb(.24, .34, .92, .09), K, .02, .2, 0), P(rb(.27, .05, .98, .02), O, .02, .39, 0), ...[-.29, 0, .29].map(z => P(cyl(.14, .13, .12), D, .16, .2, z, { r: [0, 0, Math.PI / 2] }))],
    shL: arm(), shR: arm(), elL: fore(), elR: fore(), hdL: [P(sph(.08), K)], hdR: [P(sph(.08), K), ...pole], thL: leg(), thR: leg(), knL: shin(), knR: shin(), ftL: shoe(), ftR: shoe()
  }), { rim: '#2dff9a', hp: 300, w: .5, h: 2.9 });
})(), (() => { // ミカド: 夜の王
  const D = '#15303a', K = '#0b171d', C = '#1fe0ff', H = '#ff3fa8', Y = '#fff04a', W = '#f2fbff';
  const arm = () => [P(new T.ConeGeometry(.24, .34, 10), W, 0, .02, 0), P(cap(.08, .22), D, 0, -.18, 0)], fore = () => [P(cyl(.08, .19, .38), D, 0, -.18, 0), P(cyl(.195, .195, .05), H, 0, -.36, 0, { l: 1 })];
  const leg = () => [P(cap(.1, .32), K, 0, -.22, 0)], shin = () => [P(cyl(.1, .06, .42), W, 0, -.22, 0)], shoe = () => [P(new T.ConeGeometry(.08, .34, 8), H, .08, -.02, 0, { r: [0, 0, -1.9] })];
  const cr = []; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; cr.push(P(new T.ConeGeometry(.055, .3, 6), Y, Math.cos(a) * .24, .6, Math.sin(a) * .24, { l: 1 }), P(sph(.04), H, Math.cos(a) * .24, .77, Math.sin(a) * .24, { l: 1 })); }
  const staff = [P(cyl(.035, .035, 1.9), Y, .05, -.05, 0, { r: [0, 0, -.55 + Math.PI], l: 1 }), P(tor(.2, .045), H, .62, .92, 0, { l: 1 }), P(new T.ConeGeometry(.1, .5, 4), C, -.62, -.95, 0, { r: [0, 0, Math.PI - .55], l: 1 })];
  return Object.assign(prep({ scale: 1.5, hip: 1.02, sp: .62, ua: .34, fa: .4, th: .46, sh: .46, sz: .29, hz: .1 }, {
    hip: [P(cyl(.18, .42, .62, 12), D, 0, -.2, 0), P(cyl(.425, .43, .05, 12), H, 0, -.5, 0, { l: 1 }), P(rb(.32, .08, .4, .03), Y, 0, .1, 0)],
    sp: [P(rb(.32, .62, .5, .12), W, 0, .32, 0), P(rb(.08, .5, .2, .03), D, .15, .32, 0), P(sph(.09), H, .2, .4, 0, { l: 1 }), P(cyl(.34, .2, .22, 12), H, -.05, .64, 0)],
    nk: [P(rb(.44, .42, .5, .1), K, 0, .26, 0), P(rb(.05, .32, .4, .03), C, .215, .26, 0, { l: 1 }), P(rb(.05, .13, .06, .015), K, .235, .3, .1), P(rb(.05, .13, .06, .015), K, .235, .3, -.1), P(rb(.05, .035, .2, .012), K, .235, .16, 0), P(tor(.24, .04), Y, 0, .48, 0, { r: [Math.PI / 2, 0, 0], l: 1 }), ...cr],
    shL: arm(), shR: arm(), elL: fore(), elR: fore(), hdL: [P(sph(.1), W)], hdR: [P(sph(.1), W), ...staff], thL: leg(), thR: leg(), knL: shin(), knR: shin(), ftL: shoe(), ftR: shoe()
  }), { rim: '#ff3fa8', hp: 360, w: .55, h: 3.2, fly: .45 });
})()];

// ---- なびく布 ----
class Ribbon {
  constructor(n, len, w, c, tip) {
    this.n = n; this.len = len; this.w = w; this.p = []; for (let i = 0; i < n; i++)this.p.push({ x: 0, y: 0, z: 0, ox: 0, oy: 0 });
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const cs = [], ix = [], a = col(c), b = col(tip || c); for (let i = 0; i < n; i++) { const k = i > n * .6 ? b : a; cs.push(k.r, k.g, k.b, k.r * .78, k.g * .78, k.b * .78); if (i < n - 1) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.setIndex(ix);
    this.m = new T.Mesh(g, basic('#fff', { vertexColors: true, side: T.DoubleSide })); this.m.frustumCulled = false; scene.add(this.m);
  }
  reset(v) { this.p.forEach((q, i) => { q.x = q.ox = v.x; q.y = q.oy = v.y - i * this.len * .4; q.z = v.z; }); }
  step(v, face, tt, dt) {
    const s = this.p, f = Math.min(1.5, dt * 60); s[0].x = v.x; s[0].y = v.y; s[0].z = v.z;
    if (dt > 0) for (let i = 1; i < this.n; i++) { const q = s[i], vx = (q.x - q.ox) * .88, vy = (q.y - q.oy) * .88; q.ox = q.x; q.oy = q.y; q.x += vx + (-face * .012 + Math.sin(tt * 5 + i * .8) * .004) * f; q.y += vy + (-.006 + Math.sin(tt * 7 - i * .9) * .007) * f; q.z = v.z; }
    for (let i = 1; i < this.n; i++) { const a = s[i - 1], b = s[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001; b.x = a.x + dx / d * this.len; b.y = Math.max(.05, a.y + dy / d * this.len); }
    const A = this.g.attributes.position; for (let i = 0; i < this.n; i++) { const a = s[Math.max(0, i - 1)], b = s[Math.min(this.n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, w = this.w * (.55 + .6 * i / this.n) * (i === this.n - 1 ? .35 : 1); A.setXYZ(i * 2, s[i].x - dy / d * w, s[i].y + dx / d * w, s[i].z); A.setXYZ(i * 2 + 1, s[i].x + dy / d * w, s[i].y - dx / d * w, s[i].z + .05); } A.needsUpdate = true;
  }
}
