// ゲーム本体
const EDGE = 8.6, GR = 34;
const LV = [{ n: 'やさしい', dmg: .6, just: .34, rest: 1.35, lead: 1.2 }, { n: 'ふつう', dmg: 1, just: .26, rest: 1, lead: 1 }, { n: 'むずかしい', dmg: 1.45, just: .19, rest: .7, lead: .85 }];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('yorunuri.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('yorunuri.' + k, JSON.stringify(v)); } catch { } } };
const G = { mode: 'boot', stage: 0, lv: store.get('lv', 1), t: 0, stop: 0, shake: 0, kick: 0, slow: 0, ws: 1, hits: [], shots: [], marks: [], combo: 0, comboT: 0, taught: store.get('taught', false), teachT: 0, freeze: false, run: null, paused: false, cut: 0, demo: false };
const inp = { x: 0, y: 0, kx: 0, buf: null, bt: 0 };

// ---- 主人公 ----
const heroMat = toon('#1fe0ff'), hero = new Rig(HERO, heroMat); scene.add(hero.root);
const scarf = [new Ribbon(11, .15, .075, '#ff2f7d', '#e6ff2a'), new Ribbon(9, .14, .06, '#e6ff2a', '#ff2f7d')];
const ghosts = []; for (let i = 0; i < 5; i++) { const m = basic(['#e6ff2a', '#ff2f7d', '#1fe0ff'][i % 3]), r = new Rig(HERO, m, false); r.root.visible = false; r.life = 0; scene.add(r.root); ghosts.push(r); }
let gi = 0; function ghost() { const g = ghosts[gi = (gi + 1) % ghosts.length]; g.copy(hero); g.root.position.z = -.35; g.life = .3; g.root.visible = true; }
const shadowMat = basic('#03050a', { map: glowTex, transparent: true, opacity: .85, depthWrite: false });
const shadow = () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMat); m.position.y = .05; m.renderOrder = -3; scene.add(m); return m; };
const P1 = { x: -4, y: 0, vx: 0, vy: 0, face: 1, st: 'free', t: 0, hp: 100, gauge: 0, n: 0, air: 0, dashAir: 1, inv: 0, cd: 0, ph: 0, sh: shadow(), rushN: 0, sx: 0, sy: 0 };

// ---- ボス ----
const bossRigs = [], bossSh = shadow(); let B = null, capes = [];
const lamps = ['#2dff9a', '#ffd52e', '#ff3b30'].map((c, i) => { const m = new T.Mesh(new T.SphereGeometry(.115, 14, 10), basic(c)); m.position.set(.2, .2, [-.29, 0, .29][i]); m.scale.x = .5; return m; });
function getBoss(i) { if (!bossRigs[i]) { const r = new Rig(BOSS[i], toon(BOSS[i].rim)); scene.add(r.root); r.root.visible = false; if (i === 1) lamps.forEach(l => r.J.nk.add(l)); bossRigs[i] = r; } return bossRigs[i]; }
function setLamp(k) { ['#2dff9a', '#ffd52e', '#ff3b30'].forEach((c, i) => lamps[i].material.color.set(i === k ? c : '#2b2f38')); }
function spawnBoss(i) {
  bossRigs.forEach(r => r && (r.root.visible = false)); const s = BOSS[i], r = getBoss(i); r.root.visible = true;
  B = { i, s, rig: r, x: 4.5, y: s.fly || 0, z: 0, vx: 0, face: -1, hp: s.hp, max: s.hp, pose: i === 2 ? 'float' : 'bidle', k: 9, wait: 0, gen: null, tick: null, last: '', dead: false, flash: 0, jolt: 0, rage: false, walk: 0, ph: 0, sayT: 0 };
  capes.forEach(c => { scene.remove(c.m); c.g.dispose(); }); capes = [];
  if (i === 2) for (const q of [[-.5, '#ff3fa8'], [0, '#1fe0ff'], [.5, '#ff3fa8']]) { const c = new Ribbon(12, .24, .3, q[1], '#fff04a'); c.dz = q[0]; capes.push(c); }
  if (i === 1) { for (const q of [-.12, .12]) { const c = new Ribbon(10, .17, .085, '#ff5a1f', '#ffe02e'); c.dz = q; capes.push(c); } setLamp(0); }
  placeBoss(); capes.forEach(c => c.reset(capeAt(c)));
}
const _v = new T.Vector3(); const capeAt = c => B.rig.J.sp.localToWorld(_v.set(-.16, B.rig.d.sp * .95, c.dz * .8));
function placeBoss() { const r = B.rig, yaw = B.face > 0 ? -.42 : Math.PI + .42; r.yaw = lerp(r.yaw, yaw, .22); r.root.rotation.y = r.yaw; r.root.position.set(B.x + (B.jolt > 0 ? rnd(-.07, .07) : 0), B.y, B.z); r.root.updateMatrixWorld(true); }

// ---- 当たり判定 ----
const DMG = d => d * LV[G.lv].dmg;
function addHit(fn, t, dmg, kb = 6) { G.hits.push({ fn, t, dmg, kb }); }
const front = (r, h = 2.2, y = 1.1) => () => [B.x + B.face * r / 2, B.y - (B.s.fly || 0) + y, r / 2, h / 2];
const over = (r, x, y) => Math.abs(r[0] - x) < r[2] + .26 && Math.abs(r[1] - (y + .85)) < r[3] + .7;
function tryHit(rect, dmg, dir, src) {
  const p = P1; if (p.st === 'rush' || p.st === 'special' || p.st === 'dead' || G.slow > 0 || G.mode !== 'fight') return false;
  const now = over(rect, p.x, p.y);
  if (p.st === 'dodge') { if (p.t < LV[G.lv].just && (now || over(rect, p.sx, p.sy))) { just(); return true; } if (p.t < .4) return false; }
  if (!now || p.inv > 0) return false; hurt(DMG(dmg), dir); return true;
}
function hurt(d, dir) {
  const p = P1; p.hp -= d; p.st = 'hurt'; p.t = 0; p.inv = 1.15; p.vx = dir * 7; p.vy = 4; G.run.dmg += d; G.combo = 0; G.stop = .09; G.shake = .5; heroMat.uniforms.flash.value = 1; Snd.fx('hurt'); burst(p.x, p.y + 1, 14, ['#ffffff', STAGES[G.stage].a], 6, dir * .6);
  if (p.hp <= 0) { p.hp = 0; p.st = 'dead'; G.mode = 'lose'; G.cut = 0; G.hits.length = 0; Snd.setSlow(1); }
}
const NICE = ['ジャスト！', 'キレキレ！', 'うますぎ！', '見えてる！', '神回避！'];
function just() {
  const p = P1; G.freeze = false; $('teach').hidden = true; if (!G.taught) { G.taught = true; store.set('taught', true); }
  G.run.just++; G.slow = 2.1; p.st = 'free'; p.t = 0; p.inv = .3; p.rushN = 0; p.gauge = Math.min(100, p.gauge + 30); G.hits.length = 0; G.stop = .1; G.kick = 1; p.vx *= .3;
  pop.material.uniforms.c.value.set(p.x, p.y + 1); pop.material.uniforms.r.value = 0; pop.material.uniforms.full.value = 0; pop.visible = true; Snd.fx('just'); Snd.setSlow(1);
  call(NICE[Math.min(NICE.length - 1, (G.run.just - 1) % 5)], '攻撃を連打！'); document.body.classList.add('slow'); ring(p.x, p.y + 1, 3, '#ffffff', .4); for (let i = 0; i < 3; i++)ghost();
}
function endSlow() { G.slow = 0; Snd.setSlow(0); Snd.fx('back'); document.body.classList.remove('slow'); G.closing = 1; }
function hitBoss(d, c, heavy) {
  if (!B || B.dead) return; B.hp -= d; B.flash = heavy ? 1 : .8; B.jolt = heavy ? .3 : .12; G.combo++; G.comboT = 2.2; G.run.maxc = Math.max(G.run.maxc, G.combo); if (P1.st !== 'special' && P1.st !== 'rush') P1.gauge = Math.min(100, P1.gauge + 2.2);
  const by = B.y + B.s.h * .5 + rnd(-.5, .5), s = STAGES[G.stage]; burst(B.x - P1.face * .2, by, heavy ? 34 : 9, c || ['#e6ff2a', '#ff2f7d', '#1fe0ff'], heavy ? 11 : 7, P1.face * .5); if (heavy) ring(B.x, by, 2.8, '#ffffff', .3); Snd.fx(heavy ? 'heavy' : 'hit'); G.stop = Math.max(G.stop, heavy ? .1 : .035); G.shake = Math.max(G.shake, heavy ? .5 : .14);
  if (B.hp <= 0) ko();
}
function ko() { B.hp = 0; B.dead = true; G.mode = 'ko'; G.cut = 0; G.hits.length = 0; clearShots(); G.stop = .22; G.shake = .9; if (G.slow) endSlow(); P1.inv = 9; B.tick = null; G.freeze = false; $('teach').hidden = true; Snd.fx('heavy'); P1.vx = P1.vy = 0; P1.st = 'free'; G.k = -1; G.skip = false; G.kf = Math.sign(B.x - P1.x) || P1.face; if (B.x - G.kf * 3.4 < -EDGE - 1 || B.x - G.kf * 3.4 > EDGE + 1) G.kf *= -1; G.kx = P1.x; G.ky = P1.y; }

