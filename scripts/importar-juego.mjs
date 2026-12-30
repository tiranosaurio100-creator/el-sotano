/**
 * Importa items, trinkets, consumibles, transformaciones y logros desde los archivos extraídos del juego.
 *
 *   node scripts/importar-juego.mjs <carpeta con s_config, s_afterbirth y s_afterbirthp>
 *
 * Se puede repetir tras una actualización: conserva los textos escritos a mano (ver MANUAL).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const origen = process.argv[2];
if (!origen) throw new Error('Indica la carpeta con los datos extraídos.');
const DATOS = join(import.meta.dirname, '..', 'src', 'data');

// En Repentance+, la versión vigente de los datos está dentro de afterbirthp.a.
const ACTUAL = 's_afterbirthp/resources';
const leer = (carpeta, archivo) => readFileSync(join(origen, carpeta, archivo), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const entidades = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const etiquetas = (xml, nombres) =>
  [...xml.matchAll(new RegExp(`<(${nombres})\\b((?:"[^"]*"|'[^']*'|[^>"'])*)>`, 'gi'))].map((m) => ({
    etiqueta: m[1].toLowerCase(),
    ...Object.fromEntries([...m[2].matchAll(/(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1].toLowerCase(), entidades(a[2] ?? a[3])])),
  }));

// --- Textos oficiales -------------------------------------------------------
const tabla = leer(ACTUAL, 'stringtable.sta');
const idiomas = etiquetas(tabla, 'language').filter((l) => l.name !== 'Key').sort((a, b) => a.index - b.index).map((l) => l.name);
const EN = idiomas.indexOf('English');
const ES = idiomas.indexOf('Spanish');
const textos = new Map();
for (const [, clave, cuerpo] of tabla.matchAll(/<key name="([^"]+)">([\s\S]*?)<\/key>/g)) {
  const t = [...cuerpo.matchAll(/<string>([\s\S]*?)<\/string>|<string\s*\/>/g)].map((m) => entidades(m[1] ?? '').trim());
  if (!textos.has(clave)) textos.set(clave, { en: t[EN], es: t[ES] });
}
const sinTexto = [];
const texto = (ref) => {
  if (!ref?.startsWith('#')) return { en: ref, es: undefined };
  const t = textos.get(ref.slice(1));
  if (!t?.en) sinTexto.push(ref);
  return t ?? { en: ref.slice(1), es: undefined };
};

// --- Utilidades -------------------------------------------------------------
const usados = {};
const slug = (coleccion, nombre, numero) => {
  const base = nombre.normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-') || coleccion;
  const vistos = (usados[coleccion] ??= new Set());
  const id = vistos.has(base) ? `${base}-${numero}` : base;
  vistos.add(id);
  return id;
};

/** Campos que se escriben a mano y el importador nunca pisa. */
const MANUAL = {
  items: ['efectos', 'estadisticasExtra', 'notaObtencion'],
  trinkets: ['efectos', 'estadisticasExtra', 'dondeSeObtiene'],
  consumibles: ['efectos', 'sinergias'],
  transformaciones: ['descripcion', 'requisito', 'estadisticas', 'mejoras', 'otrasFormas', 'consumibles'],
  logros: ['descripcion', 'comoSeConsigue'],
};
const guardar = (coleccion, fichas) => {
  const ruta = join(DATOS, `${coleccion}.json`);
  const previas = existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')).filter((f) => !f.ejemplo) : [];
  const porNumero = new Map(previas.map((f) => [f.numero, f]));
  for (const ficha of fichas) {
    const previa = porNumero.get(ficha.numero);
    for (const campo of [...MANUAL[coleccion], 'imagen']) if (previa?.[campo] !== undefined) ficha[campo] = previa[campo];
  }
  writeFileSync(ruta, JSON.stringify(fichas, null, 2) + '\n');
  console.log(`${coleccion}: ${fichas.length}`);
};

/** Números que ya existían en cada versión. El corte de Afterbirth+ se indica a mano. */
const versionDe = (archivo, nombres, finAfterbirthPlus, finRepentance = Infinity) => {
  const ids = (carpeta) => new Set(etiquetas(leer(carpeta, archivo), nombres).map((x) => Number(x.id)));
  const rebirth = ids('s_config/resources');
  const afterbirth = ids('s_afterbirth/resources');
  return (n) =>
    rebirth.has(n) ? 'rebirth'
    : afterbirth.has(n) ? 'afterbirth'
    : n <= finAfterbirthPlus ? 'afterbirth-plus'
    : n <= finRepentance ? 'repentance'
    : 'repentance-plus';
};
const OBJETOS = 'passive|active|familiar';
const versionItem = versionDe('items.xml', OBJETOS, 552);
const versionTrinket = versionDe('items.xml', 'trinket', 128);
const versionLogro = versionDe('achievements.xml', 'achievement', 403, 637);

