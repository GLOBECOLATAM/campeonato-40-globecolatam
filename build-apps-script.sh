#!/bin/sh
# Copia la lógica compartida (estadoInicial y applyOp) de logic.js a apps-script/Logica.js
cd "$(dirname "$0")"
{
  echo "/* GENERADO desde logic.js con build-apps-script.sh — no editar a mano. */"
  sed -n '/^var TORNEO/,/^\/\* ---------- Derivados/p' logic.js | sed '$d'
} > apps-script/Logica.js
echo "apps-script/Logica.js actualizado"