// ---- 弾・看板 ----
const shotGeo = { ring: new T.TorusGeometry(.62, .1, 8, 26), orb: new T.IcosahedronGeometry(.26, 1), wave: new T.ConeGeometry(.55, 1.15, 5) };
function shot(k, x, y, vx, vy, o = {}) { const m = new T.Mesh(o.mesh ? undefined : shotGeo[k], basic(o.c || STAGES[G.stage].a)); const g = o.mesh || new T.Group(); if (!o.mesh) { g.add(m); const l = new T.Mesh(shotGeo[k], basic('#05070c', { side: T.BackSide })); l.scale.setScalar(1.18); g.add(l); g.add(glow(o.c || STAGES[G.stage].a, 2.6, 2.6, 0, 0, -.2, .6)); } g.position.set(x, y, 0); scene.add(g); const s = Object.assign({ k, x, y, vx, vy, g, l: 5, dmg: 14, hw: .4, hh: .4, own: !o.mesh }, o); G.shots.push(s); return s; }
function killShot(s) { scene.remove(s.g); s.g.traverse(o => { if (o.material && o.material.map !== glowTex) o.material.dispose(); }); s.dead = true; }
function clearShots() { G.shots.forEach(killShot); G.shots.length = 0; G.marks.forEach(m => scene.remove(m.g)); G.marks.length = 0; beam.visible = false; warn.visible = false; }
function stepShots(dt) {
  for (const s of G.shots) {
    s.l -= dt; if (s.hold > 0) { s.hold -= dt; if (s.hold <= 0 && s.onGo) s.onGo(s); } else { if (s.home) { const dx = P1.x - s.x, dy = P1.y + .9 - s.y, L = Math.hypot(dx, dy) || 1; s.vx = damp(s.vx, dx / L * s.home, 1.7, dt); s.vy = damp(s.vy, dy / L * s.home, 1.7, dt); } s.vy -= (s.gv || 0) * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
    s.g.position.set(s.x, s.y, 0); if (s.k === 'ring') { s.g.rotation.y = 1.15; s.g.scale.setScalar(1 + Math.sin(G.t * 18) * .1); } if (s.k === 'wave') s.g.scale.y = .8 + Math.sin(G.t * 40) * .25; if (s.k === 'orb') s.g.rotation.z += dt * 6;
    if (s.land && s.y <= s.hh) { s.y = s.hh; s.land(s); s.l = 0; } if (Math.abs(s.x) > 15) s.l = 0;
    if (!(s.hold > 0) && s.l > 0 && tryHit([s.x, s.y, s.hw, s.hh], s.dmg, Math.sign(s.vx) || Math.sign(P1.x - s.x) || 1)) s.l = 0;
    if (s.l <= 0) killShot(s);
  } G.shots = G.shots.filter(s => !s.dead);
  for (const m of G.marks) { m.t -= dt; m.g.material.uniforms.k.value = 1 - m.t / m.max; if (m.t <= 0) { scene.remove(m.g); m.dead = 1; } } G.marks = G.marks.filter(m => !m.dead);
}
function mark(x, w, t) { const g = new T.Mesh(new T.PlaneGeometry(w, 1.5).rotateX(-Math.PI / 2), shader(`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 v;uniform float k;uniform vec3 c;void main(){float l=length(v);if(l>1.||(l<.84&&l>k))discard;gl_FragColor=vec4(c,1.);}`, { uniforms: { k: { value: 0 }, c: U.C } })); g.position.set(x, .07, 0); g.renderOrder = -2; scene.add(g); G.marks.push({ g, t, max: t }); }
const beam = new T.Mesh(new T.PlaneGeometry(1, 1).translate(.5, 0, 0), shader(`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 v;uniform float t;uniform vec3 A,B;void main(){float y=abs(v.y-.5)*2.;float e=.86+.14*vn(vec2(v.x*30.-t*60.,1.));if(y>e)discard;vec3 c=y<.42?vec3(1.):(y<.66?B:A);if(y>e-.12)c=vec3(.03,.04,.07);gl_FragColor=vec4(c,1.);}`, { uniforms: { t: U.t, A: U.A, B: U.B }, side: T.DoubleSide })); beam.visible = false; beam.position.z = .3; scene.add(beam);
const warn = new T.Mesh(new T.PlaneGeometry(1, 1).translate(.5, 0, 0), basic('#ffffff', { transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false })); warn.visible = false; warn.position.z = .2; scene.add(warn);

// ---- ボスの行動 ----
const faceP = () => { B.face = P1.x >= B.x ? 1 : -1; };
function tell(lead) { const h = B.rig.J.nk.getWorldPosition(_v); star.position.set(h.x + B.face * .3, h.y + .35, 1); star.life = .32; Snd.fx('tell'); if (B.i === 1) setLamp(2); if (!G.taught && Math.abs(P1.x - B.x) < 4.2) G.teachT = Math.max(.02, lead - .1); }
const L = t => t * LV[G.lv].lead;
const pose = (n, k = 12) => { B.pose = n; B.k = k; };
const ease = (tx, k) => dt => { B.x = damp(B.x, clamp(tx, -EDGE, EDGE), k, dt); };
const AT = {
  *punch() { faceP(); pose('pw', 11); yield L(.42); tell(.26); yield .26; pose('ps', 34); Snd.fx('swing'); B.tick = ease(B.x + B.face * 1.5, 14); addHit(front(3.1), .12, 16); slash(B.x + B.face * 1.6, 1.7, 1.5, 0, B.face, STAGES[0].b); yield .14; B.tick = null; if (B.rage) { pose('p2w', 16); yield L(.2); tell(.22); yield .22; faceP(); pose('p2', 34); Snd.fx('swing'); B.tick = ease(B.x + B.face * 1.7, 14); addHit(front(3.2), .12, 16); slash(B.x + B.face * 1.7, 1.7, 1.5, .4, B.face, STAGES[0].a); yield .14; B.tick = null; } yield .5; },
  *slam() { const n = B.rage ? 2 : 1; for (let i = 0; i < n; i++) { faceP(); pose('crouch', 14); yield L(.34); const x0 = B.x, x1 = clamp(P1.x, -EDGE, EDGE); let t = 0; const D = .72; pose('smw', 12); Snd.fx('jump'); mark(x1, 4, D); B.tick = dt => { t += dt; const k = Math.min(1, t / D); B.x = lerp(x0, x1, Math.min(1, k * 1.25)); B.y = Math.sin(k ** .8 * Math.PI) * 4.2 * (k < 1 ? 1 : 0); }; yield D - .28; tell(.28); yield .28; B.tick = null; B.y = 0; pose('sm', 40); boom(B.x, 1); addHit(() => [B.x, 1, 1.9, 1.1], .1, 20); for (const d of [-1, 1]) shot('wave', B.x + d * 1.6, .45, d * 8.5, 0, { hw: .4, hh: .5, dmg: 12, c: STAGES[0].b, l: 1.5 }); yield .5; } yield .4; },
  *waves() { faceP(); pose('roar', 10); yield L(.45); const n = B.rage ? 4 : 3; for (let i = 0; i < n; i++) { tell(.3); yield .2; faceP(); Snd.fx('wave'); B.jolt = .15; shot('ring', B.x + B.face * 1.2, 1.15, B.face * (B.rage ? 9.5 : 8), 0, { hw: .3, hh: .65, dmg: 13, c: i % 2 ? STAGES[0].a : STAGES[0].b }); yield L(.42); } yield .55; },
  *dash() { faceP(); pose('spw', 12); yield L(.4); tell(.28); yield .28; const x1 = clamp(B.x + B.face * 9, -EDGE, EDGE); pose('a3', 40); Snd.fx('swing'); let gt = 0; B.tick = dt => { B.x = damp(B.x, x1, 13, dt); }; addHit(() => [B.x + B.face * .6, 1.1, 1.5, 1.1], .2, 17); slash(B.x + B.face * 2, 1.5, 2.4, 0, B.face, '#ffe02e', { tx: 1.1, t: .32 }); yield .3; B.tick = null; setLamp(0); if (B.rage && !B.again) { B.again = 1; yield L(.12); yield* AT.dash(); B.again = 0; } yield .4; },
  *triple() { const w = [L(.34), L(.2), L(.62)], ps = ['a1', 'a2', 'a3'], pw = ['a1w', 'a2w', 'a3w']; for (let i = 0; i < 3; i++) { faceP(); pose(pw[i], 14); setLamp(i === 2 ? 1 : 0); yield w[i]; tell(.24); yield .24; pose(ps[i], 38); Snd.fx('swing'); B.tick = ease(B.x + B.face * (i === 2 ? 2.6 : 1.5), 15); addHit(front(i === 2 ? 4 : 3.4), .1, i === 2 ? 18 : 12); slash(B.x + B.face * 1, 1.6, i === 2 ? 3.1 : 2.5, [0, .2, 0][i], B.face, i === 2 ? '#ff5a1f' : '#ffe02e', { up: i === 1, tx: i === 2 ? 1.05 : 0 }); yield .16; B.tick = null; } setLamp(0); yield .7; },
  *dive() { faceP(); pose('crouch', 16); yield L(.26); Snd.fx('jump'); const x0 = B.x; let t = 0; pose('dive', 9); B.tick = dt => { t += dt; B.y = lerp(0, 5.2, 1 - (1 - Math.min(1, t / .4)) ** 2); B.x = damp(B.x, clamp(P1.x, -EDGE, EDGE), 5, dt); B.face = P1.x >= B.x ? 1 : -1; }; yield .62; B.tick = null; mark(B.x, 3, .3); tell(.3); yield .3; Snd.fx('swing'); B.tick = dt => { B.y = Math.max(0, B.y - 46 * dt); }; yield .1; B.tick = null; B.y = 0; pose('sm', 34); addHit(() => [B.x, 1, 1.5, 1.1], .1, 18); boom(B.x, .7); if (B.rage) for (const d of [-1, 1]) shot('wave', B.x + d, .45, d * 10, 0, { hw: .35, hh: .5, dmg: 11, c: '#ffe02e', l: 1.3 }); yield .75; },
  *beam() { faceP(); pose('point', 10); const f = B.face, y = .95, x = () => B.x + f * 1.2; warn.visible = true; warn.material.color.set(STAGES[2].b); let t = 0; B.tick = dt => { t += dt; warn.position.set(x(), y, .2); warn.scale.set(24 * f, .1 + .12 * Math.abs(Math.sin(t * 24)), 1); }; yield L(.6); tell(.3); yield .3; warn.visible = false; beam.visible = true; Snd.fx('beam'); G.shake = .4; let b = 0; B.tick = dt => { b += dt; beam.position.set(x(), y, .3); beam.scale.set(24 * f, 1.5 * Math.sin(Math.min(1, b / .3) * 2.6 + .5), 1); }; addHit(() => [x() + f * 12, y, 12, .65], .16, 20); yield .3; beam.visible = false; B.tick = null; if (B.rage && !B.again) { B.again = 1; yield* AT.blink(); yield* AT.beam(); B.again = 0; } yield .4; },
  *signs() { pose('raise', 9); yield L(.3); const w = [['禁止', '#ff3fa8', '#fff'], ['夜', '#fff04a', '#0a0d14'], ['王', '#1fe0ff', '#0a0d14'], ['満室', '#ff3fa8', '#fff'], ['独占', '#fff04a', '#0a0d14']], n = B.rage ? 5 : 4; for (let i = 0; i < n; i++) { const x = clamp(P1.x + P1.vx * .18, -EDGE, EDGE), g = sign(...[w[i][0], false, w[i][1], w[i][2], 1.5]); mark(x, 2.8, .72); shot('sign', x, 9, 0, -4, { mesh: g, hw: .95, hh: .75, dmg: 15, hold: .3, gv: 74, land: s => { boom(s.x, .6); addHit(() => [s.x, .7, 1.25, .8], .06, 14); } }); if (i === 0) tell(.6); yield L(.44); } yield .7; },
  *combo() { faceP(); yield* AT.blink(1); const ps = ['a1', 'a2', 'a1', 'a3'], pw = ['a1w', 'a2w', 'a1w', 'a3w'], w = [.3, .16, .16, .5]; for (let i = 0; i < 4; i++) { faceP(); pose(pw[i], 16); yield L(w[i]); tell(.22); yield .22; pose(ps[i], 38); Snd.fx('swing'); B.tick = ease(B.x + B.face * 1.5, 15); addHit(front(3.5), .1, i === 3 ? 18 : 11); slash(B.x + B.face * .9, 1.7, i === 3 ? 3 : 2.5, 0, B.face, i % 2 ? '#ff3fa8' : '#1fe0ff', { up: i === 1, tx: i === 3 ? 1.05 : 0 }); yield .14; B.tick = null; } yield .75; },
  *blink(near) { burst(B.x, B.y + 1.6, 16, [STAGES[2].a, STAGES[2].b], 6); Snd.fx('dodge'); B.rig.root.visible = false; yield .22; const side = near ? -P1.face : (P1.x > 0 ? -1 : 1); B.x = clamp(P1.x + side * (near ? 2.4 : 6), -EDGE, EDGE); faceP(); B.rig.yaw = B.face > 0 ? -.42 : Math.PI + .42; B.rig.root.visible = true; ring(B.x, 1.6, 2, STAGES[2].b); capes.forEach(c => { placeBoss(); c.reset(capeAt(c)); }); yield .12; },
  *orbs() { pose('raise', 9); yield L(.4); const n = B.rage ? 7 : 5; for (let i = 0; i < n; i++) { const a = Math.PI * (i + .5) / n; shot('orb', B.x + Math.cos(a) * 1.8, 2.6 + Math.sin(a) * 1.5, 0, 0, { hold: .5 + i * .34, home: 8.5, l: 5.5, dmg: 11, hw: .16, hh: .16, c: i % 2 ? STAGES[2].b : STAGES[2].c, onGo: s => { const dx = P1.x - s.x, dy = P1.y + .9 - s.y, q = Math.hypot(dx, dy) || 1; s.vx = dx / q * 8.5; s.vy = dy / q * 8.5; Snd.fx('wave'); } }); } tell(.5); yield .5 + n * .34; yield .6; }
};
const SETS = [d => d < 3.6 ? ['punch', 'punch', 'slam'] : ['slam', 'waves'], d => d < 4 ? ['triple', 'triple', 'dive', 'dash'] : ['dash', 'dive'], d => d < 4 ? ['combo', 'signs', 'beam'] : ['beam', 'signs', 'orbs', 'combo']];
function boom(x, k) { Snd.fx('heavy'); G.shake = Math.max(G.shake, .45 * k); ring(x, 0, 3.4 * k + .6, '#ffffff', .4, true); burst(x, .15, 16 * k | 0, [STAGES[G.stage].a, STAGES[G.stage].b], 7); }
function* brain() {
  yield .7; let first = true;
  for (; ;) {
    faceP(); if (!B.rage && B.hp < B.max * .5) { B.rage = true; pose('roar', 12); call('本気モード', B.s === BOSS[0] ? '音量、最大' : B.i === 1 ? '信号無視' : '夜は渡さん', STAGES[G.stage].a); Snd.fx('boom'); G.shake = .7; ring(B.x, 1.6, 6, STAGES[G.stage].a, .5); yield .95; }
    let a = first && B.i === 0 ? 'punch' : pick(SETS[B.i](Math.abs(P1.x - B.x))); if (a === B.last && Math.random() < .7) a = pick(SETS[B.i](Math.abs(P1.x - B.x)));
    if (a === 'punch' || a === 'triple') { let w = 0; B.walk = 1; while (Math.abs(P1.x - B.x) > 2.5 && w < 1.3) { faceP(); w += .05; yield .05; } B.walk = 0; }
    B.last = a; first = false; yield* AT[a](); pose(B.i === 2 ? 'float' : 'bidle', 8); if (B.i === 1) setLamp(0);
    let r = rnd(.5, .85) * LV[G.lv].rest * (B.rage ? .75 : 1); while (r > 0) { faceP(); r -= .08; yield .08; }
  }
}

// ---- 主人公の動き ----
function press(k) { if (G.mode === 'title' || G.paused) return; if (G.mode === 'ko') { if (G.cut > .4) G.skip = true; return; } inp.buf = k; inp.bt = .2; }
const take = (...k) => { if (inp.buf && k.includes(inp.buf)) { const b = inp.buf; inp.buf = null; return b; } };
const ATK = [{ d: .3, w: 'a1w', p: 'a1', r: 1.75, dmg: 5 }, { d: .28, w: 'a2w', p: 'a2', r: 1.75, dmg: 5 }, { d: .46, w: 'a3w', p: 'a3', r: 2.25, dmg: 10 }];
function startAtk() {
  const p = P1; p.st = 'atk'; p.t = 0; p.done = false; const air = p.y > .1; p.aAir = air; p.n = p.nT > 0 ? (p.n + 1) % 3 : 0; if (B && Math.abs(B.x - p.x) < 4) p.face = Math.sign(B.x - p.x) || p.face;
  if (B && !air) { const g = Math.abs(B.x - p.x) - B.s.w - .9; p.vx = p.face * (g > 0 && g < 3 ? Math.min(13, g * 9 + 2) : 1.5); } if (air) { p.vy = Math.max(p.vy, 2.6); p.vx *= .4; }
}
function dodge() { const p = P1, d = Math.sign(Math.abs(inp.x) > .25 ? inp.x : 0); p.st = 'dodge'; p.t = 0; p.sx = p.x; p.sy = p.y; p.dd = d || -p.face; p.backs = !d; if (d) p.face = d; p.vy = p.y > .1 ? 1.5 : 0; if (p.y > .1) p.dashAir = 0; p.nT = 0; Snd.fx('dodge'); ghost(); G.gt = 0; }
function stepHero(dt) {
  const p = P1; p.t += dt; p.inv -= dt; p.cd -= dt; p.nT -= dt; inp.bt -= dt; if (inp.bt <= 0) inp.buf = null; let ps = 'idle', k = 16; const ground = p.y <= 0;
  if (ground) { p.dashAir = 1; p.air = 0; }
  const can = G.mode === 'fight' || G.mode === 'ko', ax = can ? inp.x : 0;
  if (G.slow > 0 && G.mode === 'fight' && take('attack')) rush();
  if (p.st === 'free' || p.st === 'atk' || p.st === 'dodge') {
    if (G.mode === 'fight' && p.gauge >= 100 && take('special')) special();
    else if (p.st !== 'dodge' && p.cd <= 0 && (ground || p.dashAir) && can && take('dodge')) dodge();
  }
  if (p.st === 'free' || (p.st === 'atk' && p.t > .2)) {
    if (can && take('jump')) { if (ground || p.air < 1) { if (!ground) p.air++; p.vy = 11.8; p.y = Math.max(p.y, .02); p.st = 'free'; Snd.fx('jump'); if (!ground) ring(p.x, p.y, .9, '#e6ff2a', .25, false); } }
    else if (can && G.slow <= 0 && take('attack')) startAtk();
  }
  if (p.st === 'free') { p.vx = damp(p.vx, ax * 6.6, ground ? 16 : 8, dt); if (Math.abs(ax) > .2) p.face = Math.sign(ax); if (!ground) ps = p.vy > 0 ? 'jump' : 'fall'; else if (Math.abs(p.vx) > .8) { p.ph += Math.abs(p.vx) * dt * 2.15; ps = runPose(p.ph, Math.min(1, Math.abs(p.vx) / 6)); k = 24; } }
  else if (p.st === 'dodge') { p.vx = p.dd * 15.5 * Math.max(0, 1 - p.t / .42) ** .6; p.vy = Math.max(p.vy, 0); ps = p.backs ? 'back' : 'dodge'; k = 34; G.gt -= dt; if (G.gt <= 0) { ghost(); G.gt = .06; } if (p.t > .36) { p.st = 'free'; p.cd = .1; } }
  else if (p.st === 'atk') {
    const a = ATK[p.n]; p.vx = damp(p.vx, 0, 7, dt); if (p.aAir) p.vy = Math.max(p.vy, -1.5); ps = p.t < .06 ? a.w : p.aAir && p.n !== 1 ? 'air' : a.p; k = p.t < .06 ? 48 : 42;
    if (p.t >= .06 && !p.done) { p.done = true; Snd.fx('swing'); slash(p.x + p.face * .35, p.y + 1, a.r * 1.05, p.n === 2 ? 0 : .1, p.face, ['#e6ff2a', '#ff2f7d', '#1fe0ff'][p.n], { up: p.n === 1, tx: p.n === 2 ? 1.15 : .25, t: p.n === 2 ? .34 : .24 }); if (B && !B.dead && Math.abs(B.x - p.x) < a.r + B.s.w && (B.x - p.x) * p.face > -.7 && p.y < B.y + B.s.h && p.y + 2 > B.y) hitBoss(a.dmg, null, p.n === 2); }
    if (p.t > a.d || (p.t > .17 + (p.n === 2 ? .12 : 0) && Math.abs(ax) > .5 && inp.buf !== 'attack')) { p.st = 'free'; p.nT = .32; } else if (p.t > a.d - .09 && inp.buf === 'attack') { p.nT = 1; take('attack'); startAtk(); }
  }
  else if (p.st === 'hurt') { ps = 'hurt'; k = 30; p.vx = damp(p.vx, 0, 5, dt); if (p.t > .42) p.st = 'free'; }
  else if (p.st === 'dead') { ps = 'dead'; k = 7; p.vx = damp(p.vx, 0, 4, dt); }
  else if (p.st === 'rush') { ps = p.rp; k = 50; p.vx = 0; p.vy = 0; if (p.t > .3) { p.st = 'free'; } }
  else if (p.st === 'special') { stepSpecial(dt); return; }
  if (p.st !== 'rush') { p.vy -= GR * (p.vy < 0 ? 1.15 : 1) * dt * (p.st === 'dodge' ? .1 : 1); p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = 0; } }
  p.x = clamp(p.x + p.vx * dt, -EDGE, EDGE);
  if (B && !B.dead && p.st === 'free' && p.y < 1.6 && B.y < 1) { const m = B.s.w + .3, d = p.x - B.x; if (Math.abs(d) < m) p.x = clamp(p.x + (Math.sign(d) || -B.face) * Math.min(7 * dt, m - Math.abs(d)), -EDGE, EDGE); }
  if (G.mode === 'title' || G.mode === 'clear') ps = G.mode === 'clear' ? 'win' : ps;
  if (G.mode === 'ko' && ground && p.st === 'free' && Math.abs(p.vx) < 1) ps = 'win';
  hero.to(typeof ps === 'string' ? POSE[ps] : ps, k, dt); placeHero();
}
function placeHero(snap) { const p = P1, y = p.face > 0 ? -.5 : Math.PI + .5; hero.yaw = snap ? y : lerp(hero.yaw, y, .35); hero.root.rotation.y = hero.yaw; hero.root.position.set(p.x, p.y, 0); hero.root.visible = !(p.inv > 0 && p.st !== 'hurt' && G.mode === 'fight' && G.slow <= 0 && Math.sin(G.t * 45) > .35); hero.root.updateMatrixWorld(true); }
// スロー中の瞬間移動ラッシュ
function rush() {
  const p = P1; if (!B || B.dead) return; ghost(); p.rushN++; const n = p.rushN, side = n % 2 ? 1 : -1, high = [0, 1.5, .4, 2][n % 4]; p.face = -side; p.x = clamp(B.x + side * (B.s.w + 1.15), -EDGE - 1, EDGE + 1); p.y = Math.max(0, B.y + high - .2); p.vx = p.vy = 0; p.st = 'rush'; p.t = 0;
  p.rp = high > .5 ? ['air', 'a2'][n >> 1 & 1] : ['a1', 'a3'][n >> 1 & 1]; hero.apply(Object.assign({}, POSE[high > .5 ? 'a1w' : 'a3w'])); placeHero(true); ghost(); Snd.fx('swing');
  slash(B.x + side * .4, p.y + 1.1, 2.3, rnd(-.7, .7), p.face, pick(['#e6ff2a', '#ffffff', STAGES[G.stage].b]), { up: n % 2, tx: rnd(-.6, .9), t: .3 }); hitBoss(6.5); G.kick = Math.max(G.kick, .35);
}
function rushEnd() { const p = P1; if (p.rushN >= 3 && B && !B.dead) { hero.apply(Object.assign({}, POSE.a3w)); p.st = 'atk'; p.t = .06; p.n = 2; p.done = true; p.aAir = p.y > .1; slash(B.x, p.y + 1.2, 3.6, 0, p.face, '#e6ff2a', { tx: .9, t: .42 }); hitBoss(16, null, true); const c = ['', 'ナイス', 'イケてる', 'ヤバい', 'バケモン'][Math.min(4, p.rushN / 3 | 0)]; call(c, p.rushN + 1 + '連撃', STAGES[G.stage].b); } endSlow(); }
// 必殺
function special() { const p = P1; if (G.slow) { G.slow = 0; document.body.classList.remove('slow'); G.closing = 0; } p.st = 'special'; p.t = 0; p.sn = 0; p.gauge = 0; G.hits.length = 0; p.side = Math.sign(p.x - B.x) || -1; pop.visible = true; pop.material.uniforms.c.value.set(p.x, p.y + 1); pop.material.uniforms.r.value = 0; pop.material.uniforms.full.value = 1; G.spec = true; Snd.fx('just'); Snd.fx('spray'); Snd.setSlow(1); call('塗りつぶせ', '', '#e6ff2a'); }
function stepSpecial(dt) {
  const p = P1; p.y = damp(p.y, 0, 14, dt); p.vy = p.vx = 0; p.face = -p.side;
  if (p.t < .55) { hero.to(POSE.spw, 14, dt); if (Math.random() < .5) burst(p.x + p.face * .4, p.y + .9, 1, ['#e6ff2a', '#ff2f7d', '#1fe0ff'], 3); }
  else if (p.t < 1.45) { const q = ((p.t - .55) / .09 | 0); if (q >= p.sn) { p.sn++; ghost(); p.side *= -1; p.face = -p.side; p.x = clamp(B.x + p.side * 2.4, -EDGE - 1, EDGE + 1); p.y = rnd(0, 1.6); hero.apply(Object.assign({}, POSE[pick(['a1', 'a2', 'a3', 'air'])])); slash(B.x, B.y + rnd(.8, 2.2), rnd(2.2, 3.4), rnd(-1.2, 1.2), p.face, pick(['#e6ff2a', '#ff2f7d', '#1fe0ff', '#ffffff']), { up: p.sn % 2, tx: rnd(-.8, .8), t: .34 }); burst(B.x, B.y + 1.5, 8, ['#e6ff2a', '#ff2f7d', '#1fe0ff'], 9); Snd.fx('hit'); B.flash = .8; B.jolt = .1; G.shake = .22; } }
  else if (p.t < 1.75) { hero.to(POSE.a3, 30, dt); p.y = 0; }
  else { p.st = 'free'; p.inv = .7; G.spec = false; G.closing = 1; Snd.setSlow(0); slash(B.x, 1.4, 4.4, 0, p.face, '#e6ff2a', { tx: .7, t: .5 }); hitBoss(60, null, true); burst(B.x, 1.6, 60, ['#e6ff2a', '#ff2f7d', '#1fe0ff'], 14); G.shake = .8; }
  placeHero();
}

