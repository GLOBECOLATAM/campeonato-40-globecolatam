/* Lógica del campeonato. La usa la página (index.html).
   applyOp y estadoInicial están copiadas tal cual en apps-script/Code.gs:
   si cambias una, cambia la otra. */

var TORNEO = {
  minutos: 25,
  tope: 40,
  etapas: [
    { k: 'R1', n: 'Ronda 1', corto: 'R1' },
    { k: 'R2', n: 'Ronda 2', corto: 'R2' },
    { k: 'R3', n: 'Ronda 3', corto: 'R3' },
    { k: 'R4', n: 'Ronda 4', corto: 'R4' },
    { k: 'QF', n: 'Cuartos de final', corto: 'Cuartos' },
    { k: 'SF', n: 'Semifinales', corto: 'Semis' },
    { k: 'FN', n: 'Finales', corto: 'Finales' }
  ],
  // Cuenta regresiva hasta el inicio: viernes 4 de diciembre de 2026, 13:00 (hora de Ecuador).
  inicioEvento: Date.parse('2026-12-04T13:00:00-05:00'),
  inicioTexto: 'viernes 4 de diciembre · 13:00',
  // Ronda 4 opcional (la activa el administrador). Nadie repite rival de las rondas 1 a 3.
  fixtureR4: [[1, 10], [2, 8], [3, 11], [4, 13], [5, 9], [6, 12], [7, 14]],
  empresas: ['GTM', 'PRAVIA', 'FLUIDMAQ', 'GTM / PRAVIA', 'Por confirmar']
};

function estadoInicial() {
  return {
    v: 1,
    rev: 0,
    actualizado: 0,
    evento: { fecha: '', lugar: '' },
    parejas: [
      { id: 1, j1: 'Israel', j2: 'Gabby', emp: 'GTM' },
      { id: 2, j1: 'Mauricio', j2: 'Edwin', emp: 'GTM' },
      { id: 3, j1: 'Omar', j2: 'Marjorie', emp: 'GTM' },
      { id: 4, j1: 'Bryan', j2: 'Luis Salinas', emp: 'GTM' },
      { id: 5, j1: 'Mario Proaño', j2: 'Paula', emp: 'GTM' },
      { id: 6, j1: 'Gaby Pila', j2: 'Mishel', emp: 'GTM' },
      { id: 7, j1: 'Herman', j2: 'Álvaro', emp: 'GTM' },
      { id: 8, j1: 'Pablo', j2: 'Fabián Gaibor', emp: 'GTM' },
      { id: 9, j1: 'Mario Torres', j2: 'Jack Dahik', emp: 'PRAVIA' },
      { id: 10, j1: 'Pietro', j2: 'Sol', emp: 'PRAVIA' },
      { id: 11, j1: 'David', j2: 'Derek', emp: 'PRAVIA' },
      { id: 12, j1: 'Alex Rocha', j2: 'Camila Córdova', emp: 'FLUIDMAQ' },
      { id: 13, j1: 'Jhonny Mera', j2: 'Kevin Moscoso', emp: 'FLUIDMAQ' },
      { id: 14, j1: 'Emerson', j2: 'Melody', emp: 'GTM' }
    ],
    fixture: {
      R1: [[1, 8], [2, 11], [3, 9], [4, 12], [5, 10], [6, 14], [7, 13]],
      R2: [[1, 11], [2, 9], [3, 12], [4, 10], [5, 14], [6, 13], [7, 8]],
      R3: [[1, 9], [2, 12], [3, 10], [4, 14], [5, 13], [6, 8], [7, 11]],
      R4: TORNEO.fixtureR4.map(function (m) { return m.slice(); })
    },
    horas: { R1: '', R2: '', R3: '', R4: '', QF: '', SF: '', FN: '' },
    inicio: { R1: 0, R2: 0, R3: 0, R4: 0, QF: 0, SF: 0, FN: 0 },
    revelado: false,  // los enfrentamientos se ven solo cuando el administrador los genera
    rondas: 3,        // 3 o 4 rondas clasificatorias; solo lo cambia el PIN de administrador
    res: {},
    ties: {},
    formato: 'semis', // 'semis' (clasifican 4) o 'cuartos' (clasifican 8); solo lo cambia el PIN de administrador
    semis: null       // llaves generadas: { seeds: [4 u 8 ids en orden de tabla], t }
  };
}

