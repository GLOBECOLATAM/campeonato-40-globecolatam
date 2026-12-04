/**
 * Servidor del Campeonato de 40 de GLOBECO LATAM.
 * Guarda el estado del campeonato en esta hoja de cálculo y lo entrega a la página.
 *
 * Hojas:
 *  - Config     → B1 tiene el PIN de 4 dígitos de los organizadores. Cámbialo ahí cuando quieras.
 *                 B2 tiene el PIN de administrador: además de anotar, puede cambiar
 *                 entre semifinales y cuartos de final, y agregar o quitar la Ronda 4.
 *                 Debe ser distinto al de B1.
 *  - Estado     → A1 guarda el campeonato completo (no lo edites a mano).
 *  - Bitacora   → cada cambio que hace un organizador, con fecha y hora.
 *
 * Primera vez: ejecuta la función `configurar` desde el editor y acepta los permisos.
 * La lógica de validación (applyOp, estadoInicial) vive en Logica.js.
 */

var CACHE_KEY = 'estado_v1';

function configurar() {
  var ss = libro_();
  if (ss.getName() !== 'Campeonato de 40 · GLOBECO LATAM') ss.rename('Campeonato de 40 · GLOBECO LATAM');
  var cfg = hoja_(ss, 'Config');
  if (!cfg.getRange('A1').getValue()) {
    cfg.getRange('A1:B1').setValues([['PIN organizadores', '']]);
    cfg.getRange('B1').setNumberFormat('@');
    cfg.getRange('A3').setValue('Escribe en B1 un PIN de 4 dígitos. Solo quien lo conozca podrá anotar resultados.');
  }
  var est = hoja_(ss, 'Estado');
  if (!est.getRange('A1').getValue()) est.getRange('A1').setValue(JSON.stringify(estadoInicial()));
  var bit = hoja_(ss, 'Bitacora');
  if (!bit.getRange('A1').getValue()) bit.getRange('A1:C1').setValues([['Fecha', 'Operación', 'Detalle']]);
  configurarAdmin_(cfg);
  CacheService.getScriptCache().remove(CACHE_KEY);
  return 'Listo. Ahora escribe el PIN en la hoja Config, celda B1.';
}

function configurarAdmin_(cfg) {
  if (cfg.getRange('A2').getValue()) return;
  cfg.getRange('A2').setValue('PIN administrador');
  cfg.getRange('B2').setNumberFormat('@');
  cfg.getRange('A4').setValue('Escribe en B2 otro PIN de 4 dígitos, distinto al de B1. Con ese PIN se cambia entre semifinales y cuartos de final, y se agrega o quita la Ronda 4.');
}

function asegurar_() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('LISTO')) {
    configurar();
    props.setProperty('LISTO', '1');
    props.setProperty('LISTO_ADMIN', '1');
  } else if (!props.getProperty('LISTO_ADMIN')) {
    configurarAdmin_(hoja_(libro_(), 'Config'));
    props.setProperty('LISTO_ADMIN', '1');
  }
}

/* Cambio único autorizado por el organizador el 4/12/2026: vuelven María Belen y Jordana
   (pareja 5, GTM) para tener 14 parejas y 3 rondas sin descansos. Solo si aún no hay resultados. */
function vuelve5UnaVez_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('VUELVE_5')) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    if (props.getProperty('VUELVE_5')) return;
    props.setProperty('VUELVE_5', '1');
    var s = JSON.parse(leerTexto_());
    if (Object.keys(s.res || {}).length) return;
    var p5 = s.parejas.filter(function (p) { return p.id === 5; })[0];
    if (!p5 || !p5.baja) return;
    p5.emp = 'GTM';
    var ops = [], estaba = !!s.revelado, ahora = Date.now();
    if (estaba) ops.push({ type: 'revelar', on: false });
    ops.push({ type: 'baja', id: 5, on: false });
    if (estaba) ops.push({ type: 'revelar', on: true });
    ops.forEach(function (op) { applyOp(s, op, ahora); });
    var txt = JSON.stringify(s), ss = libro_();
    ss.getSheetByName('Estado').getRange('A1').setValue(txt);
    CacheService.getScriptCache().put(CACHE_KEY, txt, 21600);
    ops.forEach(function (op) { ss.getSheetByName('Bitacora').appendRow([new Date(ahora), op.type, JSON.stringify(op)]); });
  } catch (x) {
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  asegurar_();
  vuelve5UnaVez_();
  var rev = Number((e && e.parameter && e.parameter.rev) || -1);
  var txt = leerTexto_();
  var s = JSON.parse(txt);
  if (rev === s.rev) return json_({ ok: true, same: true, rev: s.rev, ahora: Date.now() });
  return json_({ ok: true, state: publico_(s), ahora: Date.now() });
}