// ---- とどめ: 下がる→静止→一閃→決めポーズの背後で爆発 ----
const line = new T.Mesh(new T.PlaneGeometry(40, 1), shader(`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 v;uniform float k,dir;uniform vec3 A;void main(){float x=dir>0.?v.x:1.-v.x;if(x>k*14.)discard;float y=abs(v.y-.5)*2.;float w=(1.-smoothstep(.1,1.,k)*.72)*(.55+.45*sin(x*3.1416))-vn(vec2(x*26.,floor(v.y*9.)))*.12;if(y>w)discard;vec3 c=y>w-.16?vec3(.04,.05,.08):(y>w-.42?A:vec3(1.));gl_FragColor=vec4(c,1.);}`, { uniforms: { k: { value: 0 }, dir: { value: 1 }, A: U.A } }));
line.position.z = 1.1; line.visible = false; scene.add(line);
// 0:通常 2:一閃の平面世界 3:決めポーズの背景
function setFin(n) { G.fin = n; pad3.visible = false; ground.visible = decal.visible = stageGroup.visible = !n; P1.sh.visible = !n; if (n) { pop.visible = true; pop.material.uniforms.full.value = n; pop.material.uniforms.r.value = 60; } pop.position.set(0, n ? 0 : 28, n ? -4 : -1.7); if (B) { bossSh.visible = !n && !B.dead; if (!n) B.z = 0; capes.forEach(c => c.m.material.color.set(n ? '#0a0d14' : '#ffffff')); } heroMat.uniforms.fc.value.set('#ffffff'); }
const IAI = { hy: -.4, sp: -.62, sy: -1, thL: 1.25, knL: -1.55, thR: -.85, knR: -.65, shL: .5, elL: 1.5, shR: -1.5, elR: .9, nk: .25 },
  SKID = { hy: -.44, rot: .12, sp: -.55, sy: -.8, nk: .4, thL: 1.5, knL: -.55, thR: -.35, knR: -1.55, ft: .1, shL: 1.5, elL: .5, oL: .7, shR: -2.1, elR: .15, oR: .55 },
  LOW = { hy: -.49, sx: .12, sp: -.95, nk: .75, thR: 1.45, knR: -2.25, wR: .55, thL: .2, knL: -.12, wL: 1.16, shR: -1.5, elR: .5, oR: 1.35, shL: 1.26, elL: .05, oL: -.58 };
