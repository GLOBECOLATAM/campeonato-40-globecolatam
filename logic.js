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
    { k: 'SF', n: 'Semifinales', corto: 'Semis' },
    { k: 'FN', n: 'Finales', corto: 'Finales' }
  ],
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
      R3: [[1, 9], [2, 12], [3, 10], [4, 14], [5, 13], [6, 8], [7, 11]]
    },
    horas: { R1: '', R2: '', R3: '', SF: '', FN: '' },
    inicio: { R1: 0, R2: 0, R3: 0, SF: 0, FN: 0 },
    res: {},
    ties: {},
    semis: null
  };
}

/* Aplica una operación del organizador sobre el estado. Lanza Error con un
   mensaje legible si la operación no es válida. `ahora` viene del servidor. */
function applyOp(s, op, ahora) {
  function entero(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x; }
  function texto(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max); }
  var etapas = ['R1', 'R2', 'R3', 'SF', 'FN'];
  var idOk = /^(R[123]-[1-7]|SF-[12]|FN-[12])$/;
  if (!op || typeof op.type !== 'string') throw new Error('Operación vacía.');

  switch (op.type) {
    case 'res': {
      if (!idOk.test(op.id)) throw new Error('Partida desconocida.');
      var a = op.a, b = op.b;
      if (!entero(a) || !entero(b) || a < 0 || b < 0 || a > 40 || b > 40)
        throw new Error('Los puntos van de 0 a 40.');
      if (a === 40 && b === 40) throw new Error('Las dos parejas no pueden llegar a 40: la partida termina cuando una llega.');
      var w = null;
      if (/^(SF|FN)/.test(op.id) && a === b) {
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
      s.inicio[op.etapa] = op.on ? ahora : 0;
      break;
    case 'hora':
      if (etapas.indexOf(op.etapa) < 0) throw new Error('Etapa desconocida.');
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
        if (s.res['SF-1'] || s.res['SF-2']) throw new Error('Borra primero los resultados de semifinales.');
        s.semis = null;
        break;
      }
      var sd = op.seeds;
      if (!Array.isArray(sd) || sd.length !== 4) throw new Error('Se necesitan 4 semifinalistas.');
      var vistos = {};
      for (var k = 0; k < 4; k++) {
        if (!entero(sd[k]) || sd[k] < 1 || sd[k] > 14 || vistos[sd[k]]) throw new Error('Semifinalistas inválidos.');
        vistos[sd[k]] = 1;
      }
      s.semis = { seeds: sd.slice(), t: ahora };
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
  if (etapa === 'R1' || etapa === 'R2' || etapa === 'R3') {
    return s.fixture[etapa].map(function (m, i) {
      return { id: etapa + '-' + (i + 1), etapa: etapa, mesa: i + 1, a: m[0], b: m[1] };
    });
  }
  if (etapa === 'SF') {
    if (!s.semis) return [];
    var sd = s.semis.seeds;
    return [
      { id: 'SF-1', etapa: 'SF', mesa: 1, a: sd[0], b: sd[3], titulo: 'Semifinal 1', sub: '1.º contra 4.º' },
      { id: 'SF-2', etapa: 'SF', mesa: 2, a: sd[1], b: sd[2], titulo: 'Semifinal 2', sub: '2.º contra 3.º' }
    ];
  }
  if (etapa === 'FN') {
    if (!s.semis) return [];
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

function todasLasPartidas(s) {
  var out = [];
  TORNEO.etapas.forEach(function (e) { out = out.concat(partidasDe(s, e.k)); });
  return out;
}

function clasificatoriasJugadas(s) {
  var n = 0;
  ['R1', 'R2', 'R3'].forEach(function (r) {
    partidasDe(s, r).forEach(function (m) { if (s.res[m.id]) n++; });
  });
  return n;
}

/* Tabla general con desempates:
   puntos acumulados → partidas ganadas → diferencia → enfrentamiento directo
   (solo entre dos parejas que jugaron entre sí) → desempate del juez. */
function tabla(s) {
  var filas = {};
  s.parejas.forEach(function (p) {
    filas[p.id] = { p: p, r: { R1: null, R2: null, R3: null }, pj: 0, pg: 0, pe: 0, pp: 0, pf: 0, pc: 0 };
  });
  ['R1', 'R2', 'R3'].forEach(function (r) {
    partidasDe(s, r).forEach(function (m) {
      var x = s.res[m.id];
      if (!x) return;
      var A = filas[m.a], B = filas[m.b];
      A.r[r] = x.a; B.r[r] = x.b;
      A.pj++; B.pj++;
      A.pf += x.a; A.pc += x.b; B.pf += x.b; B.pc += x.a;
      if (x.a > x.b) { A.pg++; B.pp++; } else if (x.b > x.a) { B.pg++; A.pp++; } else { A.pe++; B.pe++; }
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
  ['R1', 'R2', 'R3'].forEach(function (r) {
    partidasDe(s, r).forEach(function (m) {
      var x = s.res[m.id];
      if (!x) return;
      if (m.a === a && m.b === b) { if (x.a !== x.b) out = x.a > x.b ? [a, b] : [b, a]; }
      if (m.a === b && m.b === a) { if (x.a !== x.b) out = x.a > x.b ? [b, a] : [a, b]; }
    });
  });
  return out;
}

/* ¿Se pueden generar las semifinales? Devuelve {ok, motivos, empates, top4}. */
function estadoSemis(s) {
  var t = tabla(s);
  var jugadas = clasificatoriasJugadas(s);
  var motivos = [];
  if (jugadas < 21) motivos.push('Faltan ' + (21 - jugadas) + ' de 21 partidas clasificatorias.');
  var abiertos = [], vistos = {};
  t.forEach(function (f) {
    if (f.tie && !f.tie.por && f.tie.desde <= 4 && !vistos[f.tie.key]) {
      vistos[f.tie.key] = 1;
      abiertos.push(f.tie);
    }
  });
  if (abiertos.length) motivos.push(abiertos.length === 1
    ? 'Hay un empate sin resolver que afecta a los semifinalistas.'
    : 'Hay ' + abiertos.length + ' empates sin resolver que afectan a los semifinalistas.');
  return { ok: motivos.length === 0, motivos: motivos, empates: abiertos, top4: t.slice(0, 4).map(function (f) { return f.p.id; }), tabla: t };
}

/* Etapa en curso: la primera con partidas pendientes. */
function etapaActual(s) {
  var orden = ['R1', 'R2', 'R3'];
  for (var i = 0; i < orden.length; i++) {
    var ms = partidasDe(s, orden[i]);
    if (ms.some(function (m) { return !s.res[m.id]; })) return orden[i];
  }
  if (!s.semis) return 'CL'; // clasificación lista, faltan semifinales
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

if (typeof module !== 'undefined') module.exports = { TORNEO: TORNEO, estadoInicial: estadoInicial, applyOp: applyOp, tabla: tabla, partidasDe: partidasDe, estadoSemis: estadoSemis, etapaActual: etapaActual, podio: podio, ladoGanador: ladoGanador, clasificatoriasJugadas: clasificatoriasJugadas };
