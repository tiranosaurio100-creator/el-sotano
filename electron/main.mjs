/**
 * Ventana de la aplicación. Enseña la web ya generada (carpeta dist) sin servidor ni internet:
 * las páginas se piden a app://sotano/ y se leen del disco.
 */
import { readFile } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { Menu, BrowserWindow, app, protocol, session, shell } from 'electron';

const WEB = join(import.meta.dirname, 'dist');
const ORIGEN = 'app://sotano';
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
// La página solo puede cargar lo que trae la aplicación: no puede enviar nada fuera.
const SEGURIDAD = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'";

let ventana;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);

async function servir(peticion) {
  const responder = (cuerpo, tipo, status = 200) =>
    new Response(cuerpo, { status, headers: { 'Content-Type': tipo, 'Content-Security-Policy': SEGURIDAD } });
  try {
    const camino = decodeURIComponent(new URL(peticion.url).pathname);
    const archivo = join(WEB, camino.endsWith('/') ? `${camino}index.html` : camino);
    if (!archivo.startsWith(WEB + sep)) throw new Error('Fuera de la web');
    return responder(await readFile(archivo), TIPOS[extname(archivo)] ?? 'application/octet-stream');
  } catch {
    return responder(await readFile(join(WEB, '404.html')), TIPOS['.html'], 404);
  }
}

function crearMenu(espanol) {
  const t = (es, en) => (espanol ? es : en);
  const historial = () => ventana.webContents.navigationHistory;
  return Menu.buildFromTemplate([
    {
      label: t('Navegar', 'Go'),
      submenu: [
        { label: t('Atrás', 'Back'), accelerator: 'Alt+Left', click: () => historial().goBack() },
        { label: t('Adelante', 'Forward'), accelerator: 'Alt+Right', click: () => historial().goForward() },
        { label: t('Inicio', 'Home'), accelerator: 'Alt+Home', click: () => ventana.loadURL(portada(new URL(ventana.webContents.getURL()).pathname.startsWith('/en/'))) },
        { type: 'separator' },
        { label: t('Salir', 'Quit'), role: 'quit' },
      ],
    },
    {
      label: t('Ver', 'View'),
      submenu: [
        { label: t('Aumentar', 'Zoom in'), role: 'zoomIn', accelerator: 'CommandOrControl+Plus' },
        { label: t('Reducir', 'Zoom out'), role: 'zoomOut' },
        { label: t('Tamaño normal', 'Actual size'), role: 'resetZoom' },
        { type: 'separator' },
        { label: t('Pantalla completa', 'Full screen'), role: 'togglefullscreen' },
      ],
    },
    {
      label: t('Editar', 'Edit'),
      submenu: [
        { label: t('Cortar', 'Cut'), role: 'cut' },
        { label: t('Copiar', 'Copy'), role: 'copy' },
        { label: t('Pegar', 'Paste'), role: 'paste' },
      ],
    },
  ]);
}

const portada = (ingles) => `${ORIGEN}/${ingles ? 'en/' : ''}`;

function abrir() {
  // Empieza en el idioma de Windows. Luego manda el botón de la cabecera.
  const espanol = app.getLocale().startsWith('es');
  Menu.setApplicationMenu(crearMenu(espanol));
  ventana = new BrowserWindow({ width: 1280, height: 860, minWidth: 360, minHeight: 480, backgroundColor: '#171010', show: false });
  ventana.once('ready-to-show', () => ventana.show());
  // Botones de atrás y adelante del ratón.
  ventana.on('app-command', (_, orden) => {
    if (orden === 'browser-backward') ventana.webContents.navigationHistory.goBack();
    if (orden === 'browser-forward') ventana.webContents.navigationHistory.goForward();
  });
  ventana.loadURL(portada(!espanol));
}

// La ventana solo enseña la guía. Un enlace a otra web se abre en el navegador de siempre.
app.on('web-contents-created', (_, contenido) => {
  const fuera = (url) => { if (url.startsWith('https://')) shell.openExternal(url); };
  contenido.on('will-navigate', (evento) => {
    if (evento.url.startsWith(`${ORIGEN}/`)) return;
    evento.preventDefault();
    fuera(evento.url);
  });
  contenido.setWindowOpenHandler(({ url }) => { fuera(url); return { action: 'deny' }; });
});

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (ventana?.isMinimized()) ventana.restore();
    ventana?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_, permiso, decidir) => decidir(false));
    protocol.handle('app', servir);
    abrir();
  });
} else {
  app.quit();
}