// 着地の瞬間に足元へ広がるペイント
const pad3 = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basic('#fff', { map: splatTex, transparent: true, alphaTest: .3, depthWrite: false })); pad3.visible = false; scene.add(pad3);
const KIME = 2.6; // ここで全部止まり、一枚絵になる
function stepFinish(rd) {
  const p = P1, c = G.cut, f = G.kf, s = STAGES[G.stage], go = n => G.k < n && (G.k = n, true); if (G.skip && c < 4.1) { G.cut = 4.11; blowUp(); endFinish(); return; }
  p.inv = 0; p.face = f; const x1 = B.x - f * 3.4;
  if (c < 1.15) {
    const k = clamp((c - .22) / .42, 0, 1), e = 1 - (1 - k) ** 2; if (go(0)) { Snd.setSlow(1); document.body.classList.add('cine'); $('calls').replaceChildren(); } if (c > .22 && go(1)) { Snd.fx('jump'); ghost(); }
    p.x = lerp(G.kx, x1, e); p.y = lerp(G.ky, 0, k) + Math.sin(k * Math.PI) * 1.1; hero.to(k < .85 ? POSE.back : IAI, k < .85 ? 18 : 24, rd); hero.cur.rot = k > 0 && k < 1 ? k * 6.283 * f * f : 0; hero.apply(hero.cur);
    if (c > .78 && go(2)) { star.position.set(p.x - f * .35, .95, 1); star.life = .32; Snd.fx('tell'); }
  } else if (c < 1.72) {
    if (go(3)) { setFin(2); G.snap = true; for (let i = 0; i < 4; i++) { p.x = lerp(x1, B.x + f * 2.3, i / 4); hero.apply({ ...POSE.a3 }); placeHero(true); ghost(); } p.x = B.x + f * 2.5; p.y = 0; line.visible = true; line.position.set(B.x, 1.55, 1.1); line.rotation.z = -.21 * f; line.scale.set(1, 1.5, 1); line.material.uniforms.dir.value = f; Snd.fx('iai'); G.shake = .5; pop.material.uniforms.c.value.set(B.x, 1.55); }
    line.material.uniforms.k.value = (c - 1.15) / .57; hero.to(POSE.a3, 40, rd); heroMat.uniforms.fc.value.set('#ffffff'); heroMat.uniforms.flash.value = 1;
  } else if (c < 4.1) {
    const port = innerWidth < innerHeight, u = c - 1.72, x0 = port ? .1 : -.15;
    if (go(4)) { setFin(3); line.visible = false; G.snap = true; B.x = port ? -.75 : -2; B.z = -1.9; B.face = 1; B.pose = 'roar'; B.rig.apply({ ...POSE.roar }); B.rig.yaw = -.42; hero.apply({ ...POSE.a3 }); p.x = x0 - 3.6; heroMat.uniforms.flash.value = 0; pop.material.uniforms.c.value.set(port ? -.3 : -.6, 1.5); Snd.fx('dodge'); Snd.fx('spray'); G.shake = .4; G.gt = 0; }
    if (c < 2.14) { // 画面外から滑り込む
      const e = 1 - (1 - clamp(u / .3, 0, 1)) ** 3; p.x = lerp(x0 - 3.6, x0, e) + u * .35; p.y = 0; hero.to(SKID, 26, rd); G.lx = p.x; G.gt -= rd; if (G.gt <= 0 && u < .3) { placeHero(); ghost(); G.gt = .045; } if (Math.random() < .8) burst(p.x + .35, .08, 1, [s.b, s.c, '#ffffff'], 3.5, -1.6);
    } else { // 爆風の中で一回転斬り→片手をついて低く着地し、剣を水平に構える
      if (go(5)) { blowUp(); Snd.setSlow(0); placeHero(); ghost(); ghost(); }
      const v = Math.min(c, KIME) - 2.14, e = 1 - Math.exp(-v * 8), w = Math.max(0, c - KIME); p.x = lerp(G.lx, port ? -.08 : -.25, e); p.y = Math.sin(clamp(v / .3, 0, 1) * Math.PI) * .6; G.hz = e * .3; G.spin = (1 - (1 - clamp(v / .36, 0, 1)) ** 2) * 6.283;
      if (c < KIME) { hero.to(LOW, v < .14 ? 9 : 24, rd); if (v > .06 && go(5.2)) { Snd.fx('swing'); slash(p.x, p.y + .75, 1.9, 0, 1, s.b, { tx: 1.2, t: .3, z: .2 }); }
        if (v > .3 && go(5.3)) { Snd.fx('heavy'); G.shake = .9; const a = innerWidth < innerHeight ? 1 : 1.2; burst(p.x + .4, .1, 26, [s.c, '#ffffff', s.b], 7); for (let i = 1; i <= 26; i++) { const q = bp[(bi - i + PN) % PN]; q.z = .3; q.vz *= .3; q.vy *= .75; } pad3.position.set(p.x + .15, .02, .5); pad3.scale.setScalar(.1); pad3.material.color.set(s.c); pad3.visible = true; G.padS = 3.1 * a; } } else if (go(5.5)) { hero.apply({ ...LOW }); hero.root.position.y = 0; ghosts.forEach(g => { g.life = 0; g.root.visible = false; }); call('塗りかえた！', s.place + '、奪還', '#ffffff', 'fin'); document.body.classList.add('kime'); Snd.fx('kime'); G.shake = .5; }
    }
  } else { endFinish(); return; }
  placeHero(); hero.root.visible = true; if (c >= 1.72) { hero.yaw = c < 2.14 ? -.75 : lerp(-.75, -1.3, clamp((c - 2.14) * 4, 0, 1)) - (c < KIME ? G.spin : 0); hero.root.rotation.y = hero.yaw; hero.root.position.z = c < 2.14 ? 0 : G.hz; hero.root.updateMatrixWorld(true); if (c > 2.36) { if (pad3.visible) { const k = clamp((c - 2.44) / .14, 0, 1); pad3.scale.setScalar(G.padS * (1 - (1 - k) ** 3) + .01); } hero.aim(1, .03, -.25, c < KIME ? clamp((c - 2.36) / .16, 0, 1) : 1); } }
}
function blowUp() { if (!B.rig.root.visible) return; const s = STAGES[G.stage]; B.rig.root.visible = false; capes.forEach(c => c.m.visible = false); burst(B.x, 1.8, 215, [s.a, s.b, s.c, '#ffffff'], 15); ring(B.x, 1.8, 4.2, '#ffffff', .9); rings[ri].position.z = -1.3; ring(B.x, 1.8, 2.7, s.b, .8); rings[ri].position.z = -1.2; if (G.fin) for (let i = 1; i <= 215; i++) { const q = bp[(bi - i + PN) % PN]; q.z -= 1.4; q.vz = -Math.abs(q.vz) * .12; q.s *= rnd(.7, 1.5); } G.shake = 1; Snd.fx('boom'); Snd.fx('spray'); }
function endFinish() { G.k = 6; document.body.classList.remove('cine', 'kime'); $('calls').replaceChildren(); setFin(0); rings.forEach(r => { r.visible = false; }); line.visible = false; star.life = 0; star.visible = false; pop.visible = false; G.snap = true; Snd.setSlow(0); P1.st = 'free'; P1.x = clamp(P1.x, -EDGE, EDGE); P1.y = P1.vy = P1.vx = 0; P1.face = 1; G.shake = .5; heroMat.uniforms.flash.value = 0; const s = STAGES[G.stage]; burst(P1.x, 3.2, 40, [s.a, s.b, s.c], 11); for (let i = 0; i < 26; i++) addDecal(rnd(-5, 5), rnd(-3.5, 5), rnd(.7, 2.2), pick([s.a, s.b, s.c])); placeHero(true); }