// --- Pools ------------------------------------------------------------------
const POOLS = {
  treasure: 'Sala del tesoro', shop: 'Tienda', boss: 'Sala del boss', devil: 'Sala del diablo', angel: 'Sala del ángel',
  secret: 'Sala secreta', library: 'Biblioteca', shellGame: 'Trilero', goldenChest: 'Cofre dorado', redChest: 'Cofre rojo',
  beggar: 'Mendigo', demonBeggar: 'Mendigo demoníaco', curse: 'Sala maldita', keyMaster: 'Mendigo de llaves',
  batteryBum: 'Mendigo de baterías', momsChest: 'Cofre de Mamá', craneGame: 'Máquina de gancho', ultraSecret: 'Sala ultrasecreta',
  bombBum: 'Mendigo de bombas', planetarium: 'Planetario', oldChest: 'Cofre viejo', babyShop: 'Tienda de familiares',
  woodenChest: 'Cofre de madera', rottenBeggar: 'Mendigo podrido',
  greedTreasure: 'Sala del tesoro (modo Greed)', greedBoss: 'Sala del boss (modo Greed)', greedShop: 'Tienda (modo Greed)',
  greedCurse: 'Sala maldita (modo Greed)', greedDevil: 'Sala del diablo (modo Greed)', greedAngel: 'Sala del ángel (modo Greed)',
  greedSecret: 'Sala secreta (modo Greed)',
};
const poolsDe = new Map();
for (const [, pool, cuerpo] of leer(ACTUAL, 'itempools.xml').matchAll(/<Pool Name="([^"]+)"[^>]*>([\s\S]*?)<\/Pool>/g)) {
  if (!POOLS[pool]) throw new Error(`Pool sin traducir: ${pool}`);
  for (const { id } of etiquetas(cuerpo, 'Item')) {
    const lista = poolsDe.get(Number(id)) ?? poolsDe.set(Number(id), new Set()).get(Number(id));
    lista.add(POOLS[pool]);
  }
}

// --- Transformaciones que el juego decide por etiquetas del item ------------
const FORMAS = [
  ['guppy', 'Guppy', 'rebirth'], ['fly', 'Beelzebub', 'rebirth'], ['mushroom', 'Fun Guy', 'afterbirth'],
  ['angel', 'Seraphim', 'afterbirth'], ['bob', 'Bob', 'afterbirth'], ['syringe', 'Spun', 'afterbirth'],
  ['mom', 'Yes Mother?', 'afterbirth'], ['baby', 'Conjoined', 'afterbirth'], ['devil', 'Leviathan', 'afterbirth'],
  ['poop', 'Oh Crap', 'afterbirth'], ['book', 'Bookworm', 'afterbirth-plus'], ['spider', 'Spider Baby', 'afterbirth-plus'],
];
// Las que el juego no define con etiquetas: se indica a mano qué items y trinkets cuentan.
const FORMAS_A_MANO = [
  { nombre: 'Adult', anadidoEn: 'afterbirth-plus' },
  { nombre: 'Stompy', anadidoEn: 'afterbirth-plus', items: [12, 302] },
  { nombre: 'Super Bum', anadidoEn: 'afterbirth', items: [144, 278, 388] },
  { nombre: 'Necromancer', anadidoEn: 'repentance-plus', items: [35, 262], trinkets: [48] },
];
const formaDe = new Map();
const transformaciones = FORMAS.map(([etiqueta, nombre, anadidoEn], i) => {
  const id = slug('transformaciones', nombre, i + 1);
  formaDe.set(etiqueta, id);
  return { id, nombre, numero: i + 1, anadidoEn };
});
const aManoDe = { items: new Map(), trinkets: new Map([[169, [formaDe.get('guppy')]]]) }; // Kid's Drawing cuenta para Guppy
for (const { nombre, anadidoEn, ...cuentan } of FORMAS_A_MANO) {
  const numero = transformaciones.length + 1, id = slug('transformaciones', nombre, numero);
  transformaciones.push({ id, nombre, numero, anadidoEn });
  for (const [tipo, numeros] of Object.entries(cuentan)) for (const n of numeros) aManoDe[tipo].set(n, [...(aManoDe[tipo].get(n) ?? []), id]);
}

