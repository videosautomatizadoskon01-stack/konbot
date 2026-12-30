/* KONBOT · juego.js — une todo: editor, ejecución, misiones, CyberDex, menús y guardado. */
{
'use strict';
const $ = i => document.getElementById(i), A = PyApi, esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const app = $('app'), cod = $('cod'), TODAS = [...MISIONES, LIBRE], mis = id => TODAS.find(m => m.id === id) || MISIONES[0];

/* ══════════ Partida guardada ══════════ */
const CLAVE = 'konbot.partida.v1', vacia = () => ({ v: 1, hechas: {}, cod: {}, look: { cuerpo: '#ff7a2e', luz: '#d6ff3d', antena: 'simple', t: 0 }, libre: { inv: {}, tot: 0, obras: [], t: 0 }, mus: true, son: true, vel: 1, ult: null, hist: {} });
let S = vacia(), nube = null, nubeT = 0, nubeE = 'Guardado en este equipo.';
try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && g.v === 1) S = Object.assign(S, g); } catch (e) { }
const local = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { } };
function guarda() { local(); if (nube) { clearTimeout(nubeT); nubeT = setTimeout(sube, 3500); } }
function mezclaP(o) { // une la partida de otro equipo con la de este, sin perder avances
  if (!o || o.v !== 1) return; for (const k in o.hechas || {}) if (!S.hechas[k] || o.hechas[k].l < S.hechas[k].l) S.hechas[k] = { ...o.hechas[k] };
  for (const k in o.cod || {}) if (!S.cod[k] || o.cod[k].t > S.cod[k].t) S.cod[k] = { ...o.cod[k] }; if (o.look && o.look.t > S.look.t) S.look = { ...o.look }; if (o.libre && o.libre.t > S.libre.t) S.libre = JSON.parse(JSON.stringify(o.libre));
}
async function sube() { try { const s = await nube.get(); if (s.exists && !(s.metadata && s.metadata.fromCache)) mezclaP(s.data()); await nube.set({ v: 1, hechas: S.hechas, cod: S.cod, look: S.look, libre: S.libre }); nubeE = 'Guardado en tu cuenta: puedes seguir en otro equipo.'; local(); } catch (e) { nubeE = 'Guardado en este equipo. No se pudo sincronizar con tu cuenta.'; } }
(async () => { try { if (!window.claude || !claude.use) return; const [db, us] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !us) return; const id = await us.id(); if (!id) return; const d = db.doc('data/users/' + id + '/partida'), s = await d.get(); if (s.metadata && s.metadata.fromCache) return; const c0 = def && S.cod[def.id] && S.cod[def.id].c; if (s.exists) mezclaP(s.data()); nube = d; nubeE = 'Guardado en tu cuenta: puedes seguir en otro equipo.'; local(); if (motor) { motor.look = S.look; motor.robot(); } if (def) { const c = S.cod[def.id]; if (c && c.c !== c0 && est === 'listo' && document.activeElement !== cod) pon(c.c); if (def.libre && est === 'listo') nuevoMundo(); } pintaInicio(); pintaDex(); } catch (e) { } })();

/* ══════════ Estado ══════════ */
let motor = null, def = null, w = null, vm = null, it = null, est = 'listo', val, err, espera = 0, sinAcc = 0, vueltas = 0, pistas = 0, linea = 0, lineaMal = 0, ganada = false, consola = [], conSucia = false;
try { motor = new Motor($('cv')); motor.look = S.look; motor.robot(); } catch (e) { console.warn('3D:', e.message); $('sin3d').hidden = false; }
const hecha = id => !!S.hechas[id], abierta = m => m.libre ? hecha('estacion') : (i => i <= 0 || hecha(MISIONES[i - 1].id) || hecha(m.id))(MISIONES.indexOf(m));
const permitido = n => { const c = COMANDOS.find(c => c.n === n); return !c || c.desde === 'libre' ? !!(def && def.libre) || hecha('noche') || hecha('estacion') : abierta(mis(c.desde)) || !!(def && def.libre && hecha(c.desde)); };

function nuevoMundo() {
  w = new Mundo(def, { libre: S.libre }); if (def.prep) def.prep(w); w.ev = evento; if (motor) { motor.carga(w); motor.humor('normal'); } pintaHud(); pintaObj();
}
function evento(e) {
  if (motor) motor.evento(e); Sonido.fx({ move: 'mueve', giro: 'giro', recoge: 'recoge', choque: 'choque', escaneo: 'escaneo', radar: 'escaneo', corto: 'mal', apagon: 'mal', mal: 'mal', bien: 'bien', abre: 'bien', lee: 'escaneo', repara: 'construye', construye: 'construye', desarma: 'choque', base: 'bien', nada: 'giro' }[e.t]);
  if (e.t === 'recoge') flota('+1 ' + e.r, e.x, e.y); if (e.t === 'fabrica') flota('+1 componente', w.k.x, w.k.y); if (e.t === 'construye') flota(w.c[e.y][e.x].b, e.x, e.y);
}
function flota(t, x, y) { if (!motor || !motor.VP) return; const [a, b] = motor.proy([motor.X(x), .9, motor.Z(y)]), d = document.createElement('div'); d.className = 'flo'; d.textContent = t; d.style.left = a * 100 + '%'; d.style.top = b * 100 + '%'; $('flot').append(d); setTimeout(() => d.remove(), 1000); }