/* Formato de eliminatorias: 'semis' (top 4) o 'cuartos' (top 8). */
function formatoDe(s) { return s.formato === 'cuartos' ? 'cuartos' : 'semis'; }
function clasificanDe(s) { return formatoDe(s) === 'cuartos' ? 8 : 4; }
/* Rondas clasificatorias activas: R1–R3, o R1–R4 si el administrador agregó la cuarta. */
function rondasDe(s) { return s.rondas === 4 ? ['R1', 'R2', 'R3', 'R4'] : ['R1', 'R2', 'R3']; }
function mesasDe(s) { return s.fixture.R1.length; }
function clasificatoriasTotal(s) {
  return rondasDe(s).reduce(function (n, r) { return n + (s.fixture[r] || TORNEO.fixtureR4).length; }, 0);
}
/* Partidas que cuenta cada pareja (con número impar, la Ronda 4 es solo de reposición). */
function partidasPorPareja(s) { return s.reposicion ? 3 : rondasDe(s).length; }
function imparDe(s) { return activasDe(s).length % 2 === 1; }
function activasDe(s) { return s.parejas.filter(function (p) { return !p.baja; }); }

/* Fixture de 4 rondas sin rivales repetidos para un número par de parejas
   (método del círculo: la primera queda fija y las demás rotan). */
function generarFixture(ids) {
  var arr = ids.slice(), n = arr.length, out = {};
  ['R1', 'R2', 'R3', 'R4'].forEach(function (r) {
    var ronda = [];
    for (var i = 0; i < n / 2; i++) ronda.push([arr[i], arr[n - 1 - i]]);
    out[r] = ronda;
    arr = [arr[0], arr[n - 1]].concat(arr.slice(1, n - 1));
  });
  return out;
}
/* Arma las rondas con las parejas activas.
   Par: sin descansos. Impar: en cada ronda descansa una pareja distinta (apoya como juez)
   y la Ronda 4 es corta, de reposición: las 3 que descansaron juegan su tercera partida.
   Como son 3, una juega contra otra pareja ("extra") cuya partida solo suma para la que descansó. */
function armarFixture(s) {
  var act = activasDe(s).map(function (p) { return p.id; });
  delete s.descansa; delete s.extra;
  if (act.length % 2 === 0) {
    var orig = act.length === 14 && act.every(function (id, i) { return id === i + 1; });
    s.fixture = orig ? estadoInicial().fixture : generarFixture(act);
    if (s.reposicion) { s.rondas = 3; delete s.reposicion; }
    if (!orig && s.rondas !== 4) delete s.fixture.R4;
    return;
  }
  var f = generarFixture(act.concat([0])), fx = {}, desc = {};
  ['R1', 'R2', 'R3'].forEach(function (r) {
    fx[r] = [];
    f[r].forEach(function (m) {
      if (m[0] === 0) desc[r] = m[1]; else if (m[1] === 0) desc[r] = m[0]; else fx[r].push(m);
    });
  });
  function jugaron(a, b) {
    return ['R1', 'R2', 'R3'].some(function (r) {
      return fx[r].some(function (m) { return (m[0] === a && m[1] === b) || (m[0] === b && m[1] === a); });
    });
  }
  var d = [desc.R1, desc.R2, desc.R3];
  var combos = [[0, 1, 2], [0, 2, 1], [1, 2, 0]], elegido = combos[0];
  for (var c = 0; c < combos.length; c++) if (!jugaron(d[combos[c][0]], d[combos[c][1]])) { elegido = combos[c]; break; }
  var solo = d[elegido[2]], extra = null;
  var cand = act.filter(function (id) { return d.indexOf(id) < 0 && !jugaron(id, solo); });
  extra = cand.length ? cand[cand.length - 1] : act.filter(function (id) { return d.indexOf(id) < 0; })[0];
  fx.R4 = [[d[elegido[0]], d[elegido[1]]], [solo, extra]];
  s.fixture = fx;
  s.descansa = desc;
  s.extra = { id: 'R4-2', pareja: extra };
  s.rondas = 4;
  s.reposicion = true;
}
/* ¿Esta pareja no suma en esta partida? (la partida extra de reposición) */
function noSuma(s, m, id) { return !!(s.extra && s.extra.id === m.id && s.extra.pareja === id); }