// --- Items y trinkets -------------------------------------------------------
const xmlItems = leer(ACTUAL, 'items.xml');
const metaDe = (etiqueta) => new Map(etiquetas(leer(ACTUAL, 'items_metadata.xml'), etiqueta).map((m) => [Number(m.id), m]));
const meta = metaDe('item'), metaTrinkets = metaDe('trinket');
const formasDe = (tags = '') => tags.split(' ').filter((t) => formaDe.has(t)).map((t) => formaDe.get(t));
const premios = new Map(); // logro -> fichas que desbloquea
const mitades = (n) => `${n > 0 ? '+' : ''}${String(n / 2).replace('.', ',')}`;
const signo = (n) => `${n > 0 ? '+' : ''}${n}`;

const comun = (coleccion, o) => {
  const numero = Number(o.id);
  const nombre = texto(o.name);
  const frase = texto(o.description);
  const ficha = { id: slug(coleccion, nombre.en, numero), nombre: nombre.en, nombreEs: nombre.es || undefined, numero };
  ficha.resumen = frase.es || frase.en || '';
  ficha.resumenEn = frase.en || undefined;
  if (o.achievement) premios.set(Number(o.achievement), [...(premios.get(Number(o.achievement)) ?? []), { tipo: coleccion, ficha: ficha.id }]);
  return ficha;
};
const cambios = (o) => [
  o.maxhearts && { nombre: 'Contenedores de corazón', valor: mitades(Number(o.maxhearts)) },
  o.hearts && { nombre: 'Corazones rojos que cura', valor: Number(o.hearts) >= 24 ? 'Todos' : mitades(Number(o.hearts)) },
  o.soulhearts && { nombre: 'Corazones de alma', valor: mitades(Number(o.soulhearts)) },
  o.blackhearts && { nombre: 'Corazones negros', valor: mitades(Number(o.blackhearts)) },
  o.coins && { nombre: 'Monedas', valor: signo(Number(o.coins)) },
  o.bombs && { nombre: 'Bombas', valor: signo(Number(o.bombs)) },
  o.keys && { nombre: 'Llaves', valor: signo(Number(o.keys)) },
].filter(Boolean);
const carga = (o) => {
  const n = Number(o.maxcharges ?? 0);
  if (o.chargetype === 'special') return 'Especial';
  if (n === 0) return 'Sin recarga';
  if (o.chargetype === 'timed') return `${String(Math.round((n / 30) * 10) / 10).replace('.', ',')} s`;
  return n === 1 ? '1 sala' : `${n} salas`;
};

const logroPendiente = []; // [ficha, número de logro]
const ocultos = [];
const items = etiquetas(xmlItems, OBJETOS).sort((a, b) => a.id - b.id).flatMap((o) => {
  if (o.hidden === 'true') { ocultos.push(`${o.id} ${texto(o.name).en}`); return []; }
  const f = comun('items', o);
  const m = meta.get(f.numero);
  const activo = o.etiqueta === 'active';
  Object.assign(f, {
    anadidoEn: versionItem(f.numero),
    tipo: activo ? 'activo' : 'pasivo',
    familiar: o.etiqueta === 'familiar' || undefined,
    carga: activo ? carga(o) : undefined,
    calidad: Number(m.quality),
    estadisticas: cambios(o),
    dondeSeObtiene: Object.values(POOLS).filter((p) => poolsDe.get(f.numero)?.has(p)),
    transformaciones: [...formasDe(m.tags), ...(aManoDe.items.get(f.numero) ?? [])],
  });
  if (o.achievement) logroPendiente.push([f, Number(o.achievement)]);
  return [f];
});
const trinkets = etiquetas(xmlItems, 'trinket').sort((a, b) => a.id - b.id).flatMap((o) => {
  if (o.hidden === 'true') { ocultos.push(`trinket ${o.id}`); return []; }
  const f = comun('trinkets', o);
  const formas = [...formasDe(metaTrinkets.get(f.numero)?.tags), ...(aManoDe.trinkets.get(f.numero) ?? [])];
  Object.assign(f, { anadidoEn: versionTrinket(f.numero), estadisticas: cambios(o), transformaciones: formas });
  if (o.achievement) logroPendiente.push([f, Number(o.achievement)]);
  return [f];
});

