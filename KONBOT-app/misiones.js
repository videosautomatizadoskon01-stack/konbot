/* KONBOT · misiones.js
   Para agregar una misión, copia un bloque y cambia sus datos. Campos:
   id, sec (sector), tit, con (concepto), intro, obj (lista de objetivos {t:texto, ok:mundo=>bool}),
   mapa (filas o función que las genera), dir (0 este, 1 sur, 2 oeste, 3 norte), energia, ini (código inicial),
   pistas, reto (líneas para la estrella), reg (registro de historia), sol (solución, solo para las pruebas) */
(function (G) {
'use strict';
const ent = (r, a, b) => a + Math.floor(r() * (b - a + 1)), el = (r, l) => l[ent(r, 0, l.length - 1)];
const mezcla = (r, l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = ent(r, 0, i);[l[i], l[j]] = [l[j], l[i]]; } return l; };

const SECTORES = [
  { n: 1, tit: 'Despertar', lugar: 'Instalación 07', aprende: 'Funciones y variables' },
  { n: 2, tit: 'Reactivación', lugar: 'Zona industrial', aprende: 'if, elif, else y operadores' },
  { n: 3, tit: 'Producción', lugar: 'Líneas automáticas', aprende: 'for, range y while' },
  { n: 4, tit: 'Ciudad Neon', lugar: 'En construcción', aprende: 'Listas y diccionarios', cerrado: true },
  { n: 5, tit: 'Red Profunda', lugar: 'En construcción', aprende: 'Módulos y excepciones', cerrado: true },
  { n: 6, tit: 'Sistema Central', lugar: 'En construcción', aprende: 'Clases y objetos', cerrado: true },
];

const MISIONES = [
  { id: 'impulso', sec: 1, tit: 'Primer impulso', con: 'Llamar funciones', dir: 0, mapa: ['K..G'],
    intro: 'KON despierta. Casi todos sus sistemas están apagados, pero el motor responde. Tú no lo mueves: le escribes qué hacer.\n\n`kon.move()` es una función. El nombre dice qué hace y los paréntesis la ejecutan. Cada línea es una orden y se cumplen de arriba hacia abajo.',
    obj: [{ t: 'Llevar a KON a la plataforma encendida', ok: w => w.aqui().meta }], ini: '# Cada línea es una orden para KON\nkon.move()\n',
    pistas: ['La plataforma está a 3 casillas y ya tienes una orden escrita.', 'Escribe kon.move() tres veces, una por línea.'], reto: 3,
    reg: 'REGISTRO 07-A. «Si alguien lee esto: la unidad de mantenimiento sigue en su cápsula. Nadie tuvo tiempo de encenderla.»', sol: 'kon.move()\nkon.move()\nkon.move()' },
  { id: 'cosecha', sec: 1, tit: 'Primera cosecha', con: 'Secuencias', dir: 0, mapa: ['Kmmmmm'],
    intro: 'Hay metal suelto en el pasillo. KON lo necesita para repararse.\n\n`kon.collect()` recoge lo que hay en su casilla o justo enfrente. Avanza, recoge y repite.',
    obj: [{ t: 'Recoger 5 de metal', ok: w => w.recogido.metal >= 5 }], ini: 'kon.move()\nkon.collect()\n',
    pistas: ['Las dos líneas que ya tienes recogen el primer metal.', 'Repite el par move + collect hasta completar cinco. Sí, es pesado: más adelante aprenderás a evitarlo.'], reto: 10,
    reg: 'REGISTRO 07-B. «Las máquinas no se malograron una por una. Se detuvieron todas en el mismo segundo.»', sol: 'kon.move()\nkon.collect()\n'.repeat(5) },
  { id: 'codigo', sec: 1, tit: 'El código de la puerta', con: 'Variables', dir: 2, mapa: r => ({ filas: ['TKD.G'], info: { codigo: ent(r, 1000, 9999) } }),
    intro: 'La puerta pide un código y el terminal lo muestra, pero cambia cada vez que ejecutas el programa.\n\nUna variable guarda un valor con un nombre:\n```\ncodigo = kon.read()\n```\nDesde ahí, `codigo` vale lo que leyó KON. `kon.turn_right()` y `kon.turn_left()` lo hacen girar.',
    obj: [{ t: 'Leer el terminal', ok: w => w.flags.leido0 }, { t: 'Abrir la puerta y llegar a la plataforma', ok: w => w.aqui().meta }], ini: '# KON empieza mirando al terminal\ncodigo = kon.read()\nprint(codigo)\n',
    pistas: ['Después de leer, KON sigue mirando al terminal. La puerta está detrás de él.', 'Dos veces kon.turn_right() lo dejan mirando a la puerta.', 'Usa kon.unlock(codigo), sin comillas, y luego avanza tres casillas.'], reto: 7,
    reg: 'REGISTRO 07-C. «Cambiamos los códigos cada hora. Daba igual: lo que entró no usaba puertas.»', prep: w => { w.terminales[0].valor = w.info.codigo; }, sol: 'c = kon.read()\nkon.turn_right()\nkon.turn_right()\nkon.unlock(c)\nkon.move()\nkon.move()\nkon.move()' },
  { id: 'estacion', sec: 1, tit: 'La primera estación', con: 'Crear funciones', dir: 0, mapa: ['Ke   ', ' .e  ', '  .e ', '   .S'],
    intro: 'La estación de energía está al final de la escalera. Pide 3 componentes.\n\nCada peldaño es igual al anterior. Con `def` puedes crear tu propia función y usarla las veces que quieras:\n```\ndef saludo():\n    print("hola")\n\nsaludo()\n```\nLas líneas con sangría son lo que hace la función.',
    obj: [{ t: 'Recoger 3 componentes', ok: w => w.recogido.componente >= 3 }, { t: 'Reparar la estación', ok: w => w.flags.reparada }], ini: 'def peldano():\n    kon.move()\n    kon.collect()\n    # ¿y ahora cómo baja KON al siguiente?\n\npeldano()\n',
    pistas: ['Después de recoger: gira a la derecha, avanza y vuelve a mirar al este.', 'Dentro de peldano() agrega kon.turn_right(), kon.move() y kon.turn_left().', 'Llama a peldano() tres veces y termina con kon.repair().'], reto: 10,
    reg: 'REGISTRO 07-D. La estación vuelve a zumbar. Un mensaje se repite en todos los canales: «NO RESTAURAR EL SISTEMA CENTRAL».', sol: 'def p():\n    kon.move()\n    kon.collect()\n    kon.turn_right()\n    kon.move()\n    kon.turn_left()\np()\np()\np()\nkon.repair()' },

  { id: 'red', sec: 2, tit: 'Equilibrar la red', con: 'Operadores', dir: 3, mapa: r => { const a = ent(r, 12, 60), b = ent(r, 12, 60); return { filas: ['TTT', 'K..'], info: { terminales: [{ valor: a }, { valor: b }, { espera: (a + b) * 2 }] } }; },
    intro: 'Dos generadores alimentan la zona industrial. El tercer terminal necesita saber cuánta potencia reservar: el doble de la suma de ambos.\n\nPython calcula con `+`, `-`, `*` y `/`. Los paréntesis deciden qué se resuelve primero.',
    obj: [{ t: 'Enviar al tercer terminal el doble de la suma', ok: w => w.flags.enviado }], ini: 'a = kon.read()\n\n# Ve al segundo terminal y lee el valor b\n',
    pistas: ['Para pasar al siguiente terminal: gira a la derecha, avanza y gira a la izquierda.', 'a + b * 2 no es lo mismo que (a + b) * 2. Pruébalo con print().', 'Frente al tercer terminal: kon.send((a + b) * 2)'], reto: 9,
    reg: 'REGISTRO 12-A. «El consumo se duplicó la última noche. Nadie encendió nada. Algo se estaba preparando.»', sol: 'a = kon.read()\nkon.turn_right()\nkon.move()\nkon.turn_left()\nb = kon.read()\nkon.turn_right()\nkon.move()\nkon.turn_left()\nkon.send((a + b) * 2)' },
  { id: 'calidad', sec: 2, tit: 'Control de calidad', con: 'if', dir: 0, mapa: r => ['K' + mezcla(r, 'mmmxxx'.split('')).join('')],
    intro: 'La faja mezcló metal con residuo tóxico, en un orden distinto cada vez. Si KON recoge residuo, hace cortocircuito.\n\nCon `if` el programa decide solo:\n```\nif kon.detect("metal"):\n    kon.collect()\n```\nLas líneas con sangría solo se ejecutan si la condición es verdadera.',
    obj: [{ t: 'Recoger todo el metal sin tocar el residuo', ok: w => w.quedan('metal') === 0 }], ini: 'def revisar():\n    kon.move()\n    # recoge solo si hay metal\n\nrevisar()\n',
    pistas: ['Pon el if dentro de la función, después de kon.move().', 'Son seis casillas: llama a revisar() seis veces.'], reto: 10,
    reg: 'REGISTRO 12-B. «El residuo sale de las máquinas que siguieron trabajando solas. Nadie les dijo que pararan.»', sol: 'def r():\n    kon.move()\n    if kon.detect("metal"):\n        kon.collect()\nr()\nr()\nr()\nr()\nr()\nr()' },
  { id: 'desvio', sec: 2, tit: 'El desvío', con: 'if y else', dir: 0, mapa: r => r() < .5 ? ['....', 'K#.G'] : ['.#..', 'K..G'],
    intro: 'Un derrumbe bloquea uno de los dos caminos y cambia en cada ejecución. El mismo programa tiene que servir para ambos casos.\n\n`else` es el plan B: se ejecuta cuando la condición del `if` es falsa.\n```\nif kon.can_move():\n    # camino directo\nelse:\n    # desvío\n```',
    obj: [{ t: 'Llegar a la plataforma por el camino libre', ok: w => w.aqui().meta }], ini: 'if kon.can_move():\n    kon.move()\nelse:\n    kon.turn_left()\n    kon.move()\n',
    pistas: ['Camino directo: avanzar tres veces.', 'Desvío: sube una casilla, gira a la derecha, avanza tres, gira a la derecha y baja una.', 'Ejecuta varias veces: te deben tocar los dos casos.'], reto: 13,
    reg: 'REGISTRO 12-C. Marcas de herramientas en el concreto. Este derrumbe lo provocó alguien, desde adentro.', sol: 'if kon.can_move():\n    kon.move()\n    kon.move()\n    kon.move()\nelse:\n    kon.turn_left()\n    kon.move()\n    kon.turn_right()\n    kon.move()\n    kon.move()\n    kon.move()\n    kon.turn_right()\n    kon.move()' },
  { id: 'rutas', sec: 2, tit: 'Tres rutas', con: 'elif', dir: 2, energia: 3, mapa: r => { const d = el(r, ['norte', 'este', 'sur']), g = x => d === x ? 'G' : '.'; return { filas: [' ' + g('norte') + '  ', ' .  ', 'TK.' + g('este'), ' .  ', ' ' + g('sur') + '  '], info: { terminales: [{ valor: d }] } }; },
    intro: 'La señal dice cuál de las tres plataformas está activa: `"norte"`, `"este"` o `"sur"`. La batería está en 3: alcanza para un solo viaje.\n\nCuando hay más de dos opciones se usa `elif`:\n```\nif ruta == "norte":\n    ...\nelif ruta == "este":\n    ...\nelse:\n    ...\n```\nUn `=` guarda. Dos `==` comparan.',
    obj: [{ t: 'Llegar a la plataforma activa con un solo viaje', ok: w => w.aqui().meta }], ini: '# KON empieza mirando al oeste\nruta = kon.read()\nprint(ruta)\n',
    pistas: ['KON mira al oeste. El norte le queda a la derecha y el sur a la izquierda.', 'Para el este necesita dos giros.', 'Los dos kon.move() finales son iguales en los tres casos: escríbelos una sola vez, sin sangría, al final.'], reto: 11,
    reg: 'REGISTRO 12-D. La señal no es automática. Alguien, en algún lugar, está eligiendo la ruta de KON.', sol: 'ruta = kon.read()\nif ruta == "norte":\n    kon.turn_right()\nelif ruta == "este":\n    kon.turn_right()\n    kon.turn_right()\nelse:\n    kon.turn_left()\nkon.move()\nkon.move()' },

  { id: 'linea', sec: 3, tit: 'Línea de producción', con: 'for y range', dir: 0, mapa: ['Kmmmmmmmmmmmm'],
    intro: 'Doce piezas en fila. ¿Vas a escribir veinticuatro líneas?\n\nUn bucle `for` repite por ti:\n```\nfor i in range(5):\n    kon.move()\n    kon.collect()\n```\n`range(5)` cuenta cinco vueltas: 0, 1, 2, 3 y 4. La variable `i` guarda en cuál vas.',
    obj: [{ t: 'Recoger 12 de metal', ok: w => w.recogido.metal >= 12 }], ini: 'for i in range(5):\n    kon.move()\n    kon.collect()\n',
    pistas: ['El programa ya funciona, pero se queda corto.', 'Cambia el número de range.'], reto: 3,
    reg: 'REGISTRO 19-A. «La línea producía piezas de algo muy grande. Ninguno de nosotros vio jamás el plano completo.»', sol: 'for i in range(12):\n    kon.move()\n    kon.collect()' },
  { id: 'perimetro', sec: 3, tit: 'El perímetro', con: 'Bucles anidados', dir: 0, mapa: { filas: ['Kcccc', 'c###c', 'c###c', 'c###c', 'ccccc'], info: { bajoK: 'cristal' } },
    intro: 'Los cristales rodean el núcleo de enfriamiento: cuatro lados iguales de cuatro casillas.\n\nUn bucle puede ir dentro de otro. El de adentro recorre un lado y el de afuera repite los lados.\n```\nfor lado in range(4):\n    for paso in range(4):\n        ...\n    ...\n```\nFíjate en la sangría: dice a qué bucle pertenece cada línea.',
    obj: [{ t: 'Recoger los 16 cristales', ok: w => w.recogido.cristal >= 16 }], ini: 'for paso in range(4):\n    kon.move()\n    kon.collect()\n\nkon.turn_right()\n',
    pistas: ['Lo que ya tienes recorre un lado y gira. Falta repetirlo cuatro veces.', 'Agrega arriba for lado in range(4): y dale 4 espacios más a todo lo demás.', 'El giro va dentro del bucle de afuera, pero fuera del de adentro.'], reto: 5,
    reg: 'REGISTRO 19-B. El núcleo de enfriamiento sigue tibio. Algo abajo nunca se apagó.', sol: 'for l in range(4):\n    for p in range(4):\n        kon.move()\n        kon.collect()\n    kon.turn_right()' },
  { id: 'ultimo', sec: 3, tit: 'Hasta el último metal', con: 'while', dir: 0, mapa: r => { const n = ent(r, 5, 12); return ['K' + 'm'.repeat(n) + '.'.repeat(13 - n)]; },
    intro: 'Esta vez la fila mide distinto en cada ejecución. No puedes saber cuántas vueltas dar.\n\n`while` repite mientras la condición siga siendo verdadera:\n```\nwhile kon.detect("metal"):\n    ...\n```\n`kon.detect()` revisa la casilla de KON y la de enfrente.',
    obj: [{ t: 'Recoger todo el metal, sea cual sea la cantidad', ok: w => w.quedan('metal') === 0 }, { t: 'Que el programa termine por sí solo', fin: true }], ini: 'while kon.detect("metal"):\n    kon.collect()\n',
    pistas: ['KON recoge el de enfrente, pero no avanza hacia el siguiente.', 'Agrega kon.move() dentro del while.'], reto: 3,
    reg: 'REGISTRO 19-C. «El Sistema Central no falló. Pidió más material. Y más. Y más. Nosotros cerramos la llave.»', sol: 'while kon.detect("metal"):\n    kon.collect()\n    kon.move()' },
  { id: 'noche', sec: 3, tit: 'Turno de noche', con: 'Automatización', dir: 0, energia: 20, enBase: true, mapa: r => ['Bmm' + mezcla(r, 'mmmmmmmxxxx'.split('')).join('') + 'm'],
    intro: 'Todo junto. El pasillo es largo, hay residuo mezclado y la batería no alcanza para un solo viaje.\n\n`while True` repite sin fin: es el corazón de un robot autónomo. En cada vuelta KON debe mirar, decidir y cuidar su energía.\n```\nif kon.energy() < 5:\n    kon.return_to_base()\n```\nCuando se cumpla el objetivo, la misión termina sola.',
    obj: [{ t: 'Recoger los 10 de metal sin quedarse sin energía', ok: w => w.recogido.metal >= 10 }], ini: 'while True:\n    objects = kon.scan()\n\n    if "metal" in objects:\n        kon.collect()\n\n    kon.move()\n',
    pistas: ['El programa inicial avanza bien hasta que se acaba la batería.', 'Agrega otro if que revise kon.energy() en cada vuelta.', 'Si kon.energy() es menor que 5, llama a kon.return_to_base().'], reto: 7,
    reg: 'REGISTRO 19-D. KON trabaja solo. En el horizonte se prende una luz, después otra. Ciudad Neon acaba de responder a su señal.', sol: 'while True:\n    if "metal" in kon.scan():\n        kon.collect()\n    if kon.energy() < 3:\n        kon.return_to_base()\n    kon.move()' },
];

const LIBRE = { id: 'libre', libre: true, tit: 'Tu base', con: 'Modo libre', dir: 0, energia: 60, enBase: true,
  mapa: ['............', '..#......#..', '............', '............', '.....B......', '............', '............', '..#......#..', '............'],
  intro: 'Este patio es tuyo. Los recursos vuelven a aparecer y lo que construyas se queda.\n\nEmpieza a mano si quieres, pero la idea es que termines con un programa que trabaje solo: buscar con `kon.radar()`, recoger, volver a cargar y construir con `kon.build()`.\n\nReiniciar devuelve a KON a la base con la batería llena. No pierdes recursos ni construcciones.',
  obj: [{ t: 'Reunir 30 recursos en total', ok: w => w.tot >= 30 }, { t: 'Construir un generador', ok: w => w.obras().some(o => o[2] === 'generador') }, { t: 'Levantar las cinco instalaciones', ok: w => new Set(w.obras().map(o => o[2])).size >= 5 }, { t: 'Reunir 300 recursos en total', ok: w => w.tot >= 300 }],
  ini: 'def ir_a(x, y):\n    # Completa esta función: lleva a KON hasta (x, y)\n    pass\n\nfor tipo, x, y in kon.radar():\n    print(tipo, x, y)\n',
  pistas: ['Para moverte al este: gira hasta que kon.direction() sea "este" y avanza hasta que la columna coincida.', 'Una función mirar(rumbo) con un while te ahorra mucho código.', 'Los muros bloquean: si kon.move() devuelve False, rodea.'] };

Object.assign(G, { SECTORES, MISIONES, LIBRE });
})(typeof window !== 'undefined' ? window : globalThis);