function hayResultadosEliminatoria(s) {
  return Object.keys(s.res).some(function (k) { return /^(QF|SF|FN)-/.test(k); });
}

/* Aplica una operación del organizador sobre el estado. Lanza Error con un
   mensaje legible si la operación no es válida. `ahora` viene del servidor. */
function applyOp(s, op, ahora) {
  function entero(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
  function texto(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max); }
  var etapas = ['R1', 'R2', 'R3', 'R4', 'QF', 'SF', 'FN'];
  var idOk = /^(R[1234]-[1-7]|QF-[1-4]|SF-[12]|FN-[12])$/;
  if (!op || typeof op.type !== 'string') throw new Error('Operación vacía.');

  switch (op.type) {
    case 'res': {
      if (!idOk.test(op.id)) throw new Error('Partida desconocida.');
      var a = op.a, b = op.b;
      if (!entero(a) || !entero(b) || a < 0 || b < 0 || a > 40 || b > 40)
        throw new Error('Los puntos van de 0 a 40.');
      if (a === 40 && b === 40) throw new Error('Las dos parejas no pueden llegar a 40: la partida termina cuando una llega.');
      var w = null;
      if (/^R/.test(op.id) && !s.revelado) throw new Error('Primero genera los enfrentamientos.');
      if (/^R4/.test(op.id) && s.rondas !== 4) throw new Error('Este campeonato no tiene Ronda 4.');
      if (/^QF/.test(op.id) && formatoDe(s) !== 'cuartos') throw new Error('Este campeonato no tiene cuartos de final.');
      if (/^(QF|SF|FN)/.test(op.id) && a === b) {
        if (op.w !== 'a' && op.w !== 'b') throw new Error('En esta fase no hay empate: indica quién ganó las manos adicionales.');
        w = op.w;
      }
      s.res[op.id] = { a: a, b: b, w: w, t: ahora };
      break;
    }
    case 'resDel':
      if (!idOk.test(op.id)) throw new Error('Partida desconocida.');
      delete s.res[op.id];
      break;
    case 'inicio':
      if (etapas.indexOf(op.etapa) < 0) throw new Error('Etapa desconocida.');
      if (!s.inicio) s.inicio = {};
      s.inicio[op.etapa] = op.on ? ahora : 0;
      break;
    case 'hora':
      if (etapas.indexOf(op.etapa) < 0) throw new Error('Etapa desconocida.');
      if (!s.horas) s.horas = {};
      s.horas[op.etapa] = texto(op.hora, 20);
      break;
    case 'evento':
      s.evento = { fecha: texto(op.fecha, 60), lugar: texto(op.lugar, 80) };
      break;
    case 'pareja': {
      var p = null;
      for (var i = 0; i < s.parejas.length; i++) if (s.parejas[i].id === op.id) p = s.parejas[i];
      if (!p) throw new Error('Pareja desconocida.');
      var j1 = texto(op.j1, 40), j2 = texto(op.j2, 40), emp = texto(op.emp, 30);
      if (!j1 || !j2) throw new Error('Escribe el nombre de los dos jugadores.');
      p.j1 = j1; p.j2 = j2; p.emp = emp || 'Por confirmar';
      break;
    }
    case 'tie': {
      if (!Array.isArray(op.orden) || op.orden.length < 2) throw new Error('Desempate incompleto.');
      var key = op.orden.slice().sort(function (x, y) { return x - y; }).join('-');
      if (key !== op.key) throw new Error('El desempate no coincide con las parejas empatadas.');
      s.ties[key] = {
        orden: op.orden.slice(),
        metodo: op.metodo === 'sorteo' ? 'sorteo' : 'partida',
        nota: texto(op.nota, 80),
        t: ahora
      };
      break;
    }
    case 'tieDel':
      delete s.ties[op.key];
      break;
    case 'semis': {
      if (op.seeds === null) {
        if (hayResultadosEliminatoria(s)) throw new Error('Borra primero los resultados de las eliminatorias.');
        s.semis = null;
        break;
      }
      var n = clasificanDe(s);
      var sd = op.seeds;
      if (!Array.isArray(sd) || sd.length !== n) throw new Error('Se necesitan ' + n + ' parejas clasificadas.');
      var vistos = {};
      for (var k = 0; k < n; k++) {
        if (!entero(sd[k]) || sd[k] < 1 || sd[k] > 14 || vistos[sd[k]]) throw new Error('Parejas clasificadas inválidas.');
        vistos[sd[k]] = 1;
      }
      s.semis = { seeds: sd.slice(), t: ahora };
      break;
    }
    case 'formato': {
      // El servidor exige el PIN de administrador para esta operación.
      if (op.f !== 'semis' && op.f !== 'cuartos') throw new Error('Formato desconocido.');
      if (formatoDe(s) === op.f) throw new Error(op.f === 'cuartos' ? 'Ya está en cuartos de final.' : 'Ya está en semifinales.');
      if (hayResultadosEliminatoria(s)) throw new Error('Ya hay resultados de eliminatorias. Bórralos antes de cambiar el formato.');
      s.formato = op.f;
      s.semis = null; // las llaves armadas eran del otro formato
      break;
    }
    case 'acepta': {
      // Un jugador confirma que leyó el reglamento (no necesita PIN).
      var pa = null;
      for (var q = 0; q < s.parejas.length; q++) if (s.parejas[q].id === op.pareja) pa = s.parejas[q];
      if (!pa || (op.jugador !== 1 && op.jugador !== 2)) throw new Error('Elige tu nombre de la lista.');
      if (!s.aceptan) s.aceptan = {};
      var kk = op.pareja + '-' + op.jugador;
      if (!s.aceptan[kk]) s.aceptan[kk] = ahora;
      break;
    }
    case 'baja': {
      // El servidor exige el PIN de administrador para esta operación.
      if (s.revelado || Object.keys(s.res).length) throw new Error('Solo se puede antes de generar los enfrentamientos.');
      var pb = null;
      for (var z = 0; z < s.parejas.length; z++) if (s.parejas[z].id === op.id) pb = s.parejas[z];
      if (!pb) throw new Error('Pareja desconocida.');
      pb.baja = !!op.on;
      var act = activasDe(s).map(function (p) { return p.id; });
      if (act.length < 4) { pb.baja = false; throw new Error('Se necesitan al menos 4 parejas.'); }
      // Con número impar no se arma fixture (una pareja descansaría): se espera otro cambio
      // y no se pueden generar los enfrentamientos hasta que el número sea par.
      armarFixture(s);
      s.ties = {};
      s.semis = null;
      break;
    }
    case 'agregar': {
      // Nueva pareja (PIN de administrador). Solo antes del primer resultado; las rondas se rearman.
      if (Object.keys(s.res).length) throw new Error('Ya hay resultados: no se pueden agregar parejas.');
      var n1 = texto(op.j1, 40), n2 = texto(op.j2, 40), ne = texto(op.emp, 30);
      if (!n1 || !n2) throw new Error('Escribe el nombre de los dos jugadores.');
      var nid = s.parejas.reduce(function (mx, p) { return Math.max(mx, p.id); }, 0) + 1;
      s.parejas.push({ id: nid, j1: n1, j2: n2, emp: ne || 'Por confirmar' });
      armarFixture(s);
      s.ties = {};
      s.semis = null;
      break;
    }
    case 'revelar': {
      // El servidor exige el PIN de administrador para esta operación.
      if (op.on) {
        var na = activasDe(s).length;
        if (na < 4) throw new Error('Se necesitan al menos 4 parejas.');
        s.revelado = true; break;
      }
      if (Object.keys(s.res).length) throw new Error('Ya hay resultados: no se pueden volver a ocultar los enfrentamientos.');
      s.revelado = false;
      break;
    }
    case 'rondas': {
      // El servidor exige el PIN de administrador para esta operación.
      if (op.n !== 3 && op.n !== 4) throw new Error('Solo puede haber 3 o 4 rondas.');
      if (s.reposicion) throw new Error('Con número impar de parejas la Ronda 4 es de reposición y no se puede quitar ni cambiar.');
      if ((s.rondas === 4 ? 4 : 3) === op.n) throw new Error('Ya hay ' + op.n + ' rondas.');
      if (s.semis) throw new Error('Las eliminatorias ya están generadas. Deshazlas antes de cambiar las rondas.');
      if (op.n === 3 && Object.keys(s.res).some(function (k) { return /^R4-/.test(k); }))
        throw new Error('La Ronda 4 ya tiene resultados. Bórralos antes de quitarla.');
      if (!s.fixture.R4) {
        var act4 = activasDe(s).map(function (p) { return p.id; });
        s.fixture.R4 = act4.length === 14 ? TORNEO.fixtureR4.map(function (m) { return m.slice(); }) : generarFixture(act4).R4;
      }
      s.rondas = op.n;
      break;
    }
    default:
      throw new Error('Operación no permitida.');
  }
  s.rev = (s.rev || 0) + 1;
  s.actualizado = ahora;
  return s;
}

