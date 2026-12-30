/* KONBOT · sonido.js — música phonk y efectos, todo sintetizado. No usa archivos de audio. */
(function (G) {
'use strict';
let ac, mus, fx, ruido, timer, paso = 0, prox = 0, musica = true, efectos = true;
const N = n => 440 * Math.pow(2, (n - 69) / 12), BPM = 124, S16 = 60 / BPM / 4;
/* 32 pasos: campana (semitonos sobre Fa#), bajo, bombo. Edita estas líneas para cambiar la canción. */
const CAMP = [0, , , 0, , , 3, , 7, , , 6, , 3, , , 0, , , 0, , , -2, , 3, , , 1, , 0, , -5], BAJO = [0, , , , , , 0, , , , -4, , , , , , 0, , , , , , 0, , , , -5, , , , -2,], BOMBO = [1, , , , , , 1, , , , 1, , , , , , 1, , , , , , 1, , , , 1, , , 1, ,];
function inicia() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const A = G.AudioContext || G.webkitAudioContext; if (!A) return; ac = new A(); const com = ac.createDynamicsCompressor(); com.connect(ac.destination); mus = ac.createGain(); mus.gain.value = musica ? .20 : 0; mus.connect(com); fx = ac.createGain(); fx.gain.value = .35; fx.connect(com);
  ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; prox = ac.currentTime + .1; timer = setInterval(agenda, 60);
}
function env(t, v, d, sal) { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(sal); return g; }
function osc(tipo, f, t, d, v, sal, f2) { const o = ac.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .7); o.connect(env(t, v, d, sal)); o.start(t); o.stop(t + d + .02); }
function shh(t, d, v, hz, sal) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = hz; s.connect(f); f.connect(env(t, v, d, sal)); s.start(t, Math.random() * .5, d + .02); }
function agenda() {
  if (!musica || document.hidden) { prox = ac.currentTime + .1; return; } if (prox < ac.currentTime) prox = ac.currentTime + .05;
  while (prox < ac.currentTime + .25) {
    const i = paso % 32, t = prox, c = CAMP[i], vuelta = Math.floor(paso / 32) % 8; if (c !== undefined && vuelta > 0) { const f = N(66 + c + (vuelta > 5 ? 12 : 0)), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f * 2.2; b.Q.value = 1.1; b.connect(mus); osc('square', f, t, .22, .5, b); osc('square', f * 1.483, t, .16, .34, b); }
    if (BOMBO[i]) osc('sine', 150, t, .34, 1, mus, 38); if (BAJO[i] !== undefined) osc('triangle', N(30 + BAJO[i]), t, .42, .8, mus); if (i % 8 === 4) { shh(t, .16, .5, 1400, mus); osc('triangle', 210, t, .1, .4, mus, 120); } if (vuelta !== 4) shh(t, i % 4 === 2 ? .09 : .03, i % 2 ? .07 : .15, 7500, mus); paso++; prox += S16;
  }
}
const FX = {
  mueve: t => osc('sawtooth', 70, t, .22, .12, fx, 96), giro: t => osc('square', 190, t, .09, .07, fx, 250), recoge: t => { osc('triangle', 620, t, .12, .4, fx, 930); osc('triangle', 1240, t + .07, .16, .28, fx); }, choque: t => { osc('square', 90, t, .16, .3, fx, 45); shh(t, .08, .25, 600, fx); }, escaneo: t => osc('sine', 1300, t, .1, .1, fx, 1800),
  mal: t => { osc('sawtooth', 220, t, .22, .25, fx, 110); osc('sawtooth', 160, t + .14, .3, .25, fx, 70); }, bien: t => [0, 4, 7].forEach((n, i) => osc('triangle', N(76 + n), t + i * .07, .25, .3, fx)), gana: t => [0, 3, 7, 12, 15].forEach((n, i) => { osc('square', N(66 + n), t + i * .09, .3, .16, fx); osc('triangle', N(78 + n), t + i * .09, .4, .25, fx); }), construye: t => { osc('sine', 120, t, .5, .6, fx, 40); shh(t, .3, .2, 2000, fx); [0, 7, 12].forEach((n, i) => osc('triangle', N(66 + n), t + .1 + i * .1, .3, .25, fx)); }, clic: t => osc('square', 700, t, .03, .08, fx),
};
G.Sonido = { inicia, fx(n) { if (ac && efectos && FX[n]) FX[n](ac.currentTime + .005); }, set(m, e) { musica = m; efectos = e; if (mus) mus.gain.value = m ? .20 : 0; } };
})(window);