function entra(id) {
  para(); def = mis(id); S.ult = def.id; ganada = false; pistas = 0; lineaMal = linea = 0; consola = []; conSucia = true; pon((S.cod[def.id] || { c: def.ini }).c); cod.scrollTop = 0; est = 'listo'; if (motor) { motor.titulo = false; motor.cam.yo = motor.cam.po = 0; motor.cam.zo = 1; } nuevoMundo(); app.className = 'juego'; $('inicio').hidden = true; $('hud').hidden = $('panel').hidden = false; aviso(); pintaMision(); pintaDex(); pintaCtl(); ver(S.cod[def.id] ? 'vCod' : 'vMis'); guarda(); document.querySelectorAll('dialog[open]').forEach(d => d.close());
}
function inicio() { para(); def = null; w = new Mundo(mis('impulso')); if (motor) { motor.titulo = true; motor.carga(w); motor.humor('normal'); } app.className = ''; $('inicio').hidden = false; $('hud').hidden = $('panel').hidden = true; pintaInicio(); }
function pintaInicio() { const n = Object.keys(S.hechas).length; $('bJugar').textContent = S.ult || n ? 'Continuar' : 'Jugar'; $('bBase').disabled = !abierta(LIBRE); $('nota').textContent = abierta(LIBRE) ? `${n} de ${MISIONES.length} misiones cumplidas. Prototipo: sectores 1 a 3 y modo libre.` : 'Prototipo: sectores 1 a 3. Tu base se abre al completar el sector 1.'; }

/* ══════════ Ejecución ══════════ */
function corre() {
  if (est === 'corriendo') { est = 'pausa'; return pintaCtl(); } if (est === 'pausa') { est = 'corriendo'; sinAcc = performance.now(); aviso(); return pintaCtl(); }
  cod.blur(); aviso(); lineaMal = 0; consola = []; ganada = false; const src = cod.value; if (!src.trim()) return aviso('El editor está vacío', 'Escribe al menos una orden, por ejemplo kon.move().', '', true);
  const h = S.hist[def.id] = S.hist[def.id] || []; if (!h.length || h[0].c !== src) { h.unshift({ c: src, t: Date.now() }); h.length = Math.min(h.length, 10); } guarda();
  if (!def.libre) nuevoMundo(); else { if (w.e < 2) { w.haz('return_to_base', []); } if (motor) motor.humor('normal'); }
  vm = new Py({ globales: { kon: w.kon() }, salida: t => di(t) }); val = err = undefined; espera = 250; sinAcc = performance.now(); vueltas = 0; it = vm.ejecutar(src); est = 'corriendo'; linea = 0; di('▸ Programa en marcha\n', 'k'); pintaCtl(); ver('vCod');
}
function para() { if (it) { it = null; if (est === 'corriendo' || est === 'pausa') di('■ Programa detenido\n', 'k'); } est = 'listo'; linea = 0; guardaLibre(); pintaCtl(); marca(); }
function guardaLibre() { if (def && def.libre && w) { S.libre = { ...w.guardarLibre(), t: Date.now() }; guarda(); } }
function reinicia() { para(); lineaMal = 0; aviso(); if (def.libre) { w.haz('return_to_base', []); if (motor) motor.humor('normal'); pintaHud(); } else nuevoMundo(); ganada = false; pintaObj(); marca(); }
const cumple = fin => def.obj.filter(o => !(o.fin ? fin : o.ok(w)));