/* ---------- Derivados (solo en la página) ---------- */

function ladoGanador(r) {
  if (!r) return null;
  if (r.a > r.b) return 'a';
  if (r.b > r.a) return 'b';
  return r.w || null;
}

function partidasDe(s, etapa) {
  if (/^R[1-4]$/.test(etapa)) {
    if (etapa === 'R4' && s.rondas !== 4) return [];
    return (s.fixture[etapa] || TORNEO.fixtureR4).map(function (m, i) {
      return { id: etapa + '-' + (i + 1), etapa: etapa, mesa: i + 1, a: m[0], b: m[1] };
    });
  }
  var cuartos = formatoDe(s) === 'cuartos';
  var listas = s.semis && s.semis.seeds.length === clasificanDe(s);
  if (etapa === 'QF') {
    if (!cuartos || !listas) return [];
    var q = s.semis.seeds;
    return [
      { id: 'QF-1', etapa: 'QF', mesa: 1, a: q[0], b: q[7], titulo: 'Cuartos 1', sub: '1.º contra 8.º' },
      { id: 'QF-2', etapa: 'QF', mesa: 2, a: q[3], b: q[4], titulo: 'Cuartos 2', sub: '4.º contra 5.º' },
      { id: 'QF-3', etapa: 'QF', mesa: 3, a: q[1], b: q[6], titulo: 'Cuartos 3', sub: '2.º contra 7.º' },
      { id: 'QF-4', etapa: 'QF', mesa: 4, a: q[2], b: q[5], titulo: 'Cuartos 4', sub: '3.º contra 6.º' }
    ];
  }
  if (etapa === 'SF') {
    if (!listas) return [];
    if (cuartos) {
      var qf = partidasDe(s, 'QF');
      var gq = qf.map(function (m) { var l = ladoGanador(s.res[m.id]); return l ? m[l] : null; });
      return [
        { id: 'SF-1', etapa: 'SF', mesa: 1, a: gq[0], b: gq[1], titulo: 'Semifinal 1', sub: 'Cuartos 1 contra Cuartos 2', ph: ['Ganador Cuartos 1', 'Ganador Cuartos 2'] },
        { id: 'SF-2', etapa: 'SF', mesa: 2, a: gq[2], b: gq[3], titulo: 'Semifinal 2', sub: 'Cuartos 3 contra Cuartos 4', ph: ['Ganador Cuartos 3', 'Ganador Cuartos 4'] }
      ];
    }
    var sd = s.semis.seeds;
    return [
      { id: 'SF-1', etapa: 'SF', mesa: 1, a: sd[0], b: sd[3], titulo: 'Semifinal 1', sub: '1.º contra 4.º' },
      { id: 'SF-2', etapa: 'SF', mesa: 2, a: sd[1], b: sd[2], titulo: 'Semifinal 2', sub: '2.º contra 3.º' }
    ];
  }
  if (etapa === 'FN') {
    if (!listas) return [];
    var sf = partidasDe(s, 'SF');
    var g = [], p = [];
    sf.forEach(function (m) {
      var l = ladoGanador(s.res[m.id]);
      g.push(l ? m[l] : null);
      p.push(l ? m[l === 'a' ? 'b' : 'a'] : null);
    });
    return [
      { id: 'FN-1', etapa: 'FN', mesa: 1, a: g[0], b: g[1], titulo: 'Gran final', ph: ['Ganador Semifinal 1', 'Ganador Semifinal 2'] },
      { id: 'FN-2', etapa: 'FN', mesa: 2, a: p[0], b: p[1], titulo: 'Tercer lugar', ph: ['Perdedor Semifinal 1', 'Perdedor Semifinal 2'] }
    ];
  }
  return [];
}