// ---- 表示 ----
function call(t, s, c, k) { const d = document.createElement('div'); d.className = 'call ol' + (k ? ' ' + k : ''); d.textContent = t; if (s) { const m = document.createElement('small'); m.textContent = s; d.append(m); } if (c) d.style.setProperty('--col', c); $('calls').replaceChildren(d); d.addEventListener('animationend', () => d.remove()); }
const ui = { b: 1, p: 1 };
function hud(dt) {
  if (!B) return; const b = B.hp / B.max, p = P1.hp / 100; $('bh').style.transform = `scaleX(${b})`; $('ph').style.transform = `scaleX(${p})`; ui.b = b > ui.b ? b : damp(ui.b, b, 3, dt); ui.p = p > ui.p ? p : damp(ui.p, p, 3, dt); $('bl').style.transform = `scaleX(${ui.b})`; $('pl').style.transform = `scaleX(${ui.p})`; $('gg').style.transform = `scaleX(${P1.gauge / 100})`;
  $('bS').classList.toggle('rdy', P1.gauge >= 100 && G.mode === 'fight'); if (G.comboT > 0) G.comboT -= dt; else G.combo = 0; const c = $('cmb'); c.style.opacity = G.combo > 2 ? 1 : 0; if (G.combo > 2 && ui.c !== G.combo) { ui.c = G.combo; c.innerHTML = ''; c.append(String(G.combo)); const s = document.createElement('small'); s.textContent = 'ヒット'; c.append(s); }
}

