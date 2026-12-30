/* KONBOT · motor3d.js
   Motor WebGL2 propio: ciudad nocturna, reflejos en el asfalto mojado, lluvia, brillo de neón y KON.
   Solo dibuja. Lee el estado de Mundo y reacciona a sus eventos con motor.evento(e). */
(function (G) {
'use strict';
/* ── Color y matrices ── */
const hex = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const C = { rosa: hex('#ff2456'), naranja: hex('#ff7a2e'), ambar: hex('#ffc36b'), acido: hex('#d6ff3d'), hielo: hex('#7fe6ff'), rojo: hex('#ff1f2e'), losa: hex('#57404f'), losa2: hex('#4a3545'), canto: hex('#2c1c29'), muro: hex('#3d2836'), metal: hex('#b9a9ad'), oscuro: hex('#1d1119'), torre: hex('#2a1623'), hoja: hex('#3f7a43'), hoja2: hex('#2f5f3c'), crema: hex('#f2e4d4'), goma: hex('#171016'), toxico: hex('#9dff5a'), cobre: hex('#c9743f') };
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => { const o = Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], es = (x, y, z) => [x, 0, 0, 0, 0, y ?? x, 0, 0, 0, 0, z ?? x, 0, 0, 0, 0, 1];
const ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }, rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }, rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const M = (...m) => m.reduce(mul);
const persp = (f, a, n, z) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]; };
const v = { s: (a, b) => a.map((x, i) => x - b[i]), n: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] };
const mira = (e, t) => { const z = v.n(v.s(e, t)), x = v.n(v.x([0, 1, 0], z)), y = v.x(z, x); return { m: [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v.d(x, e), -v.d(y, e), -v.d(z, e), 1], x, y, z }; };
const azar = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/* ── Constructor de mallas: posición, normal, color, emisión ── */
class Malla {
  constructor() { this.a = []; this.m = null; }
  con(m, f) { const p = this.m; this.m = p ? mul(p, m) : m; f(this); this.m = p; return this; }
  vt(p, n, c, e) { const m = this.m; if (m) { const [x, y, z] = p; p = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; const [a, b, d] = n; n = v.n([m[0] * a + m[4] * b + m[8] * d, m[1] * a + m[5] * b + m[9] * d, m[2] * a + m[6] * b + m[10] * d]); } this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], e || 0); }
  q(a, b, c, d, n, col, e) { for (const p of [a, b, c, a, c, d]) this.vt(p, n, col, e); return this; }
  caja(x, y, z, w, h, d, c, e) { const a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, t = y + h; this.q([a, t, g], [b, t, g], [b, t, f], [a, t, f], [0, 1, 0], c, e); this.q([a, y, g], [b, y, g], [b, t, g], [a, t, g], [0, 0, 1], c, e); this.q([b, y, f], [a, y, f], [a, t, f], [b, t, f], [0, 0, -1], c, e); this.q([b, y, g], [b, y, f], [b, t, f], [b, t, g], [1, 0, 0], c, e); this.q([a, y, f], [a, y, g], [a, t, g], [a, t, f], [-1, 0, 0], c, e); this.q([a, y, f], [b, y, f], [b, y, g], [a, y, g], [0, -1, 0], c, e); return this; }
  /* caja redondeada */
  rcaja(x, y, z, w, h, d, r, c, e, s = 3) {
    const n = s * 2 + 1, H = [w / 2 - r, h / 2 - r, d / 2 - r], cy = y + h / 2, F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
    const co = i => { const j = i <= s ? i : i - 1, t = j / s - 1; return [t < 0 || (t === 0 && i <= s) ? -1 : 1, Math.tan((i <= s ? (i / s - 1) : ((i - s - 1) / s)) * Math.PI / 4)]; };
    for (const [N, U, V] of F) { const P = (i, j) => { const [su, u] = co(i), [sv, w2] = co(j), k = v.n([0, 1, 2].map(a => N[a] + U[a] * u + V[a] * w2)); const p = [0, 1, 2].map(a => (N[a] + U[a] * su + V[a] * sv) * H[a] + k[a] * r); return [[p[0] + x, p[1] + cy, p[2] + z], k]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P(i, j), b = P(i + 1, j), g = P(i + 1, j + 1), l = P(i, j + 1); for (const t of [a, b, g, a, g, l]) this.vt(t[0], t[1], c, e); } } return this;
  }
  cil(x, y, z, r, h, c, e, n = 16, r2 = r) { for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], p = (q, rr, yy) => [x + q[0] * rr, yy, z + q[1] * rr], na = [A[0], (r - r2) / h, A[1]], nb = [B[0], (r - r2) / h, B[1]]; this.vt(p(A, r, y), na, c, e); this.vt(p(B, r, y), nb, c, e); this.vt(p(B, r2, y + h), nb, c, e); this.vt(p(A, r, y), na, c, e); this.vt(p(B, r2, y + h), nb, c, e); this.vt(p(A, r2, y + h), na, c, e); if (r2 > 0) { this.vt([x, y + h, z], [0, 1, 0], c, e); this.vt(p(A, r2, y + h), [0, 1, 0], c, e); this.vt(p(B, r2, y + h), [0, 1, 0], c, e); } this.vt([x, y, z], [0, -1, 0], c, e); this.vt(p(A, r, y), [0, -1, 0], c, e); this.vt(p(B, r, y), [0, -1, 0], c, e); } return this; }
  esf(x, y, z, r, c, e, n = 10) { const p = (i, j) => { const a = i / n * Math.PI, b = j / n * 2 * Math.PI; return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const t of [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j), p(i + 1, j + 1), p(i, j + 1)]) this.vt([x + t[0] * r, y + t[1] * r, z + t[2] * r], t, c, e); return this; }
  gema(x, y, z, r, h, c, e, n = 6) { const p = i => [x + Math.cos(i / n * 6.28318) * r, y + h * .35, z + Math.sin(i / n * 6.28318) * r]; for (let i = 0; i < n; i++) for (const t of [[p(i), p(i + 1), [x, y + h, z]], [p(i + 1), p(i), [x, y, z]]]) { const m = v.n(v.x(v.s(t[1], t[0]), v.s(t[2], t[0]))), s = v.d(m, [Math.cos((i + .5) / n * 6.28318), 0, Math.sin((i + .5) / n * 6.28318)]) < 0 ? m.map(q => -q) : m; t.forEach(q => this.vt(q, s, c, e)); } return this; }
  barra(a, b, g, c, e, pz = g) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return this.con(M(tr((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2] || 0), rz(Math.atan2(dy, dx))), q => q.caja(0, -g / 2, 0, l + g, g, pz, c, e)); }
  anillo(x, y, z, r, g, c, e, n = 28, h = .03) { for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, p = (t, q) => [x + Math.cos(t) * q, y + h, z + Math.sin(t) * q]; this.q(p(a, r), p(b, r), p(b, r - g), p(a, r - g), [0, 1, 0], c, e); } return this; }
}
const LETRAS = { K: [[0, 0, 0, 2], [1, 2, 0, .9], [.25, 1.15, 1, 0]], O: [[0, 0, 0, 2], [0, 2, 1, 2], [1, 2, 1, 0], [1, 0, 0, 0]], N: [[0, 0, 0, 2], [0, 2, 1, 0], [1, 0, 1, 2]], B: [[0, 0, 0, 2], [0, 2, .8, 2], [.8, 2, 1, 1.6], [1, 1.6, .8, 1.05], [.8, 1.05, 0, 1.05], [.8, 1.05, 1, .7], [1, .7, 1, .25], [1, .25, .8, 0], [.8, 0, 0, 0]], T: [[0, 2, 1, 2], [.5, 2, .5, 0]] };

