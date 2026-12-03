# Campeonato de 40 · GLOBECO LATAM

Página del Campeonato Interempresarial de 40 de GLOBECO LATAM, entre GTM, PRAVIA y FLUIDMAQ. Muestra en vivo las partidas, la tabla de posiciones, las semifinales, la final y los ganadores.

**Página pública:** https://globecolatam.github.io/campeonato-40-globecolatam/
El código QR está en [`qr.png`](qr.png) y también se abre desde el botón QR de la página.

## Cómo funciona

- **Todos ven todo sin clave.** La página se actualiza sola cada 8 segundos.
- **Solo los organizadores anotan resultados**, con un PIN de 4 dígitos que se pide en el candado de arriba a la derecha.
- Los datos se guardan en una hoja de Google mediante Apps Script (carpeta `apps-script/`).
- Mientras `API_URL` esté vacío en `index.html`, la página funciona en **modo prueba**: guarda los datos solo en ese dispositivo y el PIN de prueba es `0000`.

## Formato

- 14 parejas y 7 mesas a la vez.
- 3 rondas clasificatorias: cada partida dura 25 minutos o termina cuando una pareja llega a 40. Se permite empate.
- Se acumulan todos los puntos, con un máximo de 120.
- Desempate: partidas ganadas → diferencia de puntos → enfrentamiento directo → partida a 10 o sorteo, que registra el organizador.
- Semifinales 1.º contra 4.º y 2.º contra 3.º, luego gran final y tercer lugar. Son 25 partidas en total. Desde las semifinales no hay empates: el organizador marca quién ganó las manos adicionales y el marcador original no se toca.

## Instalar el servidor (una sola vez)

1. Crea una hoja de cálculo de Google y entra a **Extensiones → Apps Script**.
2. Copia los archivos `apps-script/Servidor.js` y `apps-script/Logica.js` como dos archivos `.gs`. Copia también `appsscript.json`: actívalo en Configuración → *Mostrar el archivo de manifiesto*.
   Con [clasp](https://github.com/google/clasp) basta con `clasp create --type sheets --rootDir apps-script` y luego `clasp push`.
3. Ejecuta la función **`configurar`** y acepta los permisos.
4. En la hoja **Config**, escribe el PIN de 4 dígitos en la celda **B1**.
5. Entra a **Implementar → Nueva implementación → Aplicación web**. Configura *Ejecutar como: yo* y *Quién tiene acceso: cualquier persona*. Copia la URL que termina en `/exec`.
6. Pega esa URL en `index.html`, en `CONFIG.API_URL`, y publica el cambio.

Para cambiar el PIN, edita la celda B1 de la hoja Config. Todos los cambios quedan registrados en la hoja **Bitacora**.

### Enfrentamientos ocultos y cuenta regresiva

Hasta que el administrador toque **Generar enfrentamientos** (en Partidas o en la tarjeta *Formato del campeonato*), la página muestra una cuenta regresiva hasta el inicio y las mesas con blur. El servidor no envía quién juega contra quién mientras estén ocultos. La fecha de la cuenta regresiva está en `logic.js` (`TORNEO.inicioEvento` y `TORNEO.inicioTexto`). Se pueden volver a ocultar mientras no haya resultados.

### PIN de administrador (opcional)

En la celda **B2** de la hoja Config va un segundo PIN de 4 dígitos, distinto al de B1. Con él, en la pestaña **Finales** (o en **Reglas**), la tarjeta *Formato del campeonato* permite:

- **Agregar o quitar la Ronda 4** clasificatoria (7 partidas más, sin rivales repetidos; máximo 160 puntos). No se puede cambiar si las eliminatorias ya están generadas, ni quitarla si ya tiene resultados.
- **Cambiar entre semifinales y cuartos de final.** Con cuartos clasifican 8: 1.º contra 8.º, 4.º contra 5.º, 2.º contra 7.º y 3.º contra 6.º. No se puede cambiar si ya hay resultados de eliminatorias.

Ambos cambios se pueden deshacer con el mismo PIN. El PIN de administrador también sirve para entrar como organizador. En modo prueba es `9999`.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La página completa |
| `logic.js` | Reglas: cruces, tabla, desempates, semifinales y finales |
| `apps-script/` | Servidor en Google Apps Script |
| `build-apps-script.sh` | Copia `estadoInicial` y `applyOp` de `logic.js` a `apps-script/Logica.js` |