// ---- カメラ ----
const cs = { x: 0, y: 3, hh: 4, yaw: 0, fx: 0 };
function camera(dt) {
  const asp = innerWidth / innerHeight, tn = (cam.fov = G.fin === 3 ? 66 : 36, cam.updateProjectionMatrix(), Math.tan(cam.fov * Math.PI / 360)), port = asp < 1; let bx = B ? B.x : 3, mid = (P1.x + bx) / 2, sp = Math.abs(P1.x - bx) / 2 + 2.3, hw = clamp(sp, port ? 3.7 : 4.6, 7.2), min = port ? 0 : 3.3, look = mid, yaw = 0, off = port ? .3 : .52;
  const fx = G.mode;
  if (fx === 'title') { hw = port ? 2.6 : 4.4; look = P1.x + (port ? 0 : 2.9); yaw = Math.sin(G.t * .3) * .16; min = 2.4; off = port ? .22 : .5; }
  if (fx === 'intro') { const k = clamp(G.cut / 1.9, 0, 1); hw = port ? 2.5 : 4; min = 2.7; look = B.x; yaw = lerp(.35, -.12, k); }
  if (G.slow > 0 || G.spec) { hw *= .8; min *= .8; yaw = (G.spec ? -.3 : .24) * P1.face; look = lerp(look, bx, .4); }
  if (fx === 'ko') { const k = clamp(G.cut / 1.4, 0, 1); if (G.cut < 1.15) { look = (P1.x + B.x) / 2; hw = Math.abs(P1.x - B.x) / 2 + 1.7; min = 2.5; off = port ? .28 : .5; yaw = -.34 * G.kf; } else if (G.cut < 1.72) { look = B.x; hw = port ? 3.6 : 6; min = 3; } else if (G.cut < 4.1) { hw = 1; min = (port ? 2.8 : 1.8) - Math.max(0, G.cut - KIME) * .035; look = port ? .02 : .95; off = port ? .38 : .5; yaw = .1; } else { hw = port ? 5.6 : 7; look = 0; min = 4.4; } }
  if (fx === 'lose') { hw = port ? 2.4 : 4; min = 2.3; look = P1.x; }
  let hh = Math.max(hw / asp, min); if (fx === 'fight') look = clamp(look, -EDGE + hw * .55, EDGE - hw * .55);
  const q = fx === 'fight' && !G.slow && !G.spec ? 4 : 6; cs.x = damp(cs.x, look, q, dt); cs.hh = damp(cs.hh, hh, q, dt); cs.yaw = CALM ? 0 : damp(cs.yaw, yaw, 5, dt); cs.off = damp(cs.off ?? off, off, 5, dt); G.kick = damp(G.kick, 0, 6, dt); G.shake = damp(G.shake, 0, 8, dt);
  if (G.snap) { G.snap = false; cs.x = look; cs.hh = hh; cs.yaw = CALM ? 0 : yaw; cs.off = off; }
  const h = cs.hh * (1 - G.kick * .12), d = h / tn, ty = cs.off * h + Math.max(0, P1.y - 2.4) * .3, sh = CALM ? 0 : G.shake * .35; cam.position.set(cs.x + Math.sin(cs.yaw) * d + rnd(-sh, sh), ty + d * .035 + rnd(-sh, sh), Math.cos(cs.yaw) * d); cam.lookAt(cs.x, ty, 0); if (!CALM && G.fin === 3) cam.rotateZ(lerp(.2, -.09, 1 - Math.exp(-Math.max(0, G.cut - 2.14) * 9)) ); if (!CALM && G.slow > 0) cam.rotateZ(-.035 * P1.face);
}

