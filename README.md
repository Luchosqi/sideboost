# SideBoost

Dashboard para tu segundo monitor pensado para mantenerte enfocado: fondos de
pantalla configurables, control de Spotify y una lista de tareas, sin tener
que abrir el navegador y terminar distraído en otra pestaña.

## Características

- Carrusel de fondos configurable (paquetes de búsqueda de Pexels: autos,
  anime, o los que tú crees), todos editables y eliminables desde Ajustes.
- Control de Spotify: reproducir/pausar, siguiente/anterior y volumen, con los
  controles ocultos hasta que pasas el mouse por encima.
- Lista de tareas agrupada por urgencia (Vencidas / Hoy / Próximas), con
  categorías opcionales y una sección de completadas colapsable.
- Ventana de Ajustes estilo macOS: formato de hora 12h/24h, tiempo de
  inactividad antes de ocultar el cursor, duración del carrusel, color de
  acento y preferencias de Spotify.
- Diseño estilo Apple: tipografía del sistema, un solo color de acento y
  paneles con efecto vidrio (glassmorphism).

## Instalación

Requisitos: Node.js 18+ y npm.

```bash
git clone https://github.com/<tu-usuario>/sideboost.git
cd sideboost
npm install
```

## Configuración (API keys)

Cada persona que use este proyecto necesita sus propias credenciales — nunca
se suben al repositorio (`.env` está listado en `.gitignore`).

1. Copia el archivo de ejemplo:

   ```bash
   cp .env.example .env
   ```

2. **Pexels** (fondos de pantalla):
   - Crea una cuenta gratuita en https://www.pexels.com/api/
   - Copia tu API key y pégala en `.env` como `PEXELS_API_KEY`.

3. **Spotify** (now playing + control de reproducción):
   - Crea una app en https://developer.spotify.com/dashboard
   - En la configuración de la app, agrega exactamente esta Redirect URI:
     `http://127.0.0.1:8888/callback`
   - Copia el Client ID y el Client Secret a `.env` como `SPOTIFY_CLIENT_ID`
     y `SPOTIFY_CLIENT_SECRET`.

## Uso

```bash
npm start
```

La app se abre en pantalla completa, y detecta automáticamente un segundo
monitor conectado si hay uno disponible.

- Conecta Spotify desde el panel inferior izquierdo (el control de
  reproducción requiere una cuenta Premium; ver solo lo que suena funciona
  con cualquier cuenta).
- Abre Ajustes con el ícono de engranaje (arriba a la derecha) para cambiar
  el color de acento, los paquetes de fondos, el formato de hora y las
  preferencias de Spotify.
- Agrega tareas con el botón "Nueva tarea" (debajo del listado), con una
  categoría opcional.

## Estructura del proyecto

```
main.js              Proceso principal de Electron: ventana y canales IPC
preload.js           Puente seguro entre el proceso principal y el renderer
src/server/          Backend: OAuth de Spotify, Pexels, tareas, ajustes
src/renderer/         Interfaz del dashboard (HTML/CSS/JS)
```

## Notas

- Los tokens de Spotify, las tareas y los ajustes se guardan localmente en la
  carpeta de datos de usuario de Electron, no en el repositorio.
- Si cambian los permisos (scopes) de Spotify en el código, hay que
  reconectar la cuenta desde la app para que tome el nuevo permiso.