function avanza(ms) { // se llama en cada cuadro
  if (est !== 'corriendo') return; if (espera > 0) { espera -= ms * S.vel; if (espera > 0) return; }
  const t0 = performance.now();
  for (;;) {
    if (!def.libre && !ganada && !def.obj.some(o => o.fin) && !cumple(false).length) return gana();
    let r; try { if (err) { const e = err; err = null; r = it.throw(e); } else { const v = val; val = undefined; r = it.next(v); } } catch (e) { return falla(e); }
    if (r.done) return termina(); const y = r.value;
    if (y.t === 'acc') {
      linea = vm.line; if (!permitido(y.n)) { const c = COMANDOS.find(c => c.n === y.n); err = new A.PyErr(A.mkExc(A.EXC.RuntimeError, [`kon.${y.n}() todavía está bloqueado. Se desbloquea ${c.desde === 'libre' ? 'en el modo libre' : `en «${mis(c.desde).tit}»`}`])); continue; }
      try { const [res, dur, msg] = w.haz(y.n, y.a); val = res; if (msg) di('KON: ' + msg + '\n', 'k'); if (dur) { espera += dur; sinAcc = performance.now() + dur; vueltas = vm.steps; pintaHud(); pintaObj(); marca(); if (def.libre && w.acc % 20 === 0) guardaLibre(); return; } } catch (e) { if (!(e instanceof A.PyErr)) throw e; err = e; }
    } else if (y.t === 'espera') { espera += y.ms; sinAcc = performance.now() + y.ms; if (y.ms) return; }
    if (performance.now() - t0 > 7) { if (performance.now() - sinAcc > 5000) { est = 'pausa'; linea = vm.line; marca(); pintaCtl(); aviso('Bucle sin acciones', `Tu programa lleva ${(vm.steps - vueltas).toLocaleString('es-PE')} pasos sin darle una orden a KON, así que lo puse en pausa. Revisa la condición del bucle.`, `línea ${linea}`, true); } return; }
  }
}
function termina() {
  it = null; est = 'listo'; linea = 0; marca(); pintaCtl(); pintaHud(); pintaObj(true); di('■ El programa terminó\n', 'k'); if (def.libre) { guardaLibre(); return; } const f = cumple(true); if (!f.length) return gana(); aviso('El programa terminó, pero falta algo', 'Pendiente: ' + f.map(o => o.t.charAt(0).toLowerCase() + o.t.slice(1)).join('; ') + '.', '', true);
}
const NERR = { SyntaxError: 'Error de sintaxis', IndentationError: 'Error de sangría', NameError: 'Nombre desconocido', UnboundLocalError: 'Variable sin valor', TypeError: 'Tipos que no calzan', ValueError: 'Valor no válido', ZeroDivisionError: 'División entre cero', IndexError: 'Posición inexistente', KeyError: 'Clave inexistente', AttributeError: 'Comando inexistente', RuntimeError: 'KON se detuvo', RecursionError: 'Recursión sin fin', ImportError: 'Módulo bloqueado', ModuleNotFoundError: 'Módulo inexistente', PermissionError: 'Función bloqueada', AssertionError: 'La comprobación falló', OverflowError: 'Número demasiado grande' };
function falla(e) {
  it = null; est = 'listo'; linea = 0; if (!(e instanceof A.PyErr)) { console.error(e); lineaMal = 0; marca(); pintaCtl(); return aviso('El intérprete falló', 'Es un error de KONBOT, no tuyo. Detalle: ' + (e && e.message), ''); }
  const tipo = e.exc.cls.name; let m = ''; try { const g = new Py({}).str(e.exc); let r = g.next(); while (!r.done) r = g.next(); m = r.value; } catch (x) { m = String(e.exc.args && e.exc.args[0]); } lineaMal = e.line || 0; const exp = A.explica(tipo, m, e.exc), ex = exp || (/^[\w.]+\(/.test(m) ? m : m.charAt(0).toUpperCase() + m.slice(1)) + (/[.?!]$/.test(m) ? '' : '.');
  di(`Línea ${lineaMal}: ${tipo}: ${m}\n`, 'e'); if (motor) motor.humor('mal'); Sonido.fx('mal'); aviso(`${NERR[tipo] || tipo}${lineaMal ? ` en la línea ${lineaMal}` : ''}`, ex, exp ? `${tipo}: ${m}` : tipo); marca(); pintaCtl(); pintaHud(); guardaLibre(); if (lineaMal) cod.scrollTop = Math.max(0, (lineaMal - 4) * 26);
}
const cuentaL = s => s.split('\n').filter(l => l.trim() && !l.trim().startsWith('#')).length;
function gana() {
  ganada = true; it = null; est = 'listo'; linea = 0; marca(); pintaCtl(); pintaObj(true); pintaHud(); if (motor) motor.humor('feliz'); Sonido.fx('gana'); di('✔ Misión cumplida\n', 'g'); const l = cuentaL(cod.value), nueva = !hecha(def.id), antes = COMANDOS.filter(c => permitido(c.n)).map(c => c.n); if (nueva || l < S.hechas[def.id].l) S.hechas[def.id] = { l, t: Date.now() }; const nv = COMANDOS.filter(c => permitido(c.n) && !antes.includes(c.n)), i = MISIONES.indexOf(def), ult = i === MISIONES.length - 1;
  $('finC').innerHTML = `<p class="reg">${esc(def.reg)}</p><div class="dat"><span><b>${l}</b> líneas${l <= def.reto ? ' · reto superado' : ` · reto: ${def.reto} o menos`}</span><span><b>${w.emax - w.e}</b> de energía usada</span></div>${nv.length ? `<p style="margin-bottom:16px">Comandos nuevos: ${nv.map(c => `<code>kon.${c.n}()</code>`).join(' ')}</p>` : ''}${def.id === 'estacion' && nueva ? '<p style="margin-bottom:16px">Se abrió <b>Tu base</b>: un patio libre para construir y automatizar.</p>' : ''}${ult ? '<p style="margin-bottom:16px">Llegaste al final del prototipo. Ciudad Neon es el siguiente sector por construir.</p>' : ''}`;
  $('bSig').textContent = ult ? 'Ir a tu base' : 'Siguiente misión'; guarda(); pintaDex(); const d = def; setTimeout(() => { if (def === d && ganada && est === 'listo' && !document.querySelector('dialog[open]')) $('dFin').showModal(); }, 1300);
}

/* ══════════ Editor ══════════ */
const RE = /(#.*)|((?:\b[rfRF]{1,2})?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|\b(\d[\d_]*\.?\d*(?:e[+-]?\d+)?)\b|([A-Za-z_\u00c0-\u024f][\w\u00c0-\u024f]*)/g, BIS = new Set('print len range int float str bool list dict tuple set abs min max sum sorted reversed enumerate zip map filter any all round type isinstance kon'.split(' '));
function colorea(s) { let o = '', i = 0, m; RE.lastIndex = 0; while ((m = RE.exec(s))) { o += esc(s.slice(i, m.index)); i = RE.lastIndex; const c = m[1] ? 'co' : m[2] ? 'st' : m[3] ? 'nu' : A.KW.has(m[4]) ? 'kw' : BIS.has(m[4]) ? 'bi' : s[i] === '(' ? 'fn' : ''; o += c ? m[0].split('\n').map(l => `<span class="${c}">${esc(l)}</span>`).join('\n') : esc(m[0]); if (m[0] === '') RE.lastIndex++; } return o + esc(s.slice(i)); }
function pintaCod() { const ls = colorea(cod.value).split('\n'); $('hl').innerHTML = ls.map((l, i) => `<span class="ln" id="l${i + 1}">${l || ' '}</span>`).join(''); $('num').innerHTML = ls.map((_, i) => `<div id="n${i + 1}">${i + 1}</div>`).join(''); marca(); desliza(); }
function marca() { for (const [c, n] of [['act', linea], ['mal', lineaMal]]) { document.querySelectorAll('#ed .' + c).forEach(e => e.classList.remove(c)); if (n) for (const p of 'ln') { const e = $(p + n); if (e) e.classList.add(c); } } if (linea && est === 'corriendo' && document.activeElement !== cod) { const y = (linea - 1) * 26, h = cod.clientHeight; if (y < cod.scrollTop || y > cod.scrollTop + h - 60) cod.scrollTop = Math.max(0, y - h / 3); } }
function desliza() { $('hl').style.transform = `translate(${-cod.scrollLeft}px,${-cod.scrollTop}px)`; $('num').style.setProperty('--sy', -cod.scrollTop + 'px'); }
function pon(t) { cod.value = t; pintaCod(); }
function mete(t, atras = 0) { cod.focus(); if (atras) cod.setSelectionRange(cod.selectionStart - atras, cod.selectionEnd); let ok = false; try { ok = document.execCommand('insertText', false, t); } catch (e) { } if (!ok) { cod.setRangeText(t, cod.selectionStart, cod.selectionEnd, 'end'); cod.dispatchEvent(new Event('input')); } }
const antes = () => cod.value.slice(0, cod.selectionStart), lineaAct = () => antes().split('\n').pop();
let gT = 0; cod.addEventListener('input', () => { if (/[“”‘’]/.test(cod.value)) { const p = cod.selectionStart; cod.value = cod.value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'"); cod.setSelectionRange(p, p); } lineaMal = 0; pintaCod(); sugiere(); if (est === 'listo') aviso(); clearTimeout(gT); gT = setTimeout(() => { if (def) { S.cod[def.id] = { c: cod.value.slice(0, 40000), t: Date.now() }; guarda(); } }, 350); });
cod.addEventListener('scroll', desliza); document.addEventListener('selectionchange', () => { if (document.activeElement === cod) sugiere(); });
function enter() { const l = lineaAct(), s = /^\s*/.exec(l)[0]; let x = s + (/:\s*(#.*)?$/.test(l) ? '    ' : ''); if (/^\s*(return|break|continue|pass)\b/.test(l)) x = s.slice(4); mete('\n' + x); }
cod.addEventListener('beforeinput', e => { if (e.inputType === 'insertLineBreak' || (e.inputType === 'insertText' && e.data === '\n')) { e.preventDefault(); enter(); } });
function sangra(menos) { const a = cod.selectionStart, b = cod.selectionEnd, v = cod.value, i = v.lastIndexOf('\n', a - 1) + 1; if (a === b && !menos) return mete(' '.repeat(4 - lineaAct().length % 4)); const bl = v.slice(i, b), n = menos ? bl.replace(/^ {1,4}/gm, '') : bl.replace(/^/gm, '    '); if (n === bl) return; cod.setSelectionRange(i, b); mete(n); const d = n.length - bl.length; cod.setSelectionRange(a === b ? Math.max(i, a + d) : i, b + d); }
cod.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); corre(); } else if (e.key === 'Tab') { e.preventDefault(); const s = $('tec').querySelector('.sug'); if (s && !e.shiftKey && cod.selectionStart === cod.selectionEnd) s.click(); else sangra(e.shiftKey); } else if (e.key === 'Escape') cod.blur();
  else if (e.key === 'Backspace' && cod.selectionStart === cod.selectionEnd) { const l = lineaAct(); if (l && !l.trim() && l.length % 4 === 0) { e.preventDefault(); cod.setSelectionRange(cod.selectionStart - 4, cod.selectionStart); try { if (!document.execCommand('delete')) throw 0; } catch (x) { cod.setRangeText('', cod.selectionStart, cod.selectionEnd, 'end'); cod.dispatchEvent(new Event('input')); } } }
});
const TECLAS = [['⇥', () => sangra(false), 'Sangrar'], ['⇤', () => sangra(true), 'Quitar sangría'], ['kon.'], ['( )', () => par('()')], [':'], ['" "', () => par('""')], ['='], ['=='], ['_'], ['<'], ['>'], ['[ ]', () => par('[]')], ['+'], ['-'], ['*'], ['#']];
const par = p => { mete(p); const i = cod.selectionStart; cod.setSelectionRange(i - 1, i - 1); };
let ultS = null;
function sugiere() {
  const l = lineaAct(); let r = [], pre = ''; if (cod.selectionStart === cod.selectionEnd && !/#|^[^"]*"[^"]*$/.test(l)) {
    let m = /\bkon\.(\w*)$/.exec(l); if (m) { pre = m[1]; r = COMANDOS.filter(c => permitido(c.n) && c.n.startsWith(pre)).map(c => [c.n + '()', /\(.+\)/.test(c.sx)]); } else if ((m = /(?:^|[^\w.])([A-Za-z_]\w+)$/.exec(l))) { pre = m[1]; const v = cod.value, s = new Set(['kon', ...A.KW, ...BIS]); for (const x of v.match(/[A-Za-z_]\w{2,}/g) || []) s.add(x); r = [...s].filter(x => x.startsWith(pre) && x !== pre && x !== '__import__').sort((a, b) => a.length - b.length).map(x => [x + (BIS.has(x) && x !== 'kon' || new RegExp(`def ${x}\\b`).test(v) ? '()' : ''), true]); }
  }
  r = r.filter(x => x[0] !== pre).slice(0, 7); const k = pre + '|' + r.map(x => x[0]).join(); if (k === ultS) return; ultS = k; const t = $('tec'); t.textContent = '';
  for (const [x, dentro] of r) { const b = document.createElement('button'); b.className = 'sug'; b.textContent = x; b.onclick = () => { mete(x, pre.length); if (x.endsWith('()') && dentro) { const i = cod.selectionStart; cod.setSelectionRange(i - 1, i - 1); } }; t.append(b); }
  for (const [x, f, n] of TECLAS) { const b = document.createElement('button'); b.textContent = x; if (n) b.setAttribute('aria-label', n); b.onclick = f || (() => mete(x)); t.append(b); } t.scrollLeft = 0;
}
$('tec').addEventListener('pointerdown', e => e.preventDefault()); // conserva el teclado abierto
cod.addEventListener('focus', () => app.classList.add('teclea')); cod.addEventListener('blur', () => app.classList.remove('teclea'));

/* ══════════ Interfaz ══════════ */
const IC = { run: '<svg class="ic" viewBox="0 0 20 20"><path d="M5 2.500 17 10 5 17.500z"/></svg>', pau: '<svg class="ic" viewBox="0 0 20 20"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>' };
function pintaCtl() { $('bRun').innerHTML = est === 'corriendo' ? IC.pau + 'Pausar' : est === 'pausa' ? IC.run + 'Reanudar' : IC.run + 'Ejecutar'; $('bStop').disabled = est === 'listo'; $('bVel').textContent = 'x' + S.vel; app.classList.toggle('corre', est === 'corriendo'); }
function pintaHud() { if (!w || !def) return; const t = `${def.tit}|${def.con}`; if ($('hTit').dataset.t !== t) { $('hTit').dataset.t = t; $('hTit').innerHTML = `${esc(def.tit)}<span>${esc(def.con)}</span>`; } $('eN').textContent = w.e; $('ener').querySelector('b').style.width = w.e / w.emax * 100 + '%'; $('ener').classList.toggle('baja', w.e / w.emax < .25); const r = [['metal', '#ffc36b'], ['componente', '#d6ff3d'], ['cristal', '#8fe8ff']].filter(([k]) => def.libre || w.inv[k]); $('inv').hidden = !r.length; $('inv').innerHTML = r.map(([k, c]) => `<span style="--c:${c}" title="${k}">${w.inv[k]}</span>`).join('') + (def.libre ? `<em style="font-style:normal;color:var(--gris)">máx. ${w.cap}</em>` : ''); }
function pintaObj(fin) { if (!def) return; const h = def.obj.map(o => `<li class="${(o.fin ? fin && !cumple(true).length : o.ok(w)) ? 'si' : ''}">${esc(o.t)}</li>`).join(''); if ($('mObj').dataset.h !== h) { $('mObj').innerHTML = h; $('mObj').dataset.h = h; } }
const texto = s => s.split(/\n?```\n?/).map((p, i) => i % 2 ? `<pre class="ej">${colorea(p)}</pre>` : p.split(/\n\n+/).filter(x => x.trim()).map(x => `<p>${esc(x).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`).join('')).join('');
function pintaMision() { $('mTit').textContent = def.tit; $('mCon').textContent = def.con; $('mTxt').innerHTML = texto(def.intro); pintaPistas(); pintaObj(); }
function pintaPistas() { $('pis').innerHTML = def.pistas.slice(0, pistas).map(p => `<p>${esc(p)}</p>`).join('') + (pistas < def.pistas.length ? `<button class="b" id="bPis">Dame una pista (${pistas} de ${def.pistas.length})</button>` : ''); const b = $('bPis'); if (b) b.onclick = () => { pistas++; pintaPistas(); $('pis').lastElementChild.scrollIntoView({ block: 'nearest' }); }; }
function ver(v) { document.querySelectorAll('.vista').forEach(e => e.hidden = e.id !== v); document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); if (v === 'vCod') { desliza(); sugiere(); } if (v === 'vCon') conSucia = true; }
function aviso(t, d, m, info) { const a = $('aviso'); a.hidden = !t; if (!t) return; a.className = info ? 'info' : ''; a.innerHTML = `<b>${esc(t)}</b><button class="b i" aria-label="Cerrar aviso">×</button><span>${esc(d)}</span>${m ? `<code>${esc(m)}</code>` : ''}`; a.querySelector('button').onclick = () => aviso(); }
let parcial = false; function di(t, c = '') { const u = consola[consola.length - 1]; if (parcial && u && u[1] === c && u[0].length < 4000) u[0] += t; else consola.push([t, c]); parcial = !t.endsWith('\n'); if (consola.length > 400) consola.splice(0, consola.length - 400); conSucia = true; }
function pintaCon() { if (!conSucia || $('vCon').hidden) return; conSucia = false; const v = $('vCon'), ab = v.scrollTop + v.clientHeight > v.scrollHeight - 40; v.innerHTML = consola.length ? consola.map(([t, c]) => `<span class="${c}">${esc(t)}</span>`).join('') : '<span class="k">Aquí aparece lo que escribas con print() y lo que reporte KON.</span>'; if (ab) v.scrollTop = v.scrollHeight; }

/* CyberDex */
const PY = [
  ['codigo', 'variables', 'nombre = valor', 'Una variable guarda un valor para usarlo después. El nombre va a la izquierda del =.', 'energia = 20\nenergia = energia - 5\nprint(energia)', 'Usa nombres que digan qué guardan.'],
  ['codigo', 'print', 'print(valor)', 'Escribe en la consola. Sirve para ver qué está pasando dentro de tu programa.', 'print("KON en línea")\nprint(2 + 3)', 'Cuando algo no salga, imprime las variables.'],
  ['estacion', 'def', 'def nombre():', 'Crea una función propia. El código con sangría se ejecuta cada vez que la llamas.', 'def saludo(nombre):\n    return "Hola, " + nombre\n\nprint(saludo("KON"))', 'Si copias y pegas código, probablemente necesitas una función.'],
  ['red', 'operadores', '+  -  *  /  //  %', '/ divide con decimales, // divide sin decimales y % da el resto.', 'print(7 / 2)\nprint(7 // 2)\nprint(7 % 2)', 'Los paréntesis se resuelven primero.'],
  ['calidad', 'if', 'if condicion:', 'Ejecuta el bloque solo si la condición es verdadera.', 'n = 8\nif n > 5:\n    print("grande")', 'Comparaciones: == != < > <= >='],
  ['desvio', 'else', 'else:', 'El bloque que se ejecuta cuando el if resultó falso.', 'if 3 > 5:\n    print("no pasa")\nelse:\n    print("sí pasa")', 'else no lleva condición.'],
  ['rutas', 'elif', 'elif otra_condicion:', 'Prueba otra condición cuando las anteriores fueron falsas.', 'n = 0\nif n > 0:\n    print("positivo")\nelif n == 0:\n    print("cero")\nelse:\n    print("negativo")', 'Puedes poner todos los elif que necesites.'],
  ['linea', 'for', 'for i in range(n):', 'Repite el bloque n veces. i vale 0, 1, 2... hasta n - 1.', 'for i in range(3):\n    print(i)', 'range(2, 6) cuenta de 2 a 5.'],
  ['ultimo', 'while', 'while condicion:', 'Repite mientras la condición sea verdadera.', 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1', 'Algo dentro del bucle tiene que cambiar la condición.'],
  ['noche', 'break y continue', 'break', 'break sale del bucle. continue salta a la siguiente vuelta.', 'for i in range(10):\n    if i == 3:\n        break\n    print(i)', 'Son útiles dentro de while True.'],
  ['libre', 'listas', '[a, b, c]', 'Guardan varios valores en orden. La primera posición es 0.', 'l = ["metal", "cristal"]\nl.append("componente")\nprint(l[0], len(l))', 'in pregunta si algo está en la lista.'],
  ['libre', 'diccionarios', '{clave: valor}', 'Guardan valores por nombre. kon.inventory() devuelve uno.', 'inv = {"metal": 4}\ninv["cristal"] = 1\nprint(inv["metal"])', '.get("x", 0) evita errores si la clave no existe.'],
];
function pintaDex() {
  const q = $('bus').value.trim().toLowerCase(), f = s => !q || s.toLowerCase().includes(q), sec = (tit, l) => l.length ? `<h3>${tit}</h3>` + l.join('') : '';
  const fi = (n, sx, d, ej, tip) => `<details${q ? ' open' : ''}><summary>${esc(n)}</summary><div><p>${esc(d)}</p><p>Sintaxis: <code>${esc(sx)}</code></p><pre class="ej">${colorea(ej)}</pre><p class="tip">${esc(tip)}</p><button class="b" data-ej="${esc(ej)}">Insertar ejemplo</button></div></details>`, ce = (n, m) => `<div class="cer"><code>${esc(n)}</code> · se abre en ${m.libre ? 'Tu base' : `«${esc(m.tit)}»`}</div>`;
  const pyOk = d => d === 'libre' ? abierta(LIBRE) : abierta(mis(d));
  $('dex').innerHTML = (sec('Comandos de KON', COMANDOS.filter(c => f(c.n + c.d)).map(c => permitido(c.n) ? fi(`kon.${c.n}()`, c.sx, c.d, c.ej, c.tip) : ce(`kon.${c.n}()`, mis(c.desde)))) + sec('Python', PY.filter(p => f(p[1] + p[2] + p[3])).map(p => pyOk(p[0]) ? fi(p[1], p[2], p[3], p[4], p[5]) : ce(p[1], mis(p[0]))))) || '<p>No hay nada con ese nombre. Prueba con «move» o «for».</p>';
}
$('bus').addEventListener('input', pintaDex); $('dex').addEventListener('click', e => { const b = e.target.closest('[data-ej]'); if (!b) return; ver('vCod'); cod.setSelectionRange(cod.value.length, cod.value.length); mete((cod.value && !cod.value.endsWith('\n') ? '\n' : '') + b.dataset.ej + '\n'); });

/* Ventanas */
function pintaMis() { $('lisM').innerHTML = SECTORES.map(s => `<div class="sec"><h3>Sector ${s.n}: ${s.tit}</h3><p>${s.cerrado ? 'En construcción' : s.lugar}. ${s.aprende}.</p><div class="lm">${MISIONES.filter(m => m.sec === s.n).map(m => { const h = S.hechas[m.id], a = abierta(m); return `<button class="b ${h ? 'he' : a ? 'ac' : ''}" data-m="${m.id}" ${a ? '' : 'disabled'}><span>${esc(m.tit)}</span><span>${h ? (h.l <= m.reto ? 'Reto superado' : 'Cumplida') : a ? m.con : 'Bloqueada'}</span></button>`; }).join('')}</div></div>`).join('') + `<div class="sec"><h3>Modo libre</h3><p>Explora, construye y automatiza sin prisa.</p><div class="lm"><button class="b" data-m="libre" ${abierta(LIBRE) ? '' : 'disabled'}><span>Tu base</span><span>${abierta(LIBRE) ? `${S.libre.tot || 0} recursos reunidos` : 'Completa el sector 1'}</span></button></div></div>`; }
const abre = id => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (id === 'dMis') pintaMis(); if (id === 'dMen') pintaMen(); $(id).showModal(); };
function pintaMen() { $('mMus').lastElementChild.textContent = S.mus ? 'Sí' : 'No'; $('mSon').lastElementChild.textContent = S.son ? 'Sí' : 'No'; $('gua').textContent = nubeE; }
$('lisM').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { Sonido.inicia(); entra(b.dataset.m); } };
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());
let pausoMenu = false; $('bMenu').onclick = () => { pausoMenu = est === 'corriendo'; if (pausoMenu) corre(); abre('dMen'); }; $('dMen').addEventListener('close', () => { if (pausoMenu && est === 'pausa' && !document.querySelector('dialog[open]')) { pausoMenu = false; corre(); } });
$('mMis').onclick = $('bMis').onclick = () => { pausoMenu = false; abre('dMis'); }; $('mKon').onclick = () => { pintaKon(); abre('dKon'); }; $('mIni').onclick = () => { pausoMenu = false; $('dMen').close(); inicio(); };
$('mMus').onclick = () => { S.mus = !S.mus; Sonido.inicia(); Sonido.set(S.mus, S.son); pintaMen(); guarda(); }; $('mSon').onclick = () => { S.son = !S.son; Sonido.set(S.mus, S.son); pintaMen(); guarda(); }; $('mRes').onclick = () => { pausoMenu = false; $('dMen').close(); para(); ver('vCod'); cod.focus(); cod.select(); mete(def.ini); cod.blur(); reinicia(); };
$('mHis').onclick = () => { const l = S.hist[def.id] || []; $('lisH').innerHTML = l.length ? l.map((h, i) => `<div><span>${new Date(h.t).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span><pre class="ej">${colorea(h.c)}</pre><button class="b" data-h="${i}">Recuperar</button></div>`).join('') : '<p>Cada programa que ejecutes en esta misión quedará aquí.</p>'; abre('dHis'); };
$('lisH').onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; $('dHis').close(); para(); ver('vCod'); const c = S.hist[def.id][b.dataset.h].c; cod.focus(); cod.select(); mete(c); cod.blur(); };
function pintaKon() { const L = S.look, pinta = (id, k, vs) => { $(id).innerHTML = vs.map(([v, n]) => v[0] === '#' ? `<button style="--c:${v}" aria-label="${n}" aria-pressed="${L[k] === v}" data-v="${v}"></button>` : `<button class="b" aria-pressed="${L[k] === v}" data-v="${v}">${n}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; S.look = { ...S.look, [k]: b.dataset.v, t: Date.now() }; if (motor) { motor.look = S.look; motor.robot(); motor.humor('feliz', 1.2); } Sonido.fx('clic'); guarda(); pintaKon(); }; }; pinta('sCue', 'cuerpo', [['#ff7a2e', 'Naranja'], ['#ff2456', 'Rojo neón'], ['#f2e4d4', 'Crema'], ['#3f8f86', 'Verde azulado'], ['#8a5cd6', 'Violeta'], ['#4a4650', 'Grafito'], ['#ffc400', 'Amarillo']]); pinta('sLuz', 'luz', [['#d6ff3d', 'Lima'], ['#7fe6ff', 'Hielo'], ['#ff5c8a', 'Rosa'], ['#ffc36b', 'Ámbar'], ['#ffffff', 'Blanco']]); pinta('sAnt', 'antena', [['simple', 'Simple'], ['doble', 'Doble'], ['plato', 'Plato']]); }
$('bSig').onclick = () => { $('dFin').close(); const i = MISIONES.indexOf(def); entra(i === MISIONES.length - 1 ? 'libre' : MISIONES[i + 1].id); }; $('bQued').onclick = () => $('dFin').close();
$('bJugar').onclick = () => { Sonido.inicia(); Sonido.set(S.mus, S.son); const p = MISIONES.find(m => !hecha(m.id)); entra(S.ult && (!hecha(S.ult) || S.ult === 'libre') ? S.ult : p ? p.id : 'libre'); }; $('bBase').onclick = () => { Sonido.inicia(); Sonido.set(S.mus, S.son); entra('libre'); };
$('bRun').onclick = () => { Sonido.inicia(); corre(); }; $('bStop').onclick = para; $('bRei').onclick = reinicia; $('bVel').onclick = () => { S.vel = { 1: 2, 2: 4, 4: 8, 8: 1 }[S.vel] || 1; pintaCtl(); guarda(); }; $('tabs').onclick = e => { const b = e.target.closest('[data-v]'); if (b) ver(b.dataset.v); };

/* Cámara con el dedo o el ratón */
if (motor) { const cv = $('cv'), P = new Map; let d0 = 0; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); cod.blur(); d0 = 0; }; cv.onpointermove = e => { const p = P.get(e.pointerId); if (!p || motor.titulo) return; const c = motor.cam; if (P.size === 1) { c.yo = Math.max(-1.1, Math.min(1.1, c.yo - (e.clientX - p[0]) * .006)); c.po = Math.max(-.4, Math.min(.75, c.po + (e.clientY - p[1]) * .005)); } P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0) c.zo = Math.max(.45, Math.min(1.6, c.zo * d0 / d)); d0 = d; } }; cv.onpointerup = cv.onpointercancel = e => { P.delete(e.pointerId); d0 = 0; }; cv.addEventListener('wheel', e => { e.preventDefault(); motor.cam.zo = Math.max(.45, Math.min(1.6, motor.cam.zo * Math.exp(e.deltaY * .001))); }, { passive: false }); cv.ondblclick = () => Object.assign(motor.cam, { yo: 0, po: 0, zo: 1 }); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); motor = null; $('sin3d').hidden = false; }); }
const vv = window.visualViewport, alto = () => { if (vv) { app.style.setProperty('--vh', Math.round(vv.height) + 'px'); document.documentElement.style.setProperty('--vh', Math.round(vv.height) + 'px'); window.scrollTo(0, 0); } }; if (vv) vv.addEventListener('resize', alto); alto();

/* Bucle principal */
let ant = performance.now();
function cuadro(t) { const ms = Math.min(250, t - ant); ant = t; try { avanza(Math.min(ms, 100)); } catch (e) { falla(e); } pintaCon(); if (motor && !document.hidden) { motor.cuadro(Math.min(ms, 100) / 1000, S.vel); motor.ritmo(ms); } requestAnimationFrame(cuadro); }
sugiere(); pintaKon(); inicio();
const hot = window.claude && claude.hot, arranca = d => { if (d && d.m) entra(d.m); }; if (hot && hot.snapshot) hot.snapshot(() => { if (def) { S.cod[def.id] = { c: cod.value, t: Date.now() }; local(); } return { m: def && def.id }; }); if (hot && hot.ready) hot.ready(arranca); else if (hot) arranca(hot.data);
requestAnimationFrame(cuadro);
window.KONBOT = { get estado() { return { est, def: def && def.id, w, ganada, S }; }, entra, corre, pon, motor: () => motor }; // para pruebas
}
