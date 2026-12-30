import { defineCollection, reference } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { VERSIONES } from './lib/versiones';

/**
 * Forma que debe tener cada ficha. Si a un JSON de src/data le falta un campo
 * obligatorio o tiene un valor no válido, `npm run build` falla y dice cuál.
 */

const base = {
  nombre: z.string().min(1),
  anadidoEn: z.enum(VERSIONES),
  /** Ruta dentro de public/, por ejemplo "/img/items/1.png". */
  imagen: z.string().startsWith('/').optional(),
  /** Marca las fichas de relleno. Se quita al meter los datos reales. */
  ejemplo: z.boolean().default(false),
};

const estadistica = z.object({ nombre: z.string(), valor: z.string() });

/** Campos comunes a items y trinkets. */
const objeto = {
  ...base,
  /** Nombre oficial en español; `nombre` es el original en inglés. */
  nombreEs: z.string().optional(),
  numero: z.number().int().positive(),
  resumen: z.string(),
  /** La misma frase del juego en inglés. */
  resumenEn: z.string().optional(),
  /** Qué hace, un efecto por línea. Vacío = falta por redactar. */
  efectos: z.array(z.string()).default([]),
  estadisticas: z.array(estadistica).default([]),
  /** Logro que lo desbloquea. Sin logro = disponible desde el principio. */
  logro: reference('logros').optional(),
  dondeSeObtiene: z.array(z.string()).default([]),
  transformaciones: z.array(reference('transformaciones')).default([]),
};

const personajes = defineCollection({
  loader: file('src/data/personajes.json'),
  schema: z.object({
    ...base,
    numero: z.number().int().positive(),
    corrupto: z.boolean().default(false),
    /** Retrato de la pantalla de selección; `imagen` es el personaje en la partida. */
    retrato: z.string().startsWith('/').optional(),
    resumen: z.string(),
    /** Nombre en español; `nombre` es el original en inglés. */
    nombreEs: z.string().optional(),
    comoSeObtiene: z.string(),
    /** Logro que lo desbloquea. Sin logro = disponible desde el principio. */
    logro: reference('logros').optional(),
    estadisticas: z.array(estadistica).min(1),
    /** Lo que lo hace distinto: vuela, no dispara... */
    rasgos: z.array(z.string()).default([]),
    itemsIniciales: z.array(reference('items')).default([]),
    trinketsIniciales: z.array(reference('trinkets')).default([]),
    otrosIniciales: z.array(z.string()).default([]),
    /** Cosas con las que empieza solo después de conseguir un logro. */
    inicialesConLogro: z
      .array(
        z.discriminatedUnion('tipo', [
          z.object({ tipo: z.literal('items'), ficha: reference('items'), logro: reference('logros') }),
          z.object({ tipo: z.literal('trinkets'), ficha: reference('trinkets'), logro: reference('logros') }),
          z.object({ tipo: z.literal('texto'), texto: z.string(), logro: reference('logros') }),
        ]),
      )
      .default([]),
    /** La tabla de cada boss principal se calcula a partir de esta lista. */
    desbloqueos: z
      .array(
        z.object({
          /** Varios bosses si hay que derrotarlos a todos. */
          jefes: z.array(reference('bestiario')).default([]),
          /** Para retos que no son un boss concreto, o que se suman a él. */
          condicion: z.string().optional(),
          modo: z.enum(['normal', 'dificil']).default('normal'),
          logro: reference('logros'),
        }).refine((d) => d.jefes.length > 0 || d.condicion, 'Indica al menos un jefe o una condición'),
      )
      .default([]),
  }),
});

const items = defineCollection({
  loader: file('src/data/items.json'),
  schema: z.object({
    ...objeto,
    tipo: z.enum(['pasivo', 'activo']),
    familiar: z.boolean().default(false),
    carga: z.string().optional(),
    calidad: z.number().int().min(0).max(4),
  }),
});

const trinkets = defineCollection({
  loader: file('src/data/trinkets.json'),
  schema: z.object(objeto),
});

/** Cartas, runas y demás objetos de un solo uso. Todas las píldoras comparten una ficha. */
export const TIPOS_CONSUMIBLE = {
  pildora: 'Píldoras', tarot: 'Cartas del tarot', 'tarot-invertido': 'Tarot invertido', baraja: 'Cartas de la baraja',
  especial: 'Cartas especiales', runa: 'Runas', alma: 'Piedras de alma', objeto: 'Otros objetos',
} as const;

