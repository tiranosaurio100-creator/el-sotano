/**
 * Genera src/data/bestiario.json con los enemigos y bosses del juego.
 *
 *   node scripts/importar-bestiario.mjs <carpeta con s_config, s_afterbirth, s_afterbirthp...>
 *
 * Orden: este, importar-juego.mjs (enlaza los logros) e importar-imagenes.mjs.
 * Los bosses principales se escriben a mano en el JSON y aquí solo se conservan.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const origen = process.argv[2];
if (!origen) throw new Error('Indica la carpeta con los datos extraídos.');
const DATOS = join(import.meta.dirname, '../src/data');
const ACTUAL = join(origen, 's_afterbirthp/resources');
const json = (n) => JSON.parse(readFileSync(join(DATOS, `${n}.json`), 'utf8'));
const xml = (f) => readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const atributos = (t) => Object.fromEntries([...t.matchAll(/(\w+)\s*=\s*"([^"]*)"/g)].map((a) => [a[1], a[2]]));

// --- Escrito a mano: el juego no lo guarda en sus archivos de datos ----------
const PRINCIPALES = { 'moms-heart': '78.0', isaac: '102.0', satan: '84.0', 'blue-baby': '102.1', 'the-lamb': '273.0', hush: '407.0', 'mega-satan': '274.0', delirium: '412.0', mother: '912.0', 'the-beast': '951.0', 'ultra-greed': '406.0', 'ultra-greedier': '406.1' };
const JINETES = ['63.0', '64.0', '65.0', '65.1', '66.0', '82.0'];
const PECADOS = ['46.0', '47.0', '48.0', '49.0', '50.0', '51.0', '52.0'];
/** Items propios, por número de item. */
const BOTIN = {
  '46.0': [42], '46.1': [140], '47.0': [13], '47.1': [45], '48.0': [37], '48.1': [106], '49.0': [15], '49.1': [129],
  '50.0': [], '50.1': [74], '51.0': [49], '51.1': [49], '52.0': [65], '52.1': [81],
  '43.1': [99], '79.1': [100, 50], '28.1': [96], '81.1': [132, 293], '271.0': [238], '272.0': [239],
  '82.0': [130, 73, 207], '65.1': [181, 73, 207], '63.0': [73, 207], '64.0': [73, 207], '65.0': [73, 207], '66.0': [73, 207],
  '45.0': [327, 328], '906.0': [],
};
/** Dónde sale lo que no está en la lista de bosses de cada piso. */
const LUGARES = {
  '45.0': ['Capítulo 3: Depths II, Necropolis II y Dank Depths II', 'Capítulo 3: Mausoleum II y Gehenna II'],
  '78.1': ['Womb II, Utero II y Scarred Womb II, cuando ya has derrotado 11 veces a Mom\'s Heart'],
  '63.0': ['Capítulo 1, en lugar del boss del piso'], '64.0': ['Capítulo 2, en lugar del boss del piso'],
  '65.0': ['Capítulo 3, en lugar del boss del piso'], '66.0': ['Capítulo 4, en lugar del boss del piso'],
  '65.1': ['Capítulo 4, en lugar de Death'], '82.0': ['En lugar del boss de algunos pisos'],
  '81.0': ['En lugar del boss de algunos pisos'], '81.1': ['Sala del diablo'],
  '271.0': ['Sala del ángel, al romper su estatua'], '272.0': ['Sala del ángel, al romper su estatua'],
  '271.1': ['Combate contra Mega Satan'], '272.1': ['Combate contra Mega Satan'],
  '950.0': ['Home, antes de The Beast'],
  '951.10': ['Home, durante el combate contra The Beast'], '951.20': ['Home, durante el combate contra The Beast'],
  '951.30': ['Home, durante el combate contra The Beast'], '951.40': ['Home, durante el combate contra The Beast'],
};
const RESUMEN = {
  '45.0': 'Final del capítulo 3.', '78.1': 'La versión despierta de Mom\'s Heart.',
  '950.0': 'Primera parte del combate final de Home.',
};
for (const j of JINETES) RESUMEN[j] = 'Uno de los Harbingers, los jinetes del Apocalipsis.';
for (const p of PECADOS) RESUMEN[p] = 'Uno de los siete pecados capitales.';
/** Entidades que el bestiario del juego separa, pero son parte del mismo combate. */
const PARTES = { '78.10': '78.0' };
/** El juego los marca como boss, pero no se combaten como tal. */
const NO_JEFES = ['38.2', '866.0', '867.0'];

