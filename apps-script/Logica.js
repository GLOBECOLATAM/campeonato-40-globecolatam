/* GENERADO desde logic.js con build-apps-script.sh — no editar a mano. */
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