/* Etapas que existen con el formato actual (sin cuartos si van directo a semis). */
function etapasDe(s) {
  return TORNEO.etapas.filter(function (e) {
    if (e.k === 'QF') return formatoDe(s) === 'cuartos';
    if (e.k === 'R4') return s.rondas === 4;
    return true;
  });
}

/* Total de partidas: clasificatorias + 4 de cuartos (si hay) + 2 semis + final y tercer lugar. */
function totalPartidas(s) { return clasificatoriasTotal(s) + (formatoDe(s) === 'cuartos' ? 4 : 0) + 4; }

function todasLasPartidas(s) {
  var out = [];
  etapasDe(s).forEach(function (e) { out = out.concat(partidasDe(s, e.k)); });
  return out;
}

function clasificatoriasJugadas(s) {
  var n = 0;
  rondasDe(s).forEach(function (r) {
    partidasDe(s, r).forEach(function (m) { if (s.res[m.id]) n++; });
  });
  return n;
}

/* Tabla general con desempates:
   puntos acumulados → partidas ganadas → diferencia → enfrentamiento directo
   (solo entre dos parejas que jugaron entre sí) → desempate que decide la organización. */
function tabla(s) {
  var filas = {};
  activasDe(s).forEach(function (p) {
    filas[p.id] = { p: p, r: { R1: null, R2: null, R3: null, R4: null }, pj: 0, pg: 0, pe: 0, pp: 0, pf: 0, pc: 0 };
  });
  rondasDe(s).forEach(function (r) {
    partidasDe(s, r).forEach(function (m) {
      var x = s.res[m.id];
      if (!x) return;
      var A = noSuma(s, m, m.a) ? null : filas[m.a], B = noSuma(s, m, m.b) ? null : filas[m.b];
      if (A) { A.r[r] = x.a; A.pj++; A.pf += x.a; A.pc += x.b; if (x.a > x.b) A.pg++; else if (x.b > x.a) A.pp++; else A.pe++; }
      if (B) { B.r[r] = x.b; B.pj++; B.pf += x.b; B.pc += x.a; if (x.b > x.a) B.pg++; else if (x.a > x.b) B.pp++; else B.pe++; }
    });
  });
  var lista = Object.keys(filas).map(function (k) {
    var f = filas[k]; f.dif = f.pf - f.pc; f.pts = f.pf; return f;
  });
  function base(x, y) { return (y.pts - x.pts) || (y.pg - x.pg) || (y.dif - x.dif); }
  lista.sort(function (x, y) { return base(x, y) || (x.p.id - y.p.id); });

  // agrupar empates en los tres primeros criterios
  var grupos = [], i = 0;
  while (i < lista.length) {
    var j = i + 1;
    while (j < lista.length && base(lista[i], lista[j]) === 0) j++;
    grupos.push(lista.slice(i, j));
    i = j;
  }

  var res = [];
  grupos.forEach(function (g) {
    var pos = res.length + 1;
    if (g.length === 1) {
      g[0].tie = null;
      res.push(g[0]);
      return;
    }
    var ids = g.map(function (f) { return f.p.id; }).sort(function (a, b) { return a - b; });
    var key = ids.join('-');
    var info = { key: key, ids: ids, desde: pos, hasta: pos + g.length - 1, por: null };
    var orden = null;

    if (g.length === 2) {
      var d = directo(s, g[0].p.id, g[1].p.id);
      if (d) { orden = d; info.por = 'directo'; }
    }
    if (!orden && s.ties[key]) {
      orden = s.ties[key].orden;
      info.por = s.ties[key].metodo;
      info.nota = s.ties[key].nota;
    }
    if (orden) {
      g.sort(function (x, y) { return orden.indexOf(x.p.id) - orden.indexOf(y.p.id); });
    }
    g.forEach(function (f) { f.tie = info; res.push(f); });
  });
  res.forEach(function (f, k) { f.pos = k + 1; });
  // posiciones compartidas mientras el empate siga abierto
  res.forEach(function (f) { f.posTxt = f.tie && !f.tie.por ? f.tie.desde : f.pos; });
  return res;
}