function doPost(e) {
  asegurar_();
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Solicitud inválida.' }); }

  // Aceptación del reglamento: cualquiera puede registrarla, sin PIN.
  if (body.action === 'aceptar') return aplicar_({ type: 'acepta', pareja: Number(body.pareja), jugador: Number(body.jugador) });

  var rol = rolDe_(body.pin);
  if (!rol) {
    Utilities.sleep(1500); // frena a quien intente adivinar el PIN
    return json_({ ok: false, error: 'PIN incorrecto.', code: 'pin' });
  }
  if (body.action === 'login') return json_({ ok: true, rol: rol });

  if (body.action === 'op') {
    if (body.op && (body.op.type === 'formato' || body.op.type === 'rondas' || body.op.type === 'revelar' || body.op.type === 'baja' || body.op.type === 'agregar') && rol !== 'admin')
      return json_({ ok: false, error: 'Este cambio necesita el PIN de administrador.', code: 'admin' });
    return aplicar_(body.op);
  }
  return json_({ ok: false, error: 'Acción desconocida.' });
}

function leerTexto_() {
  var c = CacheService.getScriptCache();
  var txt = c.get(CACHE_KEY);
  if (txt) return txt;
  var h = libro_().getSheetByName('Estado');
  txt = h ? String(h.getRange('A1').getValue() || '') : '';
  if (!txt) txt = JSON.stringify(estadoInicial());
  c.put(CACHE_KEY, txt, 21600);
  return txt;
}

/* 'admin' si coincide con B2, 'org' si coincide con B1, null si no.
   Un PIN vacío o que no sea de 4 dígitos en la hoja no deja entrar a nadie. */
function rolDe_(pin) {
  var h = libro_().getSheetByName('Config');
  if (!h) return null;
  var v = h.getRange('B1:B2').getDisplayValues();
  var org = String(v[0][0] || '').trim(), adm = String(v[1][0] || '').trim();
  var p = String(pin || '');
  if (!/^\d{4}$/.test(p)) return null;
  if (/^\d{4}$/.test(adm) && p === adm) return 'admin';
  if (/^\d{4}$/.test(org) && p === org) return 'org';
  return null;
}

/* Aplica una operación con candado, la guarda y la anota en la Bitácora.
   Las aceptaciones del reglamento quedan además en la hoja "Aceptaciones". */
function aplicar_(op) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return json_({ ok: false, error: 'El servidor está ocupado. Intenta otra vez.' });
  try {
    var s = JSON.parse(leerTexto_());
    var ahora = Date.now();
    var ya = op && op.type === 'acepta' && s.aceptan && s.aceptan[op.pareja + '-' + op.jugador];
    applyOp(s, op, ahora);
    var txt = JSON.stringify(s);
    var ss = libro_();
    ss.getSheetByName('Estado').getRange('A1').setValue(txt);
    CacheService.getScriptCache().put(CACHE_KEY, txt, 21600);
    ss.getSheetByName('Bitacora').appendRow([new Date(ahora), op.type, JSON.stringify(op)]);
    if (op.type === 'acepta' && !ya) {
      var p = s.parejas.filter(function (x) { return x.id === op.pareja; })[0];
      var h = hoja_(ss, 'Aceptaciones');
      if (!h.getRange('A1').getValue()) h.getRange('A1:D1').setValues([['Fecha', 'Pareja', 'Nombre', 'Empresa']]);
      h.appendRow([new Date(ahora), op.pareja, op.jugador === 1 ? p.j1 : p.j2, p.emp]);
    }
    return json_({ ok: true, state: publico_(s), ahora: ahora });
  } catch (x) {
    return json_({ ok: false, error: String(x.message || x) });
  } finally {
    lock.releaseLock();
  }
}

/* Mientras los enfrentamientos no se generen, nadie recibe quién juega contra quién
   (ni mirando la red): se mandan mesas vacías con la misma forma. */
function publico_(s) {
  if (s.revelado) return s;
  var c = JSON.parse(JSON.stringify(s));
  Object.keys(c.fixture).forEach(function (r) {
    c.fixture[r] = c.fixture[r].map(function () { return [0, 0]; });
  });
  return c;
}

function libro_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  ss = SpreadsheetApp.create('Campeonato de 40 · GLOBECO LATAM');
  PropertiesService.getScriptProperties().setProperty('SHEET_ID', ss.getId());
  return ss;
}

function hoja_(ss, nombre) {
  return ss.getSheetByName(nombre) || ss.insertSheet(nombre);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
