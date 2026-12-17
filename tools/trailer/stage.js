// Runs inside the game (loaded by tools/trailer/record.mjs). The game stands still and every picture is made by hand:
// two steps of the game's own simulation, then one drawing with a camera we choose. Based on the portfolio capture
// (johakunath/portfolio tools/capture/ruin-page.js); adds landmark flights, walks and loot.
(() => {
  const r = window.__r, G = window.__game, canvas = document.getElementById('game');
  G.hold(true);
  const render = r.render.bind(r); let allow = false;
  r.render = (...a) => { if (allow) render(...a); };
  r.frameTime = () => {}; // no automatic drop in quality
  const st = window.ST = { cam: null };
  const draw = dt => { allow = true; render(G.sim(), 1, dt); allow = false; };
  // one sim step; the camera pose is updated, drawing happens only in grab (one drawing per saved picture)
  const one = input => { G.step(input, 1); if (st.cam) window.__pose = st.cam(); };
  const pause = () => new Promise(res => setTimeout(res));
  const toward = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, l }; };
  // drawing and reading have to happen in one go, or the picture is black
  const grab = () => new Promise(done => { draw(1 / 30); canvas.toBlob(b => { const f = new FileReader(); f.onload = () => done(f.result.split(',')[1]); f.readAsDataURL(b); }, 'image/jpeg', 0.94); });
  const clear = () => { const s = G.sim(); s.enemies.length = 0; s.run.toSpawn = 0; s.run.bossesToSpawn = []; };
  const hideBars = () => { for (const o of [r, ...Object.values(r), ...Object.values(r.fx ?? {})]) if (o && Array.isArray(o.bars)) for (const b of o.bars) b.back.material.opacity = b.fill.material.opacity = 0; };
  st.ready = async () => {
    st.E = await import('/src/sim/enemies.ts'); st.D = await import('/src/sim/debug-gear.ts'); st.L = await import('/src/sim/loadout.ts'); st.T = await import('/src/sim/loot.ts');
    hideBars();
  };
  st.ease = (t, a, b) => { const c = Math.min(1, Math.max(0, (t - a) / (b - a))); return c * c * (3 - 2 * c); };
  st.lerp = (a, b, k) => a + (b - a) * k;
  // camera that looks down at (x, z): distance, pitch and turn in degrees
  st.above = (x, z, d, pitch, y = 1, turn = 0, fov = 36) => { const p = pitch * Math.PI / 180, a = turn * Math.PI / 180; return { pos: [x + Math.sin(a) * Math.cos(p) * d, y + Math.sin(p) * d, z + Math.cos(a) * Math.cos(p) * d], look: [x, y, z], fov }; };
  // n enemies on an arc round (x, z), from a0 to a1 degrees, not quite even
  st.ring = (kind, x, z, radius, a0, a1, n, hp) => Array.from({ length: n }, (_, i) => { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, q = radius * (1 + ((i * 37) % 5 - 2) * 0.04); return [kind, x + Math.cos(a) * q, z + Math.sin(a) * q, hp]; });
  // sky light, sun or moon and exposure as factors, fog as a factor
  st.light = (hemi, sun, exp, fog, look = {}) => { const k = r.sky, L = r.opts.look; r.applySky({ ...k, fogDensity: k.fogDensity * fog, hemi: { ...k.hemi, intensity: k.hemi.intensity * hemi }, sun: { ...k.sun, intensity: k.sun.intensity * sun }, look: { ...k.look, exposure: (k.look.exposure ?? L.exposure) * exp, ...look } }); };
  // o: gear (debug gear words), hero [x, z], foes [[kind, x, z, health factor, cooldowns]], boss (aim at the first one),
  // wait (steps before the first picture, everybody stays in place), hold (steps the others stay in place after that),
  // n (pictures), act(step, aim, player) → input, cam(seconds, player) → pose, drops (debug drops round the hero),
  // skip (pictures stepped but not saved at the start)
  st.shot = async (name, o) => {
    const s = G.sim(), p = s.player;
    Object.assign(s.abilities, { powerCd: 0, ultimateCd: 0 }); p.cast = null; p.state = 'move';
    st.L.setLoadout(s, { ...st.D.debugGear(o.gear ?? []) });
    p.hp = p.maxHp ?? p.hp;
    st.cam = null; clear(); G.teleport(...o.hero);
    for (let i = 0; i < 40; i++) one({});
    clear(); s.drops.length = 0;
    if (o.face) for (let i = 0; i < 4; i++) one({ aimX: o.face[0], aimZ: o.face[1] });
    const foes = (o.foes ?? []).map(([kind, x, z, hp = 1, cd = [9, 9, 9]]) => { const e = st.E.spawnEnemy(s, x, z, kind, hp, 0.01); if (e.wake) e.wake = 0; e.cd = [...cd]; return e; });
    if (o.boss && foes[0]) foes[0].cycle = 1;
    if (o.drops) st.T.spawnDebugDrops(s, o.drops);
    const put = (e, x, z) => Object.assign(e, { x, z, px: x, pz: z });
    const aim = () => { if (!foes.length) return null; const near = foes.filter(e => e.state !== 'dead').sort((a, b) => toward(p, a).l - toward(p, b).l)[0]; return toward(p, o.boss ? foes[0] : near ?? foes[0]); };
    // evade: a foe within reach winds up (or starts its special) → roll sideways out of its line, then hit back
    // after `delay` steps of its wind-up, so the telegraph is on screen before the roll
    let lastRoll = -999, side = 1; const since = new Map();
    const evade = i => {
      if (!o.evade) return null;
      for (const e of foes) { const w = e.state === 'windup' || e.state === 'special'; if (w && !since.has(e)) since.set(e, i); else if (!w) since.delete(e); }
      if (i - lastRoll < (o.evade.gap ?? 50) || p.state === 'dodge') return null;
      const f = (o.evade.boss ? foes.slice(0, 1) : foes).find(e => since.has(e) && i - since.get(e) >= (o.evade.delay ?? 0) && toward(p, e).l < (o.evade.reach ?? 9));
      if (!f) return null;
      const t = toward(p, f); lastRoll = i; side = -side; console.log('roll', name, i);
      return { dodge: true, moveX: -t.z * side - t.x * 0.35, moveZ: t.x * side - t.z * 0.35 };
    };
    const input = (i, d) => { const roll = evade(i); return roll ?? { ...(d ? { aimX: d.x, aimZ: d.z } : {}), ...(o.act ? o.act(i, d, p) : {}) }; };
    for (let i = 0; i < (o.wait ?? 0); i++) { const d = aim(); st.cam = () => o.cam(0, p); one(d ? { aimX: d.x, aimZ: d.z } : {}); foes.forEach((e, j) => { put(e, o.foes[j][1], o.foes[j][2]); e.cd = (o.foes[j][4] ?? [9, 9, 9]).map(c => c || 0.5); }); if (i % 12 === 11) await pause(); }
    if (o.wait) put(p, ...o.hero);
    foes.forEach((e, j) => { e.cd = [...(o.foes[j][4] ?? [9, 9, 9])]; });
    const skip = (o.skip ?? 0) * 2;
    for (let i = 0; i < o.n * 2 + skip; i++) {
      const d = aim(), k = i - skip; st.cam = () => o.cam(Math.max(0, k) / 60, p);
      one(input(k, d));
      if (k < (o.hold ?? 0)) foes.forEach((e, j) => { if (j && e.state !== 'dead') put(e, o.foes[j][1], o.foes[j][2]); });
      if (k >= 0 && k % 2 && (!o.only || o.only.includes((k - 1) / 2))) await window.saveFrame(name, (k - 1) / 2, await grab());
      if (i % 12 === 11) await pause();
    }
  };
})();