function directo(s, a, b) {
  var out = null;
  rondasDe(s).forEach(function (r) {
    partidasDe(s, r).forEach(function (m) {
      var x = s.res[m.id];
      if (!x || (s.extra && s.extra.id === m.id)) return;
      if (m.a === a && m.b === b) { if (x.a !== x.b) out = x.a > x.b ? [a, b] : [b, a]; }
      if (m.a === b && m.b === a) { if (x.a !== x.b) out = x.a > x.b ? [b, a] : [a, b]; }
    });
  });
  return out;
}

/* ¿Se pueden generar las llaves (semis o cuartos)? Devuelve {ok, motivos, empates, top, n}. */
function estadoSemis(s) {
  var t = tabla(s);
  var n = clasificanDe(s);
  var jugadas = clasificatoriasJugadas(s);
  var motivos = [], tot = clasificatoriasTotal(s);
  if (jugadas < tot) motivos.push('Faltan ' + (tot - jugadas) + ' de ' + tot + ' partidas clasificatorias.');
  var abiertos = [], vistos = {};
  t.forEach(function (f) {
    if (f.tie && !f.tie.por && f.tie.desde <= n && !vistos[f.tie.key]) {
      vistos[f.tie.key] = 1;
      abiertos.push(f.tie);
    }
  });
  if (abiertos.length) motivos.push(abiertos.length === 1
    ? 'Hay un empate sin resolver que afecta a los clasificados.'
    : 'Hay ' + abiertos.length + ' empates sin resolver que afectan a los clasificados.');
  var top = t.slice(0, n).map(function (f) { return f.p.id; });
  return { ok: motivos.length === 0, motivos: motivos, empates: abiertos, n: n, top: top, top4: top.slice(0, 4), tabla: t };
}

