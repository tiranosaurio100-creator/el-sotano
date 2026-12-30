import datos from '../i18n/datos.en.json';
import interfaz from '../i18n/interfaz.en.json';

/**
 * La guía se escribe en español y se traduce con dos diccionarios «español → inglés»:
 * `interfaz.en.json` (botones, títulos, avisos) y `datos.en.json` (los textos de src/data).
 * Si falta una traducción, `npm run build` falla y dice cuál.
 */
export type Idioma = 'es' | 'en';

/** Cómo se llama cada sección en las direcciones en inglés: /personajes/ es /en/characters/. */
export const RUTAS_EN = {
  personajes: 'characters',
  items: 'items',
  trinkets: 'trinkets',
  consumibles: 'consumables',
  transformaciones: 'transformations',
  desafios: 'challenges',
  logros: 'achievements',
  bestiario: 'bestiary',
  progreso: 'progress',
} as const;
export type Zona = keyof typeof RUTAS_EN;

const DICCIONARIO = new Map<string, string>([...Object.entries(datos), ...Object.entries(interfaz)]);

/** Traduce un texto. `{algo}` se sustituye por el valor de ese nombre. */
export function traducir(texto: string, idioma: Idioma, valores: Record<string, string | number> = {}) {
  let final = texto;
  if (idioma === 'en') {
    const ingles = DICCIONARIO.get(texto);
    if (ingles === undefined && /\p{L}/u.test(texto)) throw new Error(`Falta la traducción al inglés de "${texto}" en src/i18n`);
    final = ingles ?? texto;
  }
  return final.replace(/\{(\w+)\}/g, (hueco, nombre) => String(valores[nombre] ?? hueco));
}

export const idiomaDe = (url: URL): Idioma => (/^\/en(\/|$)/.test(url.pathname) ? 'en' : 'es');

/** Dirección de una sección o de uno de sus elementos. Sin sección, la portada. */
export function ruta(idioma: Idioma, zona?: Zona, id?: string) {
  const partes = [idioma === 'en' && 'en', zona && (idioma === 'en' ? RUTAS_EN[zona] : zona), id].filter(Boolean);
  return partes.length ? `/${partes.join('/')}/` : '/';
}

/** Sección a la que pertenece la página actual y su dirección en el otro idioma. */
export function situar(url: URL) {
  const idioma = idiomaDe(url);
  const [primera, id] = url.pathname.split('/').filter(Boolean).slice(idioma === 'en' ? 1 : 0);
  const zona = (Object.keys(RUTAS_EN) as Zona[]).find((z) => (idioma === 'en' ? RUTAS_EN[z] : z) === primera);
  return { zona, traducida: ruta(idioma === 'en' ? 'es' : 'en', zona, zona && id) };
}
