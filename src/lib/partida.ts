/**
 * Lee un archivo de guardado del juego (persistentgamedata). Todo ocurre en el navegador.
 *
 * Tras una cabecera de 16 bytes y 4 de control vienen bloques seguidos: tipo, tamaño y número
 * de casillas (enteros de 32 bits) y las casillas, de 1 byte o de 4. La casilla 0 no se usa.
 * El sitio de cada marca se contrastó con los logros de 68 partidas reales.
 * Los errores son claves: la página les pone el texto en su idioma.
 */

export interface Partida {
  /** 1 si se tiene. La posición es el número de logro, item o desafío. */
  logros: number[];
  items: number[];
  desafios: number[];
  /** Contadores del juego. Entre ellos están las marcas de cada personaje. */
  contadores: number[];
}

const BLOQUE = { logros: 1, contadores: 2, items: 4, desafios: 7 };
const DE_CUATRO_BYTES = [2, 3, 8, 9];
/** Afterbirth+ terminaba en el logro 403. En las partidas anteriores las marcas van en otro orden. */
const LOGROS_MINIMOS = 404;
export const TAMANO_MAXIMO = 1024 * 1024;

export function leerPartida(datos: ArrayBuffer): Partida {
  const vista = new DataView(datos);
  const cabecera = String.fromCharCode(...new Uint8Array(datos, 0, Math.min(11, datos.byteLength)));
  if (cabecera !== 'ISAACNGSAVE') throw new Error('ajena');

  const bloques = new Map<number, number[]>();
  for (let inicio = 20; !bloques.has(BLOQUE.desafios); ) {
    if (inicio + 12 > datos.byteLength) throw new Error('danada');
    const tipo = vista.getInt32(inicio, true);
    const casillas = vista.getInt32(inicio + 8, true);
    const ancho = DE_CUATRO_BYTES.includes(tipo) ? 4 : 1;
    inicio += 12;
    if (tipo < 1 || tipo > 7 || casillas < 1 || inicio + casillas * ancho > datos.byteLength) throw new Error('danada');
    bloques.set(tipo, Array.from({ length: casillas }, (_, i) => (ancho === 4 ? vista.getInt32(inicio + i * 4, true) : vista.getUint8(inicio + i))));
    inicio += casillas * ancho;
  }

  const [logros, contadores, items, desafios] = [BLOQUE.logros, BLOQUE.contadores, BLOQUE.items, BLOQUE.desafios].map((b) => bloques.get(b));
  if (!logros || !contadores || !items || !desafios) throw new Error('danada');
  if (logros.length < LOGROS_MINIMOS) throw new Error('antigua');
  return { logros, contadores, items, desafios };
}

/** Desafíos diarios. El juego guarda la racha actual, pero no la mejor. */
export function leerDiarias({ contadores }: Partida) {
  return { jugadas: contadores[190] ?? 0, ganadas: contadores[193] ?? 0, racha: contadores[192] ?? 0 };
}

/** Los símbolos de la nota, en el orden en que los guarda el juego. x e y son su sitio en el papel de 96 px. */
export const MARCAS = [
  { capa: 'heart', jefe: 'moms-heart', x: 22, y: 7 },
  { capa: 'cross', jefe: 'isaac', x: 34, y: 17 },
  { capa: 'upsidedowncross', jefe: 'satan', x: 25, y: 23 },
  { capa: 'star', jefe: undefined, x: 14, y: 36 }, // Boss Rush: no es un boss, no tiene ficha
  { capa: 'polaroid', jefe: 'blue-baby', x: 49, y: 20 },
  { capa: 'negative', jefe: 'the-lamb', x: 37, y: 32 },
  { capa: 'megasatan', jefe: 'mega-satan', x: 54, y: 37 },
  { capa: 'greed', jefe: 'ultra-greed', x: 64, y: 16 },
  { capa: 'hush', jefe: 'hush', x: 11, y: 51 },
  { capa: 'paper', jefe: 'delirium', x: 0, y: 0 }, // Delirium cambia el papel entero
  { capa: 'knife', jefe: 'mother', x: 26, y: 49 },
  { capa: 'dadsnote', jefe: 'the-beast', x: 41, y: 54 },
] as const;

/** Casilla de una marca. Cada expansión añadió las suyas al final, por eso hay tres repartos. */
function casilla(personaje: number, marca: number) {
  const tras = (n: number, salto: number) => (marca > n ? salto : 0);
  if (personaje < 14) return 27 + personaje + 14 * marca + tras(5, 5) + tras(8, 15) + tras(9, 236) + tras(10, 20);
  if (personaje === 14) return 203 + marca + tras(8, 1) + tras(9, 223) + tras(10, 33); // The Forgotten
  return 199 + personaje + 19 * marca + tras(8, 19) + tras(9, 15) + tras(10, 15);
}

/** 0 = sin marca, 1 = en normal, 2 = en difícil. En modo Greed, 2 es Greedier. */
export function leerMarca(partida: Partida, personaje: number, marca: number): 0 | 1 | 2 {
  const valor = partida.contadores[casilla(personaje, marca)] ?? 0;
  return valor & 2 ? 2 : valor & 1 ? 1 : 0;
}
