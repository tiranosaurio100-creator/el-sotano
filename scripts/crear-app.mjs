/**
 * Crea el programa de Windows a partir de la web ya generada en dist.
 *
 *   npm run app
 *
 * Deja en release/ la carpeta del programa y el .zip para compartir.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { packager } from '@electron/packager';

const RAIZ = join(import.meta.dirname, '..');
const RELEASE = join(RAIZ, 'release');
const PREPARADO = join(RELEASE, 'preparado');
const NOMBRE = 'El Sotano';
const { version, devDependencies } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
if (!existsSync(join(RAIZ, 'dist/index.html'))) throw new Error('Falta la web generada. Usa "npm run app", que la genera antes.');

// Solo entra lo que necesita el programa: la web y la ventana, sin las herramientas de desarrollo.
rmSync(RELEASE, { recursive: true, force: true });
mkdirSync(PREPARADO, { recursive: true });
cpSync(join(RAIZ, 'dist'), join(PREPARADO, 'dist'), { recursive: true });
cpSync(join(RAIZ, 'electron/main.mjs'), join(PREPARADO, 'main.mjs'));
writeFileSync(join(PREPARADO, 'package.json'), JSON.stringify({ name: 'el-sotano', productName: NOMBRE, version, type: 'module', main: 'main.mjs' }));

const [carpeta] = await packager({
  dir: PREPARADO,
  out: RELEASE,
  name: NOMBRE,
  platform: 'win32',
  arch: 'x64',
  electronVersion: devDependencies.electron,
  icon: join(RAIZ, 'electron/icono.ico'),
  asar: true,
  win32metadata: { CompanyName: 'El Sotano', FileDescription: 'El Sótano', ProductName: 'El Sótano' },
});

// Las tipografías exigen que su licencia viaje con ellas.
const licencias = join(carpeta, 'licencias-tipografias');
mkdirSync(licencias);
for (const fuente of ['atkinson-hyperlegible', 'jersey-15']) cpSync(join(RAIZ, 'node_modules/@fontsource', fuente, 'LICENSE'), join(licencias, `${fuente}.txt`));

const zip = join(RELEASE, `El-Sotano-${version}-windows.zip`);
// tar viene con Windows 10 y 11, y crea .zip con la opción -a.
execFileSync(join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-c', '-f', zip, '-C', RELEASE, carpeta.slice(RELEASE.length + 1)]);
rmSync(PREPARADO, { recursive: true });
console.log(`Listo: ${zip} (${Math.round(statSync(zip).size / 1024 / 1024)} MB)`);
