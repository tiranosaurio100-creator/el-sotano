import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { idiomaDe, ruta, traducir, type Idioma, type Zona } from './idioma';

export const SECCIONES = {
  personajes: { titulo: 'Personajes', descripcion: 'Cómo se consigue cada uno, con qué empieza y qué desbloquea.' },
  items: { titulo: 'Items', descripcion: 'En el mismo orden que la colección del juego.' },
  trinkets: { titulo: 'Trinkets', descripcion: 'Qué hace cada uno y dónde encontrarlo.' },
  consumibles: { titulo: 'Consumibles', descripcion: 'Píldoras, cartas, runas y otros objetos de un solo uso.' },
  transformaciones: { titulo: 'Transformaciones', descripcion: 'Qué te dan y con qué items se consiguen.' },
  desafios: { titulo: 'Desafíos', descripcion: 'Reglas, requisitos y recompensa.' },
  logros: { titulo: 'Logros', descripcion: 'Cómo conseguirlos y qué desbloquean.' },
  bestiario: { titulo: 'Bestiario', descripcion: 'Enemigos y bosses, con sus estadísticas.' },
} as const;

export type Seccion = keyof typeof SECCIONES;

/** Cómo se llama en los textos lo que hay en cada sección. */
export const NOMBRES: Record<Seccion, { uno: string; varios: string; ninguno: string }> = {
  personajes: { uno: 'personaje', varios: 'personajes', ninguno: 'Ningún personaje' },
  items: { uno: 'item', varios: 'items', ninguno: 'Ningún item' },
  trinkets: { uno: 'trinket', varios: 'trinkets', ninguno: 'Ningún trinket' },
  consumibles: { uno: 'consumible', varios: 'consumibles', ninguno: 'Ningún consumible' },
  transformaciones: { uno: 'transformación', varios: 'transformaciones', ninguno: 'Ninguna transformación' },
  desafios: { uno: 'desafío', varios: 'desafíos', ninguno: 'Ningún desafío' },
  logros: { uno: 'logro', varios: 'logros', ninguno: 'Ningún logro' },
  bestiario: { uno: 'enemigo o boss', varios: 'enemigos y bosses', ninguno: 'Ningún enemigo o boss' },
};

export type Ficha = CollectionEntry<Seccion>;

export const IDS_SECCION = Object.keys(SECCIONES) as Seccion[];

/** Campos escritos en español en src/data. Los nombres ya están en inglés, como en el juego. */
const CAMPOS: Record<Seccion, string[]> = {
  personajes: ['comoSeObtiene', 'estadisticas.nombre', 'estadisticas.valor', 'rasgos', 'otrosIniciales', 'desbloqueos.condicion', 'inicialesConLogro.texto'],
  // Los lugares de un item se traducen al pintarlos: el filtro de salas y sus iconos los buscan en español.
  items: ['efectos', 'carga', 'estadisticas.nombre', 'estadisticas.valor'],
  trinkets: ['efectos', 'dondeSeObtiene', 'estadisticas.nombre', 'estadisticas.valor'],
  consumibles: ['efectos', 'pildoras.efecto', 'pildoras.gigante', 'variantes.nombre', 'variantes.texto', 'sinergias.texto'],
  transformaciones: ['descripcion', 'requisito', 'mejoras', 'estadisticas.nombre', 'estadisticas.valor', 'otrasFormas'],
  desafios: ['reglas', 'objetivo', 'comoSeDesbloquea', 'otrosIniciales'],
  logros: ['descripcion', 'comoSeConsigue', 'desbloquea.texto'],
  bestiario: ['estadisticas.nombre', 'estadisticas.valor', 'apareceEn', 'logros.condicion'],
};

function traducirCampo(valor: unknown, camino: string[]): unknown {
  if (!valor) return valor;
  if (Array.isArray(valor)) return valor.map((v) => traducirCampo(v, camino));
  if (camino.length === 0) return traducir(String(valor), 'en');
  const [campo, ...resto] = camino;
  const objeto = valor as Record<string, unknown>;
  return campo in objeto ? { ...objeto, [campo]: traducirCampo(objeto[campo], resto) } : valor;
}

/** La misma ficha en inglés, sin los nombres en español. */
function enIngles<S extends Seccion>(ficha: CollectionEntry<S>): CollectionEntry<S> {
  let data: any = ficha.data;
  for (const campo of CAMPOS[ficha.collection as Seccion]) data = traducirCampo(data, campo.split('.'));
  data = { ...data, resumen: data.resumenEn ?? (data.resumen && traducir(data.resumen, 'en')), nombreEs: undefined };
  if (ficha.id === 'pildoras') {
    data.nombre = traducir(data.nombre, 'en');
    data.pildoras = data.pildoras.map((p: object) => ({ ...p, nombreEs: undefined }));
  }
  // Las notas de los logros llevan el texto dibujado.
  if (ficha.collection === 'logros') data.imagen = data.imagen?.replace('/logros/', '/logros-en/');
  return { ...ficha, data };
}

/** Fichas de una sección en el orden del juego. */
export async function fichasDe<S extends Seccion>(seccion: S, idioma: Idioma): Promise<CollectionEntry<S>[]> {
  const fichas = (await getCollection(seccion)) as CollectionEntry<S>[];
  fichas.sort((a, b) => a.data.numero - b.data.numero);
  return idioma === 'en' ? fichas.map(enIngles) : fichas;
}

/** Rutas de detalle de una sección, cada una con su ficha anterior y siguiente. */
export async function rutasDe<S extends Seccion>(seccion: S, idioma: Idioma = 'es') {
  const fichas = await fichasDe(seccion, idioma);
  return fichas.map((ficha, i) => ({
    params: { id: ficha.id },
    props: { ficha, anterior: fichas[i - 1], siguiente: fichas[i + 1] },
  }));
}

/** Como getEntry, pero detiene el build si el enlace apunta a una ficha que no existe. */
export async function buscar<C extends Seccion>(ref: { collection: C; id: string }, idioma: Idioma): Promise<CollectionEntry<C>> {
  const ficha = await getEntry(ref.collection, ref.id);
  if (!ficha) throw new Error(`Enlace roto: no existe "${ref.id}" en src/data/${ref.collection}.json`);
  return idioma === 'en' ? enIngles(ficha as CollectionEntry<C>) : (ficha as CollectionEntry<C>);
}

/** Todo lo que necesita una página o componente, ya en el idioma de la dirección que se está viendo. */
export function guia(url: URL) {
  const idioma = idiomaDe(url);
  const buscarAqui = <C extends Seccion>(ref: { collection: C; id: string }) => buscar(ref, idioma);
  return {
    idioma,
    t: (texto: string, valores?: Record<string, string | number>) => traducir(texto, idioma, valores),
    ruta: (zona?: Zona, id?: string) => ruta(idioma, zona, id),
    fichasDe: <S extends Seccion>(seccion: S) => fichasDe(seccion, idioma),
    buscar: buscarAqui,
    buscarTodas: <C extends Seccion>(refs: { collection: C; id: string }[]) => Promise.all(refs.map((ref) => buscarAqui(ref))),
  };
}