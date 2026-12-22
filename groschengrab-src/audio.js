/* =====================================================================
   GROSCHENGRAB · audio.js  –  alles synthetisch, keine Dateien
   ===================================================================== */
(function () {
'use strict';
const G = globalThis.G; let A = null, out, sfx, mus, on = true, music = true, last = {}, step = 0, nextT = 0, timer = 0, noiseB;
const S = G.audio = {
  unlock() {
    if (A) { if (A.state === 'suspended') A.resume().catch(() => { }); return; } const K = globalThis.AudioContext || globalThis.webkitAudioContext; if (!K) return;
    try { A = new K(); } catch (e) { return; } out = A.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(A.destination); sfx = A.createGain(); mus = A.createGain(); sfx.gain.value = on ? .5 : 0; mus.gain.value = music ? .16 : 0; sfx.connect(out); mus.connect(out);
    noiseB = A.createBuffer(1, A.sampleRate * .4, A.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; nextT = A.currentTime + .2; timer = setInterval(tick, 90);
  },
  set(a, b) { on = a; music = b; if (A) { sfx.gain.setTargetAtTime(on ? .5 : 0, A.currentTime, .03); mus.gain.setTargetAtTime(music ? .16 : 0, A.currentTime, .15); } },
  pause(p) { if (A) (p ? A.suspend() : A.resume()).catch(() => { }); },
  play(n, v = 1) { if (!A || !on || A.state !== 'running') return; const t = A.currentTime, gap = { coin: .07, tap: .04, up: .05, bump: .05 }[n] || .03; if (t - (last[n] || -1) < gap) return; last[n] = t; (FX[n] || FX.tap)(t, v); },
};
function tone(t, f, d, type = 'square', v = .2, f2, dst) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(dst || sfx); o.start(t); o.stop(t + d + .02); }
function noise(t, d, f, v, q = 1, type = 'bandpass', dst) { const s = A.createBufferSource(), g = A.createGain(), b = A.createBiquadFilter(); s.buffer = noiseB; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(dst || sfx); s.start(t); s.stop(t + d + .02); }
const FX = {
  tap: t => tone(t, 520, .05, 'triangle', .16, 380), open: t => { tone(t, 330, .07, 'triangle', .16, 520); }, close: t => tone(t, 460, .07, 'triangle', .13, 300),
  coin: (t, v) => { const f = 1180 + Math.random() * 160; tone(t, f, .06, 'square', .035 * v); tone(t + .05, f * 1.5, .16, 'square', .03 * v); },
  build: t => { noise(t + .3, .16, 220, .8, .8, 'lowpass'); tone(t + .3, 130, .14, 'sine', .5, 52); tone(t + .36, 660, .1, 'triangle', .1, 880); },
  pick: t => { tone(t, 420, .09, 'triangle', .2, 700); noise(t, .05, 1800, .1); }, turn: t => { tone(t, 600, .04, 'square', .05); noise(t, .03, 2600, .14); },
  up: (t, v) => { [0, 4, 7].forEach((n, i) => tone(t + i * .045, 520 * 2 ** ((n + v * 2) / 12), .11, 'square', .06)); },
  mile: t => { [0, 4, 7, 12, 16, 19].forEach((n, i) => { tone(t + i * .06, 440 * 2 ** (n / 12), .22, 'square', .07); tone(t + i * .06, 880 * 2 ** (n / 12), .18, 'triangle', .07); }); },
  level: t => { [[0, 0], [.12, 4], [.24, 7], [.36, 12], [.36, 16], [.36, 19]].forEach(([d, n]) => tone(t + d, 392 * 2 ** (n / 12), d > .3 ? .7 : .16, 'square', .075)); noise(t + .36, .4, 6000, .1, .6, 'highpass'); },
  no: t => { tone(t, 190, .1, 'square', .09, 150); tone(t + .09, 150, .13, 'square', .09, 110); }, fix: t => { for (const d of [0, .07]) { noise(t + d, .05, 3200, .3, 4); tone(t + d, 900, .04, 'square', .05); } },
  fixed: t => { tone(t, 620, .08, 'triangle', .2, 930); tone(t + .08, 930, .16, 'triangle', .2, 1240); }, broke: t => { tone(t, 420, .22, 'sawtooth', .07, 90); noise(t, .14, 900, .22, 2); },
  sell: t => { for (let i = 0; i < 5; i++) tone(t + i * .045, 1500 - i * 130, .08, 'square', .045); }, clean: t => noise(t, .13, 3800, .18, .7, 'highpass'),
  big: t => { for (let i = 0; i < 9; i++) tone(t + i * .05, 900 + (i * 5 % 7) * 140, .12, 'square', .055); }, goal: t => { [0, 5, 9, 12].forEach((n, i) => tone(t + i * .08, 523 * 2 ** (n / 12), .2, 'triangle', .16)); },
  bus: t => { tone(t, 233, .28, 'sawtooth', .07); tone(t, 294, .28, 'sawtooth', .07); tone(t + .34, 233, .4, 'sawtooth', .07); tone(t + .34, 294, .4, 'sawtooth', .07); }, dark: t => { tone(t, 220, .7, 'sawtooth', .1, 34); noise(t, .25, 300, .5, 1, 'lowpass'); }, plot: t => { for (let i = 0; i < 6; i++) noise(t + i * .09, .16, 180 + i * 60, .55, .8, 'lowpass'); FX.level(t + .5); },
  bump: (t, v) => { tone(t, 310 + Math.random() * 60, .09, 'square', .09 * v, 170); noise(t, .04, 2400, .16 * v, 2); }, flip: t => { noise(t, .035, 900, .3, 1.5); tone(t, 150, .05, 'triangle', .22, 90); }, ziel: t => { tone(t, 880, .07, 'square', .07); tone(t + .06, 1175, .14, 'square', .07); },
  drain: t => { [0, -3, -6, -10].forEach((n, i) => tone(t + i * .11, 392 * 2 ** (n / 12), .16, 'square', .07)); }, motor: t => { tone(t, 92, .12, 'sawtooth', .05, 98); noise(t, .1, 420, .06, 3); }, greif: t => { noise(t, .06, 2100, .28, 3); tone(t + .02, 240, .12, 'triangle', .2, 420); },
};
/* Hintergrundmusik: ruhiger Fahrstuhl-Bossa, wird fortlaufend erzeugt */
const CH = [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17], [4, 7, 11, 14], [9, 13, 16, 19], [2, 5, 9, 12], [7, 11, 13, 17]], R = [0, 9, 2, 7, 4, 9, 2, 7], ME = [7, 11, 14, 16, 14, 11, 12, 9, 7, 4, 7, 9, 11, 14, 12, 11], f = n => 130.81 * 2 ** (n / 12);
function tick() {
  if (!A || A.state !== 'running' || !music) { if (A) nextT = A.currentTime + .1; return; }
  while (nextT < A.currentTime + .25) { const b = step % 16, bar = (step / 16 | 0) % 8, c = CH[bar], t = nextT, sw = b % 2 ? .012 : 0;
    if (b === 0 || b === 6 || b === 8 || b === 14) tone(t, f(R[bar] - 12 + (b === 6 || b === 14 ? 7 : 0)), .32, 'triangle', .5, 0, mus);
    if ([2, 5, 10, 13].includes(b)) c.forEach((n, i) => tone(t + sw + i * .006, f(n + 12), .2, 'triangle', .1, 0, mus));
    if (b % 2 === 0) noise(t + sw, .035, 7500, b % 4 ? .09 : .05, .8, 'highpass', mus); if (b === 4 || b === 12) noise(t, .07, 1700, .12, 1.4, 'bandpass', mus);
    const seq = (step / 2 | 0); if (b % 2 === 0 && ((step / 64 | 0) % 3 !== 2) && [0, 3, 5, 6].includes(seq % 8)) { const n = ME[(seq * 5 + bar * 3) % 16] + (c.includes((ME[(seq * 5 + bar * 3) % 16]) % 12) ? 0 : 0), q = c.reduce((a, e) => Math.abs((e % 12) - (n % 12)) < Math.abs((a % 12) - (n % 12)) ? e : a, c[0]); tone(t + sw, f(q % 12 + 24), .42, 'sine', .22, 0, mus); tone(t + sw, f(q % 12 + 36), .12, 'sine', .06, 0, mus); }
    nextT += .135; step++; }
}
})();