/* Etapa en curso: la primera con partidas pendientes. */
function etapaActual(s) {
  var orden = rondasDe(s);
  for (var i = 0; i < orden.length; i++) {
    var ms = partidasDe(s, orden[i]);
    if (ms.some(function (m) { return !s.res[m.id]; })) return orden[i];
  }
  if (!s.semis || s.semis.seeds.length !== clasificanDe(s)) return 'CL'; // clasificación lista, faltan las llaves
  if (partidasDe(s, 'QF').some(function (m) { return !s.res[m.id]; })) return 'QF';
  if (partidasDe(s, 'SF').some(function (m) { return !s.res[m.id]; })) return 'SF';
  if (partidasDe(s, 'FN').some(function (m) { return !s.res[m.id]; })) return 'FN';
  return 'FIN';
}

function podio(s) {
  if (etapaActual(s) !== 'FIN') return null;
  var fn = partidasDe(s, 'FN');
  var f = fn[0], t = fn[1];
  var lf = ladoGanador(s.res[f.id]), lt = ladoGanador(s.res[t.id]);
  return {
    primero: f[lf], segundo: f[lf === 'a' ? 'b' : 'a'], tercero: t[lt]
  };
}

if (typeof module !== 'undefined') module.exports = { TORNEO: TORNEO, estadoInicial: estadoInicial, applyOp: applyOp, tabla: tabla, partidasDe: partidasDe, estadoSemis: estadoSemis, etapaActual: etapaActual, podio: podio, ladoGanador: ladoGanador, clasificatoriasJugadas: clasificatoriasJugadas, formatoDe: formatoDe, clasificanDe: clasificanDe, etapasDe: etapasDe, totalPartidas: totalPartidas, rondasDe: rondasDe, clasificatoriasTotal: clasificatoriasTotal, mesasDe: mesasDe, imparDe: imparDe, activasDe: activasDe, generarFixture: generarFixture, todasLasPartidas: todasLasPartidas, armarFixture: armarFixture, noSuma: noSuma, partidasPorPareja: partidasPorPareja };