const items = json('items'), logros = json('logros');
const idDe = (lista, numero) => {
  const f = lista.find((x) => x.numero === Number(numero));
  if (!f) throw new Error(`No existe el número ${numero}`);
  return f.id;
};
const conCondicion = (numeros, condicion) => numeros.map((n) => ({ logro: idDe(logros, n), condicion }));
const veces = (numero, n = 1) => ({ logro: idDe(logros, numero), veces: n });

// --- Entidades y versión en la que se añadió cada una ------------------------
function entidades(carpeta) {
  const texto = xml(join(origen, carpeta, 'entities2.xml'));
  return [...texto.matchAll(/<entity\b([^>]*?)(?:\/>|>([\s\S]*?)<\/entity>)/g)]
    .map(([, cabecera, dentro = '']) => ({ ...atributos(cabecera), dentro }))
    .map((e) => ({ ...e, clave: `${e.id}.${e.variant ?? 0}` }));
}
const claves = (carpeta) => new Set(entidades(carpeta).map((e) => e.clave));
const enRebirth = claves('s_config/resources'), enAfterbirth = claves('s_afterbirth/resources');
const todas = entidades('s_afterbirthp/resources');
// El juego va añadiendo al final: desde Rotten Gaper, todo es de Repentance.
const corte = todas.findIndex((e) => e.name === '#ROTTEN_GAPER');
if (corte < 0) throw new Error('Ha cambiado el orden de entities2.xml');
const versionDe = (e) => (enRebirth.has(e.clave) ? 'rebirth' : enAfterbirth.has(e.clave) ? 'afterbirth' : todas.indexOf(e) < corte ? 'afterbirth-plus' : 'repentance');
const vistas = new Set();
// Los que llevan "parent" (cabezas sueltas...) van dentro de la ficha de otro enemigo.
const bestiario = todas.filter((e) => /<bestiary (?!parent)/.test(e.dentro) && !vistas.has(e.clave) && vistas.add(e.clave));