// --- Consumibles ------------------------------------------------------------
const xmlBolsillo = leer(ACTUAL, 'pocketitems.xml');
// Los números de las cartas cambiaron entre expansiones: la versión se busca por el nombre.
const cartasDe = (carpeta) => new Set(etiquetas(leer(carpeta, 'pocketitems.xml'), 'card|rune').map((c) => c.name));
const cartasRebirth = cartasDe('s_config/resources'), cartasAfterbirth = cartasDe('s_afterbirth/resources');
const versionCarta = (nombre, n) => (cartasRebirth.has(nombre) ? 'rebirth' : cartasAfterbirth.has(nombre) ? 'afterbirth' : n <= 54 ? 'afterbirth-plus' : 'repentance');
const TIPOS = { tarot: 'tarot', tarot_reverse: 'tarot-invertido', suit: 'baraja', special: 'especial', object: 'objeto', rune: 'runa' };
const cartas = etiquetas(xmlBolsillo, 'card|rune').filter((o) => o.id !== '0').sort((a, b) => a.id - b.id).map((o) => {
  const nombre = texto(o.name).en, invertida = o.type === 'tarot_reverse';
  // El número romano y los signos de interrogación no sirven para la dirección de la ficha.
  const limpio = nombre.replace(/^[\dIVX]+ - /, '').replace('???', 'Blue Baby').replace(/^\? Card$/, 'Question Card') + (invertida ? ' invertida' : '');
  const numero = Number(o.id), frase = texto(o.description);
  const f = { id: slug('consumibles', limpio, numero), nombre, nombreEs: texto(o.name).es || undefined, numero, anadidoEn: versionCarta(nombre, numero), tipo: nombre.startsWith('Soul of') ? 'alma' : TIPOS[o.type], resumen: [frase.es, frase.en].find((t) => t && t !== '???') ?? '', resumenEn: frase.en && frase.en !== '???' ? frase.en : undefined };
  if (!f.tipo) throw new Error(`Tipo de carta desconocido: ${o.type}`);
  if (o.achievement) {
    const n = Number(o.achievement);
    logroPendiente.push([f, n]);
    premios.set(n, [...(premios.get(n) ?? []), { tipo: 'consumibles', ficha: f.id }]);
  }
  return f;
});
const fichaPildoras = { id: 'pildoras', nombre: 'Píldoras', numero: 0, anadidoEn: 'rebirth', tipo: 'pildora', resumen: 'Sus colores cambian en cada partida, así que no sabes qué hace cada una hasta probarla.' };
const textosPildoras = JSON.parse(readFileSync(join(import.meta.dirname, 'textos-pildoras.json'), 'utf8'));
fichaPildoras.pildoras = etiquetas(xmlBolsillo, 'pilleffect').sort((a, b) => a.id - b.id).map((o) => {
  const numero = Number(o.id), { en, es } = texto(o.name);
  if (!textosPildoras.efectos[numero]) throw new Error(`Falta el texto de la píldora ${numero} ${en}`);
  const p = { numero, nombre: en, nombreEs: es && es !== en ? es : undefined, clase: o.class.endsWith('+') ? 'buena' : o.class.endsWith('-') ? 'mala' : 'neutra', ...textosPildoras.efectos[numero] };
  if (o.achievement) logroPendiente.push([p, Number(o.achievement)]);
  return p;
});
fichaPildoras.variantes = textosPildoras.variantes.map(({ logro, ...v }) => { const f = { ...v }; logroPendiente.push([f, logro]); return f; });
for (const n of new Set(logroPendiente.filter(([f]) => fichaPildoras.pildoras.includes(f) || fichaPildoras.variantes.includes(f)).map(([, n]) => n))) {
  premios.set(n, [...(premios.get(n) ?? []), { tipo: 'consumibles', ficha: 'pildoras' }]);
}
const consumibles = [fichaPildoras, ...cartas];