/* ── Sombreadores ── */
const VS = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 V,M;uniform float esp;out vec3 w,N;out vec4 K;
void main(){vec4 q=M*vec4(p,1.);w=q.xyz;N=mat3(M)*n;K=c;q.y*=esp;gl_Position=V*q;}`;
const FS = `#version 300 es
precision highp float;in vec3 w,N;in vec4 K;uniform vec3 ojo,LP[6],LC[6];uniform float E,A,esp,niebla;uniform vec3 tinte;out vec4 o;
void main(){if(esp<0.&&w.y<-.01)discard;vec3 n=normalize(N);vec3 c=K.rgb*tinte;vec3 d=normalize(ojo-w);
vec3 l=mix(vec3(.10,.035,.06),vec3(.34,.20,.30),n.y*.5+.5);l+=vec3(.95,.42,.40)*max(dot(n,normalize(vec3(-.55,.55,-.75))),0.)*.75;l+=vec3(.45,.40,.55)*max(dot(n,normalize(vec3(.5,.8,.6))),0.)*.75;
vec3 s=vec3(0);for(int i=0;i<6;i++){vec3 t=LP[i]-w;float r=dot(t,t);float a=1./(1.+r*1.6);vec3 u=t/sqrt(r+.001);l+=LC[i]*max(dot(n,u)*.8+.2,0.)*a;s+=LC[i]*pow(max(dot(reflect(-u,n),d),0.),24.)*a;}
float f=pow(1.-max(dot(n,d),0.),3.);vec3 r=c*l+s*.35*(.2+c)+f*vec3(.5,.10,.18)*.22*(1.-K.a);
float e=K.a*E;r=mix(r,c*1.9+pow(c,vec3(.6))*.25,clamp(e,0.,1.))*(1.+max(e-1.,0.));
float g=1.-exp(-pow(length(ojo-w)*niebla,1.6));r=mix(r,vec3(.17,.022,.05),g*(1.-.55*clamp(e,0.,1.)));
o=vec4(r*A,A<1.?A:clamp(e,0.,1.)*(1.-g*.5));}`;
const VQ = `#version 300 es
layout(location=0) in vec3 p;out vec2 u;void main(){u=p.xy;gl_Position=vec4(p.xy,.9999,1.);}`;
const CIELO = `#version 300 es
precision highp float;in vec2 u;uniform vec3 X,Y,Z;uniform vec2 F;uniform float t;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(X*u.x*F.x+Y*u.y*F.y-Z);float m=d.y<0.?-1.:1.;d.y=abs(d.y);
vec3 c=mix(vec3(.20,.018,.045),vec3(.024,.005,.016),smoothstep(0.,.55,d.y));c+=vec3(.55,.13,.05)*exp(-d.y*9.)*.55;
vec3 L=normalize(vec3(-.50,.27,-.82));float a=acos(clamp(dot(d,L),-1.,1.));float k=smoothstep(.205,.200,a);float cr=ns(d.xy*16.)*.5+ns(d.xy*37.)*.3;
c=mix(c,mix(vec3(1.,.20,.13),vec3(1.,.50,.26),smoothstep(.10,.42,d.y))*(.72+cr*.45),k);c+=vec3(.9,.09,.09)*exp(-a*4.2)*.24;
float n=ns(vec2(atan(d.x,-d.z)*5.+t*.012,d.y*16.))*.6+ns(vec2(atan(d.x,-d.z)*13.-t*.02,d.y*38.))*.4;c=mix(c,vec3(.10,.012,.032),smoothstep(.50,.80,n)*smoothstep(.0,.10,d.y)*smoothstep(.7,.25,d.y)*.8);
if(m<0.)c*=.55;o=vec4(c,k*.35*(m<0.?.4:1.));}`;
const LLV = `#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;uniform mat4 V;uniform vec3 cen;uniform float t;out float a;
void main(){float s=7.+n.x*5.;float y=mod(p.y-t*s,11.);vec3 q=vec3(cen.x+p.x+n.y*(n.z+.0),y+n.y*.34,cen.z+p.z);q.x+=n.y*.03;gl_Position=V*vec4(q,1.);a=(.10+.14*n.x)*smoothstep(0.,1.5,y);}`;
const LLF = `#version 300 es
precision mediump float;in float a;out vec4 o;void main(){o=vec4(vec3(1.,.62,.62)*a,0.);}`;
const POST = `#version 300 es
precision highp float;in vec2 u;uniform sampler2D a,b;uniform vec2 px;uniform int k;uniform float t;out vec4 o;
void main(){vec2 q=u*.5+.5;if(k==0){vec4 c=texture(a,q);o=vec4(c.rgb*c.a,1.);return;}
if(k==1){vec3 c=texture(a,q).rgb*.204;c+=(texture(a,q+px*1.4).rgb+texture(a,q-px*1.4).rgb)*.304;c+=(texture(a,q+px*3.3).rgb+texture(a,q-px*3.3).rgb)*.094;o=vec4(c,1.);return;}
float r=dot(u,u);vec2 s=u*r*.0016;vec3 c=vec3(texture(a,q+s).r,texture(a,q).g,texture(a,q-s).b)+texture(b,q).rgb*1.35;
c*=1.-.26*r;c=c*1.25;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));float g=fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9,78.2)))*43758.5);o=vec4(c+(g-.5)*.022,1.);}`;

class Motor {
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('sin WebGL2');
    this.hf = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    this.P = { s: this.prog(VS, FS), c: this.prog(VQ, CIELO), l: this.prog(LLV, LLF), p: this.prog(VQ, POST) };
    this.quad = this.buf([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3); this.t = 0; this.calidad = 1; this.med = 16; this.fr = 0; this.part = []; this.sac = 0; this.look = { cuerpo: '#ff7a2e', luz: '#d6ff3d', antena: 'simple' };
    this.cam = { yaw: .62, pit: .62, d: 10, o: [0, 0, 0], yo: 0, po: 0, zo: 1 }; this.titulo = true; this.k = { x: 0, z: 0, a: 0, s: 0 }; this.animo = 'normal'; this.anT = 0; this.brazo = 0;
    const r = azar(7), l = []; for (let i = 0; i < 900; i++) { const x = r() * 26 - 13, y = r() * 11, z = r() * 26 - 13, q = r(); l.push(x, y, z, q, 0, 0, x, y, z, q, 1, 0); } this.lluvia = this.buf(l, 6); this.mallas(); this.robot();
  }
  prog(a, b) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[q] = gl.getUniformLocation(p, q); } return { p, u }; }
  buf(a, st) { const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); (st === 10 ? [3, 3, 4] : st === 6 ? [3, 3] : [3]).reduce((o, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st * 4, o * 4); return o + n; }, 0); gl.bindVertexArray(null); return { vao, b, n: a.length / st }; }
  geo(f) { const m = new Malla(); f(m); return this.buf(m.a, 10); }
  tira(g) { if (g) { this.gl.deleteBuffer(g.b); this.gl.deleteVertexArray(g.vao); } }

  mallas() {
    const g = f => this.geo(f); this.G = {
      metal: g(m => { m.con(M(ry(.4)), q => q.rcaja(0, 0, 0, .34, .16, .24, .03, C.metal, 0, 1)).con(M(tr(.02, .16, .02), ry(-.5)), q => q.rcaja(0, 0, 0, .26, .13, .18, .03, C.cobre, 0, 1)).con(M(tr(.1, .02, .2), rz(.2), rx(1.57)), q => q.cil(0, 0, 0, .07, .16, C.metal, 0, 10)); m.caja(-.02, .292, .02, .16, .012, .03, C.ambar, 1); }),
      componente: g(m => { m.rcaja(0, .08, 0, .34, .09, .34, .03, hex('#274b3f'), 0, 1).rcaja(0, .16, 0, .18, .05, .18, .015, C.oscuro, 0, 1).caja(0, .212, 0, .1, .012, .1, C.acido, 1); for (let i = -1; i < 2; i++) for (const s of [-1, 1]) { m.caja(i * .1, .09, s * .19, .035, .03, .07, C.ambar, .25); m.caja(s * .19, .09, i * .1, .07, .03, .035, C.ambar, .25); } }),
      cristal: g(m => { m.gema(0, .02, 0, .13, .48, C.hielo, .75).con(M(tr(.13, 0, .08), rz(-.35)), q => q.gema(0, 0, 0, .07, .28, C.hielo, .65)).con(M(tr(-.12, 0, -.07), rz(.4)), q => q.gema(0, 0, 0, .06, .24, C.hielo, .55)); }),
      residuo: g(m => { m.cil(0, 0, 0, .17, .34, hex('#4a4a2a'), 0, 14).cil(0, .05, 0, .178, .03, C.oscuro, 0, 14).cil(0, .26, 0, .178, .03, C.oscuro, 0, 14).cil(0, .34, 0, .12, .02, C.toxico, 1, 12).cil(.2, .0, .14, .13, .012, C.toxico, .9, 12).cil(-.16, 0, .2, .07, .012, C.toxico, .9, 10); for (let i = 0; i < 3; i++) m.con(M(ry(i * 2.09)), q => q.caja(0, .13, .172, .09, .09, .012, C.toxico, .8)); }),
      terminal: g(m => { m.rcaja(0, 0, 0, .56, .12, .4, .04, C.canto, 0, 2).rcaja(0, .1, -.02, .16, .5, .14, .04, C.muro, 0, 2).con(M(tr(0, .55, .02), rx(-.22)), q => q.rcaja(0, 0, 0, .66, .46, .12, .05, hex('#6a4a55'), 0, 2)); }),
      pantalla: g(m => m.con(M(tr(0, .55, .02), rx(-.22)), q => { q.caja(0, .05, .062, .54, .36, .01, hex('#3a0f1c'), .6); for (let i = 0; i < 4; i++) q.caja(-.1 + (i % 2) * .05, .32 - i * .07, .07, .28 - (i % 3) * .07, .022, .006, C.ambar, 1.1); })),
      estacion: g(m => { m.rcaja(0, 0, 0, .86, .18, .86, .05, C.canto, 0, 2).cil(0, .16, 0, .3, .7, hex('#5b414d'), 0, 20).cil(0, .86, 0, .3, .12, hex('#7a5866'), 0, 20, .16); for (let i = 0; i < 4; i++) m.con(M(ry(i * 1.5708 + .785)), q => q.rcaja(.36, .1, 0, .12, .62, .12, .03, C.muro, 0, 1)); m.barra([-.3, .7, .31], [-.1, .3, .31], .04, C.cobre, 0).barra([.14, .72, .31], [.3, .4, .31], .04, C.cobre, 0); }),
      nucleo: g(m => { for (let i = 0; i < 3; i++) m.cil(0, .28 + i * .18, 0, .318, .05, C.acido, 1, 20); m.esf(0, 1.08, 0, .12, C.acido, 1); }),
      puerta: g(m => { for (let i = 0; i < 4; i++) m.rcaja(0, i * .235, 0, .2, .225, .9, .03, i % 2 ? hex('#5d3a47') : hex('#6d4452'), 0, 1); m.caja(.105, .42, 0, .012, .14, .3, C.rojo, 1).caja(-.105, .42, 0, .012, .14, .3, C.rojo, 1); }),
      marco: g(m => { for (const s of [-1, 1]) m.rcaja(0, 0, s * .5, .3, 1.15, .14, .03, C.canto, 0, 1); m.rcaja(0, 1.05, 0, .3, .16, 1.14, .03, C.canto, 0, 1).caja(.152, 1.1, 0, .01, .05, .9, C.ambar, 1).caja(-.152, 1.1, 0, .01, .05, .9, C.ambar, 1); }),
      meta: g(m => { m.anillo(0, 0, 0, .42, .05, C.acido, 1).anillo(0, 0, 0, .26, .03, C.acido, .8); for (let i = 0; i < 4; i++) m.con(ry(i * 1.5708 + .785), q => q.caja(.34, .02, 0, .1, .015, .03, C.acido, 1)); }),
      haz: g(m => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, b = (i + 1) / 24 * 6.283, p = (t, y) => [Math.cos(t) * .42, y, Math.sin(t) * .42]; m.q(p(a, 0), p(b, 0), p(b, 1), p(a, 1), [Math.cos(a), 0, Math.sin(a)], C.acido, 1); } }),
      base: g(m => { m.anillo(0, 0, 0, .46, .035, C.naranja, 1).barra([-.04, .0, 0], [0, 0, 0], .001, C.naranja, 0); m.con(M(tr(0, .035, 0), rx(-1.5708)), q => { q.barra([.07, .2, 0], [-.07, .0, 0], .05, C.naranja, 1, .01).barra([-.07, 0, 0], [.07, 0, 0], .05, C.naranja, 1, .01).barra([.07, 0, 0], [-.05, -.2, 0], .05, C.naranja, 1, .01); }); }),
      chispa: g(m => m.gema(0, -.5, 0, .4, 1, [1, 1, 1], 1, 4)), onda: g(m => m.anillo(0, 0, 0, 1, .06, [1, 1, 1], 1, 40, 0)),
      generador: g(m => { m.rcaja(0, 0, 0, .84, .2, .84, .05, C.canto, 0, 2).con(M(tr(0, .46, 0), rz(1.5708)), q => { q.cil(0, -.36, 0, .24, .72, hex('#7a4a3a'), 0, 18); for (let i = -2; i < 3; i++) q.cil(0, i * .14 - .02, 0, .255, .04, i % 2 ? C.cobre : C.naranja, i % 2 ? 0 : 1, 18); }).cil(.22, .6, .2, .05, .42, C.muro, 0, 10).cil(.22, 1, .2, .06, .03, C.rojo, 1, 10); }),
      almacen: g(m => { m.rcaja(-.02, 0, 0, .86, .62, .8, .04, hex('#6b4350'), 0, 2); for (let i = 0; i < 6; i++) m.caja(-.36 + i * .136, .04, .405, .05, .52, .02, hex('#55343f'), 0); m.caja(0, .5, .42, .6, .05, .01, C.rosa, 1).rcaja(-.12, .62, -.05, .5, .34, .5, .04, hex('#4b5560'), 0, 2).caja(-.12, .78, .202, .3, .04, .01, C.hielo, 1); }),
      fabrica: g(m => { m.rcaja(0, 0, 0, .88, .5, .8, .03, hex('#5a3d48'), 0, 2); for (let i = 0; i < 3; i++) m.con(tr(-.28 + i * .28, .5, 0), q => { q.q([-.14, 0, .38], [.14, 0, .38], [-.14, .2, .38], [-.14, .2, .38], [0, 0, 1], hex('#5a3d48'), 0).q([-.14, 0, -.38], [.14, 0, -.38], [-.14, .2, -.38], [-.14, .2, -.38], [0, 0, -1], hex('#5a3d48'), 0).q([-.14, .2, .38], [.14, 0, .38], [.14, 0, -.38], [-.14, .2, -.38], [.5, .8, 0], hex('#7b5663'), 0).q([-.141, .02, .34], [-.141, .18, .34], [-.141, .18, -.34], [-.141, .02, -.34], [-1, 0, 0], C.ambar, 1); }); for (let i = 0; i < 3; i++) m.caja(-.28 + i * .28, .16, .405, .18, .16, .01, i === 1 ? C.naranja : C.ambar, 1); m.cil(.3, .5, -.25, .07, .6, C.muro, 0, 12).cil(.3, 1.1, -.25, .08, .04, C.rojo, 1, 12); }),
      laboratorio: g(m => { m.cil(0, 0, 0, .43, .24, hex('#5a4250'), 0, 22).esf(0, .24, 0, .36, hex('#8fb6c4'), .1, 14).anillo(0, .24, 0, .44, .04, C.hielo, 1).gema(0, .5, 0, .1, .4, C.hielo, 1).cil(.3, .2, .2, .02, .7, C.metal, 0, 8).esf(.3, .92, .2, .05, C.rosa, 1, 8); }),
      farola: g(m => { m.cil(0, 0, 0, .14, .06, C.canto, 0, 14).cil(0, .05, 0, .035, 1.25, C.muro, 0, 10).barra([0, 1.28, 0], [.26, 1.32, 0], .05, C.muro, 0).caja(.24, 1.24, 0, .24, .05, .12, C.ambar, 1.2); }),
    };
  }

  robot() { // KON: cuerpo redondeado sobre orugas, visor ancho, brazo de trabajo y batería a la espalda
    const L = this.look, c = hex(L.cuerpo), z = hex(L.luz), c2 = c.map(x => x * .55), g = f => this.geo(f), R = this.R; if (R) Object.values(R).forEach(x => x.n && this.tira(x)); this.luzK = z;
    this.R = {
      orugas: g(m => { for (const s of [-1, 1]) { m.con(M(tr(0, 0, s * .23), rx(0)), q => { q.rcaja(0, 0, 0, .54, .19, .13, .08, C.goma, 0, 3); for (let i = -2; i < 3; i++) q.caja(i * .1, .186, 0, .045, .014, .132, hex('#33242f'), 0); for (let i = -1; i < 2; i++) q.con(M(tr(i * .15, .095, s * .066), rx(1.5708)), p => p.cil(0, -.01, 0, .055, .02, C.metal, 0, 12).cil(0, s > 0 ? .008 : -.014, 0, .025, .008, z, 1, 10)); }); } m.rcaja(0, .1, 0, .3, .1, .36, .03, C.canto, 0, 1); }),
      cuerpo: g(m => { m.rcaja(0, 0, 0, .42, .34, .42, .11, c, 0, 4).caja(.2, .09, 0, .024, .1, .2, C.oscuro, 0); for (let i = -1; i < 2; i++) m.caja(.214, .12, i * .055, .008, .04, .035, z, i ? .45 : 1); m.rcaja(-.24, .05, 0, .14, .24, .28, .04, C.canto, 0, 2).rcaja(0, .02, .205, .22, .12, .05, .02, c2, 0, 1).rcaja(0, .02, -.205, .22, .12, .05, .02, c2, 0, 1).cil(0, .33, 0, .09, .05, C.goma, 0, 14); }),
      bat: g(m => { for (let i = 0; i < 4; i++) m.caja(-.314, .085 + i * .05, 0, .01, .03, .18, z, 1); }),
      cabeza: g(m => { m.rcaja(0, 0, 0, .46, .36, .56, .13, c, 0, 4).rcaja(.14, .05, 0, .22, .26, .46, .09, C.goma, 0, 4); for (const s of [-1, 1]) m.con(M(tr(-.02, .18, s * .28), rx(1.5708 * s)), q => q.cil(0, 0, 0, .09, .04, c2, 0, 16).cil(0, .035, 0, .05, .012, z, 1, 14)); if (L.antena === 'simple') m.cil(-.1, .35, .12, .014, .24, C.metal, 0, 8).esf(-.1, .62, .12, .045, z, 1, 10); else if (L.antena === 'doble') for (const s of [-1, 1]) m.con(M(tr(-.06, .34, s * .14), rx(s * .35)), q => q.cil(0, 0, 0, .013, .22, C.metal, 0, 8).esf(0, .25, 0, .035, z, 1, 10)); else m.cil(-.06, .34, 0, .02, .1, C.metal, 0, 8).con(M(tr(-.06, .44, 0), rz(-.7)), q => q.cil(0, 0, 0, .03, .08, C.metal, 0, 18, .15).esf(0, .12, 0, .03, z, 1, 8)); }),
      ojos: { normal: g(m => { for (const s of [-1, 1]) m.rcaja(.252, .115, s * .1, .012, .13, .07, .005, z, 1.25, 1); }), cerrado: g(m => { for (const s of [-1, 1]) m.caja(.252, .17, s * .1, .012, .022, .08, z, 1); }), feliz: g(m => m.con(M(tr(.252, .15, 0), ry(1.5708)), q => { for (const s of [-1, 1]) q.barra([s * .1 - .042, 0, 0], [s * .1, .06, 0], .026, z, 1.3, .012).barra([s * .1, .06, 0], [s * .1 + .042, 0, 0], .026, z, 1.3, .012); })), mal: g(m => m.con(M(tr(.252, .18, 0), ry(1.5708)), q => { for (const s of [-1, 1]) q.barra([s * .1 - .035, -.035, 0], [s * .1 + .035, .035, 0], .024, C.rojo, 1.3, .012).barra([s * .1 - .035, .035, 0], [s * .1 + .035, -.035, 0], .024, C.rojo, 1.3, .012); })), piensa: g(m => { for (const s of [-1, 1]) m.rcaja(.252, .15, s * .1, .012, .06, .08, .005, C.ambar, 1.2, 1); }) },
      brazo: g(m => { m.rcaja(.1, -.04, 0, .24, .07, .07, .03, C.metal, 0, 2).esf(0, 0, 0, .055, c2, 0, 10); for (const s of [-1, 1]) m.con(M(tr(.22, 0, 0), ry(-s * .45)), q => q.rcaja(.05, -.03, s * .02, .12, .05, .03, .012, c, 0, 1)); }),
    };
  }

  /* Escenario fijo de la misión */
  carga(w) {
    this.w = w; this.part = []; this.col = new Map; const W = w.ancho, H = w.alto; this.cx = (W - 1) / 2; this.cz = (H - 1) / 2; this.X = x => x - this.cx; this.Z = z => z - this.cz; this.tam = Math.max(W * .92, H * 1.15);
    this.k = { x: this.X(w.k.x), z: this.Z(w.k.y), a: -w.k.d * Math.PI / 2, s: 0 }; this.kd = { ...this.k }; this.animo = 'normal'; this.anT = 0; const r = azar(W * 31 + H * 7 + w.def.id.length * 13);
    this.tira(this.pis); this.pis = this.geo(m => {
      w.c.forEach((f, y) => f.forEach((t, x) => {
        const X = this.X(x), Z = this.Z(y); if (!t.piso) return; m.rcaja(X, 0, Z, .965, .22, .965, .035, r() < .5 ? C.losa : C.losa2, 0, 1);
        if (t.b === 'muro') { const h = .5 + r() * .5; m.rcaja(X, .2, Z, .88, h, .88, .06, C.muro, 0, 2).caja(X, .2 + h - .13, Z + .441, .5, .035, .01, C.rosa, .9).caja(X + .441, .2 + h - .13, Z, .01, .035, .5, C.rosa, .9); if (r() < .6) for (let i = 0; i < 5; i++) m.esf(X - .25 + r() * .5, .2 + h + .04, Z - .25 + r() * .5, .08 + r() * .09, r() < .5 ? C.hoja : C.hoja2, 0, 6); }
        else if (r() < .16) m.caja(X + r() * .4 - .2, .221, Z + r() * .4 - .2, .24, .004, .02, C.canto, 0);
        for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const n = w.t(x + dx, y + dz); if (!n || !n.piso) { if (r() < .85) m.caja(X + dx * .488, .12, Z + dz * .488, dx ? .012 : .72, .03, dx ? .72 : .012, C.naranja, .8); if (r() < .22) for (let i = 0; i < 4; i++) m.esf(X + dx * (.6 + r() * .14) + dz * (r() - .5) * .7, .05 + r() * .08, Z + dz * (.6 + r() * .14) + dx * (r() - .5) * .7, .07 + r() * .1, r() < .5 ? C.hoja : C.hoja2, 0, 6); } }
      }));
    });
    this.tira(this.ciu); this.ciu = this.geo(m => this.ciudad(m, r)); this.tira(this.let); this.let = this.geo(m => this.letrero(m)); this.corta();
  }
  ciudad(m, r) {
    const R0 = this.tam / 2 + 3.2, VC = [C.ambar, C.naranja, C.rosa, C.crema], yb = .62; // edificios del lado opuesto a la cámara
    for (let an = 0; an < 3; an++) for (let i = 0; i < 15 + an * 5; i++) {
      const a = -Math.PI / 2 - yb + (i / (14 + an * 5) - .5) * 4.3 + r() * .06, d = R0 + an * 6 + r() * 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 1.3 + r() * 1.5 + an * .3, p = 1.3 + r() * 1.5, h = an === 0 ? (Math.abs(i / 14 - .5) < .13 ? .7 + r() * .9 : 1.2 + r() * 2.4) : 3 + r() * (4.5 + an * 3.5); const cen = Math.abs(i / (14 + an * 5) - .5) < .115; if (cen && an > 0) continue;
      m.con(M(tr(x, 0, z), ry(-a - 1.5708 + (r() - .5) * .25)), q => {
        q.caja(0, 0, 0, w, h, p, C.torre.map(c => c * (.7 + r() * .8)), 0); if (h > 3) q.caja(w * .1, h, 0, w * .6, h * .16, p * .6, C.torre, 0);
        const nx = Math.floor(w / .23), ny = Math.floor(h / .36), viva = .12 + r() * .20, col = VC[Math.floor(r() * 4)]; for (let u = 0; u < nx; u++) for (let t = 1; t < ny; t++) if (r() < viva) q.q([(u + .25) * w / nx - w / 2, t * .36, p / 2 + .01], [(u + .78) * w / nx - w / 2, t * .36, p / 2 + .01], [(u + .78) * w / nx - w / 2, t * .36 + .17, p / 2 + .01], [(u + .25) * w / nx - w / 2, t * .36 + .17, p / 2 + .01], [0, 0, 1], r() < .8 ? col : VC[Math.floor(r() * 4)], .25 + r() * .45);
        for (const s of [-1, 1]) for (let t = 1; t < ny; t++) if (r() < viva) { const zz = (r() - .5) * p * .7; q.caja(s * w / 2, t * .36, zz, .02, .2, .16, col, .4); }
        const k = r(); if (k < .30) q.caja(w / 2 - .12, h * .2, p / 2 + .06, .07, h * .65, .07, r() < .6 ? C.rosa : C.hielo, 1.1); else if (k < .48) q.caja(0, h - .22, p / 2 + .05, w * .86, .07, .06, r() < .5 ? C.rosa : C.naranja, 1.1); else if (k < .62 && an < 2) { const hh = Math.min(h * .55, 1.8); q.caja(-w * .18, h * .3, p / 2 + .06, w * .34, hh, .05, C.oscuro, 0); for (let b = 0; b < 4; b++) q.caja(-w * .18, h * .3 + hh * (.14 + b * .22), p / 2 + .1, w * (.12 + r() * .14), .06, .02, C.rosa, 1.1); }
        if (h > 5 || r() < .3) q.cil(w * .2, h, 0, .03, 1 + r() * 1.4, C.torre, 0, 6).esf(w * .2, h + 1.1 + r() * .2, 0, .06, C.rojo, 1.2, 6);
      });
    }
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 - yb + (i / 9 - .5) * 4.4, d = R0 - 1.5 + r() * .6, x = Math.cos(a) * d, z = Math.sin(a) * d; if (i % 3 === 0) m.con(M(tr(x, 0, z), ry(-a)), q => q.cil(0, 0, 0, .05, 2, C.muro, 0, 8).barra([0, 2, 0], [-.5, 2.1, 0], .06, C.muro, 0).caja(-.45, 1.98, 0, .4, .05, .14, C.ambar, 1.2)); else for (let j = 0; j < 4; j++) m.rcaja(x + r() * .9, 0, z + r() * .9, .3 + r() * .5, .15 + r() * .45, .3 + r() * .4, .04, r() < .3 ? C.cobre.map(c => c * .5) : C.muro, 0, 1); for (let j = 0; j < 5; j++) m.esf(x + r() - .5, .05, z + r() - .5, .1 + r() * .14, r() < .5 ? C.hoja : C.hoja2, 0, 6); }
  }

  letrero(m) {
    const R0 = this.tam / 2 + 3.2, yb = .62;
    m.con(M(ry(yb), tr(R0 * .55, 0, -R0 - 2.2), ry(-.3)), q => { // letrero
      q.caja(0, 0, -.5, 6, 1.7, 1, C.torre, 0).caja(-2.2, 1.6, -.4, .12, 1, .12, C.muro, 0).caja(2.2, 1.6, -.4, .12, 1, .12, C.muro, 0); [...'KONBOT'].forEach((L, i) => LETRAS[L].forEach(([a, b, c, d]) => q.barra([-2.72 + i * .95 + a * .62, 2.1 + b * .55, 0], [-2.72 + i * .95 + c * .62, 2.1 + d * .55, 0], .12, i < 3 ? C.rosa : C.ambar, 1.25, .1)));
    });
  }
  corta() { this.cam.salta = true; }

  /* Reacciones visuales a lo que pasa en el mundo */
  evento(e) {
    const w = this.w; if (!w) return; const P = (x, y, h = .4) => [this.X(x), h, this.Z(y)];
    switch (e.t) {
      case 'recoge': this.brazo = 1; this.estalla(P(e.x, e.y), { metal: C.ambar, componente: C.acido, cristal: C.hielo }[e.r], 10); break;
      case 'choque': this.golpe = 1; break; case 'corto': this.sac = 1; this.animo = 'mal'; this.estalla(P(e.x, e.y), C.toxico, 34); break; case 'apagon': this.animo = 'mal'; break;
      case 'escaneo': this.onda(.9, this.luzK); break; case 'radar': this.onda(4.5, this.luzK); break; case 'nada': this.brazo = .7; break;
      case 'bien': case 'abre': this.estalla(P(e.x, e.y, .8), C.acido, 22); break; case 'mal': this.estalla(P(e.x, e.y, .8), C.rojo, 10); break; case 'lee': this.estalla(P(e.x, e.y, .9), C.ambar, 8); break;
      case 'repara': case 'construye': this.estalla(P(e.x, e.y, .5), C.acido, 40); this.sac = .35; this.col.set(e.x + ',' + e.y, this.t); break; case 'desarma': this.estalla(P(e.x, e.y, .4), C.naranja, 24); break; case 'base': this.estalla([this.k.x, .5, this.k.z], C.naranja, 16); break;
    }
  }
  estalla(p, c, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = .6 + Math.random() * 1.6; this.part.push({ p: p.slice(), v: [Math.cos(a) * s, 1 + Math.random() * 2.2, Math.sin(a) * s], c, t: 0, d: .5 + Math.random() * .5, e: .035 + Math.random() * .04 }); } }
  onda(r, c) { this.part.push({ onda: r, p: [this.k.x, .26, this.k.z], c, t: 0, d: r > 2 ? .9 : .4 }); }
  humor(a, d) { this.animo = a; this.anT = d || 0; }

  talla() { // ajusta el lienzo y los buffers
    const gl = this.gl, cv = this.cv, dpr = Math.min(G.devicePixelRatio || 1, this.calidad > .9 ? 1.75 : this.calidad > .6 ? 1.25 : .8), W = Math.max(2, Math.round(cv.clientWidth * dpr)), H = Math.max(2, Math.round(cv.clientHeight * dpr)); if (this.W === W && this.H === H) return; this.W = cv.width = W; this.H = cv.height = H;
    for (const f of this.fb || []) { gl.deleteFramebuffer(f.f); if (f.t) gl.deleteTexture(f.t); (f.r || []).forEach(r => gl.deleteRenderbuffer(r)); } const fmt = this.hf ? gl.RGBA16F : gl.RGBA8, tx = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    const ms = { f: gl.createFramebuffer(), r: [gl.createRenderbuffer(), gl.createRenderbuffer()] }, n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES)[0] || 0); gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); [[fmt, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, ms.r[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, ms.r[i]); });
    const q = [Math.max(1, W >> 2), Math.max(1, H >> 2)]; this.fb = [ms, tx(W, H), tx(...q), tx(...q)];
  }
  proy(p) { const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5, .5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5]; }

  cuadro(dt, vel = 1) {
    if (!this.w) return; this.talla(); const gl = this.gl, w = this.w, k = this.k, c = this.cam, W = this.W, H = this.H; this.t += dt; dt = Math.min(dt, .1);
    /* KON se acerca a su posición lógica */
    const tx = this.X(w.k.x), tz = this.Z(w.k.y), dx = tx - k.x, dz = tz - k.z, dist = Math.hypot(dx, dz), paso = dt * 2.75 * vel * (dist > 1.2 ? 4 : 1); this.mov = dist > .02; if (dist <= paso) { k.x = tx; k.z = tz; } else { k.x += dx / dist * paso; k.z += dz / dist * paso; }
    let da = -w.k.d * Math.PI / 2 - k.a; da = Math.atan2(Math.sin(da), Math.cos(da)); k.a += Math.sign(da) * Math.min(Math.abs(da), dt * 7 * vel); this.brazo = Math.max(0, this.brazo - dt * 2.6 * vel); this.golpe = Math.max(0, (this.golpe || 0) - dt * 4); this.sac = Math.max(0, this.sac - dt * 1.8); if (this.anT && (this.anT -= dt) <= 0) { this.anT = 0; this.animo = 'normal'; }
    /* Cámara */
    const asp = W / H, fov = this.titulo ? .72 : .66; let yaw = c.yaw + c.yo, pit = c.pit + c.po, d, o; if (this.titulo) { yaw = .62 + Math.sin(this.t * .12) * .10; pit = .135; d = asp < .8 ? 4.1 : 4.4; o = [k.x - (asp < .8 ? 0 : .2), asp < .8 ? 1.35 : 1.05, k.z]; }
    else { const ext = Math.max(w.ancho / Math.max(asp, .35) * .95, w.alto * 1.25 + 1, 3.6); d = Math.min(Math.max(4.6, ext * 1.22 + 1.6), 10.5) * c.zo; const seg = ext * 1.22 + 1.6 > 10.5 || c.zo < .8 ? 1 : .28; o = [k.x * seg, .35, k.z * seg]; }
    if (c.salta) { c.salta = false; c.o = o.slice(); c.dd = d; c.pp = pit; }
    c.o = c.o.map((x, i) => x + (o[i] - x) * Math.min(1, dt * 3.2 * vel)); c.dd = c.dd ? c.dd + (d - c.dd) * Math.min(1, dt * 3) : d; d = c.dd; c.pp = c.pp ? c.pp + (pit - c.pp) * Math.min(1, dt * 4) : pit; pit = c.pp; const sh = this.sac * .08, ojo = [c.o[0] + Math.sin(yaw) * Math.cos(pit) * d + (Math.random() - .5) * sh, c.o[1] + Math.sin(pit) * d + (Math.random() - .5) * sh, c.o[2] + Math.cos(yaw) * Math.cos(pit) * d], mi = mira(ojo, c.o); ojo[1] = Math.max(.25, ojo[1]); const V = this.VP = mul(persp(fov, asp, .1, 90), mi.m);
    /* Luces */
    const luces = [[[k.x + Math.cos(-k.a) * .5, .8, k.z + Math.sin(-k.a) * .5], this.luzK.map(x => x * 1.1)]]; w.c.forEach((f, y) => f.forEach((t, x) => { const p = h => [this.X(x), h, this.Z(y)], a = (h, c, i) => luces.push([p(h), c.map(q => q * i)]); if (t.meta) a(.5, C.acido, 1.1); if (t.base) a(.5, C.naranja, 1); if (t.b === 'terminal') a(.9, C.ambar, .9); if (t.b === 'estacion') a(1, t.ok ? C.acido : C.rojo, t.ok ? 2.4 : .7); if (t.b === 'farola') a(1.2, C.ambar, 2.6); if (t.r === 'cristal') a(.5, C.hielo, .5); if (t.b === 'generador') a(.9, C.naranja, 1.2); if (t.r === 'residuo') a(.4, C.toxico, .35); })); luces.push([[-2.5, 2, -3], C.rosa.map(x => x * 2.2)]); if (luces.length > 6) { const z = luces.slice(1).sort((a, b) => Math.hypot(a[0][0] - k.x, a[0][2] - k.z) - Math.hypot(b[0][0] - k.x, b[0][2] - k.z)); luces.splice(1, 99, ...z.slice(0, 5)); } while (luces.length < 6) luces.push([[0, -9, 0], [0, 0, 0]]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[0].f); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    let p = this.P.c; gl.useProgram(p.p); gl.depthMask(false); gl.uniform3fv(p.u.X, mi.x); gl.uniform3fv(p.u.Y, mi.y); gl.uniform3fv(p.u.Z, mi.z); const tf = Math.tan(fov / 2); gl.uniform2f(p.u.F, tf * asp, tf); gl.uniform1f(p.u.t, this.t); this.dib(this.quad); gl.depthMask(true);
    p = this.P.s; gl.useProgram(p.p); const u = p.u; gl.uniformMatrix4fv(u.V, false, V); gl.uniform3fv(u.ojo, ojo); gl.uniform3fv(u.LP, luces.flatMap(l => l[0])); gl.uniform3fv(u.LC, luces.flatMap(l => l[1])); gl.uniform1f(u.niebla, this.titulo ? .042 : .040); this.u = u;
    if (this.calidad > .5) { gl.uniform1f(u.esp, -1); this.escena(); gl.uniform1f(u.esp, 1); if (!this.suelo) { this.suelo = this.geo(m => m.q([-60, 0, 60], [60, 0, 60], [60, 0, -60], [-60, 0, -60], [0, 1, 0], hex('#2b1722'), 0)); } gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.clear(gl.DEPTH_BUFFER_BIT); this.pinta(this.suelo, I(), 1, .60); gl.disable(gl.BLEND); } else gl.uniform1f(u.esp, 1);
    this.escena(); this.efectos(); gl.useProgram(this.P.l.p); gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); const q = this.P.l.u; gl.uniformMatrix4fv(q.V, false, V); gl.uniform3f(q.cen, c.o[0], 0, c.o[2]); gl.uniform1f(q.t, this.t % 1000); this.dib(this.lluvia, gl.LINES); gl.depthMask(true); gl.disable(gl.BLEND);
    /* Brillo y composición */
    const [ms, A, B, D] = this.fb; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, A.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); p = this.P.p; gl.useProgram(p.p); gl.uniform1i(p.u.a, 0); gl.uniform1i(p.u.b, 1); gl.uniform1f(p.u.t, this.t % 10); const ps = (dst, src, kk, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : W, dst ? dst.h : H); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(p.u.k, kk); gl.uniform2f(p.u.px, x / B.w, y / B.h); this.dib(this.quad); };
    ps(B, A, 0, 0, 0); for (const r of [1, 2.2, 4]) { ps(D, B, 1, r, 0); ps(B, D, 1, 0, r); } gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.t); ps(null, A, 2, 0, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }
  /* Baja la calidad si el equipo no llega a un ritmo fluido */
  ritmo(ms) { if (ms > 200) return; this.med += (ms - this.med) * .05; if (++this.fr > 70 && this.med > 34 && this.calidad > .4) { this.calidad -= .3; this.fr = 0; this.med = 16; } }
  dib(g, modo) { this.gl.bindVertexArray(g.vao); this.gl.drawArrays(modo === undefined ? this.gl.TRIANGLES : modo, 0, g.n); }
  pinta(g, m, e = 1, a = 1, t = [1, 1, 1]) { const gl = this.gl, u = this.u; gl.uniformMatrix4fv(u.M, false, m); gl.uniform1f(u.E, e); gl.uniform1f(u.A, a); gl.uniform3fv(u.tinte, t); this.dib(g); }
  escena() {
    const w = this.w, g = this.G, t = this.t, y0 = .22; this.pinta(this.ciu, I()); if (!this.titulo) this.pinta(this.let, I()); this.pinta(this.pis, I());
    w.c.forEach((f, y) => f.forEach((c, x) => {
      const X = this.X(x), Z = this.Z(y), k = x + ',' + y, b = tr(X, y0, Z);
      if (c.r) this.pinta(g[c.r], M(tr(X, y0 + (c.r === 'cristal' ? .04 + Math.sin(t * 2 + x) * .03 : 0), Z), ry(c.r === 'cristal' ? t * .6 + x : (x * 7 + y * 3) % 6), es(1.12)));
      if (c.meta) this.pinta(g.meta, M(b, ry(t * .5)), .8 + Math.sin(t * 3) * .25); if (c.base) this.pinta(g.base, M(b, tr(0, .004, 0)), .9);
      const haciaK = () => { const d = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(d => { const q = w.t(x + d[0], y + d[1]); return q && q.piso && !q.b; }) || [0, 1]; return ry(Math.atan2(d[0], d[1])); };
      if (c.b === 'terminal') { const m = M(b, haciaK()); this.pinta(g.terminal, m); this.pinta(g.pantalla, m, .9 + (Math.sin(t * 9 + x) > .9 ? -.4 : 0), 1, c.ok ? [.5, 1.4, .4] : [1, 1, 1]); }
      if (c.b === 'estacion') { this.pinta(g.estacion, b); this.pinta(g.nucleo, b, c.ok ? 1 + Math.sin(t * 4) * .15 : (Math.sin(t * 13) > .7 ? .4 : 0), 1, c.ok ? [1, 1, 1] : [.5, .12, .1]); }
      if (c.b === 'puerta' || c.abierta) { this.pinta(g.marco, b); if (c.ab === undefined) c.ab = 0; if (c.abierta) c.ab = Math.min(1, c.ab + .03); if (c.ab < 1) this.pinta(g.puerta, M(b, tr(0, c.ab * .95, 0), es(1, 1 - c.ab * .98, 1))); }
      if (c.obra) { const n = this.col.get(k), s = n === undefined ? 1 : Math.min(1, (t - n) * 1.6); this.pinta(g[c.b], M(b, es(s, s * (2 - s), s)), .85 + Math.sin(t * 3 + x) * .2); }
    })); this.kon();
  }
  kon() {
    const k = this.k, R = this.R, t = this.t, y = .22, bob = this.mov ? Math.abs(Math.sin(t * 11)) * .018 : Math.sin(t * 2.2) * .008, fe = this.animo === 'feliz', salto = fe ? Math.abs(Math.sin(t * 7)) * .16 : 0, tmb = this.animo === 'mal' ? Math.sin(t * 50) * .012 : 0, g = this.golpe ? Math.sin(this.golpe * 9) * .05 : 0, b = M(tr(k.x + tmb, y + salto, k.z), ry(k.a), tr(g, 0, 0), es(1.06)), bl = this.animo === 'normal' && (t % 3.7) < .12;
    this.pinta(R.orugas, b); this.pinta(R.cuerpo, M(b, tr(0, .19 + bob, 0), rz(this.mov ? -.05 : 0))); const en = this.w.e / this.w.emax; this.pinta(R.bat, M(b, tr(0, .19 + bob, 0)), en > .25 ? 1 : (Math.sin(t * 8) > 0 ? 1 : .1), 1, en > .5 ? [1, 1, 1] : en > .25 ? [1, .6, .3] : [1, .15, .15]);
    const h = M(b, tr(.03, .54 + bob * 1.7, 0), ry(this.mov || this.titulo ? (this.titulo ? Math.sin(t * .7) * .25 - .55 : 0) : Math.sin(t * .9) * .12), rz(this.animo === 'mal' ? -.16 : fe ? .1 : 0)); this.pinta(R.cabeza, h, .9); this.pinta(R.ojos[bl ? 'cerrado' : this.animo] || R.ojos.normal, h, 1.15);
    const s = Math.sin(Math.min(1, this.brazo) * Math.PI); for (const l of [-1, 1]) this.pinta(R.brazo, M(b, tr(.04 + s * .1, .36 + bob, l * .26), rz(fe ? 1.1 + Math.sin(t * 14) * .3 : -.55 - s * .5), ry(l * (.1 - s * .25))));
  }
  efectos() {
    const gl = this.gl; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); const w = this.w, dt = 1 / 60;
    w.c.forEach((f, y) => f.forEach((c, x) => { if (c.meta) for (let i = 0; i < 3; i++) this.pinta(this.G.haz, M(tr(this.X(x), .24, this.Z(y)), es(1, .18 + i * .22, 1)), 1, .035); }));
    this.part = this.part.filter(p => { p.t += dt; const q = p.t / p.d; if (q >= 1) return false; if (p.onda) this.pinta(this.G.onda, M(tr(...p.p), es(.2 + p.onda * q, 1, .2 + p.onda * q)), 1, (1 - q) * .55, p.c); else { p.v[1] -= 6 * dt; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * dt; if (p.p[1] < .24) { p.p[1] = .24; p.v[1] *= -.4; } this.pinta(this.G.chispa, M(tr(...p.p), es(p.e * (1 - q) * 1.6)), 1, .95, p.c); } return true; }); gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
G.Motor = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