// --- Nombres (la columna 7 es el español) --------------------------------------
const textos = readFileSync(join(ACTUAL, 'stringtable.sta'), 'utf8');
const seccion = textos.slice(textos.indexOf('<category name="Entities">'), textos.indexOf('<category name="Minibosses">'));
const nombres = new Map([...seccion.matchAll(/<key name="([^"]+)">([\s\S]*?)<\/key>/g)].map(([, k, v]) => [k, [...v.matchAll(/<string>([\s\S]*?)<\/string>/g)].map((s) => s[1].replaceAll('&amp;', '&').replaceAll('&apos;', "'").trim())]));
const nombreDe = (e) => {
  const n = nombres.get(e.name.slice(1));
  if (!n) throw new Error(`Sin nombre: ${e.name}`);
  return { nombre: n[0], nombreEs: n[6] && n[6] !== n[0] ? n[6] : undefined };
};

// --- Salas: qué sale en cada piso ---------------------------------------------
const CAPITULOS = [
  ['Capítulo 1', { '01': 'Basement', '02': 'Cellar', '03': 'Burning Basement', 27: 'Downpour', 28: 'Dross' }],
  ['Capítulo 2', { '04': 'Caves', '05': 'Catacombs', '06': 'Flooded Caves', 29: 'Mines', 30: 'Ashpit' }],
  ['Capítulo 3', { '07': 'Depths', '08': 'Necropolis', '09': 'Dank Depths', 31: 'Mausoleum', 32: 'Gehenna' }],
  ['Capítulo 4', { 10: 'Womb', 11: 'Utero', 12: 'Scarred Womb', 13: 'Blue Womb', 33: 'Corpse' }],
  ['Capítulo 5', { 14: 'Sheol', 15: 'Cathedral' }],
  ['Capítulo 6', { 16: 'Dark Room', 17: 'The Chest' }],
];
const SUELTOS = { 26: 'The Void', 35: 'Home', 36: 'Ascent (la subida a Home)' };
const SALAS = { 2: 'tienda', 6: 'sala del miniboss', 7: 'sala secreta', 8: 'sala supersecreta', 9: 'arcade', 10: 'sala maldita', 11: 'sala desafío', 12: 'biblioteca', 13: 'sala de sacrificio', 14: 'sala del diablo', 15: 'sala del ángel', 17: 'Boss Rush' };

/** Lee un .stb: devuelve, por sala, su tipo, su peso y las entidades que contiene. */
function leerSalas(archivo) {
  const b = readFileSync(archivo);
  let p = 4;
  const u8 = () => b.readUInt8(p++);
  const u16 = () => b.readUInt16LE((p += 2) - 2);
  const i32 = () => b.readInt32LE((p += 4) - 4);
  const salas = Array.from({ length: i32() }, () => {
    const tipo = i32();
    p += 9; // variante, subtipo y dificultad
    const largo = u16();
    p += largo; // nombre
    const peso = b.readFloatLE((p += 4) - 4);
    p += 3; // ancho, alto y forma
    const puertas = u8(), puntos = u16();
    p += puertas * 5;
    const dentro = new Set();
    for (let i = 0; i < puntos; i++) {
      p += 4;
      for (let n = u8(); n > 0; n--) { dentro.add(`${u16()}.${u16()}`); p += 6; }
    }
    return { tipo, peso, dentro };
  });
  if (p !== b.length) throw new Error(`${archivo}: formato inesperado`);
  return salas;
}
const pisos = new Map(), normalesDe = new Map(), especiales = new Map(), enVoid = new Set();
const anota = (mapa, clave, valor) => mapa.set(clave, (mapa.get(clave) ?? new Set()).add(valor));
for (const archivo of readdirSync(join(ACTUAL, 'rooms')).filter((f) => f.endsWith('.stb'))) {
  const piso = archivo.slice(0, 2);
  if (piso >= '18' && piso <= '25') continue; // modo Greed: los enemigos salen por oleadas
  for (const { tipo, peso, dentro } of leerSalas(join(ACTUAL, 'rooms', archivo))) {
    if (peso <= 0) continue;
    for (const clave of dentro) {
      if (piso === '00') { if (SALAS[tipo]) anota(especiales, clave, SALAS[tipo]); }
      else if (tipo === 5) { if (piso === '26') enVoid.add(clave); }
      else {
        anota(pisos, clave, piso);
        if (tipo === 1) anota(normalesDe, clave, piso);
      }
    }
  }
}
function porCapitulo(codigos) {
  const lineas = CAPITULOS.map(([titulo, lista]) => [titulo, Object.entries(lista).sort().filter(([c]) => codigos.has(c)).map(([, n]) => n)])
    .filter(([, n]) => n.length).map(([titulo, n]) => `${titulo}: ${n.join(', ')}`);
  return [...lineas, ...Object.entries(SUELTOS).filter(([c]) => codigos.has(c)).map(([, n]) => n)];
}

// --- Bosses de cada piso --------------------------------------------------------
const CODIGO = Object.fromEntries(CAPITULOS.flatMap(([, l]) => Object.entries(l).map(([c, n]) => [n.toLowerCase(), c])));
const grupos = new Map([...xml(join(ACTUAL, 'bosspools.xml')).matchAll(/<pool name="([^"]+)"[^>/]*>([\s\S]*?)<\/pool>/g)]
  .map(([, nombre, dentro]) => [nombre, [...dentro.matchAll(/<boss id="(\d+)"/g)].map((m) => m[1])]));
const retratos = new Map([...xml(join(ACTUAL, 'bossportraits.xml')).matchAll(/<boss\b([^>]*)>/g)].map((m) => atributos(m[1])).map((b) => [b.id, b]));
const GRUPOS_CON_LOGRO = [
  [86, 'Basement', '84'], [87, 'Caves', '94'], [88, 'Depths', '74'],
  [412, 'Downpour'], [413, 'Mines'], [414, 'Mausoleum'],
];
const LOGROS_BOSS = {
  '45.0': [4, 5, 6, 166, 265, 266, 269, 272, 274, 278].map((n) => veces(n)),
  '78.1': [veces(343, 16), veces(344, 21), veces(345, 30)],
  '69.1': [veces(15)], '43.1': [veces(23)], '79.1': [veces(24)], '28.1': [veces(25)], '81.1': [veces(143)],
  '404.0': [veces(356, 20)], '908.0': [veces(409, 10)], '306.0': [veces(349, 20)],
  '271.0': [{ ...veces(373, 10), condicion: 'Cuentan los dos ángeles' }], '272.0': [{ ...veces(373, 10), condicion: 'Cuentan los dos ángeles' }],
};
for (const j of JINETES) LOGROS_BOSS[j] = [veces(7), ...(j === '65.1' ? [] : conCondicion([372], 'Al derrotar a los cinco Harbingers'))];
// Los cinco de 7 Seals son Famine, Pestilence, War, Death y Conquest.
LOGROS_BOSS['65.1'] = LOGROS_BOSS['63.0'];
LOGROS_BOSS['82.0'] = [veces(7)];
for (const p of PECADOS) LOGROS_BOSS[p] = conCondicion([22], 'Al derrotar a los siete pecados capitales');

// --- Fichas ----------------------------------------------------------------------
const limpiar = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)));
const DANO = { 0: 'Ninguno', 1: 'Medio corazón', 2: '1 corazón' };
const numero = (n) => String(Number(n)).replace('.', ',');
const vida = (e) => (Number(e.stageHP) > 0 ? `${numero(e.baseHP)} (más ${numero(e.stageHP)} por piso)` : numero(e.baseHP));