// --- Logros -----------------------------------------------------------------
const traducir = (t) =>
  t.replace(/^You unlocked Challenge #(\d+) (.+)$/i, 'Has desbloqueado el desafío n.º $1: $2.').replace(/^You unlocked "(.+?)"\.?$/i, 'Has desbloqueado «$1».').replace(/^"(.+?)" has appeared in the basement\.?$/i, '«$1» ha aparecido en el sótano.');
const logros = etiquetas(leer(ACTUAL, 'achievements.xml'), 'achievement').sort((a, b) => a.id - b.id).map((l) => {
  const numero = Number(l.id);
  const original = (l.text ?? '').replace(/\s+/g, ' ').trim();
  const nombre = (l.steam_name || original.match(/"(.+?)"/)?.[1] || original || `Logro ${numero}`).replace(/^You unlocked /i, '').trim();
  return { id: slug('logros', nombre, numero), nombre, numero, anadidoEn: versionLogro(numero), resumen: traducir(original), desbloquea: premios.get(numero) ?? [] };
});
// Cada personaje, desafío y boss indica en su ficha el logro que lo desbloquea.
for (const [tipo, campo] of [['personajes', 'logro'], ['desafios', 'logroDisponible'], ['bestiario', 'logroAparece']]) {
  for (const ficha of JSON.parse(readFileSync(join(DATOS, `${tipo}.json`), 'utf8'))) {
    if (!ficha[campo]) continue;
    const logro = logros.find((l) => l.id === ficha[campo]);
    if (!logro) throw new Error(`${ficha.nombre} apunta al logro "${ficha[campo]}", que no existe`);
    logro.desbloquea.push({ tipo, ficha: ficha.id });
  }
}

// Cómo se consigue cada logro. Sale de lo que ya dicen las fichas de personajes y desafíos;
// lo que no aparece en ninguna está escrito a mano en textos-logros.json, que tiene prioridad.
const fichasDe = (n) => JSON.parse(readFileSync(join(DATOS, `${n}.json`), 'utf8'));
const condiciones = new Map();
const JEFES = new Map(fichasDe('bestiario').map((j) => [j.id, j.nombre]));
const enLista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);
for (const { nombre, desbloqueos } of fichasDe('personajes')) {
  for (const { jefes = [], condicion, modo, logro } of desbloqueos) {
    const partes = [];
    if (jefes.length) partes.push(`derrota a ${enLista(jefes.map((j) => (j === 'moms-heart' ? "Mom's Heart o It Lives!" : JEFES.get(j))))}`);
    if (condicion === 'Boss Rush') partes.push('completa Boss Rush');
    if (condicion === 'Todas las marcas en modo difícil') partes.push('consigue todas las marcas de completado');
    if (partes.length === 0) continue; // lo cuenta la ficha del personaje que se desbloquea
    const frase = `${partes.join(' y ')}${modo === 'dificil' || condicion?.endsWith('modo difícil') ? ' en modo difícil' : ''} con ${nombre}.`;
    condiciones.set(logro, frase[0].toUpperCase() + frase.slice(1));
  }
}
for (const d of fichasDe('desafios')) {
  condiciones.set(d.logro, `Supera el desafío n.º ${d.numero}: ${d.nombre}.`);
  if (d.logroDisponible) condiciones.set(d.logroDisponible, d.comoSeDesbloquea);
}
for (const p of fichasDe('personajes')) if (p.logro) condiciones.set(p.logro, p.comoSeObtiene);
const aMano = JSON.parse(readFileSync(join(import.meta.dirname, 'textos-logros.json'), 'utf8'));
for (const l of logros) {
  const { resumen, comoSeConsigue } = aMano[l.numero] ?? {};
  if (resumen) l.resumen = resumen;
  l.comoSeConsigue = comoSeConsigue ?? condiciones.get(l.id);
}
const sinCondicion = logros.filter((l) => !l.comoSeConsigue);
if (sinCondicion.length) console.log('logros sin condición:', sinCondicion.map((l) => `${l.numero} ${l.nombre}`).join(', '));

const idLogro = new Map(logros.map((l) => [l.numero, l.id]));
for (const [ficha, n] of logroPendiente) {
  if (!idLogro.has(n)) throw new Error(`${ficha.nombre} apunta al logro ${n}, que no existe`);
  ficha.logro = idLogro.get(n);
}

guardar('items', items);
guardar('trinkets', trinkets);
guardar('consumibles', consumibles);
guardar('transformaciones', transformaciones);
guardar('logros', logros);

console.log('ocultos en el juego, no importados:', ocultos.join(' | '));
console.log('claves sin texto:', sinTexto.length, sinTexto.slice(0, 10).join(' '));
console.log('items sin pool:', items.filter((i) => !i.dondeSeObtiene.length).length, '| sin nombre en español:', items.filter((i) => !i.nombreEs).length);
