/**
 * Servidor del Campeonato de 40 de GLOBECO LATAM.
 * Guarda el estado del campeonato en esta hoja de cálculo y lo entrega a la página.
 *
 * Hojas:
 *  - Config     → B1 tiene el PIN de 4 dígitos de los organizadores. Cámbialo ahí cuando quieras.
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
  CacheService.getScriptCache().remove(CACHE_KEY);
  return 'Listo. Ahora escribe el PIN en la hoja Config, celda B1.';
}

function asegurar_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('LISTO')) return;
  configurar();
  props.setProperty('LISTO', '1');
}

function doGet(e) {
  asegurar_();
  var rev = Number((e && e.parameter && e.parameter.rev) || -1);
  var txt = leerTexto_();
  var s = JSON.parse(txt);
  if (rev === s.rev) return json_({ ok: true, same: true, rev: s.rev, ahora: Date.now() });
  return json_({ ok: true, state: s, ahora: Date.now() });
}

function doPost(e) {
  asegurar_();
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Solicitud inválida.' }); }

  if (!pinValido_(body.pin)) {
    Utilities.sleep(1500); // frena a quien intente adivinar el PIN
    return json_({ ok: false, error: 'PIN incorrecto.', code: 'pin' });
  }
  if (body.action === 'login') return json_({ ok: true });

  if (body.action === 'op') {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_({ ok: false, error: 'El servidor está ocupado. Intenta otra vez.' });
    try {
      var s = JSON.parse(leerTexto_());
      var ahora = Date.now();
      applyOp(s, body.op, ahora);
      var txt = JSON.stringify(s);
      libro_().getSheetByName('Estado').getRange('A1').setValue(txt);
      CacheService.getScriptCache().put(CACHE_KEY, txt, 21600);
      libro_().getSheetByName('Bitacora').appendRow([new Date(ahora), body.op.type, JSON.stringify(body.op)]);
      return json_({ ok: true, state: s, ahora: ahora });
    } catch (x) {
      return json_({ ok: false, error: String(x.message || x) });
    } finally {
      lock.releaseLock();
    }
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

function pinValido_(pin) {
  var h = libro_().getSheetByName('Config');
  var real = h ? String(h.getRange('B1').getDisplayValue() || '').trim() : '';
  if (!/^\d{4}$/.test(real)) return false; // sin PIN configurado nadie puede escribir
  return String(pin || '') === real;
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