const previas = json('bestiario').filter((f) => f.principal);
if (previas.length !== Object.keys(PRINCIPALES).length) throw new Error('Faltan bosses principales en bestiario.json');
const deBoss = new Map(); // bossID -> entidades del mismo combate
for (const e of bestiario) if (e.bossID) deBoss.set(e.bossID, [...(deBoss.get(e.bossID) ?? []), e]);
const clavesPrincipales = new Set(Object.values(PRINCIPALES));

const usados = new Set(previas.map((f) => f.id));
function idNuevo(nombre, tipo) {
  const base = nombre.normalize('NFD').replace(/[\u0300-\u036f'.!]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const id = [base, `${base}-${tipo}`, `${base}-2`].find((x) => !usados.has(x));
  if (!id) throw new Error(`Id repetido: ${base}`);
  usados.add(id);
  return id;
}

const fichas = [];
for (const e of bestiario) {
  if (PARTES[e.clave]) continue;
  const partes = e.bossID ? deBoss.get(e.bossID) : [e];
  if (partes[0] !== e) continue; // ya va en la ficha de la primera parte
  if (partes.some((p) => clavesPrincipales.has(p.clave))) continue;
  const tipo = e.bossID || e.clave.startsWith('951.') ? 'jefe' : e.boss === '1' && !NO_JEFES.includes(e.clave) ? 'miniboss' : 'enemigo';
  const { nombre, nombreEs } = nombreDe(e);

  let apareceEn;
  if (tipo === 'enemigo') {
    const salas = [...(especiales.get(e.clave) ?? [])].sort();
    apareceEn = [...porCapitulo(pisos.get(e.clave) ?? new Set()), ...(salas.length ? [`Salas especiales: ${salas.join(', ')}`] : [])];
  } else {
    const deGrupo = new Set([...grupos].filter(([, ids]) => ids.includes(e.bossID)).map(([g]) => CODIGO[g]));
    const salas = [...(especiales.get(e.clave) ?? [])].filter((s) => s !== 'sala del miniboss' || tipo === 'miniboss').sort();
    if (enVoid.has(e.clave)) deGrupo.add('26');
    const normales = [...(normalesDe.get(e.clave) ?? [])].filter((c) => !deGrupo.has(c));
    const lista = porCapitulo(new Set(normales)).map((l) => l.replace(/^Capítulo \d: /, '')).join(', ');
    apareceEn = [...(LUGARES[e.clave] ?? []), ...porCapitulo(deGrupo)];
    if (salas.length && !(LUGARES[e.clave] && tipo === 'miniboss')) apareceEn.push(`Salas especiales: ${salas.join(', ')}`);
    if (lista && !LUGARES[e.clave]?.[0].startsWith('Home')) apareceEn.push(`También en salas normales de ${lista}`);
  }
  if (apareceEn.length === 0) apareceEn.push('No está puesto en ninguna sala: aparece por otros medios, por ejemplo creado por otro enemigo.');

  const estadisticas = [{ nombre: ['19.0', '19.1', '19.2', '19.3'].includes(e.clave) ? 'Vida de cada segmento' : 'Vida', valor: vida(e) }];
  for (const p of partes.slice(1)) estadisticas.push({ nombre: `Vida de ${nombreDe(p).nombre}`, valor: vida(p) });
  estadisticas.push({ nombre: 'Daño por contacto', valor: DANO[e.collisionDamage] ?? `${e.collisionDamage} medios corazones` });
  estadisticas.push({ nombre: 'Versión campeón', valor: e.champion === '1' ? 'Sí' : 'No' });

  const conseguir = [...(LOGROS_BOSS[e.clave] ?? [])];
  for (const [n, piso, menos] of GRUPOS_CON_LOGRO) {
    if (e.bossID && e.bossID !== menos && grupos.get(piso.toLowerCase()).includes(e.bossID)) conseguir.push(...conCondicion([n], `Al derrotar a todos los bosses de ${piso}`));
  }
  const requisito = e.bossID && retratos.get(e.bossID)?.achievement;
  fichas.push(limpiar({
    id: idNuevo(nombre, tipo), nombre, nombreEs, numero: 0, anadidoEn: versionDe(e), entidad: e.clave, tipo,
    resumen: RESUMEN[e.clave], estadisticas, apareceEn,
    itemsQueDa: (BOTIN[e.clave] ?? []).map((n) => idDe(items, n)),
    logros: conseguir, logroAparece: requisito ? idDe(logros, requisito) : undefined,
  }));
}
for (const [clave, nombresItems] of [['50.0', ['Steam Sale']], ['906.0', ['Boom!', 'Brimstone Bombs', 'Hot Bombs', 'Remote Detonator', 'Sad Bombs']]]) {
  fichas.find((f) => f.entidad === clave).itemsQueDa = nombresItems.map((n) => {
    const item = items.find((i) => i.nombre === n);
    if (!item) throw new Error(`No existe el item ${n}`);
    return item.id;
  });
}
for (const clave of Object.keys({ ...BOTIN, ...LUGARES, ...LOGROS_BOSS })) if (!fichas.some((f) => f.entidad === clave)) throw new Error(`Nadie usa los datos de ${clave}`);

for (const f of previas) f.entidad = PRINCIPALES[f.id];
const orden = { jefe: 0, miniboss: 1, enemigo: 2 };
const final = [...previas, ...fichas.sort((a, b) => orden[a.tipo] - orden[b.tipo])];
final.forEach((f, i) => { f.numero = i + 1; });
writeFileSync(join(DATOS, 'bestiario.json'), JSON.stringify(final, null, 2) + '\n');
console.log(Object.keys(orden).map((t) => `${t}: ${final.filter((f) => f.tipo === t).length}`).join(' | '));