const consumibles = defineCollection({
  loader: file('src/data/consumibles.json'),
  schema: z.object({
    ...base,
    nombreEs: z.string().optional(),
    /** 0 = la ficha de las píldoras, que va la primera. */
    numero: z.number().int().nonnegative(),
    tipo: z.enum(Object.keys(TIPOS_CONSUMIBLE) as (keyof typeof TIPOS_CONSUMIBLE)[]),
    resumen: z.string(),
    /** La misma frase del juego en inglés. */
    resumenEn: z.string().optional(),
    /** Qué hace, un efecto por línea. */
    efectos: z.array(z.string()).min(1),
    /** Logro que lo desbloquea. Sin logro = disponible desde el principio. */
    logro: reference('logros').optional(),
    /** Solo en la ficha de las píldoras: una entrada por efecto. */
    pildoras: z
      .array(z.object({
        numero: z.number().int().nonnegative(),
        nombre: z.string(),
        nombreEs: z.string().optional(),
        clase: z.enum(['buena', 'neutra', 'mala']),
        efecto: z.string(),
        /** Efecto de la píldora gigante (Horse Pill), si cambia. */
        gigante: z.string().optional(),
        logro: reference('logros').optional(),
      }))
      .default([]),
    /** Items y trinkets que cambian cómo funciona. */
    sinergias: z
      .array(z.discriminatedUnion('tipo', [
        z.object({ tipo: z.literal('items'), ficha: reference('items'), texto: z.string() }),
        z.object({ tipo: z.literal('trinkets'), ficha: reference('trinkets'), texto: z.string() }),
        z.object({ tipo: z.literal('consumibles'), ficha: reference('consumibles'), texto: z.string() }),
      ]))
      .default([]),
    /** Variantes especiales, como la píldora dorada. */
    variantes: z.array(z.object({ nombre: z.string(), texto: z.string(), logro: reference('logros') })).default([]),
  }),
});

const transformaciones = defineCollection({
  loader: file('src/data/transformaciones.json'),
  schema: z.object({
    ...base,
    numero: z.number().int().positive(),
    resumen: z.string().default(''),
    /** Sin descripción o requisito, la ficha los marca como pendientes. */
    descripcion: z.string().optional(),
    /** Por ejemplo, cuántos objetos del grupo hacen falta. */
    requisito: z.string().optional(),
    estadisticas: z.array(estadistica).default([]),
    mejoras: z.array(z.string()).default([]),
    /** Los items y trinkets no van aquí: se calculan desde sus propias fichas. */
    otrasFormas: z.array(z.string()).default([]),
    /** Consumibles que cuentan, como la píldora Puberty. */
    consumibles: z.array(reference('consumibles')).default([]),
  }),
});

const desafios = defineCollection({
  loader: file('src/data/desafios.json'),
  schema: z.object({
    ...base,
    numero: z.number().int().positive(),
    resumen: z.string(),
    personaje: reference('personajes'),
    itemsIniciales: z.array(reference('items')).default([]),
    trinketsIniciales: z.array(reference('trinkets')).default([]),
    otrosIniciales: z.array(z.string()).default([]),
    /** Lo que cambia respecto a una partida normal. */
    reglas: z.array(z.string()).default([]),
    objetivo: z.string(),
    /** Ficha del boss final, si la tiene. */
    jefe: reference('bestiario').optional(),
    comoSeDesbloquea: z.string(),
    /** Logros que hay que tener antes. */
    requisitos: z.array(reference('logros')).default([]),
    /** Logro que avisa de que ya se puede jugar. */
    logroDisponible: reference('logros').optional(),
    /** Logro que se consigue al superarlo. */
    logro: reference('logros').optional(),
  }),
});

const logros = defineCollection({
  loader: file('src/data/logros.json'),
  schema: z.object({
    ...base,
    numero: z.number().int().positive(),
    resumen: z.string(),
    descripcion: z.string().optional(),
    comoSeConsigue: z.string().optional(),
    desbloquea: z
      .array(
        z.discriminatedUnion('tipo', [
          z.object({ tipo: z.literal('personajes'), ficha: reference('personajes') }),
          z.object({ tipo: z.literal('items'), ficha: reference('items') }),
          z.object({ tipo: z.literal('trinkets'), ficha: reference('trinkets') }),
          z.object({ tipo: z.literal('consumibles'), ficha: reference('consumibles') }),
          z.object({ tipo: z.literal('desafios'), ficha: reference('desafios') }),
          z.object({ tipo: z.literal('bestiario'), ficha: reference('bestiario') }),
          z.object({ tipo: z.literal('otro'), texto: z.string() }),
        ]),
      )
      .default([]),
  }),
});

const bestiario = defineCollection({
  loader: file('src/data/bestiario.json'),
  schema: z.object({
    ...base,
    numero: z.number().int().positive(),
    /** Nombre en español; `nombre` es el original en inglés. */
    nombreEs: z.string().optional(),
    /** Id y variante dentro del juego, por ejemplo "20.0". Sirve para buscar su imagen. */
    entidad: z.string(),
    tipo: z.enum(['enemigo', 'miniboss', 'jefe']),
    /** Los principales muestran la tabla de desbloqueos por personaje. */
    principal: z.boolean().default(false),
    resumen: z.string().optional(),
    estadisticas: z.array(estadistica).min(1),
    apareceEn: z.array(z.string()).min(1),
    itemsQueDa: z.array(reference('items')).default([]),
    trinketsQueDa: z.array(reference('trinkets')).default([]),
    /** Logros que da con cualquier personaje, y cuántas veces hay que derrotarlo. */
    logros: z.array(z.object({ logro: reference('logros'), veces: z.number().int().positive().default(1), condicion: z.string().optional() })).default([]),
    /** Logro que hace falta para que aparezca. */
    logroAparece: reference('logros').optional(),
  }),
});

export const collections = {
  personajes,
  items,
  trinkets,
  consumibles,
  transformaciones,
  desafios,
  logros,
  bestiario,
};
