/* KONBOT · mundo.js
   Reglas del mundo, sin nada de gráficos. Aquí se define qué hace cada comando kon.*
   Leyenda de mapas:  K inicio · . piso · (espacio) vacío · # muro · m metal · e componente · c cristal
   x residuo · S estación dañada · T terminal · D puerta · G meta · B base de carga */
(function (G) {
'use strict';
const A = G.PyApi, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], NOMDIR = ['este', 'sur', 'oeste', 'norte'];
const REC = { m: 'metal', e: 'componente', c: 'cristal', x: 'residuo' };
const OBRAS = {
  generador: { costo: { metal: 8, componente: 2 }, hace: 'Suma 40 a la batería máxima de KON.' },
  almacen: { costo: { metal: 10 }, hace: 'Suma 30 de espacio al inventario.' },
  fabrica: { costo: { metal: 12, componente: 3 }, hace: 'Cada 15 acciones convierte 2 de metal en 1 componente.' },
  laboratorio: { costo: { metal: 6, componente: 4, cristal: 3 }, hace: 'kon.radar() pasa a ver todo el patio.' },
  farola: { costo: { metal: 2, cristal: 1 }, hace: 'Ilumina tu base.' },
};

/* Catálogo de comandos: alimenta el CyberDex y el autocompletado.
   `desde` es la misión que lo desbloquea. */
const COMANDOS = [
  { n: 'move', desde: 'impulso', sx: 'kon.move()', d: 'Avanza una casilla hacia donde mira KON. Gasta 1 de energía. Devuelve True si pudo avanzar y False si algo lo bloqueó.', ej: 'kon.move()\nkon.move()', tip: 'Si chocas, KON no gasta energía, pero tampoco avanza.' },
  { n: 'collect', desde: 'cosecha', sx: 'kon.collect()', d: 'Recoge un recurso de la casilla de KON o de la que tiene enfrente. Gasta 1 de energía. Devuelve True si recogió algo.', ej: 'kon.move()\nkon.collect()', tip: 'Si hay residuo y metal a su alcance, KON toma primero lo útil.' },
  { n: 'turn_left', desde: 'codigo', sx: 'kon.turn_left()', d: 'Gira un cuarto de vuelta a la izquierda. No gasta energía.', ej: 'kon.turn_left()\nkon.move()', tip: 'Dos giros seguidos dejan a KON mirando hacia atrás.' },
  { n: 'turn_right', desde: 'codigo', sx: 'kon.turn_right()', d: 'Gira un cuarto de vuelta a la derecha. No gasta energía.', ej: 'kon.turn_right()\nkon.move()', tip: 'La derecha es la de KON, no la tuya.' },
  { n: 'read', desde: 'codigo', sx: 'kon.read()', d: 'Lee el valor del terminal que KON tiene enfrente y lo devuelve.', ej: 'codigo = kon.read()\nprint(codigo)', tip: 'Guarda el resultado en una variable: lo vas a necesitar después.' },
  { n: 'unlock', desde: 'codigo', sx: 'kon.unlock(codigo)', d: 'Intenta abrir la puerta de enfrente con un código. Devuelve True si abrió.', ej: 'kon.unlock(codigo)', tip: 'El código cambia en cada ejecución. Escribirlo a mano no sirve.' },
  { n: 'repair', desde: 'estacion', sx: 'kon.repair()', d: 'Repara la estación de enfrente usando componentes del inventario. Gasta 2 de energía.', ej: 'kon.repair()', tip: 'Revisa el objetivo: ahí dice cuántos componentes pide.' },
  { n: 'inventory', desde: 'estacion', sx: 'kon.inventory()', d: 'Devuelve un diccionario con lo que lleva KON.', ej: 'print(kon.inventory())', tip: 'Para ver un solo recurso: kon.inventory()["metal"]' },
  { n: 'send', desde: 'red', sx: 'kon.send(valor)', d: 'Envía un valor al terminal de enfrente. Devuelve True si era el esperado.', ej: 'kon.send(a + b)', tip: 'Usa print() antes de enviar para revisar tu cálculo.' },
  { n: 'detect', desde: 'calidad', sx: 'kon.detect(tipo)', d: 'Devuelve True si ese recurso está en la casilla de KON o en la de enfrente. Tipos: "metal", "componente", "cristal", "residuo".', ej: 'if kon.detect("metal"):\n    kon.collect()', tip: 'El tipo es un texto: va entre comillas.' },
  { n: 'can_move', desde: 'desvio', sx: 'kon.can_move()', d: 'Devuelve True si la casilla de enfrente está libre.', ej: 'if kon.can_move():\n    kon.move()', tip: 'Pregunta antes de avanzar y nunca chocarás.' },
  { n: 'scan', desde: 'ultimo', sx: 'kon.scan()', d: 'Analiza el entorno cercano: devuelve una lista con los recursos de la casilla de KON y la de enfrente.', ej: 'objects = kon.scan()\nprint(objects)', tip: 'Utiliza este comando antes de intentar automatizar la recolección.' },
  { n: 'energy', desde: 'noche', sx: 'kon.energy()', d: 'Devuelve cuánta energía le queda a KON.', ej: 'if kon.energy() < 5:\n    kon.return_to_base()', tip: 'Deja margen: con 0 de energía el programa se detiene.' },
  { n: 'return_to_base', desde: 'noche', sx: 'kon.return_to_base()', d: 'KON vuelve a su base, recarga toda la batería y queda mirando como al inicio. El regreso usa una reserva de emergencia y no gasta energía.', ej: 'kon.return_to_base()', tip: 'Después de volver, KON tiene que recorrer el camino otra vez.' },
  { n: 'position', desde: 'libre', sx: 'kon.position()', d: 'Devuelve una tupla (columna, fila) con la posición de KON.', ej: 'x, y = kon.position()', tip: 'La columna crece hacia el este y la fila crece hacia el sur.' },
  { n: 'direction', desde: 'libre', sx: 'kon.direction()', d: 'Devuelve hacia dónde mira KON: "norte", "sur", "este" u "oeste".', ej: 'while kon.direction() != "norte":\n    kon.turn_left()', tip: 'Con un while puedes orientar a KON sin importar cómo empezó.' },
  { n: 'radar', desde: 'libre', sx: 'kon.radar()', d: 'Devuelve una lista de tuplas (tipo, columna, fila) con los recursos a 4 casillas o menos. Con un laboratorio ve todo el patio.', ej: 'for tipo, x, y in kon.radar():\n    print(tipo, x, y)', tip: 'Compara cada (x, y) con kon.position() para elegir el más cercano.' },
  { n: 'build', desde: 'libre', sx: 'kon.build(nombre)', d: 'Construye una instalación en la casilla de enfrente, que debe estar vacía. Gasta 2 de energía.\n' + Object.entries(OBRAS).map(([k, o]) => `"${k}": ${Object.entries(o.costo).map(([r, n]) => n + ' ' + r).join(', ')}. ${o.hace}`).join('\n'), ej: 'kon.build("generador")', tip: 'Las construcciones bloquean el paso. Deja corredores libres.' },
  { n: 'dismantle', desde: 'libre', sx: 'kon.dismantle()', d: 'Desarma la instalación de enfrente y recupera la mitad de los materiales.', ej: 'kon.dismantle()', tip: 'Sirve para cambiar la distribución de tu base.' },
];

class Mundo {
  constructor(def, o) { // o: {rnd, permitido(n), libre (estado guardado)}
    this.def = def; this.o = o || {}; this.rnd = this.o.rnd || Math.random; this.ev = () => { }; this.reset();
  }
  reset() {
    const d = this.def, m = typeof d.mapa === 'function' ? d.mapa(this.rnd) : d.mapa, filas = Array.isArray(m) ? m : m.filas;
    this.alto = filas.length; this.ancho = Math.max(...filas.map(f => f.length)); this.c = []; this.terminales = []; this.info = m.info || {};
    this.k = { x: 0, y: 0, d: d.dir || 0 }; this.base = null; this.inv = { metal: 0, componente: 0, cristal: 0 }; this.recogido = { metal: 0, componente: 0, cristal: 0 }; this.emax = d.energia || 60; this.cap = 999; this.flags = {}; this.acc = 0;
    for (let y = 0; y < this.alto; y++) { this.c.push([]); for (let x = 0; x < this.ancho; x++) {
      const ch = filas[y][x] || ' ', t = { piso: ch !== ' ', b: null, r: null, meta: ch === 'G' };
      if (REC[ch]) t.r = REC[ch]; if (ch === '#') t.b = 'muro'; if (ch === 'S') t.b = 'estacion'; if (ch === 'D') { t.b = 'puerta'; t.cod = this.info.codigo; }
      if (ch === 'T') { t.b = 'terminal'; t.i = this.terminales.length; Object.assign(t, (this.info.terminales || [])[t.i]); this.terminales.push(t); }
      if (ch === 'B') { this.base = [x, y]; t.base = true; } if (ch === 'K' || (ch === 'B' && d.enBase)) { this.k.x = x; this.k.y = y; } if (ch === 'K' && this.info.bajoK) t.r = this.info.bajoK;
      this.c[y].push(t);
    } }
    this.ini = { ...this.k }; if (!this.base) this.base = [this.k.x, this.k.y];
    if (d.libre) { const L = this.o.libre || {}; Object.assign(this.inv, L.inv); this.tot = L.tot || 0; for (const [x, y, n] of L.obras || []) if (this.c[y] && this.c[y][x]) { this.c[y][x].b = n; this.c[y][x].obra = true; } this.efectos(); for (let i = 0; i < 16; i++) this.brota(); }
    this.e = this.emax;
  }
  efectos() { const o = this.obras(), n = k => o.filter(x => x[2] === k).length; this.emax = (this.def.energia || 60) + 40 * n('generador'); this.cap = 40 + 30 * n('almacen'); this.fab = n('fabrica'); this.lab = n('laboratorio') > 0; }
  obras() { const r = []; this.c.forEach((f, y) => f.forEach((t, x) => { if (t.obra) r.push([x, y, t.b]); })); return r; }
  guardarLibre() { return { inv: { ...this.inv }, tot: this.tot, obras: this.obras() }; }
  brota() { const l = []; this.c.forEach((f, y) => f.forEach((t, x) => { if (t.piso && !t.b && !t.r && !t.base && !(x === this.k.x && y === this.k.y)) l.push([x, y]); })); if (!l.length) return; const [x, y] = l[Math.floor(this.rnd() * l.length)], q = this.rnd(); const r = q < .55 ? 'metal' : q < .8 ? 'componente' : q < .93 ? 'cristal' : 'residuo'; this.c[y][x].r = r; this.ev({ t: 'brota', x, y, r }); }
  t(x, y) { return (this.c[y] && this.c[y][x]) || null; }
  aqui() { return this.t(this.k.x, this.k.y); }
  fr() { const d = DIRS[this.k.d]; return this.t(this.k.x + d[0], this.k.y + d[1]); }
  frXY() { const d = DIRS[this.k.d]; return [this.k.x + d[0], this.k.y + d[1]]; }
  libre(t) { return !!(t && t.piso && !t.b); }
  quedan(r) { let n = 0; for (const f of this.c) for (const t of f) if (t.r === r) n++; return n; }
  carga() { return this.inv.metal + this.inv.componente + this.inv.cristal; }
  gasta(n) { if (this.e < n) { this.ev({ t: 'apagon' }); A.thr('RuntimeError', 'KON se quedó sin energía'); } this.e -= n; }
  paso() { this.acc++; if (this.acc % 12 === 0 && this.quedan('metal') + this.quedan('componente') + this.quedan('cristal') < 18) this.brota(); if (this.fab && this.acc % 15 === 0) for (let i = 0; i < this.fab; i++) if (this.inv.metal >= 2) { this.inv.metal -= 2; this.inv.componente++; this.ev({ t: 'fabrica' }); } }

  /* Cada acción devuelve [resultado para Python, duración en ms a velocidad normal] */
  haz(n, a) {
    if (this.def.libre && !['energy', 'inventory', 'position', 'direction'].includes(n)) this.paso();
    const k = this.k, f = this.fr(), [fx, fy] = this.frXY();
    switch (n) {
      case 'move':
        if (!this.libre(f)) { this.ev({ t: 'choque' }); return [false, 420, f && f.b ? `KON chocó: hay ${NOMB[f.b] || 'algo'} enfrente.` : 'KON se detuvo: enfrente no hay piso.']; }
        this.gasta(1); k.x = fx; k.y = fy; this.ev({ t: 'move' }); return [true, 420];
      case 'turn_left': k.d = (k.d + 3) % 4; this.ev({ t: 'giro', s: -1 }); return [null, 280];
      case 'turn_right': k.d = (k.d + 1) % 4; this.ev({ t: 'giro', s: 1 }); return [null, 280];
      case 'collect': {
        const q = [[this.aqui(), k.x, k.y], [f, fx, fy]].filter(z => z[0] && z[0].r && !z[0].b), z = q.find(z => z[0].r !== 'residuo') || q[0];
        if (!z) { this.ev({ t: 'nada' }); return [false, 260, 'Aquí no hay nada que recoger.']; }
        if (z[0].r === 'residuo') { this.ev({ t: 'corto', x: z[1], y: z[2] }); A.thr('RuntimeError', 'cortocircuito: KON recogió residuo tóxico'); }
        if (this.carga() >= this.cap) { this.ev({ t: 'nada' }); return [false, 260, `Inventario lleno (${this.cap}).`]; }
        this.gasta(1); const r = z[0].r; z[0].r = null; this.inv[r]++; this.recogido[r]++; if (this.def.libre) this.tot++; this.ev({ t: 'recoge', r, x: z[1], y: z[2] }); return [true, 380];
      }
      case 'detect': { const t = a[0]; if (!Object.values(REC).includes(t)) A.thr('ValueError', typeof t === 'string' ? `KON no conoce el recurso '${t}'` : 'kon.detect() necesita un texto, por ejemplo "metal"'); this.ev({ t: 'escaneo' }); return [this.alcance().includes(t), 140]; }
      case 'scan': this.ev({ t: 'escaneo' }); return [new A.PyList(this.alcance()), 200];
      case 'can_move': this.ev({ t: 'escaneo' }); return [this.libre(f), 120];
      case 'energy': return [this.e, 0]; case 'inventory': return [A.dictDe(this.inv), 0]; case 'position': return [new A.PyTuple([k.x, k.y]), 0]; case 'direction': return [NOMDIR[k.d], 0];
      case 'radar': { const l = []; this.c.forEach((w, y) => w.forEach((t, x) => { if (t.r && (this.lab || Math.abs(x - k.x) + Math.abs(y - k.y) <= 4)) l.push(new A.PyTuple([t.r, x, y])); })); this.ev({ t: 'radar' }); return [new A.PyList(l), 320]; }
      case 'read': if (!f || f.b !== 'terminal') A.thr('RuntimeError', 'no hay ningún terminal enfrente de KON'); if (f.valor === undefined) return [null, 260, 'Ese terminal no muestra nada: espera recibir un valor.']; this.ev({ t: 'lee', x: fx, y: fy }); this.flags['leido' + f.i] = true; return [f.valor, 420];
      case 'send': { if (!f || f.b !== 'terminal') A.thr('RuntimeError', 'no hay ningún terminal enfrente de KON'); const v = a[0] instanceof A.F ? a[0].v : a[0], ok = f.espera !== undefined && v === f.espera; this.ev({ t: ok ? 'bien' : 'mal', x: fx, y: fy }); if (ok) { f.ok = true; this.flags.enviado = true; } return [ok, 420, ok ? 'Terminal: valor correcto.' : 'Terminal: valor rechazado.']; }
      case 'unlock': { if (!f || f.b !== 'puerta') A.thr('RuntimeError', 'no hay ninguna puerta cerrada enfrente de KON'); const ok = a[0] === f.cod; if (ok) { f.b = null; f.abierta = true; } this.ev({ t: ok ? 'abre' : 'mal', x: fx, y: fy }); return [ok, 500, ok ? 'Puerta abierta.' : 'Código incorrecto.']; }
      case 'repair': {
        if (!f || f.b !== 'estacion') A.thr('RuntimeError', 'no hay ninguna estación enfrente de KON'); const n = this.info.pide || 3; if (f.ok) return [true, 100];
        if (this.inv.componente < n) { this.ev({ t: 'mal', x: fx, y: fy }); return [false, 400, `La estación pide ${n} componentes y KON lleva ${this.inv.componente}.`]; } this.gasta(2); this.inv.componente -= n; f.ok = true; this.flags.reparada = true; this.ev({ t: 'repara', x: fx, y: fy }); return [true, 900];
      }
      case 'return_to_base': { const dist = Math.abs(k.x - this.base[0]) + Math.abs(k.y - this.base[1]); k.x = this.base[0]; k.y = this.base[1]; k.d = this.ini.d; this.e = this.emax; this.ev({ t: 'base' }); return [null, 500 + dist * 60]; }
      case 'build': {
        const o = OBRAS[a[0]]; if (!o) A.thr('ValueError', `no existe el plano ${typeof a[0] === 'string' ? `'${a[0]}'` : 'que pediste'}. Planos: ${Object.keys(OBRAS).join(', ')}`); if (!this.libre(f) || f.r || f.base) { this.ev({ t: 'mal', x: fx, y: fy }); return [false, 300, 'No se puede construir ahí: la casilla de enfrente debe estar vacía.']; }
        const falta = Object.entries(o.costo).filter(([r, n]) => this.inv[r] < n).map(([r, n]) => `${n - this.inv[r]} de ${r}`); if (falta.length) { this.ev({ t: 'mal', x: fx, y: fy }); return [false, 300, `Para ${a[0]} falta: ${falta.join(', ')}.`]; }
        this.gasta(2); for (const r in o.costo) this.inv[r] -= o.costo[r]; f.b = a[0]; f.obra = true; this.efectos(); this.ev({ t: 'construye', x: fx, y: fy }); return [true, 1000, `${a[0]} en línea.`];
      }
      case 'dismantle': { if (!f || !f.obra) return [false, 200, 'Enfrente no hay nada que desarmar.']; const o = OBRAS[f.b]; for (const r in o.costo) this.inv[r] += Math.floor(o.costo[r] / 2); f.b = null; f.obra = false; this.efectos(); this.e = Math.min(this.e, this.emax); this.ev({ t: 'desarma', x: fx, y: fy }); return [true, 700]; }
    }
  }
  alcance() { return [this.aqui(), this.fr()].filter(t => t && t.r && !t.b).map(t => t.r); }

  /* Objeto `kon` que recibe el programa del jugador */
  kon() {
    const d = new Map, AR = { detect: 1, send: 1, unlock: 1, build: 1 };
    for (const c of COMANDOS) d.set(c.n, new A.Builtin(c.n, function* (vm, a, kw) {
      const n = AR[c.n] || 0; if (Object.keys(kw).length) A.thr('TypeError', `kon.${c.n}() takes no keyword arguments`); if (a.length !== n) A.thr('TypeError', n ? `kon.${c.n}() takes exactly one argument (${a.length} given)` : `kon.${c.n}() takes no arguments (${a.length} given)`);
      return yield { t: 'acc', n: c.n, a };
    }));
    const m = new A.PyModule('kon', d); m.esObj = 'KON'; return m;
  }
}
const NOMB = { muro: 'un muro', estacion: 'una estación', terminal: 'un terminal', puerta: 'una puerta cerrada', generador: 'un generador', almacen: 'un almacén', fabrica: 'una fábrica', laboratorio: 'un laboratorio', farola: 'una farola' };
Object.assign(G, { Mundo, COMANDOS, OBRAS, DIRS });
})(typeof window !== 'undefined' ? window : globalThis);