// ---- 進行 ----
function show(id, v) { $(id).hidden = !v; }
function resetHero(x, heal) { const p = P1; Object.assign(p, { x, y: 0, vx: 0, vy: 0, face: 1, st: 'free', t: 0, inv: 0, n: 0, nT: 0, cd: 0 }); if (heal) p.hp = Math.min(100, p.hp + heal); placeHero(true); scarf.forEach(s => s.reset(hero.J.sp.localToWorld(_v.set(-.12, .5, 0)))); }
function wipe(fn) { const w = $('wipe'); w.className = ''; void w.offsetWidth; w.className = 'in'; Snd.fx('spray'); setTimeout(() => { fn(); w.className = 'out'; }, 380); }
function title() { document.body.classList.remove('cine', 'kime'); setFin(0); line.visible = false; G.mode = 'title'; G.stage = 0; clearShots(); buildStage(0); U.reveal.value = 1; bossRigs.forEach(r => r && (r.root.visible = false)); capes.forEach(c => { scene.remove(c.m); }); capes = []; B = null; bossSh.visible = false; resetHero(0); P1.hp = 100; P1.gauge = 0; pop.visible = false; G.slow = 0; G.spec = false; Snd.setSlow(0); show('title', true); show('hud', false); show('pad', false); show('top', false); show('panel', false); const b = store.get('best' + G.lv, null); $('best').textContent = b ? `${LV[G.lv].n}の自己ベスト　${b.rank}　${fmt(b.time)}` : ''; Snd.song = 0; Snd.playing = true; }
function begin(i, fresh) {
  if (fresh) { G.run = { t: 0, just: 0, dmg: 0, maxc: 0, retry: 0 }; P1.hp = 100; P1.gauge = 0; }
  setFin(0); P1.sh.visible = true; line.visible = false; G.stage = i; clearShots(); G.hits.length = 0; buildStage(i); spawnBoss(i); bossSh.visible = true; resetHero(-4.2); ui.b = ui.p = 1; ui.c = 0; G.combo = 0; G.slow = 0; G.spec = false; G.closing = 0; pop.visible = false; G.freeze = false; G.teachT = 0; document.body.classList.remove('slow'); inp.buf = null; G.mode = 'intro'; G.cut = 0; G.said = 0; B.gen = brain(); Snd.setSlow(0); Snd.song = i; Snd.step = 0; Snd.playing = true;
  $('bn').innerHTML = ''; $('bn').append(STAGES[i].name); const s = document.createElement('small'); s.textContent = `${i + 1}/3`; $('bn').append(s); show('title', false); show('panel', false); show('hud', true); show('pad', true); show('top', true); $('teach').hidden = true; $('calls').replaceChildren(); cs.x = B.x; cs.hh = 3;
}
const fmt = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function panel(t, p, acts, stats, rank) { $('pt').textContent = t; $('pp').textContent = p; $('stats').replaceChildren(...(stats || []).flatMap(([a, b]) => { const x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; return [x, y]; })); $('rank').hidden = !rank; $('rank').textContent = rank || ''; $('acts').replaceChildren(...acts.map(([n, f], i) => { const b = document.createElement('button'); b.className = i ? 'sub' : 'go'; b.textContent = n; b.onclick = () => { Snd.init(); Snd.fx('ui'); f(); }; return b; })); show('panel', true); show('pad', false); }
function result() {
  const r = G.run, sc = 100 + r.just * 3 - r.dmg * .35 - Math.max(0, r.t - 150) * .2 - r.retry * 25, rank = sc >= 110 ? 'S' : sc >= 80 ? 'A' : sc >= 50 ? 'B' : 'C'; G.mode = 'clear'; Snd.fx('boom'); const o = store.get('best' + G.lv, null), nb = !o || 'CBAS'.indexOf(rank) > 'CBAS'.indexOf(o.rank) || (rank === o.rank && r.t < o.time); if (nb) store.set('best' + G.lv, { rank, time: r.t });
  panel('夜明け', nb ? '自己ベスト更新！街はもう、あなたの色。' : '街はもう、あなたの色。', [['もう一回', () => wipe(() => begin(0, true))], ['タイトルへ', () => wipe(title)]], [['タイム', fmt(r.t)], ['ジャスト回避', r.just + '回'], ['最大コンボ', r.maxc + ''], ['やり直し', r.retry + '回']], rank);
}
function pause(v) { if (!['fight', 'intro', 'ko'].includes(G.mode) || G.paused === v) return; G.paused = v; inp.x = inp.kx = 0; if (v) { if (Snd.ac) Snd.ac.suspend(); panel('一時停止', STAGES[G.stage].hint, [['つづける', () => pause(false)], ['タイトルへ', () => wipe(() => { G.paused = false; title(); })]]); } else { Snd.init(); show('panel', false); show('pad', true); } }

