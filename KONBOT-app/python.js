/* KONBOT · python.js
   Intérprete de Python 3 escrito en JavaScript.
   - Seguro: el programa solo ve lo que se le entrega en `globales`. No hay archivos, red ni sistema.
   - Pausable: todo se evalúa con generadores; el juego decide cuándo avanza cada paso.
   Uso:  const vm = new Py({globales:{kon}, salida:txt=>...});  const it = vm.ejecutar(codigo);  it.next()
*/
(function (G) {
'use strict';

/* ───────────── Valores ─────────────
   int → number entero o BigInt · float → F · str → string · bool → boolean · None → null */
class F { constructor(v) { this.v = v; } }
class PyList { constructor(a) { this.a = a; } }
class PyTuple { constructor(a) { this.a = a; } }
class PyDict { constructor() { this.m = new Map(); } }
class PySet { constructor() { this.m = new Map(); } }
class PyRange { constructor(a, b, s) { this.a = a; this.b = b; this.s = s; this.n = Math.max(0, Math.ceil((b - a) / s)); } }
class PySlice { constructor(a, b, s) { this.a = a; this.b = b; this.s = s; } }
class PyIter { constructor(tipo, nx) { this.tipo = tipo; this.nx = nx; } }
class PyFunc { constructor(name, node, env, defs, kwdefs) { this.name = name; this.node = node; this.env = env; this.defs = defs; this.kwdefs = kwdefs; this.d = new Map(); } }
class Builtin { constructor(name, fn) { this.name = name; this.fn = fn; } }
class Bound { constructor(self, f) { this.self = self; this.f = f; } }
class PyClass { constructor(name, bases, d) { this.name = name; this.bases = bases; this.d = d || new Map(); this.mro = mro(this); this.ctor = null; } }
class PyObj { constructor(cls) { this.cls = cls; this.d = new Map(); } }
class PyModule { constructor(name, d) { this.name = name; this.d = d; } }
class Prop { constructor(g, s) { this.g = g; this.s = s; } }
class Stat { constructor(f) { this.f = f; } }
class ClsM { constructor(f) { this.f = f; } }
class Super { constructor(cls, self) { this.cls = cls; this.self = self; } }
class PyErr { constructor(exc, line) { this.exc = exc; this.line = line; } }
class Brk { } class Cnt { } class Ret { constructor(v) { this.v = v; } }
const BRK = new Brk, CNT = new Cnt, STOP = { stop: 1 }, NI = { ni: 1 };

function mro(c) {
  const seqs = c.bases.map(b => b.mro.slice()); if (c.bases.length) seqs.push(c.bases.slice());
  const out = [c];
  for (;;) {
    const ne = seqs.filter(s => s.length); if (!ne.length) return out;
    const h = ne.map(s => s[0]).find(x => !ne.some(s => s.indexOf(x) > 0));
    if (!h) thr('TypeError', 'Cannot create a consistent method resolution order (MRO) for bases ' + c.bases.map(b => b.name).join(', '));
    out.push(h); ne.forEach(s => { if (s[0] === h) s.shift(); });
  }
}
const isGen = r => r !== null && typeof r === 'object' && r[Symbol.toStringTag] === 'Generator';
const isInt = v => typeof v === 'number' || typeof v === 'bigint' || typeof v === 'boolean';
const isNum = v => isInt(v) || v instanceof F;
const toF = v => v instanceof F ? v.v : Number(v);
const norm = b => (b >= -9007199254740991n && b <= 9007199254740991n) ? Number(b) : b;
const iv = v => typeof v === 'boolean' ? +v : v;
const chars = s => /[\ud800-\udfff]/.test(s) ? Array.from(s) : s;

/* ───────────── Tipos y excepciones ───────────── */
const T = {};
T.object = new PyClass('object', []);
for (const n of ['int', 'float', 'str', 'list', 'tuple', 'dict', 'set', 'range', 'NoneType', 'function', 'builtin_function_or_method', 'method', 'type', 'module', 'generator', 'slice', 'super', 'property', 'staticmethod', 'classmethod', 'zip', 'map', 'filter', 'enumerate', 'reversed', 'iterator', 'dict_keys', 'dict_values', 'dict_items', 'BaseException']) T[n] = new PyClass(n, [T.object]);
T.bool = new PyClass('bool', [T.int]);
const EXC = { BaseException: T.BaseException };
(function arbol(base, hijos) {
  for (const k in hijos) { EXC[k] = new PyClass(k, [base]); arbol(EXC[k], hijos[k]); }
})(T.BaseException, {
  KeyboardInterrupt: {}, SystemExit: {}, GeneratorExit: {},
  Exception: {
    ArithmeticError: { ZeroDivisionError: {}, OverflowError: {} }, AssertionError: {}, AttributeError: {}, ImportError: { ModuleNotFoundError: {} },
    LookupError: { IndexError: {}, KeyError: {} }, NameError: { UnboundLocalError: {} }, OSError: { PermissionError: {}, FileNotFoundError: {} },
    RuntimeError: { RecursionError: {}, NotImplementedError: {} }, StopIteration: {}, SyntaxError: { IndentationError: {} }, TypeError: {}, ValueError: {},
  }
});
function mkExc(cls, args) { const e = new PyObj(cls); e.args = args; return e; }
function thr(tipo, msg) { throw new PyErr(mkExc(EXC[tipo], [msg])); }
function typeOf(v) {
  if (v === null || v === undefined) return T.NoneType;
  switch (typeof v) { case 'number': case 'bigint': return T.int; case 'string': return T.str; case 'boolean': return T.bool; }
  if (v instanceof F) return T.float; if (v instanceof PyObj) return v.cls;
  if (v instanceof PyList) return T.list; if (v instanceof PyTuple) return T.tuple; if (v instanceof PyDict) return T.dict; if (v instanceof PySet) return T.set;
  if (v instanceof PyRange) return T.range; if (v instanceof PyFunc) return T.function; if (v instanceof Builtin) return T.builtin_function_or_method;
  if (v instanceof Bound) return v.f instanceof PyFunc ? T.method : T.builtin_function_or_method;
  if (v instanceof PyClass) return T.type; if (v instanceof PyModule) return T.module; if (v instanceof PyIter) return T[v.tipo] || T.iterator;
  if (v instanceof PySlice) return T.slice; if (v instanceof Prop) return T.property; if (v instanceof Stat) return T.staticmethod; if (v instanceof ClsM) return T.classmethod;
  if (v instanceof Super) return T.super;
  return T.object;
}
const tn = v => typeOf(v).name;
const sub = (c, p) => c.mro.includes(p);

/* ───────────── Léxico ───────────── */
const KW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const OPS = ['**=', '//=', '>>=', '<<=', '...', '**', '//', '>>', '<<', '<=', '>=', '==', '!=', '->', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ':=', '+', '-', '*', '/', '%', '@', '&', '|', '^', '~', '<', '>', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '='];
function synt(msg, l, c, tipo) { const e = mkExc(EXC[tipo || 'SyntaxError'], [msg]); e.synt = true; e.col = c; return new PyErr(e, l); }
const ID0 = /[\p{L}_]/u, ID = /[\p{L}\p{N}_]/u;

function lex(src, l0, anid) {
  src = src.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const tk = [], ind = [0], par = []; let i = 0, l = l0 || 1, ls = 0, bol = !anid;
  const N = src.length, push = (t, v, c, x) => tk.push(Object.assign({ t, v, l, c: c - ls }, x));
  while (i < N) {
    if (bol) {
      let w = 0, s = i;
      while (src[i] === ' ' || src[i] === '\t') { w += src[i] === '\t' ? 8 - w % 8 : 1; i++; }
      if (i >= N) break;
      if (src[i] === '\n') { i++; l++; ls = i; continue; }
      if (src[i] === '#') { while (i < N && src[i] !== '\n') i++; continue; }
      bol = false;
      if (w > ind[ind.length - 1]) { ind.push(w); push('INDENT', '', s); }
      else while (w < ind[ind.length - 1]) { ind.pop(); if (w > ind[ind.length - 1]) throw synt('unindent does not match any outer indentation level', l, 0, 'IndentationError'); push('DEDENT', '', i); }
    }
    const ch = src[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    if (ch === '#') { while (i < N && src[i] !== '\n') i++; continue; }
    if (ch === '\\' && src[i + 1] === '\n') { i += 2; l++; ls = i; continue; }
    if (ch === '\n') { if (!par.length && !anid) { push('NL', '\n', i); bol = true; } i++; l++; ls = i; continue; }
    const pm = /^([rRbBfFuU]{0,2})('''|"""|'|")/.exec(src.substr(i, 5));
    if (pm) {
      const pre = pm[1].toLowerCase(), q = pm[2], st = i, l1 = l, c1 = i - ls; i += pm[0].length;
      if (pre.includes('b')) throw synt('los literales bytes (b"...") no están disponibles en KONBOT', l, c1);
      const f = pre.includes('f'), raw = pre.includes('r'); let buf = '', parts = [];
      for (;;) {
        if (i >= N || (q.length === 1 && src[i] === '\n')) throw synt(q.length === 1 ? `unterminated ${f ? 'f-' : ''}string literal (detected at line ${l})` : `unterminated triple-quoted ${f ? 'f-' : ''}string literal (detected at line ${l})`, l1, c1);
        if (src.startsWith(q, i)) { i += q.length; break; }
        let c = src[i];
        if (c === '\n') { l++; ls = i + 1; }
        if (c === '\\') {
          const n = src[i + 1];
          if (raw) { buf += c + (n || ''); i += 2; continue; }
          const E = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', v: '\v', 0: '\0' };
          if (n === '\n') { i += 2; l++; ls = i; continue; }
          if (n === 'x' || n === 'u' || n === 'U') { const k = { x: 2, u: 4, U: 8 }[n]; buf += String.fromCodePoint(parseInt(src.substr(i + 2, k), 16) || 63); i += 2 + k; continue; }
          if (n in E) buf += E[n]; else buf += c + (n || ''); i += 2; continue;
        }
        if (f && c === '{') {
          if (src[i + 1] === '{') { buf += '{'; i += 2; continue; }
          if (buf) { parts.push(buf); buf = ''; }
          const r = campo(i + 1); parts.push(r.p); i = r.i; continue;
        }
        if (f && c === '}') { if (src[i + 1] === '}') { buf += '}'; i += 2; continue; } throw synt("f-string: single '}' is not allowed", l, i - ls); }
        buf += c; i++;
      }
      if (buf) parts.push(buf);
      tk.push({ t: f ? 'FSTR' : 'STR', v: f ? parts : parts.join(''), l: l1, c: c1 }); continue;
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const r = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(\d[\d_]*)?\.\d[\d_]*([eE][+-]?\d+)?|\d[\d_]*\.?([eE][+-]?\d+)?)/.exec(src.slice(i, i + 400))[0];
      const z = r.replace(/_/g, '');
      if (ID0.test(src[i + r.length] || ' ')) throw synt('invalid decimal literal', l, i - ls);
      const fl = !/^0[xXbBoO]/.test(z) && /[.eE]/.test(z);
      if (!fl && /^0\d/.test(z) && +z !== 0) throw synt('leading zeros in decimal integer literals are not permitted; use an 0o prefix for octal integers', l, i - ls);
      push('NUM', fl ? new F(parseFloat(z)) : norm(BigInt(z)), i); i += r.length; continue;
    }
    if (ID0.test(ch)) { let j = i + 1; while (j < N && ID.test(src[j])) j++; const w = src.slice(i, j); push(KW.has(w) ? 'KW' : 'NAME', w, i); i = j; continue; }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) {
      if ('“”‘’'.includes(ch)) throw synt(`invalid character '${ch}' (U+${ch.charCodeAt(0).toString(16).toUpperCase()})`, l, i - ls);
      throw synt(ch === '!' || ch === '?' || ch === '$' ? 'invalid syntax' : `invalid character '${ch}' (U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`, l, i - ls);
    }
    if ('([{'.includes(op)) par.push({ op, l, c: i - ls });
    if (')]}'.includes(op)) {
      const p = par.pop(); if (!p) throw synt(`unmatched '${op}'`, l, i - ls);
      if ({ '(': ')', '[': ']', '{': '}' }[p.op] !== op) throw synt(`closing parenthesis '${op}' does not match opening parenthesis '${p.op}'` + (p.l !== l ? ` on line ${p.l}` : ''), l, i - ls);
    }
    push('OP', op, i); i += op.length;
  }
  if (par.length) { const p = par[par.length - 1]; const e = synt(`'${p.op}' was never closed`, p.l, p.c); e.abierto = tk; throw e; }
  if (!anid) { if (tk.length && tk[tk.length - 1].t !== 'NL') push('NL', '', i); while (ind.length > 1) { ind.pop(); push('DEDENT', '', i); } }
  push('EOF', '', i); return tk;

  function campo(j) { // expresión dentro de una f-string
    let d = 0, s = j, conv = null, spec = null, dbg = null, fin = -1;
    for (; ; j++) {
      const c = src[j]; if (c === undefined || (c === '\n' && false)) throw synt("f-string: expecting '}'", l, i - ls);
      if (c === '"' || c === "'") { let k = j + 1; while (k < N && src[k] !== c) { if (src[k] === '\n') throw synt("f-string: expecting '}'", l, i - ls); k++; } if (k >= N) throw synt("f-string: expecting '}'", l, i - ls); j = k; continue; }
      if ('([{'.includes(c)) d++;
      else if (d && ')]}'.includes(c)) d--;
      else if (!d && (c === '}' || c === ':' || (c === '!' && src[j + 1] !== '='))) { fin = j; break; }
    }
    let ex = src.slice(s, fin);
    const m = /[^=!<>]=\s*$/.exec(ex); if (m) { dbg = ex; ex = ex.replace(/=\s*$/, ''); }
    if (!ex.trim()) throw synt("f-string: valid expression required before '}'", l, i - ls);
    if (src[j] === '!') { conv = src[j + 1]; j += 2; }
    if (src[j] === ':') {
      j++; spec = []; let b = '';
      while (src[j] !== '}') { if (src[j] === undefined) throw synt("f-string: expecting '}'", l, i - ls); if (src[j] === '{') { if (b) spec.push(b); b = ''; const r = campo(j + 1); spec.push(r.p); j = r.i; } else b += src[j++]; }
      if (b) spec.push(b);
    }
    if (src[j] !== '}') throw synt("f-string: expecting '}'", l, i - ls);
    const P = new Parser(lex(ex, l, true)), e = P.testlist(); if (P.p.t !== 'EOF') throw synt("f-string: invalid syntax. Perhaps you forgot a comma?", l, i - ls);
    if (dbg && !conv && !spec) conv = 'r';
    return { p: { e, conv, spec, dbg }, i: j + 1 };
  }
}

/* ───────────── Sintaxis → árbol ───────────── */
const PREC = [['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '//', '%', '@']];
class Parser {
  constructor(tk) { this.k = tk; this.i = 0; this.fn = 0; this.lp = 0; }
  get p() { return this.k[this.i]; }
  is(v) { const t = this.p; return (t.t === 'OP' || t.t === 'KW') && t.v === v; }
  ok(v) { if (this.is(v)) { this.i++; return true; } return false; }
  bad(msg, t) { t = t || this.p; throw synt(msg || 'invalid syntax', t.l, t.c); }
  need(v, msg) { if (!this.ok(v)) this.bad(msg || (v === ':' ? "expected ':'" : v === '(' ? "expected '('" : 'invalid syntax'), v === ':' && this.p.t === 'NL' ? this.k[this.i - 1] : this.p); }
  name() { const t = this.p; if (t.t !== 'NAME') this.bad(); this.i++; return t.v; }
  module() {
    const b = [];
    while (this.p.t !== 'EOF') { if (this.p.t === 'INDENT') throw synt('unexpected indent', this.p.l, this.p.c, 'IndentationError'); if (this.p.t === 'NL') { this.i++; continue; } b.push(...this.stmt()); }
    return b;
  }
  block(que, l) {
    this.need(':');
    if (this.p.t !== 'NL') return this.simple();
    this.i++;
    if (this.p.t !== 'INDENT') throw synt(`expected an indented block after ${que} on line ${l}`, this.p.t === 'EOF' || this.p.t === 'DEDENT' ? l : this.p.l, 0, 'IndentationError');
    this.i++; const b = [];
    while (this.p.t !== 'DEDENT' && this.p.t !== 'EOF') { if (this.p.t === 'NL') { this.i++; continue; } if (this.p.t === 'INDENT') throw synt('unexpected indent', this.p.l, this.p.c, 'IndentationError'); b.push(...this.stmt()); }
    if (this.p.t === 'DEDENT') this.i++;
    return b;
  }
  stmt() {
    const t = this.p, l = t.l;
    if (t.t === 'KW') switch (t.v) {
      case 'if': return [this.sif()];
      case 'elif': case 'else': case 'except': case 'finally': this.bad();
      case 'while': { this.i++; const c = this.nexp(); this.lp++; const b = this.block("'while' statement", l); this.lp--; return [{ k: 'While', l, c, b, e: this.els() }]; }
      case 'for': {
        this.i++; const tg = this.target(); if (!this.ok('in')) this.bad(); const it = this.testlist(); this.lp++;
        const b = this.block("'for' statement", l); this.lp--; return [{ k: 'For', l, t: tg, it, b, e: this.els() }];
      }
      case 'def': return [this.def([])];
      case 'class': return [this.cls([])];
      case 'try': return [this.stry()];
      case 'with': {
        this.i++; const its = []; do { const e = this.test(); its.push({ e, t: this.ok('as') ? this.target1() : null }); } while (this.ok(','));
        return [{ k: 'With', l, its, b: this.block("'with' statement", l) }];
      }
      case 'async': case 'await': this.bad('async/await no está disponible en KONBOT');
    }
    if (t.t === 'OP' && t.v === '@') {
      const ds = []; while (this.ok('@')) { ds.push(this.nexp()); if (this.p.t !== 'NL') this.bad(); this.i++; }
      if (this.is('def')) return [this.def(ds)]; if (this.is('class')) return [this.cls(ds)]; this.bad();
    }
    if (t.t === 'NAME' && t.v === 'match' && this.k[this.i + 1].t !== 'OP' && this.k[this.i + 1].t !== 'NL') this.bad('match/case no está disponible en KONBOT; usa if / elif / else');
    return this.simple();
  }
  els() { if (this.is('else')) { const l = this.p.l; this.i++; return this.block("'else' statement", l); } return null; }
  sif() {
    const l = this.p.l, w = this.p.v; this.i++; const c = this.nexp(), b = this.block(`'${w}' statement`, l);
    if (this.is('elif')) return { k: 'If', l, c, b, e: [this.sif()] };
    return { k: 'If', l, c, b, e: this.els() };
  }
  params(fin) {
    const ps = { a: [], d: [], va: null, ko: [], kd: {}, kw: null }; let st = false;
    while (!this.is(fin)) {
      if (this.ok('**')) ps.kw = this.name();
      else if (this.ok('*')) { st = true; if (!this.is(',')) ps.va = this.name(); }
      else if (this.ok('/')) { }
      else {
        const t = this.p, n = this.name(); if (ps.a.includes(n) || ps.ko.includes(n)) this.bad(`duplicate argument '${n}' in function definition`, t);
        if (fin === ')' && this.ok(':')) this.test();
        let d = null; if (this.ok('=')) d = this.test();
        if (st) { ps.ko.push(n); if (d) ps.kd[n] = d; } else { if (!d && ps.d.length) this.bad('parameter without a default follows parameter with a default', t); ps.a.push(n); if (d) ps.d.push(d); }
      }
      if (fin === ')' && this.ok(':')) this.test();
      if (!this.ok(',')) break;
    }
    return ps;
  }
  def(ds) {
    const l = this.p.l; this.i++; const n = this.name(); this.need('('); const ps = this.params(')'); this.need(')'); if (this.ok('->')) this.test();
    const lp = this.lp; this.lp = 0; this.fn++; const y = this.y; this.y = false; const b = this.block('function definition', l); const gen = this.y; this.y = y; this.fn--; this.lp = lp;
    return { k: 'Def', l, n, ps, b, ds, gen };
  }
  cls(ds) {
    const l = this.p.l; this.i++; const n = this.name(); let a = []; if (this.ok('(')) a = this.args();
    const f = this.fn, lp = this.lp; this.fn = 0; this.lp = 0; const b = this.block('class definition', l); this.fn = f; this.lp = lp; return { k: 'Class', l, n, a, b, ds };
  }
  stry() {
    const l = this.p.l; this.i++; const b = this.block("'try' statement", l), hs = []; let e = null, f = null;
    while (this.is('except')) {
      const hl = this.p.l; this.i++; let t = null, n = null; if (!this.is(':')) { t = this.test(); if (this.is(',')) this.bad('multiple exception types must be parenthesized'); if (this.ok('as')) n = this.name(); }
      hs.push({ t, n, l: hl, b: this.block("'except' statement", hl) });
    }
    if (hs.length) e = this.els();
    if (this.is('finally')) { const fl = this.p.l; this.i++; f = this.block("'finally' statement", fl); }
    if (!hs.length && !f) this.bad("expected 'except' or 'finally' block");
    return { k: 'Try', l, b, hs, e, f };
  }
  simple() {
    const out = [];
    for (;;) { out.push(this.small()); if (this.ok(';')) { if (this.p.t === 'NL') break; continue; } break; }
    if (this.p.t === 'EOF') return out;
    if (this.p.t !== 'NL') {
      const a = this.k[this.i - 1], t = this.p;
      if (a.t === 'NAME' && (a.v === 'print') && (t.t === 'STR' || t.t === 'FSTR' || t.t === 'NAME' || t.t === 'NUM')) this.bad("Missing parentheses in call to 'print'. Did you mean print(...)?", a);
      this.bad();
    }
    this.i++; return out;
  }
  small() {
    const t = this.p, l = t.l;
    if (t.t === 'KW') switch (t.v) {
      case 'pass': this.i++; return { k: 'Pass', l };
      case 'break': this.i++; if (!this.lp) this.bad("'break' outside loop", t); return { k: 'Break', l };
      case 'continue': this.i++; if (!this.lp) this.bad("'continue' not properly in loop", t); return { k: 'Continue', l };
      case 'return': this.i++; if (!this.fn) this.bad("'return' outside function", t); return { k: 'Return', l, v: this.fin() ? null : this.testlist() };
      case 'raise': { this.i++; if (this.fin()) return { k: 'Raise', l, v: null }; const v = this.test(); if (this.ok('from')) this.test(); return { k: 'Raise', l, v }; }
      case 'global': case 'nonlocal': { this.i++; const ns = [this.name()]; while (this.ok(',')) ns.push(this.name()); return { k: t.v === 'global' ? 'Global' : 'Nonlocal', l, ns }; }
      case 'del': { this.i++; const ts = [this.target1()]; while (this.ok(',')) ts.push(this.target1()); return { k: 'Del', l, ts }; }
      case 'assert': { this.i++; const c = this.test(); return { k: 'Assert', l, c, m: this.ok(',') ? this.test() : null }; }
      case 'import': { this.i++; const ns = []; do { let m = this.name(); while (this.ok('.')) m += '.' + this.name(); ns.push([m, this.ok('as') ? this.name() : null]); } while (this.ok(',')); return { k: 'Import', l, ns }; }
      case 'from': {
        this.i++; const m = this.name(); if (!this.ok('import')) this.bad(); if (this.ok('*')) return { k: 'From', l, m, ns: null };
        const p = this.ok('('), ns = []; do { if (p && this.is(')')) break; ns.push([this.name(), this.ok('as') ? this.name() : null]); } while (this.ok(',')); if (p) this.need(')'); return { k: 'From', l, m, ns };
      }
    }
    const e = this.testlist(true);
    if (this.is('=')) {
      const ts = []; let v = e;
      while (this.ok('=')) { this.chk(v); ts.push(v); v = this.testlist(true); }
      return { k: 'Assign', l, ts, v };
    }
    const t2 = this.p;
    if (t2.t === 'OP' && t2.v.endsWith('=') && !['==', '!=', '<=', '>=', ':='].includes(t2.v)) {
      if (!['Name', 'Attr', 'Sub'].includes(e.k)) this.bad(`'${NOM[e.k] || 'expression'}' is an illegal expression for augmented assignment`, t);
      this.i++; return { k: 'Aug', l, t: e, op: t2.v.slice(0, -1), v: this.testlist(true) };
    }
    if (this.is(':') && ['Name', 'Attr', 'Sub'].includes(e.k) && this.k[this.i + 1].t !== 'NL') { this.i++; this.test(); return this.ok('=') ? { k: 'Assign', l, ts: [e], v: this.testlist(true) } : { k: 'Pass', l }; }
    return { k: 'Expr', l, v: e };
  }
  fin() { return this.p.t === 'NL' || this.p.t === 'EOF' || this.is(';'); }
  chk(e) { // ¿se puede asignar?
    if (e.k === 'Tuple' || e.k === 'List') return e.a.forEach(x => this.chk(x)); if (e.k === 'Star') return this.chk(e.e);
    if (!['Name', 'Attr', 'Sub'].includes(e.k)) { const t = { l: e.l, c: e.c || 0 }; if (e.k === 'Const' && (e.v === null || typeof e.v === 'boolean')) this.bad(`cannot assign to ${e.v === null ? 'None' : e.v ? 'True' : 'False'}`, t); this.bad(`cannot assign to ${NOM[e.k] || 'expression'} here. Maybe you meant '==' instead of '='?`, t); }
  }
  target1() { const e = this.postfix(); this.chk(e); return e; }
  target() {
    const l = this.p.l, one = () => { if (this.ok('*')) return { k: 'Star', l, e: this.postfix() }; return this.postfix(); };
    const e = one(); if (!this.is(',')) { this.chk(e); return e; } const a = [e]; while (this.ok(',')) { if (this.is('in')) break; a.push(one()); } const t = { k: 'Tuple', l, a }; this.chk(t); return t;
  }
  testlist(st) {
    const l = this.p.l; if (this.is('yield')) return this.yexp();
    const one = () => this.is('*') ? (this.i++, { k: 'Star', l, e: this.binop(0) }) : this.nexp();
    const e = one(); if (!this.is(',')) return e;
    const a = [e]; while (this.ok(',')) { if (this.fin() || this.is('=') || this.is(')') || this.is(':') || this.is(']') || this.is('}')) break; a.push(one()); } return { k: 'Tuple', l, a };
  }
  yexp() { const l = this.p.l; if (!this.fn) this.bad("'yield' outside function"); this.i++; this.y = true; if (this.ok('from')) return { k: 'YieldFrom', l, v: this.test() }; return { k: 'Yield', l, v: this.fin() || this.is(')') ? null : this.testlist() }; }
  nexp() {
    const e = this.test(); if (this.is(':=')) { if (e.k !== 'Name') this.bad(`cannot use assignment expressions with ${NOM[e.k] || 'expression'}`); this.i++; return { k: 'Walrus', l: e.l, n: e.n, v: this.test() }; }
    if (this.is('=') && this.cond) this.bad("invalid syntax. Maybe you meant '==' or ':=' instead of '='?", { l: e.l, c: e.c || 0 }); return e;
  }
  test() {
    if (this.is('lambda')) { const l = this.p.l; this.i++; const ps = this.params(':'); this.need(':'); const y = this.y; this.fn++; const e = this.test(); this.fn--; this.y = y; return { k: 'Lambda', l, ps, b: [{ k: 'Return', l, v: e }] }; }
    const e = this.or(); if (!this.is('if')) return e; const l = this.p.l; this.i++; const c = this.or(); if (!this.ok('else')) this.bad("expected 'else' after 'if' expression"); return { k: 'Tern', l, c, a: e, b: this.test() };
  }
  or() { let e = this.and(); while (this.is('or')) { const l = this.p.l; this.i++; e = { k: 'Or', l, a: e, b: this.and() }; } return e; }
  and() { let e = this.not(); while (this.is('and')) { const l = this.p.l; this.i++; e = { k: 'And', l, a: e, b: this.not() }; } return e; }
  not() { if (this.is('not')) { const l = this.p.l; this.i++; return { k: 'Not', l, e: this.not() }; } return this.cmp(); }
  cmp() {
    const e = this.binop(0), ops = [];
    for (;;) {
      const t = this.p; let o = null;
      if (t.t === 'OP' && ['<', '>', '==', '>=', '<=', '!='].includes(t.v)) { o = t.v; this.i++; if (o === '==' || o === '<' || o === '>') if (this.is('=')) this.bad(); }
      else if (this.is('in')) { if (this.noin) break; o = 'in'; this.i++; }
      else if (this.is('not') && this.k[this.i + 1].v === 'in') { o = 'not in'; this.i += 2; }
      else if (this.is('is')) { this.i++; o = this.ok('not') ? 'is not' : 'is'; }
      if (!o) break; ops.push([o, this.binop(0), t.l]);
    }
    return ops.length ? { k: 'Cmp', l: e.l, c: e.c, a: e, ops } : e;
  }
  binop(n) {
    if (n === PREC.length) return this.unary(); let e = this.binop(n + 1);
    while (this.p.t === 'OP' && PREC[n].includes(this.p.v)) { const t = this.p; this.i++; e = { k: 'Bin', l: t.l, c: e.c, op: t.v, a: e, b: this.binop(n + 1) }; } return e;
  }
  unary() { const t = this.p; if (t.t === 'OP' && '+-~'.includes(t.v)) { this.i++; return { k: 'Un', l: t.l, c: t.c, op: t.v, e: this.unary() }; } return this.pow(); }
  pow() { const e = this.postfix(); if (this.is('**')) { const l = this.p.l; this.i++; return { k: 'Bin', l, op: '**', a: e, b: this.unary() }; } return e; }
  postfix() {
    let e = this.atom();
    for (;;) {
      const t = this.p, l = t.l;
      if (this.ok('.')) { e = { k: 'Attr', l, c: e.c, o: e, n: this.name() }; }
      else if (this.ok('(')) e = { k: 'Call', l, c: e.c, f: e, a: this.args() };
      else if (this.ok('[')) {
        const one = () => { let a = null, b = null, s = null; if (!this.is(':')) a = this.nexp(); if (!this.ok(':')) return a; if (!this.is(':') && !this.is(']') && !this.is(',')) b = this.test(); if (this.ok(':') && !this.is(']') && !this.is(',')) s = this.test(); return { k: 'Slice', l, a, b, s }; };
        if (this.is(']')) this.bad(); let x = one(); if (this.is(',')) { const a = [x]; while (this.ok(',')) { if (this.is(']')) break; a.push(one()); } x = { k: 'Tuple', l, a }; } this.need(']'); e = { k: 'Sub', l, c: e.c, o: e, i: x };
      } else return e;
    }
  }
  args() {
    const a = []; let kw = false;
    while (!this.is(')')) {
      const t = this.p;
      if (this.ok('**')) { a.push({ t: 'kw2', e: this.test() }); kw = true; } else if (this.ok('*')) a.push({ t: 'star', e: this.test() });
      else if (t.t === 'NAME' && this.k[this.i + 1].v === '=' && this.k[this.i + 1].t === 'OP') { this.i += 2; a.push({ t: 'kw', n: t.v, e: this.test() }); kw = true; }
      else { let e = this.nexp(); if (this.is('for')) e = this.comp('Gen', e); if (this.is('=')) this.bad('expression cannot contain assignment, perhaps you meant "=="?', t); if (kw) this.bad('positional argument follows keyword argument', t); a.push({ t: 'p', e }); }
      if (!this.ok(',')) { if (!this.is(')')) { const n = this.p; if (['NAME', 'NUM', 'STR', 'FSTR'].includes(n.t)) this.bad('invalid syntax. Perhaps you forgot a comma?', t); this.bad(); } break; }
    }
    this.need(')'); return a;
  }
  comp(k, e, v) {
    const cs = [], l = e.l;
    while (this.ok('for')) { const t = this.target(); if (!this.ok('in')) this.bad(); const it = this.or(), ifs = []; while (this.ok('if')) ifs.push(this.ncond()); cs.push({ t, it, ifs }); }
    return { k, l, e, v, cs };
  }
  ncond() { return this.or(); }
  atom() {
    const t = this.p, l = t.l, c = t.c; this.i++;
    switch (t.t) {
      case 'NUM': return { k: 'Const', l, c, v: t.v };
      case 'NAME': return { k: 'Name', l, c, n: t.v };
      case 'STR': case 'FSTR': { let ps = t.t === 'STR' ? [t.v] : t.v.slice(), f = t.t === 'FSTR'; while (this.p.t === 'STR' || this.p.t === 'FSTR') { if (this.p.t === 'STR') ps.push(this.p.v); else { f = true; ps.push(...this.p.v); } this.i++; } return f ? { k: 'FStr', l, c, ps } : { k: 'Const', l, c, v: ps.join('') }; }
      case 'KW': if (t.v === 'None') return { k: 'Const', l, c, v: null }; if (t.v === 'True') return { k: 'Const', l, c, v: true }; if (t.v === 'False') return { k: 'Const', l, c, v: false }; break;
      case 'OP':
        if (t.v === '...') return { k: 'Const', l, c, v: null };
        if (t.v === '(') {
          if (this.ok(')')) return { k: 'Tuple', l, c, a: [] }; if (this.is('yield')) { const y = this.yexp(); this.need(')'); return y; }
          let e = this.testlist(); if (this.is('for')) e = this.comp('Gen', e); if (!this.is(')') && ['NAME', 'NUM', 'STR', 'FSTR'].includes(this.p.t)) this.bad('invalid syntax. Perhaps you forgot a comma?', t); this.need(')'); return e.k === 'Tuple' ? e : Object.assign({}, e, { par: 1 });
        }
        if (t.v === '[') {
          if (this.ok(']')) return { k: 'List', l, c, a: [] }; const a = [this.item()]; if (this.is('for')) { const r = this.comp('LComp', a[0]); this.need(']'); return r; }
          while (this.ok(',')) { if (this.is(']')) break; a.push(this.item()); } if (!this.is(']') && ['NAME', 'NUM', 'STR', 'FSTR'].includes(this.p.t)) this.bad('invalid syntax. Perhaps you forgot a comma?', t); this.need(']'); return { k: 'List', l, c, a };
        }
        if (t.v === '{') {
          if (this.ok('}')) return { k: 'Dict', l, c, a: [] };
          const di = () => { if (this.ok('**')) return [null, this.binop(0)]; const k = this.item(); if (this.ok(':')) return [k, this.test()]; return k; };
          const f = di(); if (!Array.isArray(f)) { if (this.is('for')) { const r = this.comp('SComp', f); this.need('}'); return r; } const a = [f]; while (this.ok(',')) { if (this.is('}')) break; a.push(this.item()); } this.need('}'); return { k: 'Set', l, c, a }; }
          if (this.is('for')) { const r = this.comp('DComp', f[0], f[1]); this.need('}'); return r; }
          const a = [f]; while (this.ok(',')) { if (this.is('}')) break; const x = di(); if (!Array.isArray(x)) this.bad("':' expected after dictionary key"); a.push(x); } if (!this.is('}') && ['NAME', 'NUM', 'STR', 'FSTR'].includes(this.p.t)) this.bad('invalid syntax. Perhaps you forgot a comma?', t); this.need('}'); return { k: 'Dict', l, c, a };
        }
    }
    this.i--; this.bad();
  }
  item() { const l = this.p.l; return this.ok('*') ? { k: 'Star', l, e: this.binop(0) } : this.nexp(); }
}
const NOM = { Call: 'function call', Const: 'literal', Bin: 'expression', Cmp: 'comparison', FStr: 'f-string expression', Un: 'expression', Lambda: 'lambda', Tern: 'conditional expression', List: 'list', Dict: 'dict literal', Or: 'expression', And: 'expression', Not: 'expression' };
{ // '=' dentro de una condición: mensaje específico
  for (const m of ['sif']) { const o = Parser.prototype[m]; Parser.prototype[m] = function () { const ne = this.nexp; this.nexp = function () { this.nexp = ne; this.cond = 1; const r = ne.call(this); this.cond = 0; delete this.nexp; return r; }; return o.call(this); }; }
}
function parse(src) {
  let tk; try { tk = lex(src); } catch (e) {
    // Como CPython: si hay un error de sintaxis antes del paréntesis sin cerrar, manda el primero
    if (e.abierto) { const ts = e.abierto.filter(t => t.l < e.line); if (ts.length) { let ok = true, er; try { const u = ts[ts.length - 1]; new Parser(ts.concat([{ t: 'NL', v: '', l: u.l, c: 0 }, { t: 'EOF', v: '', l: u.l, c: 0 }])).module(); } catch (x) { er = x; ok = false; } if (!ok && er instanceof PyErr && er.line < e.line && !/indented block/.test(er.exc.args[0])) throw er; } }
    throw e;
  }
  return new Parser(tk).module();
}

/* ───────────── Ámbitos ───────────── */
class Env { constructor(parent, glob, tipo, loc) { this.v = new Map(); this.parent = parent; this.g = glob || this; this.tipo = tipo; this.loc = loc || null; this.gl = null; this.nl = null; } }
function asignados(b, out, gl, nl) {
  const tg = e => { if (e.k === 'Name') out.add(e.n); else if (e.k === 'Tuple' || e.k === 'List') e.a.forEach(tg); else if (e.k === 'Star') tg(e.e); };
  const wal = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) return e.forEach(wal); if (e.k === 'Walrus') out.add(e.n); if (e.k === 'Lambda') return; for (const x in e) if (typeof e[x] === 'object') wal(e[x]); };
  const st = s => {
    switch (s.k) {
      case 'Assign': s.ts.forEach(tg); wal(s.v); break; case 'Aug': tg(s.t); break; case 'For': tg(s.t); s.b.forEach(st); (s.e || []).forEach(st); break;
      case 'While': case 'If': wal(s.c); s.b.forEach(st); (s.e || []).forEach(st); break; case 'Def': case 'Class': out.add(s.n); break;
      case 'With': s.its.forEach(i => i.t && tg(i.t)); s.b.forEach(st); break; case 'Del': s.ts.forEach(tg); break; case 'Expr': case 'Return': wal(s.v); break;
      case 'Try': s.b.forEach(st); s.hs.forEach(h => { if (h.n) out.add(h.n); h.b.forEach(st); }); (s.e || []).forEach(st); (s.f || []).forEach(st); break;
      case 'Import': s.ns.forEach(([m, a]) => out.add(a || m.split('.')[0])); break; case 'From': (s.ns || []).forEach(([m, a]) => out.add(a || m)); break;
      case 'Global': s.ns.forEach(n => gl.add(n)); break; case 'Nonlocal': s.ns.forEach(n => nl.add(n)); break;
    }
  };
  b.forEach(st);
}

/* ───────────── Texto de números ───────────── */
function reprF(v) {
  if (Number.isNaN(v)) return 'nan'; if (!isFinite(v)) return v > 0 ? 'inf' : '-inf'; if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
  const [m, ex] = Math.abs(v).toExponential().split('e'), e = +ex, d = m.replace('.', ''), s = v < 0 ? '-' : '';
  if (e < -4 || e >= 16) return s + d[0] + (d.length > 1 ? '.' + d.slice(1) : '') + 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0');
  if (e < 0) return s + '0.' + '0'.repeat(-e - 1) + d; if (d.length <= e + 1) return s + d + '0'.repeat(e + 1 - d.length) + '.0'; return s + d.slice(0, e + 1) + '.' + d.slice(e + 1);
}
function fix(v, p) { // como '%.pf' con redondeo exacto mitad-a-par
  const a = Math.abs(v), s = (v < 0 || Object.is(v, -0)) ? '-' : ''; if (a >= 1e21) return s + BigInt(a).toString() + (p ? '.' + '0'.repeat(p) : ''); p = Math.min(p, 99);
  let r = a.toFixed(p); const x = a.toFixed(100), dot = x.indexOf('.'), cola = x.slice(dot + 1 + p);
  if (/^50*$/.test(cola)) { const base = p ? x.slice(0, dot + 1 + p) : x.slice(0, dot); if (+base[base.length - 1] % 2 === 0) r = base; } return s + r;
}
const reprS = s => { const q = s.includes("'") && !s.includes('"') ? '"' : "'"; return q + s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(q === "'" ? /'/g : /\u0000(?!)/g, "\\'").replace(/[\x00-\x1f\x7f]/g, c => '\\x' + c.charCodeAt(0).toString(16).padStart(2, '0')) + q; };
function expo(v, p) { let [m, e] = v.toExponential(p).split('e'); return m + 'e' + e[0] + e.slice(1).padStart(2, '0'); }
function fmt(v, sp, vm) {
  const m = /^(?:(.)?([<>=^]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([a-zA-Z%])?$/su.exec(sp); if (!m) thr('ValueError', `Invalid format specifier '${sp}' for object of type '${tn(v)}'`);
  let [, fill, al, sg, alt, z, w, th, pr, ty] = m; let s, sig = ''; w = +w || 0;
  if (typeof v === 'string') { if (ty && ty !== 's') thr('ValueError', `Unknown format code '${ty}' for object of type 'str'`); s = pr !== undefined ? v.slice(0, +pr) : v; al = al || (z ? '<' : '<'); if (z && !fill) fill = '0'; }
  else {
    const fl = v instanceof F || 'eEfFgG%'.includes(ty || '_');
    if (fl) {
      const x = toF(v), a = Math.abs(x); if (ty && 'dbxXoc'.includes(ty)) thr('ValueError', `Unknown format code '${ty}' for object of type 'float'`); if (x < 0 || Object.is(x, -0)) sig = '-';
      if (!isFinite(x)) s = Number.isNaN(x) ? 'nan' : 'inf';
      else if (ty === 'f' || ty === 'F') s = fix(a, pr === undefined ? 6 : +pr); else if (ty === '%') s = fix(a * 100, pr === undefined ? 6 : +pr) + '%'; else if (ty === 'e' || ty === 'E') { s = expo(a, pr === undefined ? 6 : +pr); if (ty === 'E') s = s.toUpperCase(); }
      else if (!ty && pr === undefined) s = reprF(a);
      else { const P = Math.max(1, pr === undefined ? 6 : +pr); const ex = a === 0 ? 0 : +a.toExponential(P - 1).split('e')[1]; if (ex < -4 || ex >= P - (ty ? 0 : 1) + (ty ? 0 : 1) * 0) { s = expo(a, P - 1); s = s.replace(/\.?0+e/, 'e'); } else { s = fix(a, P - 1 - ex); if (s.includes('.')) s = s.replace(/\.?0+$/, ''); if (!ty && !s.includes('.')) s += '.0'; } }
    } else {
      if (pr !== undefined) thr('ValueError', 'Precision not allowed in integer format specifier'); let b = BigInt(v); if (b < 0n) { sig = '-'; b = -b; } if (ty === 's') thr('ValueError', "Unknown format code 's' for object of type 'int'");
      s = ty === 'b' ? b.toString(2) : ty === 'o' ? b.toString(8) : ty === 'x' ? b.toString(16) : ty === 'X' ? b.toString(16).toUpperCase() : ty === 'c' ? String.fromCodePoint(Number(b)) : b.toString(); if (alt && 'box'.includes(ty || '_')) sig += '0' + ty;
    }
    if (th) s = s.replace(/^\d+/, d => d.replace(/\B(?=(\d{3})+(?!\d))/g, th)); if (sg && sg !== '-' && sig[0] !== '-') sig = sg + sig; if (z && !al) { al = '='; fill = fill || '0'; } al = al || '>';
  }
  const len = chars(s).length + sig.length, pad = Math.max(0, w - len), f = fill || ' ';
  if (al === '<') return sig + s + f.repeat(pad); if (al === '=') return sig + f.repeat(pad) + s; if (al === '^') { const l = pad >> 1; return f.repeat(l) + sig + s + f.repeat(pad - l); } return f.repeat(pad) + sig + s;
}

/* ───────────── Claves de dict/set ───────────── */
let ids = 0; const idm = new WeakMap(); const idOf = o => { if (!idm.has(o)) idm.set(o, ++ids); return idm.get(o); };
function key(v) {
  switch (typeof v) { case 'string': return 's' + v; case 'number': return 'n' + (v + 0 || 0); case 'bigint': return 'n' + v; case 'boolean': return v ? 'n1' : 'n0'; }
  if (v === null) return 'N'; if (v instanceof F) return Number.isInteger(v.v) ? 'n' + BigInt(v.v) : 'f' + v.v; if (v instanceof PyTuple) return 't' + JSON.stringify(v.a.map(key));
  if (v instanceof PyList || v instanceof PyDict || v instanceof PySet) thr('TypeError', `unhashable type: '${tn(v)}'`);
  if (v instanceof PyObj && find(v.cls, '__eq__') && !find(v.cls, '__hash__')) thr('TypeError', `unhashable type: '${v.cls.name}'`); return 'o' + idOf(v);
}
function find(c, n) { for (const k of c.mro) if (k.d.has(n)) return k.d.get(n); return undefined; }
const setd = (d, k, v) => { const h = key(k), e = d.m.get(h); if (e) e[1] = v; else d.m.set(h, [k, v]); };
const addS = (s, k) => { const h = key(k); if (!s.m.has(h)) s.m.set(h, k); };
const dictDe = o => { const d = new PyDict; for (const k in o) setd(d, k, o[k]); return d; };

/* ───────────── Máquina ───────────── */
const BINN = { '+': '__add__', '-': '__sub__', '*': '__mul__', '/': '__truediv__', '//': '__floordiv__', '%': '__mod__', '**': '__pow__', '@': '__matmul__', '&': '__and__', '|': '__or__', '^': '__xor__', '<<': '__lshift__', '>>': '__rshift__' };
const CMPN = { '<': '__lt__', '>': '__gt__', '<=': '__le__', '>=': '__ge__', '==': '__eq__', '!=': '__ne__' }, SWAP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
const TICK = { t: 'tick' };

class Py {
  constructor(o) { this.salida = o.salida || (() => { }); this.extra = o.globales || {}; this.line = 0; this.steps = 0; this.depth = 0; this.max = o.max || 300; this.cur = []; this.rnd = o.rnd || Math.random; }
  *ejecutar(src) {
    const arb = parse(src); const g = new Env(null, null, 'mod'); this.glob = g; g.v.set('__name__', '__main__'); for (const k in this.extra) g.v.set(k, this.extra[k]);
    try { yield* this.bloque(arb, g); } catch (e) { if (e instanceof RangeError) { throw new PyErr(mkExc(EXC.RecursionError, ['maximum recursion depth exceeded']), this.line); } throw e; }
  }
  *bloque(b, env) { for (let i = 0; i < b.length; i++) { const r = yield* this.ex(b[i], env); if (r) return r; } }
  *ex(s, env) {
    this.line = s.l; if (++this.steps % 64 === 0) yield TICK;
    try { return yield* this.ex2(s, env); } catch (e) {
      if (e instanceof PyErr) { if (!e.line) e.line = this.line; if (!e.tb) e.tb = []; } else if (e instanceof RangeError) { const p = new PyErr(mkExc(EXC.RecursionError, ['maximum recursion depth exceeded']), s.l); throw p; }
      throw e;
    }
  }
  *ex2(s, env) {
    switch (s.k) {
      case 'Expr': yield* this.ev(s.v, env); return;
      case 'Assign': { const v = yield* this.ev(s.v, env); for (const t of s.ts) yield* this.asig(t, v, env); return; }
      case 'Aug': {
        let o, i, cur; const t = s.t;
        if (t.k === 'Name') cur = this.busca(t.n, env); else if (t.k === 'Attr') { o = yield* this.ev(t.o, env); cur = yield* this.attr(o, t.n); } else { o = yield* this.ev(t.o, env); i = yield* this.ev(t.i, env); cur = yield* this.item(o, i); }
        const v = yield* this.ev(s.v, env); this.line = s.l; let r;
        if (cur instanceof PyList && s.op === '+') { const it = yield* this.lista(v); cur.a.push(...it); r = cur; }
        else if (cur instanceof PyObj && find(cur.cls, BINN[s.op].replace('__', '__i'))) r = yield* this.call(yield* this.attr(cur, BINN[s.op].replace('__', '__i')), [v]); else r = yield* this.bin(s.op, cur, v, true);
        if (t.k === 'Name') this.pon(t.n, r, env); else if (t.k === 'Attr') yield* this.setattr(o, t.n, r); else yield* this.setitem(o, i, r); return;
      }
      case 'If': { const c = yield* this.ev(s.c, env); if (yield* this.truth(c)) return yield* this.bloque(s.b, env); if (s.e) return yield* this.bloque(s.e, env); return; }
      case 'While':
        for (;;) {
          this.line = s.l; if (++this.steps % 64 === 0) yield TICK; const c = yield* this.ev(s.c, env); if (!(yield* this.truth(c))) break;
          const r = yield* this.bloque(s.b, env); if (r) { if (r === BRK) return; if (r !== CNT) return r; }
        }
        if (s.e) return yield* this.bloque(s.e, env); return;
      case 'For': {
        const it = yield* this.iter(yield* this.ev(s.it, env));
        for (;;) {
          this.line = s.l; if (++this.steps % 64 === 0) yield TICK; const v = yield* this.next(it); if (v === STOP) break; yield* this.asig(s.t, v, env);
          const r = yield* this.bloque(s.b, env); if (r) { if (r === BRK) return; if (r !== CNT) return r; }
        }
        if (s.e) return yield* this.bloque(s.e, env); return;
      }
      case 'Pass': return; case 'Break': return BRK; case 'Continue': return CNT;
      case 'Return': return new Ret(s.v ? yield* this.ev(s.v, env) : null);
      case 'Def': { let f = yield* this.mkf(s, env); for (let i = s.ds.length - 1; i >= 0; i--) f = yield* this.call(yield* this.ev(s.ds[i], env), [f]); this.pon(s.n, f, env); return; }
      case 'Class': {
        const bs = []; for (const a of s.a) if (a.t === 'p') { const b = yield* this.ev(a.e, env); if (!(b instanceof PyClass)) thr('TypeError', 'bases must be types'); if (b.ctor && b !== T.object && !sub(b, T.BaseException)) thr('TypeError', `heredar de '${b.name}' no está disponible en KONBOT`); bs.push(b); }
        const e = new Env(env, env.g, 'cls'); const c = new PyClass(s.n, bs.length ? bs : [T.object], e.v); yield* this.bloque(s.b, e); for (const f of e.v.values()) { const g = f instanceof Stat || f instanceof ClsM ? f.f : f instanceof Prop ? f.g : f; if (g instanceof PyFunc && !g.cls) g.cls = c; if (f instanceof Prop && f.s instanceof PyFunc) f.s.cls = c; }
        let r = c; for (let i = s.ds.length - 1; i >= 0; i--) r = yield* this.call(yield* this.ev(s.ds[i], env), [r]); this.pon(s.n, r, env); return;
      }
      case 'Try': {
        let r, pend = null;
        try {
          try { r = yield* this.bloque(s.b, env); if (!r && s.e) r = yield* this.bloque(s.e, env); }
          catch (e) {
            if (!(e instanceof PyErr) || e.fatal) throw e; if (!e.line) e.line = this.line; let h = null;
            for (const x of s.hs) { if (!x.t) { h = x; break; } const t = yield* this.ev(x.t, env); if ((t instanceof PyTuple ? t.a : [t]).some(c => c instanceof PyClass && sub(e.exc.cls, c))) { h = x; break; } }
            if (!h) throw e; if (h.n) this.pon(h.n, e.exc, env); this.cur.push(e); const d = this.depth; try { r = yield* this.bloque(h.b, env); } finally { this.cur.pop(); } if (h.n) env.v.delete(h.n);
          }
        } catch (e) { if (!s.f || !(e instanceof PyErr) || e.fatal) throw e; pend = e; }
        if (s.f) { const q = yield* this.bloque(s.f, env); if (q) return q; } if (pend) throw pend; return r;
      }
      case 'Raise': {
        if (!s.v) { if (this.cur.length) throw this.cur[this.cur.length - 1]; thr('RuntimeError', 'No active exception to reraise'); }
        let v = yield* this.ev(s.v, env); if (v instanceof PyClass && sub(v, T.BaseException)) v = yield* this.call(v, []); if (!(v instanceof PyObj && sub(v.cls, T.BaseException))) thr('TypeError', 'exceptions must derive from BaseException'); throw new PyErr(v, s.l);
      }
      case 'Assert': if (!(yield* this.truth(yield* this.ev(s.c, env)))) { const a = s.m ? [yield* this.ev(s.m, env)] : []; throw new PyErr(mkExc(EXC.AssertionError, a), s.l); } return;
      case 'Global': (env.gl = env.gl || new Set); s.ns.forEach(n => env.gl.add(n)); return; case 'Nonlocal': return;
      case 'Del': for (const t of s.ts) {
        if (t.k === 'Name') { if (!env.v.delete(t.n)) thr('NameError', `name '${t.n}' is not defined`); } else if (t.k === 'Attr') { const o = yield* this.ev(t.o, env); if (!(o.d && o.d.delete(t.n))) thr('AttributeError', `'${tn(o)}' object has no attribute '${t.n}'`); }
        else { const o = yield* this.ev(t.o, env), i = yield* this.ev(t.i, env); if (o instanceof PyDict) { if (!o.m.delete(key(i))) throw new PyErr(mkExc(EXC.KeyError, [i])); } else if (o instanceof PyList) { if (i instanceof PySlice) { const ix = new Set(rebana(i, o.a.length)); o.a = o.a.filter((_, j) => !ix.has(j)); } else o.a.splice(this.idx(i, o.a.length, 'list assignment', 'list'), 1); } else if (o instanceof PyObj) yield* this.call(yield* this.attr(o, '__delitem__'), [i]); else thr('TypeError', `'${tn(o)}' object doesn't support item deletion`); }
      } return;
      case 'Import': for (const [m, a] of s.ns) this.pon(a || m, this.modulo(m), env); return;
      case 'From': { const m = this.modulo(s.m); if (!s.ns) { for (const [k, v] of m.d) this.pon(k, v, env); return; } for (const [n, a] of s.ns) { if (!m.d.has(n)) thr('ImportError', `cannot import name '${n}' from '${s.m}' (unknown location)`); this.pon(a || n, m.d.get(n), env); } return; }
      case 'With': return yield* this.conW(s, 0, env);
    }
    throw new Error('sentencia ' + s.k);
  }
  *conW(s, i, env) {
    if (i === s.its.length) return yield* this.bloque(s.b, env); const it = s.its[i], o = yield* this.ev(it.e, env); if (!(o instanceof PyObj) || !find(o.cls, '__enter__')) thr('TypeError', `'${tn(o)}' object does not support the context manager protocol`);
    const v = yield* this.call(yield* this.attr(o, '__enter__'), []); if (it.t) yield* this.asig(it.t, v, env); let r;
    try { r = yield* this.conW(s, i + 1, env); } catch (e) { if (!(e instanceof PyErr) || e.fatal) throw e; if (yield* this.truth(yield* this.call(yield* this.attr(o, '__exit__'), [e.exc.cls, e.exc, null]))) return; throw e; }
    yield* this.call(yield* this.attr(o, '__exit__'), [null, null, null]); return r;
  }
  modulo(m) {
    if (MODS[m]) return this['m_' + m] || (this['m_' + m] = new PyModule(m, MODS[m](this)));
    if (this.extra[m]) return new PyModule(m, new Map([[m, this.extra[m]], ...(this.extra[m].d || [])]));
    if (['os', 'sys', 'subprocess', 'socket', 'shutil', 'pathlib', 'urllib', 'requests', 'http', 'ctypes', 'io', 'importlib', 'builtins'].includes(m.split('.')[0])) thr('ImportError', `el módulo '${m}' está bloqueado: KON corre en un entorno aislado`);
    thr('ModuleNotFoundError', `No module named '${m}'`);
  }
  busca(n, env) {
    if (env.gl && env.gl.has(n)) { if (env.g.v.has(n)) return env.g.v.get(n); } else for (let e = env; e; e = e.parent) {
      if (e !== env && e.tipo === 'cls') continue; if (e.v.has(n)) return e.v.get(n);
      if (e.tipo === 'fn' && e.loc.has(n)) { if (e === env || env.tipo === 'comp') thr('UnboundLocalError', `cannot access local variable '${n}' where it is not associated with a value`); thr('NameError', `cannot access free variable '${n}' where it is not associated with a value in enclosing scope`); }
    }
    if (BI.has(n)) return BI.get(n); const e = mkExc(EXC.NameError, [`name '${n}' is not defined`]); e.nombre = n; e.cerca = this.parecido(n, env); throw new PyErr(e);
  }
  parecido(n, env) { const c = new Set(BI.keys()); for (let e = env; e; e = e.parent) for (const k of e.v.keys()) c.add(k); return cercano(n, [...c]); }
  pon(n, v, env) {
    if (env.gl && env.gl.has(n)) { env.g.v.set(n, v); return; }
    if (env.nl && env.nl.has(n)) { for (let e = env.parent; e; e = e.parent) if (e.tipo === 'fn' && e.loc.has(n)) { e.v.set(n, v); return; } }
    if (env.tipo === 'comp' && !env.loc.has(n)) return this.pon(n, v, env.parent); env.v.set(n, v);
  }
  *asig(t, v, env) {
    switch (t.k) {
      case 'Name': this.pon(t.n, v, env); return; case 'Attr': yield* this.setattr(yield* this.ev(t.o, env), t.n, v); return;
      case 'Sub': { const o = yield* this.ev(t.o, env); yield* this.setitem(o, yield* this.ev(t.i, env), v); return; }
      case 'Tuple': case 'List': {
        if (!iterable(v)) thr('TypeError', `cannot unpack non-iterable ${tn(v)} object`); const a = yield* this.lista(v), n = t.a.length, st = t.a.findIndex(x => x.k === 'Star');
        if (st < 0) { if (a.length < n) thr('ValueError', `not enough values to unpack (expected ${n}, got ${a.length})`); if (a.length > n) thr('ValueError', `too many values to unpack (expected ${n})`); for (let i = 0; i < n; i++) yield* this.asig(t.a[i], a[i], env); return; }
        if (a.length < n - 1) thr('ValueError', `not enough values to unpack (expected at least ${n - 1}, got ${a.length})`); const tail = n - st - 1; for (let i = 0; i < st; i++) yield* this.asig(t.a[i], a[i], env); yield* this.asig(t.a[st].e, new PyList(a.slice(st, a.length - tail)), env); for (let i = 0; i < tail; i++) yield* this.asig(t.a[st + 1 + i], a[a.length - tail + i], env); return;
      }
    }
  }
  *mkf(s, env) { const d = []; for (const x of s.ps.d) d.push(yield* this.ev(x, env)); const kd = {}; for (const k in s.ps.kd) kd[k] = yield* this.ev(s.ps.kd[k], env); if (!s.loc) { s.gl = new Set; s.nl = new Set; s.loc = new Set([...s.ps.a, ...s.ps.ko]); if (s.ps.va) s.loc.add(s.ps.va); if (s.ps.kw) s.loc.add(s.ps.kw); asignados(s.b, s.loc, s.gl, s.nl); s.gl.forEach(n => s.loc.delete(n)); s.nl.forEach(n => s.loc.delete(n)); } return new PyFunc(s.n || '<lambda>', s, env, d, kd); }

  /* Expresiones */
  *ev(e, env) {
    switch (e.k) {
      case 'Const': return e.v; case 'Name': return this.busca(e.n, env);
      case 'Call': {
        if (e.f.k === 'Name' && e.f.n === 'super' && !e.a.length) { let x = env; while (x && x.tipo !== 'fn') x = x.parent; if (!x || !x.fn.cls) thr('RuntimeError', 'super(): no arguments'); return new Super(x.fn.cls, x.v.get(x.fn.node.ps.a[0])); }
        const f = yield* this.ev(e.f, env), a = []; let kw = null;
        for (const x of e.a) { const v = yield* this.ev(x.e, env); if (x.t === 'p') a.push(v); else if (x.t === 'star') a.push(...yield* this.lista(v)); else if (x.t === 'kw') (kw = kw || {})[x.n] = v; else { kw = kw || {}; for (const [k, w] of v.m.values()) kw[k] = w; } }
        this.line = e.l; return yield* this.call(f, a, kw);
      }
      case 'Attr': { const o = yield* this.ev(e.o, env); return yield* this.attr(o, e.n); }
      case 'Bin': { const a = yield* this.ev(e.a, env), b = yield* this.ev(e.b, env); return yield* this.bin(e.op, a, b); }
      case 'Cmp': { let a = yield* this.ev(e.a, env), r = true; for (const [o, x] of e.ops) { const b = yield* this.ev(x, env); r = yield* this.cmp(o, a, b); if (!(yield* this.truth(r))) return r; a = b; } return r; }
      case 'And': { const a = yield* this.ev(e.a, env); return (yield* this.truth(a)) ? yield* this.ev(e.b, env) : a; }
      case 'Or': { const a = yield* this.ev(e.a, env); return (yield* this.truth(a)) ? a : yield* this.ev(e.b, env); }
      case 'Not': return !(yield* this.truth(yield* this.ev(e.e, env)));
      case 'Un': { const v = yield* this.ev(e.e, env); if (v instanceof PyObj) return yield* this.call(yield* this.attr(v, { '-': '__neg__', '+': '__pos__', '~': '__invert__' }[e.op]), []); if (!isNum(v) || (e.op === '~' && v instanceof F)) thr('TypeError', `bad operand type for unary ${e.op}: '${tn(v)}'`); if (e.op === '+') return iv(v); if (e.op === '~') return norm(~BigInt(v)); return v instanceof F ? new F(-v.v) : typeof v === 'bigint' ? norm(-v) : 0 - v; }
      case 'Tern': return (yield* this.truth(yield* this.ev(e.c, env))) ? yield* this.ev(e.a, env) : yield* this.ev(e.b, env);
      case 'Tuple': return new PyTuple(yield* this.evs(e.a, env)); case 'List': return new PyList(yield* this.evs(e.a, env)); case 'Set': { const s = new PySet; for (const v of yield* this.evs(e.a, env)) addS(s, v); return s; }
      case 'Dict': { const d = new PyDict; for (const [k, v] of e.a) { if (!k) { const o = yield* this.ev(v, env); if (!(o instanceof PyDict)) thr('TypeError', `'${tn(o)}' object is not a mapping`); for (const [a, b] of o.m.values()) setd(d, a, b); } else { const kk = yield* this.ev(k, env); setd(d, kk, yield* this.ev(v, env)); } } return d; }
      case 'Sub': { const o = yield* this.ev(e.o, env), i = yield* this.ev(e.i, env); this.line = e.l; return yield* this.item(o, i); }
      case 'Slice': return new PySlice(e.a ? yield* this.ev(e.a, env) : null, e.b ? yield* this.ev(e.b, env) : null, e.s ? yield* this.ev(e.s, env) : null);
      case 'FStr': return yield* this.fstr(e.ps, env);
      case 'Lambda': return yield* this.mkf(e, env);
      case 'Walrus': { const v = yield* this.ev(e.v, env); this.pon(e.n, v, env); return v; }
      case 'LComp': { const a = []; yield* this.comp(e, env, function* (en) { a.push(yield* this.ev(e.e, en)); }); return new PyList(a); }
      case 'SComp': { const s = new PySet; yield* this.comp(e, env, function* (en) { addS(s, yield* this.ev(e.e, en)); }); return s; }
      case 'DComp': { const d = new PyDict; yield* this.comp(e, env, function* (en) { const k = yield* this.ev(e.e, en); setd(d, k, yield* this.ev(e.v, en)); }); return d; }
      case 'Gen': { const me = this; return this.mkgen((function* () { yield* me.comp(e, env, function* (en) { yield { y: yield* me.ev(e.e, en) }; }); })()); }
      case 'Yield': { const v = e.v ? yield* this.ev(e.v, env) : null; return yield { y: v }; }
      case 'YieldFrom': { const it = yield* this.iter(yield* this.ev(e.v, env)); for (;;) { const v = yield* this.next(it); if (v === STOP) return it.ret === undefined ? null : it.ret; yield { y: v }; } }
      case 'Star': throw synt("can't use starred expression here", e.l, 0);
    }
    throw new Error('expresión ' + e.k);
  }
  *evs(a, env) { const r = []; for (const x of a) if (x.k === 'Star') r.push(...yield* this.lista(yield* this.ev(x.e, env))); else r.push(yield* this.ev(x, env)); return r; }
  *comp(e, env, f) {
    if (!e.loc) { e.loc = new Set; const tg = t => { if (t.k === 'Name') e.loc.add(t.n); else if (t.a) t.a.forEach(tg); else if (t.e) tg(t.e); }; e.cs.forEach(c => tg(c.t)); }
    const en = new Env(env, env.g, 'comp', e.loc), me = this;
    yield* (function* go(i) {
      if (i === e.cs.length) { if (++me.steps % 64 === 0) yield TICK; yield* f.call(me, en); return; } const c = e.cs[i], it = yield* me.iter(yield* me.ev(c.it, i ? en : env));
      sig: for (;;) { const v = yield* me.next(it); if (v === STOP) return; yield* me.asig(c.t, v, en); for (const q of c.ifs) if (!(yield* me.truth(yield* me.ev(q, en)))) continue sig; yield* go(i + 1); }
    })(0);
  }
  *fstr(ps, env) {
    let s = ''; for (const p of ps) {
      if (typeof p === 'string') { s += p; continue; } let v = yield* this.ev(p.e, env); if (p.dbg) s += p.dbg;
      if (p.conv === 'r') v = yield* this.repr(v); else if (p.conv === 's') v = yield* this.str(v); s += yield* this.format(v, p.spec ? yield* this.fstr(p.spec, env) : '');
    } return s;
  }
  *format(v, sp) { if (v instanceof PyObj && find(v.cls, '__format__')) return yield* this.call(yield* this.attr(v, '__format__'), [sp]); if (!sp) return yield* this.str(v); if (typeof v === 'string' || isNum(v)) return fmt(typeof v === 'boolean' ? +v : v, sp, this); thr('TypeError', `unsupported format string passed to ${tn(v)}.__format__`); }
  mkgen(g) {
    const it = new PyIter('generator', function* () { if (it.fin) return STOP; let s; const env = it.env_; it.env_ = undefined; let r = g.next(env); for (;;) { if (r.done) { it.fin = true; it.ret = r.value instanceof Ret ? r.value.v : null; return STOP; } if (r.value && 'y' in r.value) return r.value.y; s = yield r.value; r = g.next(s); } }); return it;
  }

  /* Llamadas */
  *call(f, a, kw) {
    if (f instanceof Bound) return yield* this.call(f.f, [f.self, ...a], kw);
    if (f instanceof Builtin) { let r = f.fn(this, a, kw || {}); if (isGen(r)) r = yield* r; return r === undefined ? null : r; }
    if (f instanceof PyFunc) {
      const ps = f.node.ps, env = new Env(f.env, f.env.g, 'fn', f.node.loc), v = env.v, n = ps.a.length; env.gl = f.node.gl.size ? f.node.gl : null; env.nl = f.node.nl.size ? f.node.nl : null; env.fn = f; const nm = (f.cls ? f.cls.name + '.' : '') + f.name + '()';
      if (a.length > n && !ps.va) { const nd = ps.d.length; thr('TypeError', `${nm} takes ${nd ? `from ${n - nd} to ${n} positional arguments` : `${n} positional argument${n === 1 ? '' : 's'}`} but ${a.length} ${a.length === 1 ? 'was' : 'were'} given`); }
      for (let i = 0; i < Math.min(n, a.length); i++) v.set(ps.a[i], a[i]); if (ps.va) v.set(ps.va, new PyTuple(a.slice(n))); const ex = ps.kw ? new PyDict : null;
      if (kw) for (const k in kw) { if (ps.a.includes(k) || ps.ko.includes(k)) { if (v.has(k)) thr('TypeError', `${nm} got multiple values for argument '${k}'`); v.set(k, kw[k]); } else if (ex) setd(ex, k, kw[k]); else thr('TypeError', `${nm} got an unexpected keyword argument '${k}'`); } if (ex) v.set(ps.kw, ex);
      const mis = []; for (let i = 0; i < n; i++) if (!v.has(ps.a[i])) { const d = i - (n - f.defs.length); if (d >= 0) v.set(ps.a[i], f.defs[d]); else mis.push(ps.a[i]); } if (mis.length) thr('TypeError', `${nm} missing ${mis.length} required positional argument${mis.length > 1 ? 's' : ''}: ${junta(mis)}`);
      const mk = []; for (const k of ps.ko) if (!v.has(k)) { if (k in f.kwdefs) v.set(k, f.kwdefs[k]); else mk.push(k); } if (mk.length) thr('TypeError', `${nm} missing ${mk.length} required keyword-only argument${mk.length > 1 ? 's' : ''}: ${junta(mk)}`);
      if (f.node.gen) return this.mkgen(this.bloque(f.node.b, env));
      if (this.depth >= this.max) thr('RecursionError', 'maximum recursion depth exceeded'); this.depth++; const ln = this.line;
      try { const r = yield* this.bloque(f.node.b, env); this.line = ln; return r ? r.v : null; } finally { this.depth--; }
    }
    if (f instanceof PyClass) {
      if (f.ctor) { let r = f.ctor(this, a, kw || {}); if (isGen(r)) r = yield* r; return r; }
      const o = new PyObj(f), ex = sub(f, T.BaseException); if (ex) o.args = a; const ini = find(f, '__init__');
      if (ini) { const r = yield* this.call(ini, [o, ...a], kw); if (r !== null) thr('TypeError', `__init__() should return None, not '${tn(r)}'`); } else if (!ex && (a.length || kw)) thr('TypeError', `${f.name}() takes no arguments`); return o;
    }
    if (f instanceof PyObj && find(f.cls, '__call__')) return yield* this.call(yield* this.attr(f, '__call__'), a, kw); thr('TypeError', `'${tn(f)}' object is not callable`);
  }
  *attr(o, n) {
    if (o instanceof PyObj) {
      const c = find(o.cls, n); if (c instanceof Prop) return yield* this.call(c.g, [o]); if (o.d.has(n)) return o.d.get(n); if (c !== undefined) return liga(c, o, o.cls);
      if (n === '__class__') return o.cls; if (n === '__dict__') { const d = new PyDict; for (const [k, v] of o.d) setd(d, k, v); return d; } if (o.args && n === 'args') return new PyTuple(o.args); if (o.args && n === 'with_traceback') return new Builtin(n, () => o);
      const ga = find(o.cls, '__getattr__'); if (ga) return yield* this.call(ga, [o, n]); const e = mkExc(EXC.AttributeError, [`'${o.cls.name}' object has no attribute '${n}'`]); e.cerca = cercano(n, [...o.d.keys(), ...o.cls.mro.flatMap(k => [...k.d.keys()])]); throw new PyErr(e);
    }
    if (o instanceof Super) { const m = (o.self instanceof PyClass ? o.self : o.self.cls).mro; for (let i = m.indexOf(o.cls) + 1; i < m.length; i++) if (m[i].d.has(n)) return liga(m[i].d.get(n), o.self, m[i]); if (n === '__init__') return new Builtin(n, (vm, a) => { if (o.self.args) o.self.args = a; return null; }); thr('AttributeError', `'super' object has no attribute '${n}'`); }
    if (o instanceof PyClass) { const c = find(o, n); if (c !== undefined) return c instanceof Stat ? c.f : c instanceof ClsM ? new Bound(o, c.f) : c; if (n === '__name__' || n === '__qualname__') return o.name; const t = M[o.name]; if (t && t[n]) return new Builtin(n, t[n]); if (n === '__init__') return new Builtin(n, (vm, a) => { if (a[0] && a[0].args) a[0].args = a.slice(1); return null; }); thr('AttributeError', `type object '${o.name}' has no attribute '${n}'`); }
    if (o instanceof PyModule) { if (o.d.has(n)) return o.d.get(n); if (n === '__name__') return o.name; const e = mkExc(EXC.AttributeError, [o.esObj ? `'${o.esObj}' object has no attribute '${n}'` : `module '${o.name}' has no attribute '${n}'`]); e.cerca = cercano(n, [...o.d.keys()]); e.mod = o.name; throw new PyErr(e); }
    if (o instanceof PyFunc) { if (n === '__name__') return o.name; if (o.d.has(n)) return o.d.get(n); } if (o instanceof Builtin && n === '__name__') return o.name; if (n === '__class__') return typeOf(o);
    if (o instanceof Prop && n === 'setter') return new Builtin('setter', (vm, a) => new Prop(o.g, a[0]));
    const t = M[o instanceof PyIter ? 'iterator' : tn(o)]; if (t && Object.prototype.hasOwnProperty.call(t, n)) return new Bound(o, new Builtin(n, t[n])); const e = mkExc(EXC.AttributeError, [`'${tn(o)}' object has no attribute '${n}'`]); e.cerca = t ? cercano(n, Object.keys(t)) : null; throw new PyErr(e);
  }
  *setattr(o, n, v) { if (o instanceof PyObj) { const c = find(o.cls, n); if (c instanceof Prop) { if (!c.s) thr('AttributeError', `property '${n}' of '${o.cls.name}' object has no setter`); yield* this.call(c.s, [o, v]); return; } o.d.set(n, v); } else if ((o instanceof PyClass && !o.ctor) || o instanceof PyFunc) o.d.set(n, v); else thr('AttributeError', `'${tn(o)}' object has no attribute '${n}'`); }
  idx(i, n, q, t) { if (!isInt(i)) thr('TypeError', t === 'str' ? `string indices must be integers, not '${tn(i)}'` : `${t} indices must be integers or slices, not ${tn(i)}`); i = Number(i); if (i < 0) i += n; if (i < 0 || i >= n) thr('IndexError', `${q} index out of range`); return i; }
  *item(o, i) {
    if (o instanceof PyList) return i instanceof PySlice ? new PyList(rebana(i, o.a.length).map(j => o.a[j])) : o.a[this.idx(i, o.a.length, 'list', 'list')];
    if (o instanceof PyDict) { const e = o.m.get(key(i)); if (!e) throw new PyErr(mkExc(EXC.KeyError, [i])); return e[1]; }
    if (o instanceof PyTuple) return i instanceof PySlice ? new PyTuple(rebana(i, o.a.length).map(j => o.a[j])) : o.a[this.idx(i, o.a.length, 'tuple', 'tuple')];
    if (typeof o === 'string') { const c = chars(o); return i instanceof PySlice ? rebana(i, c.length).map(j => c[j]).join('') : c[this.idx(i, c.length, 'string', 'str')]; }
    if (o instanceof PyRange) { if (i instanceof PySlice) { const r = rebana(i, o.n); return r.length ? new PyRange(o.a + r[0] * o.s, o.a + (r[r.length - 1] + Math.sign((r[1] ?? r[0] + 1) - r[0])) * o.s, o.s * ((r[1] ?? r[0] + 1) - r[0])) : new PyRange(0, 0, 1); } return o.a + this.idx(i, o.n, 'range object', 'range') * o.s; }
    if (o instanceof PyObj && find(o.cls, '__getitem__')) return yield* this.call(yield* this.attr(o, '__getitem__'), [i]); if (o instanceof PyClass) return o; thr('TypeError', `'${tn(o)}' object is not subscriptable`);
  }
  *setitem(o, i, v) {
    if (o instanceof PyList) { if (i instanceof PySlice) { const a = yield* this.lista(v), r = rebana(i, o.a.length); if (i.s === null || i.s === 1) { const s = r.length ? r[0] : lim(i.a, o.a.length, 0); o.a.splice(s, r.length, ...a); } else { if (a.length !== r.length) thr('ValueError', `attempt to assign sequence of size ${a.length} to extended slice of size ${r.length}`); r.forEach((j, k) => o.a[j] = a[k]); } } else o.a[this.idx(i, o.a.length, 'list assignment', 'list')] = v; }
    else if (o instanceof PyDict) setd(o, i, v); else if (o instanceof PyObj && find(o.cls, '__setitem__')) yield* this.call(yield* this.attr(o, '__setitem__'), [i, v]); else thr('TypeError', `'${tn(o)}' object does not support item assignment`);
  }

  /* Operadores */
  *bin(op, a, b, aug) {
    if (typeof a === 'number' && typeof b === 'number') { let r; switch (op) { case '+': r = a + b; break; case '-': r = a - b; break; case '*': r = a * b; break; } if (r !== undefined && Number.isSafeInteger(r)) return r; }
    if (a instanceof PyObj || b instanceof PyObj) { const n = BINN[op]; if (a instanceof PyObj && find(a.cls, n)) { const r = yield* this.call(yield* this.attr(a, n), [b]); if (r !== NI) return r; } const rn = n.replace('__', '__r'); if (b instanceof PyObj && find(b.cls, rn)) { const r = yield* this.call(yield* this.attr(b, rn), [a]); if (r !== NI) return r; } thr('TypeError', this.opm(op, a, b, aug)); }
    if (isNum(a) && isNum(b)) {
      if (a instanceof F || b instanceof F || op === '/') {
        const x = toF(a), y = toF(b), fl = a instanceof F || b instanceof F;
        switch (op) {
          case '+': return new F(x + y); case '-': return new F(x - y); case '*': return new F(x * y); case '/': if (y === 0) thr('ZeroDivisionError', fl ? 'float division by zero' : 'division by zero'); return new F(x / y);
          case '//': if (y === 0) thr('ZeroDivisionError', 'float floor division by zero'); { const m = x - y * Math.floor(x / y); return new F(Math.floor(x / y)); } case '%': { if (y === 0) thr('ZeroDivisionError', 'float modulo'); let m = x % y; if (m && (m < 0) !== (y < 0)) m += y; return new F(m); }
          case '**': if (x === 0 && y < 0) thr('ZeroDivisionError', '0.0 cannot be raised to a negative power'); if (x < 0 && !Number.isInteger(y)) thr('ValueError', 'los números complejos no están disponibles en KONBOT'); { const r = Math.pow(x, y); if (!isFinite(r) && isFinite(x) && isFinite(y)) thr('OverflowError', "(34, 'Numerical result out of range')"); return new F(r); }
        }
      } else {
        if (typeof a === 'boolean' && typeof b === 'boolean' && '&|^'.includes(op)) return op === '&' ? a && b : op === '|' ? a || b : a !== b; const x = BigInt(a), y = BigInt(b);
        switch (op) {
          case '+': return norm(x + y); case '-': return norm(x - y); case '*': return norm(x * y);
          case '//': case '%': { if (y === 0n) thr('ZeroDivisionError', op === '%' ? 'integer modulo by zero' : 'integer division or modulo by zero'); let q = x / y, r = x % y; if (r !== 0n && (r < 0n) !== (y < 0n)) { q -= 1n; r += y; } return norm(op === '%' ? r : q); }
          case '**': if (y < 0n) { if (x === 0n) thr('ZeroDivisionError', '0.0 cannot be raised to a negative power'); return new F(Math.pow(Number(x), Number(y))); } if (y > 1n && (x < 0n ? -x : x).toString(2).length * Number(y) > 4e6) thr('OverflowError', 'número demasiado grande para la memoria de KON'); return norm(x ** y);
          case '&': return norm(x & y); case '|': return norm(x | y); case '^': return norm(x ^ y); case '<<': if (y < 0n) thr('ValueError', 'negative shift count'); if (y > 4000000n) thr('OverflowError', 'número demasiado grande para la memoria de KON'); return norm(x << y); case '>>': if (y < 0n) thr('ValueError', 'negative shift count'); return norm(x >> y);
        }
      }
    }
    if (op === '+') {
      if (typeof a === 'string') { if (typeof b === 'string') return a + b; thr('TypeError', `can only concatenate str (not "${tn(b)}") to str`); }
      if (a instanceof PyList) { if (b instanceof PyList) return new PyList(a.a.concat(b.a)); thr('TypeError', `can only concatenate list (not "${tn(b)}") to list`); } if (a instanceof PyTuple) { if (b instanceof PyTuple) return new PyTuple(a.a.concat(b.a)); thr('TypeError', `can only concatenate tuple (not "${tn(b)}") to tuple`); }
    }
    if (op === '*') {
      const sq = x => typeof x === 'string' || x instanceof PyList || x instanceof PyTuple; if (sq(b) && !sq(a)) [a, b] = [b, a];
      if (sq(a)) { if (!isInt(b)) thr('TypeError', `can't multiply sequence by non-int of type '${tn(b)}'`); const n = Math.max(0, Number(b)); if ((typeof a === 'string' ? a.length : a.a.length) * n > 5e6) thr('OverflowError', 'secuencia demasiado grande para la memoria de KON'); if (typeof a === 'string') return a.repeat(n); let r = []; for (let i = 0; i < n; i++) r = r.concat(a.a); return a instanceof PyList ? new PyList(r) : new PyTuple(r); }
    }
    if (op === '%' && typeof a === 'string') return yield* this.pct(a, b);
    if (a instanceof PySet && b instanceof PySet && '|&-^'.includes(op)) return yield* M.set[{ '|': 'union', '&': 'intersection', '-': 'difference', '^': 'symmetric_difference' }[op]](this, [a, b]); if (op === '|' && a instanceof PyDict && b instanceof PyDict) { const d = new PyDict; for (const x of [a, b]) for (const [k, v] of x.m.values()) setd(d, k, v); return d; }
    thr('TypeError', this.opm(op, a, b, aug));
  }
  opm(op, a, b, aug) { return `unsupported operand type(s) for ${op}${aug ? '=' : op === '**' ? ' or pow()' : ''}: '${tn(a)}' and '${tn(b)}'`; }
  *pct(s, v) {
    const a = v instanceof PyTuple ? v.a : [v]; let i = 0, out = '', last = 0; const re = /%(?:\((\w+)\))?([-+ 0#]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g; let m;
    while ((m = re.exec(s))) { out += s.slice(last, m.index); last = re.lastIndex; if (m[5] === '%') { out += '%'; continue; } let x; if (m[1]) x = yield* this.item(v, m[1]); else { if (i >= a.length) thr('TypeError', 'not enough arguments for format string'); x = a[i++]; } const lf = m[2].includes('-'); let sp = (lf ? '<' : '') + (m[2].includes('+') ? '+' : '') + (!lf && m[2].includes('0') ? '0' : '') + (m[3] || ''); if ('di'.includes(m[5])) { if (!isNum(x)) thr('TypeError', `%${m[5]} format: a real number is required, not ${tn(x)}`); out += fmt(x instanceof F ? Math.trunc(x.v) : iv(x), sp + 'd'); } else if (m[5] === 's' || m[5] === 'r') { const t = m[5] === 's' ? yield* this.str(x) : yield* this.repr(x); out += fmt(t, (lf ? '<' : '>') + (m[3] || '') + (m[4] ? '.' + m[4] : '')); } else { if (!isNum(x)) thr('TypeError', `must be real number, not ${tn(x)}`); out += fmt(iv(x), sp + (m[4] !== undefined ? '.' + m[4] : '') + m[5]); } }
    if (!(v instanceof PyDict) && i < a.length) thr('TypeError', 'not all arguments converted during string formatting'); return out + s.slice(last);
  }
  *cmp(op, a, b) {
    switch (op) {
      case 'is': return a === b || (a instanceof F && b instanceof F && a === b); case 'is not': return a !== b; case 'in': return yield* this.en(a, b); case 'not in': return !(yield* this.en(a, b));
      case '==': if (a instanceof PyObj || b instanceof PyObj) { for (const [x, y] of [[a, b], [b, a]]) if (x instanceof PyObj && find(x.cls, '__eq__')) { const r = yield* this.call(yield* this.attr(x, '__eq__'), [y]); if (r !== NI) return r; } return a === b; } return yield* this.eq(a, b);
      case '!=': if (a instanceof PyObj && find(a.cls, '__ne__')) return yield* this.call(yield* this.attr(a, '__ne__'), [b]); return !(yield* this.truth(yield* this.cmp('==', a, b)));
    }
    if (isNum(a) && isNum(b)) { const x = a instanceof F ? a.v : iv(a), y = b instanceof F ? b.v : iv(b); return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y; }
    if (typeof a === 'string' && typeof b === 'string') return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
    if ((a instanceof PyList && b instanceof PyList) || (a instanceof PyTuple && b instanceof PyTuple)) { const n = Math.min(a.a.length, b.a.length); for (let i = 0; i < n; i++) if (!(yield* this.eq(a.a[i], b.a[i]))) return yield* this.cmp(op, a.a[i], b.a[i]); const x = a.a.length, y = b.a.length; return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y; }
    if (a instanceof PySet && b instanceof PySet) { const le = (x, y) => [...x.m.keys()].every(k => y.m.has(k)); return op === '<=' ? le(a, b) : op === '>=' ? le(b, a) : op === '<' ? le(a, b) && a.m.size < b.m.size : le(b, a) && b.m.size < a.m.size; }
    if (a instanceof PyObj && find(a.cls, CMPN[op])) { const r = yield* this.call(yield* this.attr(a, CMPN[op]), [b]); if (r !== NI) return r; } if (b instanceof PyObj && find(b.cls, CMPN[SWAP[op]])) { const r = yield* this.call(yield* this.attr(b, CMPN[SWAP[op]]), [a]); if (r !== NI) return r; }
    thr('TypeError', `'${op}' not supported between instances of '${tn(a)}' and '${tn(b)}'`);
  }
  *eq(a, b) {
    if (a === b) return !(a instanceof F && Number.isNaN(a.v)); if (isNum(a) && isNum(b)) return (a instanceof F ? a.v : iv(a)) == (b instanceof F ? b.v : iv(b)); if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') { if (a instanceof PyObj || b instanceof PyObj) return yield* this.truth(yield* this.cmp('==', a, b)); return false; }
    if (a instanceof PyObj || b instanceof PyObj) return yield* this.truth(yield* this.cmp('==', a, b));
    if ((a instanceof PyList && b instanceof PyList) || (a instanceof PyTuple && b instanceof PyTuple)) { if (a.a.length !== b.a.length) return false; for (let i = 0; i < a.a.length; i++) if (!(yield* this.eq(a.a[i], b.a[i]))) return false; return true; }
    if (a instanceof PyDict && b instanceof PyDict) { if (a.m.size !== b.m.size) return false; for (const [k, e] of a.m) { const f = b.m.get(k); if (!f || !(yield* this.eq(e[1], f[1]))) return false; } return true; } if (a instanceof PySet && b instanceof PySet) return a.m.size === b.m.size && [...a.m.keys()].every(k => b.m.has(k)); if (a instanceof PyRange && b instanceof PyRange) return a.n === b.n && (!a.n || (a.a === b.a && (a.n === 1 || a.s === b.s)));
    if (a instanceof Bound && b instanceof Bound) return a.self === b.self && a.f === b.f; return false;
  }
  *en(a, b) {
    if (typeof b === 'string') { if (typeof a !== 'string') thr('TypeError', `'in <string>' requires string as left operand, not ${tn(a)}`); return b.includes(a); } if (b instanceof PyDict || b instanceof PySet) return b.m.has(key(a)); if (b instanceof PyRange) { if (!isNum(a)) return false; const x = toF(a), k = (x - b.a) / b.s; return Number.isInteger(k) && k >= 0 && k < b.n; }
    if (b instanceof PyObj && find(b.cls, '__contains__')) return yield* this.truth(yield* this.call(yield* this.attr(b, '__contains__'), [a])); if (!iterable(b)) thr('TypeError', `argument of type '${tn(b)}' is not iterable`);
    const it = yield* this.iter(b); for (;;) { const v = yield* this.next(it); if (v === STOP) return false; if (yield* this.eq(a, v)) return true; }
  }
  *truth(v) {
    if (typeof v === 'boolean') return v; if (v === null) return false; if (typeof v === 'number') return v !== 0; if (typeof v === 'string') return v.length > 0; if (typeof v === 'bigint') return true; if (v instanceof F) return v.v !== 0; if (v instanceof PyList || v instanceof PyTuple) return v.a.length > 0; if (v instanceof PyDict || v instanceof PySet) return v.m.size > 0; if (v instanceof PyRange) return v.n > 0;
    if (v instanceof PyObj) { if (find(v.cls, '__bool__')) return yield* this.call(yield* this.attr(v, '__bool__'), []); if (find(v.cls, '__len__')) return (yield* this.call(yield* this.attr(v, '__len__'), [])) !== 0; } return true;
  }

  /* Iteración */
  *iter(v) {
    if (v instanceof PyIter) return v; let i = 0; if (v instanceof PyList || v instanceof PyTuple) return new PyIter('iterator', () => i < v.a.length ? v.a[i++] : STOP); if (v instanceof PyRange) return new PyIter('iterator', () => i < v.n ? v.a + v.s * i++ : STOP); if (typeof v === 'string') { const c = chars(v); return new PyIter('iterator', () => i < c.length ? c[i++] : STOP); }
    if (v instanceof PyDict || v instanceof PySet) { const n = v.m.size, it = v.m.values(), d = v instanceof PyDict; return new PyIter('iterator', () => { if (v.m.size !== n) thr('RuntimeError', d ? 'dictionary changed size during iteration' : 'Set changed size during iteration'); const r = it.next(); return r.done ? STOP : d ? r.value[0] : r.value; }); }
    if (v instanceof PyObj && find(v.cls, '__iter__')) { const r = yield* this.call(yield* this.attr(v, '__iter__'), []); return r instanceof PyObj ? this.objIt(r) : yield* this.iter(r); } if (v instanceof PyObj && find(v.cls, '__getitem__')) { const me = this; return new PyIter('iterator', function* () { try { return yield* me.item(v, i++); } catch (e) { if (e instanceof PyErr && sub(e.exc.cls, EXC.IndexError)) return STOP; throw e; } }); }
    thr('TypeError', `'${tn(v)}' object is not iterable`);
  }
  objIt(o) { const me = this; return new PyIter('iterator', function* () { try { return yield* me.call(yield* me.attr(o, '__next__'), []); } catch (e) { if (e instanceof PyErr && sub(e.exc.cls, EXC.StopIteration)) return STOP; throw e; } }); }
  *next(it) { let r = it.nx(); if (isGen(r)) r = yield* r; return r; }
  *lista(v) { if (v instanceof PyList || v instanceof PyTuple) return v.a.slice(); const it = yield* this.iter(v), a = []; for (;;) { const x = yield* this.next(it); if (x === STOP) return a; a.push(x); if (a.length > 3e6) thr('OverflowError', 'secuencia demasiado grande para la memoria de KON'); if (a.length % 2048 === 0) yield TICK; } }

  /* Texto */
  *str(v) {
    if (typeof v === 'string') return v;
    if (v instanceof PyObj) { const f = find(v.cls, '__str__'); if (f) { const r = yield* this.call(f, [v]); if (typeof r !== 'string') thr('TypeError', `__str__ returned non-string (type ${tn(r)})`); return r; } if (v.args) { if (v.args.length === 0) return ''; if (v.args.length === 1) return sub(v.cls, EXC.KeyError) ? yield* this.repr(v.args[0]) : yield* this.str(v.args[0]); return yield* this.repr(new PyTuple(v.args)); } } return yield* this.repr(v);
  }
  *repr(v) {
    if (v === null || v === undefined) return 'None'; switch (typeof v) { case 'number': case 'bigint': return String(v + (typeof v === 'number' ? 0 : 0n)); case 'boolean': return v ? 'True' : 'False'; case 'string': return reprS(v); } if (v instanceof F) return reprF(v.v);
    if (v instanceof PyList || v instanceof PyTuple || v instanceof PyDict || v instanceof PySet) {
      this.rp = this.rp || new Set; if (this.rp.has(v)) return v instanceof PyDict ? '{...}' : v instanceof PyTuple ? '(...)' : '[...]'; this.rp.add(v);
      try { const r = []; if (v instanceof PyDict) { for (const [k, x] of v.m.values()) r.push((yield* this.repr(k)) + ': ' + (yield* this.repr(x))); return '{' + r.join(', ') + '}'; } if (v instanceof PySet) { if (!v.m.size) return 'set()'; for (const k of v.m.values()) r.push(yield* this.repr(k)); return '{' + r.join(', ') + '}'; } for (const x of v.a) r.push(yield* this.repr(x)); return v instanceof PyList ? '[' + r.join(', ') + ']' : '(' + r.join(', ') + (r.length === 1 ? ',' : '') + ')'; } finally { this.rp.delete(v); }
    }
    const h = o => '0x' + (0x7f0000000000 + idOf(o) * 64).toString(16);
    if (v instanceof PyObj) { const f = find(v.cls, '__repr__'); if (f) return yield* this.call(f, [v]); if (v.args) { const r = []; for (const x of v.args) r.push(yield* this.repr(x)); return v.cls.name + '(' + r.join(', ') + ')'; } return `<__main__.${v.cls.name} object at ${h(v)}>`; }
    if (v instanceof PyClass) return `<class '${v.ctor || T[v.name] === v || EXC[v.name] === v ? '' : '__main__.'}${v.name}'>`; if (v instanceof PyRange) return `range(${v.a}, ${v.b}${v.s !== 1 ? ', ' + v.s : ''})`; if (v instanceof PyFunc) return `<function ${v.name} at ${h(v)}>`; if (v instanceof Builtin) return `<built-in function ${v.name}>`; if (v instanceof Bound) return v.f instanceof PyFunc ? `<bound method ${v.f.cls ? v.f.cls.name + '.' : ''}${v.f.name} of ${yield* this.repr(v.self)}>` : `<built-in method ${v.f.name} of ${tn(v.self)} object at ${h(v)}>`; if (v instanceof PyModule) return v.esObj ? `<${v.esObj}>` : `<module '${v.name}'>`;
    if (v instanceof PyIter && v.vista) { return `${v.tipo}(${yield* this.repr(v.vista())})`; } return `<${tn(v)} object at ${h(v)}>`;
  }
  *ordena(a, kf, rev) {
    let ks = a; if (kf) { ks = []; for (const x of a) ks.push(yield* this.call(kf, [x])); } let p = a.map((v, i) => [ks[i], v]); if (rev) p.reverse();
    if (ks.every(x => typeof x === 'number') || ks.every(x => typeof x === 'string')) p.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0); else { const me = this; p = yield* (function* ms(q) { if (q.length < 2) return q; const m = q.length >> 1, l = yield* ms(q.slice(0, m)), r = yield* ms(q.slice(m)), o = []; let i = 0, j = 0; while (i < l.length && j < r.length) o.push((yield* me.truth(yield* me.cmp('<', r[j][0], l[i][0]))) ? r[j++] : l[i++]); return o.concat(l.slice(i), r.slice(j)); })(p); } if (rev) p.reverse(); return p.map(x => x[1]);
  }
}
const junta = a => { a = a.map(x => `'${x}'`); return a.length < 2 ? a[0] : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a[a.length - 1]; };
const liga = (c, o, cls) => c instanceof PyFunc || c instanceof Builtin ? new Bound(o, c) : c instanceof Stat ? c.f : c instanceof ClsM ? new Bound(cls, c.f) : c;
const iterable = v => typeof v === 'string' || v instanceof PyList || v instanceof PyTuple || v instanceof PyDict || v instanceof PySet || v instanceof PyRange || v instanceof PyIter || (v instanceof PyObj && (find(v.cls, '__iter__') || find(v.cls, '__getitem__')));
const lim = (x, n, d) => { if (x === null) return d; x = Number(x); if (x < 0) x += n; return Math.max(0, Math.min(n, x)); };
function rebana(s, n) {
  for (const x of [s.a, s.b, s.s]) if (x !== null && !isInt(x)) thr('TypeError', 'slice indices must be integers or None or have an __index__ method'); const st = s.s === null ? 1 : Number(s.s); if (st === 0) thr('ValueError', 'slice step cannot be zero'); const r = [];
  if (st > 0) { const a = lim(s.a, n, 0), b = lim(s.b, n, n); for (let i = a; i < b; i += st) r.push(i); } else { const l = (x, d) => { if (x === null) return d; x = Number(x); if (x < 0) x += n; return Math.max(-1, Math.min(n - 1, x)); }; const a = l(s.a, n - 1), b = l(s.b, -1); for (let i = a; i > b; i += st) r.push(i); } return r;
}
function cercano(n, cs) { let m = null, d = Math.max(1, Math.floor(n.length / 3)) + .5; for (const c of cs) { if (c.startsWith('__')) continue; const x = lev(n.toLowerCase(), c.toLowerCase()) + (n === c ? 9 : 0); if (x < d) { d = x; m = c; } } return m; }
function lev(a, b) { if (Math.abs(a.length - b.length) > 3) return 9; let p = [...Array(b.length + 1).keys()], pp; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); } pp = p; p = c; } return p[b.length]; }

/* ───────────── Métodos de los tipos ───────────── */
const need = (a, n, f, mx) => { const g = a.length - 1; if (g < n || g > (mx === undefined ? n : mx)) thr('TypeError', mx === undefined || mx === n ? (n === 0 ? `${f}() takes no arguments (${g} given)` : n === 1 ? `${f}() takes exactly one argument (${g} given)` : `${f} expected ${n} arguments, got ${g}`) : g < n ? `${f} expected at least ${n} argument${n === 1 ? '' : 's'}, got ${g}` : `${f} expected at most ${mx} argument${mx === 1 ? '' : 's'}, got ${g}`); };
const strip = (s, c, l, r) => { if (c === undefined || c === null) return l && r ? s.trim() : l ? s.trimStart() : s.trimEnd(); let i = 0, j = s.length; if (l) while (i < j && c.includes(s[i])) i++; if (r) while (j > i && c.includes(s[j - 1])) j--; return s.slice(i, j); };
const tpl = s => Array.isArray(s) ? s : s instanceof PyTuple ? s.a : [s], S = v => { if (typeof v !== 'string') thr('TypeError', `must be str, not ${tn(v)}`); return v; };
const vista = (tipo, d, f) => { let it = null; const v = new PyIter(tipo, () => { if (!it) it = d.m.values(); const r = it.next(); if (r.done) { it = null; return STOP; } return f(r.value); }); v.vista = () => new PyList([...d.m.values()].map(f)); v.largo = () => d.m.size; return v; };
const M = {
  str: {
    upper: (_, [s]) => s.toUpperCase(), lower: (_, [s]) => s.toLowerCase(), strip: (_, [s, c]) => strip(s, c, 1, 1), lstrip: (_, [s, c]) => strip(s, c, 1, 0), rstrip: (_, [s, c]) => strip(s, c, 0, 1),
    split: (_, a, k) => { const s = a[0], sp = a[1] ?? k.sep ?? null; let mx = Number(a[2] ?? k.maxsplit ?? -1); if (sp === '') thr('ValueError', 'empty separator'); let r; if (sp === null) { r = []; let t = s.trimStart(); while (t) { const m = /\s+/.exec(t); if (!m || mx === 0) { r.push(mx === 0 ? t : t); break; } r.push(t.slice(0, m.index)); t = t.slice(m.index + m[0].length); mx--; } } else { r = s.split(sp); if (mx >= 0 && r.length > mx + 1) r = r.slice(0, mx).concat(r.slice(mx).join(sp)); } return new PyList(r); },
    join: function* (vm, a) { need(a, 1, 'str.join'); if (!iterable(a[1])) thr('TypeError', 'can only join an iterable'); const l = yield* vm.lista(a[1]); l.forEach((x, i) => { if (typeof x !== 'string') thr('TypeError', `sequence item ${i}: expected str instance, ${tn(x)} found`); }); return l.join(a[0]); },
    replace: (_, [s, a, b, n]) => { S(a); S(b); if (n === undefined || n < 0) return s.split(a).join(b); const p = s.split(a); return p.slice(0, n + 1).join(b) + (p.length > n + 1 ? a + p.slice(n + 1).join(a) : ''); },
    find: (_, [s, x, i = 0]) => s.indexOf(S(x), Number(i)), rfind: (_, [s, x]) => s.lastIndexOf(S(x)), index: (_, [s, x]) => { const i = s.indexOf(S(x)); if (i < 0) thr('ValueError', 'substring not found'); return i; }, count: (_, [s, x]) => S(x) === '' ? s.length + 1 : s.split(x).length - 1,
    startswith: (_, [s, x]) => tpl(x).some(y => s.startsWith(S(y))), endswith: (_, [s, x]) => tpl(x).some(y => s.endsWith(S(y))), isdigit: (_, [s]) => /^\d+$/.test(s), isnumeric: (_, [s]) => /^\p{N}+$/u.test(s), isdecimal: (_, [s]) => /^\d+$/.test(s), isalpha: (_, [s]) => /^\p{L}+$/u.test(s), isalnum: (_, [s]) => /^[\p{L}\p{N}]+$/u.test(s), isspace: (_, [s]) => /^\s+$/.test(s), isupper: (_, [s]) => s !== s.toLowerCase() && s === s.toUpperCase(), islower: (_, [s]) => s !== s.toUpperCase() && s === s.toLowerCase(), isidentifier: (_, [s]) => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(s),
    title: (_, [s]) => s.toLowerCase().replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1)), capitalize: (_, [s]) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(), swapcase: (_, [s]) => [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(''),
    center: (_, [s, w, f = ' ']) => { const p = Math.max(0, w - s.length), l = (p >> 1) + (p & w & 1); return f.repeat(l) + s + f.repeat(p - l); }, ljust: (_, [s, w, f = ' ']) => s.padEnd(w, f), rjust: (_, [s, w, f = ' ']) => s.padStart(w, f), zfill: (_, [s, w]) => /^[+-]/.test(s) ? s[0] + s.slice(1).padStart(w - 1, '0') : s.padStart(w, '0'), splitlines: (_, [s]) => { const r = s.split('\n'); if (r[r.length - 1] === '') r.pop(); return new PyList(r); },
    partition: (_, [s, x]) => { const i = s.indexOf(x); return new PyTuple(i < 0 ? [s, '', ''] : [s.slice(0, i), x, s.slice(i + x.length)]); }, removeprefix: (_, [s, x]) => s.startsWith(x) ? s.slice(x.length) : s, removesuffix: (_, [s, x]) => x && s.endsWith(x) ? s.slice(0, -x.length) : s,
    format: function* (vm, a, k) { const s = a[0]; let n = 1, out = '', i = 0; while (i < s.length) { if (s.startsWith('{{', i)) { out += '{'; i += 2; } else if (s.startsWith('}}', i)) { out += '}'; i += 2; } else if (s[i] === '{') { const j = s.indexOf('}', i); if (j < 0) thr('ValueError', "expected '}' before end of string"); const [f, ...r] = s.slice(i + 1, j).split(':'); const m = /^(\w*)((?:\.\w+|\[[^\]]+\])*)/.exec(f); let v; if (m[1] === '') { if (n >= a.length) thr('IndexError', `Replacement index ${n - 1} out of range for positional args tuple`); v = a[n++]; } else if (/^\d+$/.test(m[1])) { if (+m[1] + 1 >= a.length) thr('IndexError', `Replacement index ${m[1]} out of range for positional args tuple`); v = a[+m[1] + 1]; } else { if (!(m[1] in k)) throw new PyErr(mkExc(EXC.KeyError, [m[1]])); v = k[m[1]]; } for (const q of m[2].match(/\.\w+|\[[^\]]+\]/g) || []) v = q[0] === '.' ? yield* vm.attr(v, q.slice(1)) : yield* vm.item(v, /^\[\d+\]$/.test(q) ? +q.slice(1, -1) : q.slice(1, -1)); out += yield* vm.format(v, r.join(':')); i = j + 1; } else out += s[i++]; } return out; },
  },
  list: {
    append: (_, a) => { need(a, 1, 'list.append'); a[0].a.push(a[1]); }, extend: function* (vm, [l, x]) { l.a.push(...yield* vm.lista(x)); }, insert: (_, a) => { need(a, 2, 'insert'); a[0].a.splice(lim(a[1], a[0].a.length, 0), 0, a[2]); },
    remove: function* (vm, [l, x]) { for (let i = 0; i < l.a.length; i++) if (yield* vm.eq(l.a[i], x)) { l.a.splice(i, 1); return; } thr('ValueError', 'list.remove(x): x not in list'); },
    pop: (vm, [l, i = -1]) => { if (!l.a.length) thr('IndexError', 'pop from empty list'); if (!isInt(i)) thr('TypeError', `'${tn(i)}' object cannot be interpreted as an integer`); i = Number(i); if (i < 0) i += l.a.length; if (i < 0 || i >= l.a.length) thr('IndexError', 'pop index out of range'); return l.a.splice(i, 1)[0]; }, clear: (_, [l]) => { l.a.length = 0; }, reverse: (_, [l]) => { l.a.reverse(); }, copy: (_, [l]) => new PyList(l.a.slice()),
    index: function* (vm, [l, x]) { for (let i = 0; i < l.a.length; i++) if (yield* vm.eq(l.a[i], x)) return i; thr('ValueError', `${yield* vm.repr(x)} is not in list`); }, count: function* (vm, [l, x]) { let n = 0; for (const y of l.a) if (yield* vm.eq(y, x)) n++; return n; }, sort: function* (vm, a, k) { if (a.length > 1) thr('TypeError', 'sort() takes no positional arguments'); a[0].a = yield* vm.ordena(a[0].a, k.key, k.reverse && (yield* vm.truth(k.reverse))); },
  },
  tuple: { index: (vm, a) => M.list.index(vm, a), count: (vm, a) => M.list.count(vm, a) },
  dict: {
    get: (_, [d, k, x = null]) => { const e = d.m.get(key(k)); return e ? e[1] : x; }, keys: (_, [d]) => vista('dict_keys', d, e => e[0]), values: (_, [d]) => vista('dict_values', d, e => e[1]), items: (_, [d]) => vista('dict_items', d, e => new PyTuple([e[0], e[1]])),
    pop: (_, a) => { const h = key(a[1]), e = a[0].m.get(h); if (e) { a[0].m.delete(h); return e[1]; } if (a.length > 2) return a[2]; throw new PyErr(mkExc(EXC.KeyError, [a[1]])); }, popitem: (_, [d]) => { const k = [...d.m.keys()].pop(); if (k === undefined) throw new PyErr(mkExc(EXC.KeyError, ['popitem(): dictionary is empty'])); const e = d.m.get(k); d.m.delete(k); return new PyTuple(e); },
    update: function* (vm, a, k) { if (a[1] instanceof PyDict) for (const [x, v] of a[1].m.values()) setd(a[0], x, v); else if (a[1] !== undefined) for (const p of yield* vm.lista(a[1])) { const [x, v] = yield* vm.lista(p); setd(a[0], x, v); } for (const x in k) setd(a[0], x, k[x]); }, setdefault: (_, [d, k, x = null]) => { const e = d.m.get(key(k)); if (e) return e[1]; setd(d, k, x); return x; }, clear: (_, [d]) => { d.m.clear(); }, copy: (_, [d]) => { const r = new PyDict; for (const [k, v] of d.m.values()) setd(r, k, v); return r; },
  },
  set: {
    add: (_, [s, x]) => addS(s, x), remove: (_, [s, x]) => { if (!s.m.delete(key(x))) throw new PyErr(mkExc(EXC.KeyError, [x])); }, discard: (_, [s, x]) => { s.m.delete(key(x)); }, pop: (_, [s]) => { const k = s.m.keys().next(); if (k.done) throw new PyErr(mkExc(EXC.KeyError, ['pop from an empty set'])); const v = s.m.get(k.value); s.m.delete(k.value); return v; }, clear: (_, [s]) => { s.m.clear(); }, copy: (_, [s]) => { const r = new PySet; s.m.forEach((v, k) => r.m.set(k, v)); return r; },
    union: function (vm, a) { return cj(vm, a, (r, b) => b.m.forEach((v, k) => r.m.has(k) || r.m.set(k, v))); }, update: function* (vm, [s, ...o]) { for (const x of o) for (const v of yield* vm.lista(x)) addS(s, v); }, intersection: function (vm, a) { return cj(vm, a, (r, b) => [...r.m.keys()].forEach(k => b.m.has(k) || r.m.delete(k))); }, difference: function (vm, a) { return cj(vm, a, (r, b) => b.m.forEach((v, k) => r.m.delete(k))); }, symmetric_difference: function (vm, a) { return cj(vm, a, (r, b) => b.m.forEach((v, k) => r.m.has(k) ? r.m.delete(k) : r.m.set(k, v))); },
    issubset: function* (vm, [s, o]) { const b = new PySet; for (const v of yield* vm.lista(o)) addS(b, v); return [...s.m.keys()].every(k => b.m.has(k)); }, issuperset: function* (vm, [s, o]) { for (const v of yield* vm.lista(o)) if (!s.m.has(key(v))) return false; return true; }, isdisjoint: function* (vm, [s, o]) { for (const v of yield* vm.lista(o)) if (s.m.has(key(v))) return false; return true; },
  },
  iterator: { send: function* (vm, [g, v]) { g.env_ = v; const r = yield* vm.next(g); if (r === STOP) throw new PyErr(mkExc(EXC.StopIteration, g.ret != null ? [g.ret] : [])); return r; }, close: (_, [g]) => { g.fin = true; } },
  float: { is_integer: (_, [x]) => Number.isInteger(x.v) }, int: { bit_length: (_, [x]) => { const b = BigInt(x); return b === 0n ? 0 : (b < 0n ? -b : b).toString(2).length; } },
};
function* cj(vm, [s, ...o], f) { const r = new PySet; s.m.forEach((v, k) => r.m.set(k, v)); for (const x of o) { let b = x; if (!(x instanceof PySet)) { b = new PySet; for (const v of yield* vm.lista(x)) addS(b, v); } f(r, b); } return r; }

/* ───────────── Funciones incorporadas ───────────── */
const BI = new Map(), bi = (n, f) => BI.set(n, new Builtin(n, f)), ty = (n, f) => { T[n].ctor = f; BI.set(n, T[n]); };
for (const k in EXC) BI.set(k, EXC[k]); BI.set('NotImplemented', NI);
ty('object', () => new PyObj(T.object));
const INT = (v, b) => { const t = v.trim().replace(/(\d)_(?=\d)/g, '$1'); const bad = () => thr('ValueError', `invalid literal for int() with base ${b}: ${reprS(v)}`); if (b === 10) { if (!/^[+-]?\d+$/.test(t)) bad(); return norm(BigInt(t.replace('+', ''))); } const z = t.toLowerCase().replace(/^([+-]?)0[xbo]/, '$1'), n = parseInt(z, b); if (!z || [...z.replace(/^[+-]/, '')].some(c => !(parseInt(c, 36) < b))) bad(); return n; };
ty('int', function* (vm, [v = 0, b]) { if (typeof v === 'string') return INT(v, b === undefined ? 10 : Number(b)); if (v instanceof F) { if (!isFinite(v.v)) thr(Number.isNaN(v.v) ? 'ValueError' : 'OverflowError', `cannot convert float ${Number.isNaN(v.v) ? 'NaN' : 'infinity'} to integer`); return norm(BigInt(Math.trunc(v.v))); } if (isInt(v)) return iv(v); if (v instanceof PyObj && find(v.cls, '__int__')) return yield* vm.call(yield* vm.attr(v, '__int__'), []); thr('TypeError', `int() argument must be a string, a bytes-like object or a real number, not '${tn(v)}'`); });
ty('float', function* (vm, [v = 0]) { if (typeof v === 'string') { const t = v.trim().toLowerCase().replace(/(\d)_(?=\d)/g, '$1'); if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t)) return new F(parseFloat(t)); const m = /^([+-]?)(inf(inity)?|nan)$/.exec(t); if (m) return new F(m[2] === 'nan' ? NaN : m[1] === '-' ? -Infinity : Infinity); thr('ValueError', `could not convert string to float: ${reprS(v)}`); } if (isNum(v)) return new F(toF(v)); if (v instanceof PyObj && find(v.cls, '__float__')) return yield* vm.call(yield* vm.attr(v, '__float__'), []); thr('TypeError', `float() argument must be a string or a real number, not '${tn(v)}'`); });
ty('str', function* (vm, a) { return a.length ? yield* vm.str(a[0]) : ''; }); ty('bool', function* (vm, a) { return a.length ? yield* vm.truth(a[0]) : false; });
ty('list', function* (vm, a) { return new PyList(a.length ? yield* vm.lista(a[0]) : []); }); ty('tuple', function* (vm, a) { return new PyTuple(a.length ? yield* vm.lista(a[0]) : []); }); ty('set', function* (vm, a) { const s = new PySet; if (a.length) for (const v of yield* vm.lista(a[0])) addS(s, v); return s; }); ty('dict', function* (vm, a, k) { const d = new PyDict; yield* M.dict.update(vm, [d, ...a], k); return d; });
ty('range', (vm, a) => { if (!a.length) thr('TypeError', 'range expected at least 1 argument, got 0'); a = a.map(x => { if (!isInt(x)) thr('TypeError', `'${tn(x)}' object cannot be interpreted as an integer`); return Number(x); }); if (a[2] === 0) thr('ValueError', 'range() arg 3 must not be zero'); return a.length === 1 ? new PyRange(0, a[0], 1) : new PyRange(a[0], a[1], a[2] || 1); });
ty('type', (vm, a) => typeOf(a[0])); ty('property', (vm, a) => new Prop(a[0], a[1])); ty('staticmethod', (vm, a) => new Stat(a[0])); ty('classmethod', (vm, a) => new ClsM(a[0])); ty('super', (vm, a) => new Super(a[0], a[1]));
bi('print', function* (vm, a, k) { const s = []; for (const x of a) s.push(yield* vm.str(x)); for (const n in k) if (!['sep', 'end', 'file', 'flush'].includes(n)) thr('TypeError', `print() got an unexpected keyword argument '${n}'`); vm.salida(s.join(k.sep ?? ' ') + (k.end ?? '\n')); });
bi('len', function* (vm, a) { if (a.length !== 1) thr('TypeError', `len() takes exactly one argument (${a.length} given)`); const v = a[0]; if (typeof v === 'string') return chars(v).length; if (v instanceof PyList || v instanceof PyTuple) return v.a.length; if (v instanceof PyDict || v instanceof PySet) return v.m.size; if (v instanceof PyRange) return v.n; if (v instanceof PyIter && v.largo) return v.largo(); if (v instanceof PyObj && find(v.cls, '__len__')) return yield* vm.call(yield* vm.attr(v, '__len__'), []); thr('TypeError', `object of type '${tn(v)}' has no len()`); });
bi('abs', function* (vm, [v]) { if (v instanceof PyObj && find(v.cls, '__abs__')) return yield* vm.call(yield* vm.attr(v, '__abs__'), []); if (!isNum(v)) thr('TypeError', `bad operand type for abs(): '${tn(v)}'`); return v instanceof F ? new F(Math.abs(v.v)) : typeof v === 'bigint' ? (v < 0n ? -v : v) : Math.abs(v); });
for (const [n, op] of [['min', '<'], ['max', '>']]) bi(n, function* (vm, a, k) { if (!a.length) thr('TypeError', `${n} expected at least 1 argument, got 0`); const l = a.length === 1 ? yield* vm.lista(a[0]) : a; if (!l.length) { if ('default' in k) return k.default; thr('ValueError', `${n}() iterable argument is empty`); } let b = l[0], kb = k.key ? yield* vm.call(k.key, [b]) : b; for (const x of l.slice(1)) { const kx = k.key ? yield* vm.call(k.key, [x]) : x; if (yield* vm.truth(yield* vm.cmp(op, kx, kb))) { b = x; kb = kx; } } return b; });
bi('sum', function* (vm, a, k) { let t = a[1] ?? k.start ?? 0; const l = yield* vm.lista(a[0]); if (l.some(x => x instanceof F) && l.every(isNum) && isNum(t)) { let s = toF(t), c = 0; for (const y of l) { const x = toF(y), n = s + x; c += Math.abs(s) >= Math.abs(x) ? (s - n) + x : (x - n) + s; s = n; } return new F(s + (isFinite(c) ? c : 0)); } for (const x of l) t = yield* vm.bin('+', t, x); return t; });
bi('sorted', function* (vm, a, k) { return new PyList(yield* vm.ordena(yield* vm.lista(a[0]), k.key, k.reverse && (yield* vm.truth(k.reverse)))); }); bi('reversed', function* (vm, [v]) { const l = yield* vm.lista(v); let i = l.length; return new PyIter('reversed', () => i ? l[--i] : STOP); });
bi('enumerate', function* (vm, a, k) { const it = yield* vm.iter(a[0]); let i = Number(a[1] ?? k.start ?? 0); return new PyIter('enumerate', function* () { const v = yield* vm.next(it); return v === STOP ? v : new PyTuple([i++, v]); }); });
bi('zip', function* (vm, a) { const is = []; for (const x of a) is.push(yield* vm.iter(x)); return new PyIter('zip', function* () { if (!is.length) return STOP; const r = []; for (const i of is) { const v = yield* vm.next(i); if (v === STOP) return STOP; r.push(v); } return new PyTuple(r); }); });
bi('map', function* (vm, [f, ...a]) { const is = []; for (const x of a) is.push(yield* vm.iter(x)); return new PyIter('map', function* () { const r = []; for (const i of is) { const v = yield* vm.next(i); if (v === STOP) return STOP; r.push(v); } return yield* vm.call(f, r); }); }); bi('filter', function* (vm, [f, x]) { const it = yield* vm.iter(x); return new PyIter('filter', function* () { for (;;) { const v = yield* vm.next(it); if (v === STOP || (yield* vm.truth(f === null ? v : yield* vm.call(f, [v])))) return v; } }); });
bi('any', function* (vm, [x]) { const it = yield* vm.iter(x); for (;;) { const v = yield* vm.next(it); if (v === STOP) return false; if (yield* vm.truth(v)) return true; } }); bi('all', function* (vm, [x]) { const it = yield* vm.iter(x); for (;;) { const v = yield* vm.next(it); if (v === STOP) return true; if (!(yield* vm.truth(v))) return false; } });
bi('round', (vm, [x, n]) => { if (!isNum(x)) thr('TypeError', `type ${tn(x)} doesn't define __round__ method`); if (n === undefined || n === null) return x instanceof F ? norm(BigInt(fix(x.v, 0))) : iv(x); n = Number(n); if (x instanceof F) return n >= 0 ? new F(parseFloat(fix(x.v, n))) : new F(Math.round(x.v / 10 ** -n) * 10 ** -n); if (n >= 0) return iv(x); const p = 10n ** BigInt(-n), b = BigInt(x); let q = b / p, r = b % p; if (r < 0n) { r += p; q -= 1n; } if (r * 2n > p || (r * 2n === p && q % 2n !== 0n)) q += 1n; return norm(q * p); });
bi('isinstance', (vm, [v, c]) => { const t = typeOf(v), f = c => { if (c instanceof PyTuple) return c.a.some(f); if (!(c instanceof PyClass)) thr('TypeError', 'isinstance() arg 2 must be a type, a tuple of types, or a union'); return sub(t, c); }; return f(c); }); bi('issubclass', (vm, [a, b]) => (b instanceof PyTuple ? b.a : [b]).some(c => sub(a, c)));
bi('repr', function* (vm, [v]) { return yield* vm.repr(v); }); bi('format', function* (vm, [v, s = '']) { return yield* vm.format(v, s); }); bi('chr', (vm, [n]) => String.fromCodePoint(Number(n))); bi('ord', (vm, [s]) => { if (chars(S(s)).length !== 1) thr('TypeError', `ord() expected a character, but string of length ${s.length} found`); return s.codePointAt(0); });
bi('divmod', function* (vm, [a, b]) { return new PyTuple([yield* vm.bin('//', a, b), yield* vm.bin('%', a, b)]); }); bi('pow', function* (vm, [a, b, m]) { if (m === undefined) return yield* vm.bin('**', a, b); let r = 1n, x = BigInt(a), e = BigInt(b); const q = BigInt(m); x %= q; while (e > 0n) { if (e & 1n) r = r * x % q; x = x * x % q; e >>= 1n; } return norm((r % q + q) % q); });
for (const [n, r, p] of [['hex', 16, '0x'], ['bin', 2, '0b'], ['oct', 8, '0o']]) bi(n, (vm, [v]) => { if (!isInt(v)) thr('TypeError', `'${tn(v)}' object cannot be interpreted as an integer`); const b = BigInt(v); return (b < 0n ? '-' : '') + p + (b < 0n ? -b : b).toString(r); });
bi('id', (vm, [v]) => typeof v === 'object' && v ? idOf(v) * 64 + 0x7f0000000000 : 4096); bi('hash', (vm, [v]) => { const k = key(v); let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 9007199254; return isInt(v) ? iv(v) : h; }); bi('callable', (vm, [f]) => f instanceof PyFunc || f instanceof Builtin || f instanceof Bound || f instanceof PyClass || (f instanceof PyObj && !!find(f.cls, '__call__')));
bi('getattr', function* (vm, a) { try { return yield* vm.attr(a[0], a[1]); } catch (e) { if (a.length > 2 && e instanceof PyErr && sub(e.exc.cls, EXC.AttributeError)) return a[2]; throw e; } }); bi('hasattr', function* (vm, a) { try { yield* vm.attr(a[0], a[1]); return true; } catch (e) { if (e instanceof PyErr && sub(e.exc.cls, EXC.AttributeError)) return false; throw e; } }); bi('setattr', function* (vm, a) { yield* vm.setattr(a[0], a[1], a[2]); });
bi('iter', function* (vm, [v]) { return yield* vm.iter(v instanceof PyIter && v.vista ? v.vista() : v); }); bi('next', function* (vm, a) { let it = a[0]; if (it instanceof PyObj) it = vm.objIt(it); if (!(it instanceof PyIter)) thr('TypeError', `'${tn(it)}' object is not an iterator`); const v = yield* vm.next(it); if (v === STOP) { if (a.length > 1) return a[1]; throw new PyErr(mkExc(EXC.StopIteration, it.ret != null ? [it.ret] : [])); } return v; });
bi('dir', function* (vm, [o]) { const n = o instanceof PyModule || o instanceof PyClass ? [...o.d.keys()] : o instanceof PyObj ? [...o.d.keys(), ...o.cls.mro.flatMap(c => [...c.d.keys()])] : Object.keys(M[tn(o)] || {}); return new PyList([...new Set(n)].sort()); });
for (const n of ['open', 'exec', 'eval', 'compile', '__import__', 'input', 'breakpoint', 'globals', 'locals']) bi(n, () => thr('PermissionError', n === 'input' ? 'input() no está disponible: KON trabaja sin supervisión. Usa kon.read()' : `${n}() está bloqueado: KON corre en un entorno aislado`));

/* ───────────── Módulos permitidos ───────────── */
const num1 = v => { if (!isNum(v)) thr('TypeError', `must be real number, not ${tn(v)}`); return toF(v); };
const MODS = {
  math: () => {
    const d = new Map([['pi', new F(Math.PI)], ['e', new F(Math.E)], ['inf', new F(Infinity)], ['nan', new F(NaN)], ['tau', new F(2 * Math.PI)]]), f = (n, g) => d.set(n, new Builtin(n, g));
    for (const n of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'exp', 'log2', 'log10', 'sinh', 'cosh', 'tanh']) f(n, (vm, [x]) => { const r = Math[n](num1(x)); if (Number.isNaN(r) || ((n === 'log2' || n === 'log10') && toF(x) <= 0)) thr('ValueError', 'math domain error'); return new F(r); });
    f('sqrt', (vm, [x]) => { if (num1(x) < 0) thr('ValueError', 'math domain error'); return new F(Math.sqrt(toF(x))); }); f('log', (vm, [x, b]) => { if (num1(x) <= 0) thr('ValueError', 'math domain error'); return new F(b === undefined ? Math.log(toF(x)) : Math.log(toF(x)) / Math.log(toF(b))); }); for (const n of ['floor', 'ceil', 'trunc']) f(n, (vm, [x]) => norm(BigInt(Math[n](num1(x))))); f('atan2', (vm, [a, b]) => new F(Math.atan2(num1(a), num1(b)))); f('hypot', (vm, a) => new F(Math.hypot(...a.map(num1)))); f('pow', (vm, [a, b]) => new F(Math.pow(num1(a), num1(b)))); f('fabs', (vm, [a]) => new F(Math.abs(num1(a)))); f('degrees', (vm, [a]) => new F(num1(a) * 180 / Math.PI)); f('radians', (vm, [a]) => new F(num1(a) * Math.PI / 180)); f('isclose', (vm, [a, b]) => Math.abs(num1(a) - num1(b)) <= 1e-9 * Math.max(Math.abs(toF(a)), Math.abs(toF(b)))); f('isnan', (vm, [a]) => Number.isNaN(num1(a))); f('isinf', (vm, [a]) => Math.abs(num1(a)) === Infinity);
    f('factorial', (vm, [n]) => { if (!isInt(n)) thr('TypeError', `'${tn(n)}' object cannot be interpreted as an integer`); if (n < 0) thr('ValueError', 'factorial() not defined for negative values'); if (n > 3000) thr('OverflowError', 'número demasiado grande para la memoria de KON'); let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return norm(r); }); f('gcd', (vm, a) => { let g = 0n; for (const x of a) { let y = BigInt(x); if (y < 0n) y = -y; while (y) [g, y] = [y, g % y]; } return norm(g); }); f('isqrt', (vm, [x]) => Math.floor(Math.sqrt(Number(x)))); f('prod', function* (vm, [x]) { let t = 1; for (const y of yield* vm.lista(x)) t = yield* vm.bin('*', t, y); return t; }); return d;
  },
  random: vm => {
    const d = new Map, f = (n, g) => d.set(n, new Builtin(n, g)), ri = (a, b) => a + Math.floor(vm.rnd() * (b - a + 1)); f('random', () => new F(vm.rnd())); f('randint', (v, [a, b]) => { if (b < a) thr('ValueError', `empty range for randrange() (${a}, ${b + 1}, ${b + 1 - a})`); return ri(Number(a), Number(b)); }); f('randrange', (v, [a, b, s = 1]) => { if (b === undefined) { b = a; a = 0; } const n = Math.ceil((b - a) / s); if (n <= 0) thr('ValueError', `empty range for randrange()`); return a + s * ri(0, n - 1); }); f('uniform', (v, [a, b]) => new F(toF(a) + (toF(b) - toF(a)) * vm.rnd())); f('seed', () => null);
    f('choice', function* (v, [l]) { const a = yield* vm.lista(l); if (!a.length) thr('IndexError', 'Cannot choose from an empty sequence'); return a[ri(0, a.length - 1)]; }); f('shuffle', (v, [l]) => { for (let i = l.a.length - 1; i > 0; i--) { const j = ri(0, i);[l.a[i], l.a[j]] = [l.a[j], l.a[i]]; } }); f('sample', function* (v, [l, k]) { const a = yield* vm.lista(l); if (k > a.length) thr('ValueError', 'Sample larger than population or is negative'); const r = []; while (r.length < k) r.push(a.splice(ri(0, a.length - 1), 1)[0]); return new PyList(r); }); return d;
  },
  time: vm => new Map([['time', new Builtin('time', () => new F(Date.now() / 1000))], ['sleep', new Builtin('sleep', function* (v, [s]) { yield { t: 'espera', ms: Math.max(0, num1(s)) * 1000 }; return null; })]]),
};

/* ───────────── Explicaciones en español ───────────── */
function explica(tipo, m, exc) {
  let r; const q = s => `«${s}»`; const c = exc && exc.cerca ? ` ¿Quisiste escribir ${q(exc.cerca)}?` : '';
  if (m === "expected ':'") return 'Falta «:» al final de esta línea. En Python, if, elif, else, for, while, def y class siempre terminan en dos puntos.';
  if ((r = /^expected an indented block after (.+) on line (\d+)/.exec(m))) return `Después de la línea ${r[2]} tiene que venir un bloque con sangría: deja 4 espacios al inicio de cada línea que va adentro.`;
  if (m === 'unexpected indent') return 'Esta línea tiene espacios de más al inicio. Solo se deja sangría después de una línea que termina en «:».'; if (/^unindent does not match/.test(m)) return 'La sangría no calza con ningún bloque anterior. Usa siempre múltiplos de 4 espacios.';
  if ((r = /^'(.)' was never closed/.exec(m))) return `Abriste ${q(r[1])} y nunca lo cerraste.`; if ((r = /^unmatched '(.)'/.exec(m))) return `Hay un ${q(r[1])} de más: no existe ninguno abierto que le corresponda.`; if (/^closing parenthesis/.test(m)) return 'El símbolo que cierra no es pareja del que abriste. Revisa ( ), [ ] y { }.'; if (/^unterminated/.test(m)) return 'Abriste un texto con comillas y no lo cerraste.';
  if (/Maybe you meant '=='/.test(m)) return 'Un solo «=» guarda un valor. Para comparar se usa «==».'; if (/^cannot assign to/.test(m)) return 'A la izquierda del «=» debe ir el nombre de una variable.'; if (/^Missing parentheses in call to 'print'/.test(m)) return 'print es una función: necesita paréntesis, así: print(...).'; if (/forgot a comma/.test(m)) return 'Parece que falta una coma «,» entre dos valores.'; if (/^invalid character/.test(m)) return 'Hay un carácter que Python no reconoce. Si son comillas curvas, cámbialas por comillas rectas.'; if (/outside (loop|function)|not properly in loop/.test(m)) return 'Esa palabra solo funciona dentro de ' + (/function/.test(m) ? 'una función (def).' : 'un bucle (for o while).'); if (/^invalid decimal/.test(m)) return 'Un nombre no puede empezar con un número.';
  if (tipo === 'SyntaxError') return 'Python no entiende esta línea. Revisa paréntesis, comas, comillas y que no falte ninguna palabra.';
  if ((r = /^name '(.+)' is not defined/.exec(m))) { const x = { true: 'True', false: 'False', none: 'None' }[r[1]]; return x ? `En Python se escribe ${q(x)}, con mayúscula.` : `No existe nada llamado ${q(r[1])}.${c || ' Créalo antes de usarlo o, si es un texto, ponlo entre comillas.'}`; }
  if (/^cannot access (local|free) variable/.test(m)) return 'Usas esa variable dentro de la función antes de darle un valor ahí.'; if ((r = /object has no attribute '(.+)'/.exec(m)) || (r = /has no attribute '(.+)'/.exec(m))) return `${exc && exc.mod === 'kon' ? 'KON no tiene el comando' : 'Ese valor no tiene'} ${q(r[1])}.${c || (exc && exc.mod === 'kon' ? ' Revisa el CyberDex.' : '')}`;
  if (tipo === 'ZeroDivisionError') return 'No se puede dividir entre cero.'; if (tipo === 'IndexError') return 'Pediste una posición que no existe. Las posiciones empiezan en 0 y terminan en len(...) - 1.'; if (tipo === 'KeyError') return `La clave ${m} no está en el diccionario. Puedes usar .get() para evitar el error.`; if (tipo === 'RecursionError') return 'La función se llama a sí misma sin parar. Le falta una condición de salida.'; if (tipo === 'ModuleNotFoundError') return 'Ese módulo no existe aquí. Disponibles: math, random y time.';
  if ((r = /^invalid literal for int\(\).*: (.+)$/.exec(m))) return `El texto ${r[1]} no se puede convertir en número entero.`; if (/^can only concatenate str/.test(m)) return 'No puedes sumar un texto con otra cosa. Convierte el valor con str(...) o usa una f-string: f"{valor}".'; if ((r = /^unsupported operand type\(s\) for (.+): '(.+)' and '(.+)'/.exec(m))) return `No se puede usar ${q(r[1])} entre ${r[2]} y ${r[3]}.`; if ((r = /not supported between instances of '(.+)' and '(.+)'/.exec(m))) return `No se puede comparar ${r[1]} con ${r[2]}. Ambos deben ser del mismo tipo.`;
  if ((r = /missing \d+ required .*: (.+)$/.exec(m))) return `A la función le falta recibir: ${r[1].replace(/ and /g, ' y ')}.`; if (/takes .*argument/.test(m)) return 'Le estás pasando a la función una cantidad de valores que no esperaba.'; if (/is not callable/.test(m)) return 'Pusiste paréntesis a algo que no es una función.'; if (/is not iterable/.test(m)) return 'Ese valor no se puede recorrer. Para repetir N veces usa range(N).'; if (/is not subscriptable/.test(m)) return 'Ese valor no tiene posiciones: no puedes usar [ ] con él.'; if (/values to unpack/.test(m)) return 'La cantidad de variables a la izquierda no calza con la cantidad de valores a la derecha.';
  return '';
}

G.Py = Py; G.PyApi = { F, PyList, PyTuple, PyDict, PySet, PyModule, PyObj, PyClass, Builtin, PyErr, EXC, T, thr, mkExc, typeOf, tn, dictDe, isInt, isNum, parse, lex, KW, BI, explica, M };
})(typeof window !== 'undefined' ? window : globalThis);