// ---- 毎フレーム ----
function step(rd) {
  G.t += rd; let dt = rd; if (G.stop > 0) { G.stop -= rd; dt = rd * .04; }
  let ws = 1, hs = 1; if (G.freeze) { ws = 0; hs = .02; } else if (G.spec) { ws = .02; } else if (G.slow > 0) { ws = .07; } if (G.mode === 'ko' && G.cut < 4.1) ws = .3; if (G.mode === 'lose') { ws = .25; hs = .55; }
  const still = G.fin === 3 && G.cut > KIME; if (!still) U.t.value = G.t; const wd = dt * ws;
  if (G.mode === 'fight') { G.run.t += rd; if (G.slow > 0) { G.slow -= dt; if (G.slow <= 0) { G.slow = .001; rushEnd(); G.slow = 0; } } }
  if (G.freeze) { inp.bt = 1; if (inp.buf === 'dodge') { inp.buf = null; dodge(); just(); } else inp.buf = null; }
  if (G.mode === 'ko' && G.k < 6) stepFinish(rd); else stepHero(dt * hs);
  if (B) stepBoss(wd, dt);
  if (G.mode === 'fight') { for (const h of G.hits) { h.t -= wd; if (tryHit(h.fn(), h.dmg, Math.sign(P1.x - B.x) || 1)) h.t = 0; if (!G.hits.length) break; } G.hits = G.hits.filter(h => h.t > 0); }
  stepShots(wd);
  if (G.mode === 'intro') { G.cut += rd; if (!G.said && G.cut > .45) { G.said = 1; call(STAGES[G.stage].name, STAGES[G.stage].sub, STAGES[G.stage].a); B.pose = B.i === 2 ? 'raise' : 'roar'; Snd.fx('heavy'); G.shake = .4; } if (G.cut > 1.5) B.pose = B.i === 2 ? 'float' : 'bidle'; if (G.cut > 1.9) { G.mode = 'fight'; inp.buf = null; } }
  if (G.mode === 'ko') { G.cut += rd; if (G.cut > 6 && !G.going) { G.going = true; const n = G.stage + 1; wipe(() => { G.going = false; if (n < 3) { P1.hp = Math.min(100, P1.hp + 45); begin(n); } else result(); }); } }
  if (G.mode === 'lose') { G.cut += rd; if (G.cut > 1.9 && $('panel').hidden) { Snd.setSlow(1); panel('塗り残し', STAGES[G.stage].hint, [['もう一回', () => wipe(() => { G.run.retry++; P1.hp = 100; P1.gauge = 0; begin(G.stage); })], ['タイトルへ', () => wipe(title)]]); } }
  U.reveal.value = damp(U.reveal.value, B ? (B.dead && G.cut > 4.1 ? 1 : (1 - B.hp / B.max) * .6) : 1, 3, rd);
  const pu = pop.material.uniforms; if (G.fin) pu.r.value = 60; else if (G.slow > 0 || G.spec) pu.r.value = damp(pu.r.value, 46, 3.4, rd); else if (pop.visible) { pu.r.value = damp(pu.r.value, -4, 9, rd); if (pu.r.value < .4) pop.visible = false; } U.slow.value = damp(U.slow.value, (G.slow > 0 || G.spec) && !G.fin ? 1 : 0, 9, rd);
  blobG = G.fin === 3 ? 5 : 20; stepBlobs(still ? 0 : dt * (G.slow > 0 || G.spec ? .3 : 1)); stepFx(still ? 0 : rd * (G.stop > 0 ? .4 : 1)); stepStage(rd, G.t);
  scarf.forEach((s, i) => s.step(hero.J.sp.localToWorld(_v.set(-.14, .52, i ? -.07 : .07)), P1.face * (G.fin === 3 ? 5 : 1), G.t + i, still ? 0 : dt * hs)); capes.forEach(c => c.step(capeAt(c), B.face, G.t + c.dz * 4, wd));
  for (const g of ghosts) if (g.life > 0) { g.life -= rd * (G.slow > 0 ? .6 : 1); if (g.life <= 0) g.root.visible = false; else g.root.position.z -= rd * .6; }
  if (star.life > 0) { star.life -= rd * (G.freeze ? 0 : 1); star.visible = star.life > 0; const k = star.life / .32; star.scale.setScalar((G.freeze ? 1.2 : 2.5) * Math.sin(clamp(k, .05, 1) * Math.PI) + .4); star.material.rotation = 0; star.rotation.z = k * 1.2; }
  heroMat.uniforms.flash.value = damp(heroMat.uniforms.flash.value, 0, 12, rd);
  P1.sh.position.x = P1.x; P1.sh.scale.setScalar(1.9 - Math.min(1, P1.y * .2)); if (B) { bossSh.position.x = B.x; bossSh.scale.setScalar(3.6 - Math.min(1.8, B.y * .35)); }
  mural.visible = G.mode !== 'title'; camera(rd); hud(rd); Snd.tick();
}
function stepBoss(wd, dt) {
  if (G.mode === 'fight' && wd > 0) {
    if (G.teachT > 0) { G.teachT -= wd; if (G.teachT <= 0 && !G.taught && P1.st !== 'dodge' && P1.st !== 'hurt' && Math.abs(P1.x - B.x) < 4.4) { G.freeze = true; $('calls').replaceChildren(); $('teach').hidden = false; inp.buf = null; } }
    if (!G.freeze) { B.wait -= wd; let n = 0; while (B.wait <= 0 && n++ < 20 && !B.dead) { const r = B.gen.next(); if (r.done) { B.gen = brain(); break; } B.wait += r.value; } if (B.tick) B.tick(wd); }
  }
  let p = POSE[B.pose], k = B.k; if (B.walk && G.mode === 'fight') { B.x += B.face * wd * 4.4; B.ph += wd * 7; p = Object.assign(runPose(B.ph, .7), { oL: .25, oR: .25 }); k = 14; } if (B.i === 2 && G.mode !== 'ko' && !B.tick) B.y = damp(B.y, .45 + Math.sin(G.t * 2.4) * .14, 5, wd);
  if (B.dead) { p = POSE.down; k = 6; B.y = damp(B.y, 0, 6, wd); B.jolt = G.cut < .3 ? 1 : 0; B.flash = 0; }
  if (p === POSE.bidle) p = Object.assign({}, p, { hy: p.hy + Math.sin(G.t * 5) * .035, sp: p.sp + Math.sin(G.t * 5) * .05 });
  B.x = clamp(B.x, -EDGE, EDGE); B.rig.to(p, k, G.mode === 'intro' ? dt : wd); B.jolt -= dt; B.flash = damp(B.flash, 0, 14, dt); B.rig.mat.uniforms.flash.value = G.fin || B.flash > .3 ? 1 : 0; B.rig.mat.uniforms.fc.value.set(G.fin ? INK : '#ffffff'); if (B.rig.root.visible) placeBoss();
}
let last = 0, slowF = 0, auto = true;
function frame(now) { if (!auto) return; requestAnimationFrame(frame); const rd = Math.min(.034, (now - last) / 1000 || .016); const real = now - last; last = now; if (G.paused || document.hidden) return; step(rd); ren.render(scene, cam); if (real > 24 && real < 200) { if (++slowF > 50 && pr > 1) { pr = Math.max(1, pr - .35); ren.setPixelRatio(pr); size(); slowF = 0; } } else slowF = Math.max(0, slowF - .5); }
function size() { ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); for (const r of [hero, ...bossRigs]) if (r) r.mat.uniforms.ph.value = 5 * pr; }
addEventListener('resize', size);

// ---- 入力 ----
const keyMap = { Space: 'jump', KeyW: 'jump', ArrowUp: 'jump', KeyJ: 'attack', KeyZ: 'attack', KeyK: 'dodge', KeyX: 'dodge', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyL: 'special', KeyC: 'special' }, held = {};
const kx = () => { inp.x = (held.ArrowRight || held.KeyD ? 1 : 0) - (held.ArrowLeft || held.KeyA ? 1 : 0); };
addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { pause(!G.paused); return; } if (!$('title').hidden || !$('panel').hidden) return; if (keyMap[e.code] || /^Arrow|Key[AD]$/.test(e.code)) e.preventDefault(); if (e.repeat) return; held[e.code] = 1; kx(); if (keyMap[e.code]) press(keyMap[e.code]); });
addEventListener('keyup', e => { if (held[e.code]) { held[e.code] = 0; kx(); } }); addEventListener('blur', () => { for (const k in held) held[k] = 0; inp.x = 0; });
const pad = $('pad'), stk = $('stick'), nub = stk.firstElementChild; let sid = null, ox = 0, oy = 0, fl = 0;
const home = () => { sid = null; inp.x = 0; fl = 0; nub.style.transform = ''; stk.style.left = stk.style.top = stk.style.bottom = ''; };
pad.addEventListener('pointerdown', e => { const b = e.target.closest('.btn'); e.preventDefault(); if (b) { b.classList.add('on'); press(b.dataset.k); return; } if (e.pointerType === 'mouse') { press(e.button === 2 ? 'dodge' : 'attack'); return; } if (sid === null && e.clientX < innerWidth * .5) { sid = e.pointerId; ox = e.clientX; oy = e.clientY; stk.style.left = ox + 'px'; stk.style.top = oy + 'px'; stk.style.bottom = 'auto'; try { pad.setPointerCapture(sid); } catch { } } });
pad.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > 58) { ox += dx * (1 - 58 / l); if (Math.abs(dy) < Math.abs(dx)) oy += dy * (1 - 58 / l); dx *= 58 / l; dy *= 58 / l; } inp.x = Math.abs(dx) < 9 ? 0 : clamp(dx / 34, -1, 1); nub.style.transform = `translate(${dx}px,${dy}px)`; if (dy < -36 && Math.abs(dy) > Math.abs(dx) * .8 && !fl) { fl = 1; press('jump'); } if (dy > -16) fl = 0; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerId === sid) home(); document.querySelectorAll('.btn.on').forEach(b => b.classList.remove('on')); });
addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (['fight', 'intro', 'ko'].includes(G.mode)) pause(true); else if (Snd.ac) Snd.ac.suspend(); } else if (!G.paused && Snd.ac) Snd.ac.resume(); });
const lvUI = () => document.querySelectorAll('#lv button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.l === G.lv));
$('lv').onclick = e => { const b = e.target.closest('button'); if (!b) return; G.lv = +b.dataset.l; store.set('lv', G.lv); lvUI(); Snd.init(); Snd.fx('ui'); const q = store.get('best' + G.lv, null); $('best').textContent = q ? `${LV[G.lv].n}の自己ベスト　${q.rank}　${fmt(q.time)}` : ''; };
$('start').onclick = () => { Snd.init(); Snd.fx('ui'); wipe(() => begin(0, true)); };
$('pause').onclick = () => pause(!G.paused); $('mute').onclick = () => { Snd.mute(Snd.on); $('mw').style.display = Snd.on ? '' : 'none'; };

// ---- 起動 ----
(async () => {
  const all = '爆音全進夜明電波堂麺喫茶ヨルゲーム24時酒場禁止王満室独占ヌリ'; try { await Promise.race([document.fonts.load('40px "Dela Gothic One"', all), new Promise(r => setTimeout(r, 4000))]); } catch { }
  size(); lvUI(); title(); $('load').hidden = true; requestAnimationFrame(frame);
})();
if (location.hash === '#test') window.__y = { G, P1, inp, press, step, ren, scene, cam, begin, get B() { return B; }, set lvv(v) { G.lv = v; }, stop() { auto = false; }, draw() { ren.render(scene, cam); }, AT, hitBoss, spawnBoss, BOSS, hero };
