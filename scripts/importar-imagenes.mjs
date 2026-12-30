/**
 * Copia a public/img las imágenes extraídas del juego y las enlaza en src/data/*.json.
 *
 *   node scripts/importar-imagenes.mjs <carpeta con s_graphics, s_afterbirth, s_afterbirthp...>
 *
 * Se ejecuta después de importar-juego.mjs. `sharp` ya viene instalado con Astro.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const origen = process.argv[2];
if (!origen) throw new Error('Indica la carpeta con los datos extraídos.');
const RAIZ = join(import.meta.dirname, '..');

// De más nueva a más antigua: se usa la primera que tenga el archivo.
const FUENTES = ['s_afterbirthp/resources', 's_repentance/resources-dlc3', 's_afterbirth/resources', 's_graphics/resources'];
const ESPANOL = 's_repentance_es/resources.es';
const ruta = (archivo, fuentes = FUENTES) => {
  const limpio = archivo.replaceAll('\\', '/').toLowerCase();
  return fuentes.map((f) => join(origen, f, 'gfx', limpio)).find((f) => existsSync(f));
};
const xml = (archivo) => readFileSync(join(origen, FUENTES[0], archivo), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const atributos = (texto) => Object.fromEntries([...texto.matchAll(/(\w+)\s*=\s*"([^"]*)"/g)].map((a) => [a[1].toLowerCase(), a[2]]));
const etiquetas = (texto, nombres) => [...texto.matchAll(new RegExp(`<(?:${nombres})\\b([^>]*)>`, 'gi'))].map((m) => atributos(m[1]));

/** Guarda una imagen por ficha y apunta su ruta en el JSON. */
async function enlazar(coleccion, clave, crear) {
  const json = join(RAIZ, 'src/data', `${coleccion}.json`);
  const fichas = JSON.parse(readFileSync(json, 'utf8'));
  mkdirSync(join(RAIZ, 'public/img', coleccion), { recursive: true });
  const sinImagen = [];
  await Promise.all(fichas.filter((f) => !f.ejemplo).map(async (ficha) => {
    const imagen = await crear(ficha);
    if (!imagen) { delete ficha.imagen; sinImagen.push(ficha.nombre); return; }
    ficha.imagen = `/img/${coleccion}/${ficha[clave]}.png`;
    await imagen.png({ compressionLevel: 9 }).toFile(join(RAIZ, 'public', ficha.imagen));
  }));
  writeFileSync(json, JSON.stringify(fichas, null, 2) + '\n');
  console.log(`${coleccion}: ${fichas.length - sinImagen.length} de ${fichas.length}`, sinImagen.length ? `| sin imagen: ${sinImagen.join(', ')}` : '');
}

// --- Items, trinkets y logros -----------------------------------------------
const xmlItems = xml('items.xml');
const gfxDe = (lista) => new Map(lista.map((x) => [Number(x.id), x.gfx]));
const gfxItems = gfxDe(etiquetas(xmlItems, 'passive|active|familiar'));
const gfxTrinkets = gfxDe(etiquetas(xmlItems, 'trinket'));
const gfxLogros = gfxDe(etiquetas(xml('achievements.xml'), 'achievement'));

// Unos pocos archivos traen varios fotogramas: solo interesa el primero.
const objeto = (carpeta, gfx) => async ({ numero }) => {
  const archivo = ruta(`items/${carpeta}/${gfx.get(numero)}`);
  return archivo && sharp(archivo).extract({ left: 0, top: 0, width: 32, height: 32 });
};
await enlazar('items', 'numero', objeto('collectibles', gfxItems));
await enlazar('trinkets', 'numero', objeto('trinkets', gfxTrinkets));
await enlazar('logros', 'numero', async ({ numero }) => {
  const gfx = gfxLogros.get(numero);
  const archivo = gfx && ruta(`ui/achievement/${gfx}`, [ESPANOL, ...FUENTES]);
  return archivo && sharp(archivo);
});
// Las mismas notas con el texto en inglés, para la versión en inglés de la guía.
mkdirSync(join(RAIZ, 'public/img/logros-en'), { recursive: true });
await Promise.all([...gfxLogros].map(([numero, gfx]) => {
  const archivo = ruta(`ui/achievement/${gfx}`);
  return archivo && sharp(archivo).png({ compressionLevel: 9 }).toFile(join(RAIZ, 'public/img/logros-en', `${numero}.png`));
}));

// --- Personajes -------------------------------------------------------------
// Orden de la pantalla de selección, con el id interno de cada uno en players.xml.
const NORMALES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16, 18, 19];
const CORRUPTOS = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37];
const ORDEN = [...NORMALES, ...CORRUPTOS];
const retratos = new Map(etiquetas(xml('players.xml'), 'player').map((p) => [Number(p.id), p.portrait]));
async function retrato(numero) {
  const archivo = ruta(`ui/stage/${retratos.get(ORDEN[numero - 1])}`);
  if (numero !== 27) return sharp(archivo).trim();
  // Tainted Eden: el juego anima la cabeza aparte. La posición sale de eden_b_head.anm2.
  const cabeza = await sharp(ruta('ui/stage/eden_b_head.png')).extract({ left: 0, top: 0, width: 96, height: 96 }).toBuffer();
  return sharp(await sharp(archivo).composite([{ input: cabeza, left: 40, top: 48 }]).png().toBuffer()).trim();
}

// --- Bosses -----------------------------------------------------------------
const jefes = new Map(etiquetas(xml('bossportraits.xml'), 'boss').map((b) => [b.id, b.portrait]));
const entidades = new Map();
for (const [, cabecera, dentro] of xml('entities2.xml').matchAll(/<entity\b([^>]*[^/])>([\s\S]*?)<\/entity>/g)) {
  const e = atributos(cabecera), dibujo = etiquetas(dentro, 'bestiary')[0], clave = `${e.id}.${e.variant ?? 0}`;
  if (dibujo && !entidades.has(clave)) entidades.set(clave, { ...e, ...dibujo });
}

/** Capas de una animación en un instante, en el orden en que las dibuja el juego. */
function fotograma(cuerpo, instante) {
  const capas = [];
  for (const [, cabecera, dentro] of cuerpo.matchAll(/<LayerAnimation ([^>]*[^/])>([\s\S]*?)<\/LayerAnimation>/g)) {
    const capa = atributos(cabecera);
    if (capa.visible === 'false') continue;
    let t = 0;
    const f = etiquetas(dentro, 'Frame').find((x) => (t += Number(x.delay)) > instante);
    if (f && f.visible !== 'false' && Number(f.alphatint) > 0) capas.push({ id: capa.layerid, f });
  }
  return capas;
}

const LIENZO = 640;
const hojas = new Map();
const leerHoja = (archivo) => {
  if (!hojas.has(archivo)) hojas.set(archivo, sharp(archivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
  return hojas.get(archivo);
};
/** Dibuja las capas con su posición, escala, giro y tinte. Devuelve también cuántos píxeles ha pintado. */
async function dibujar(capas, hojaDe) {
  const lienzo = Buffer.alloc(LIENZO * LIENZO * 4);
  for (const { id, f } of capas) {
    const archivo = hojaDe(id);
    if (!archivo) continue;
    const { data, info } = await leerHoja(archivo);
    const n = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v)]));
    const sx = n.xscale / 100, sy = n.yscale / 100, giro = (n.rotation * Math.PI) / 180, cos = Math.cos(giro), sen = Math.sin(giro);
    if (!sx || !sy) continue;
    const tinte = [n.redtint / 255, n.greentint / 255, n.bluetint / 255], suma = [n.redoffset, n.greenoffset, n.blueoffset];
    const radio = Math.ceil(Math.hypot(n.width, n.height) * Math.max(Math.abs(sx), Math.abs(sy))) + 2;
    const cx = LIENZO / 2 + n.xposition, cy = LIENZO / 2 + n.yposition;
    for (let y = Math.max(0, Math.floor(cy - radio)); y < Math.min(LIENZO, cy + radio); y++) {
      for (let x = Math.max(0, Math.floor(cx - radio)); x < Math.min(LIENZO, cx + radio); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const u = Math.floor((dx * cos + dy * sen) / sx + n.xpivot), v = Math.floor((dy * cos - dx * sen) / sy + n.ypivot);
        if (u < 0 || v < 0 || u >= n.width || v >= n.height) continue;
        const px = n.xcrop + u, py = n.ycrop + v;
        if (px < 0 || py < 0 || px >= info.width || py >= info.height) continue;
        const o = (py * info.width + px) * 4, d = (y * LIENZO + x) * 4;
        const a = (data[o + 3] / 255) * (n.alphatint / 255), b = lienzo[d + 3] / 255, total = a + b * (1 - a);
        if (a === 0) continue;
        for (let c = 0; c < 3; c++) {
          const color = Math.min(255, Math.max(0, data[o + c] * tinte[c] + suma[c]));
          lienzo[d + c] = Math.round((color * a + lienzo[d + c] * b * (1 - a)) / total);
        }
        lienzo[d + 3] = Math.round(total * 255);
      }
    }
  }
  let pintados = 0;
  for (let i = 3; i < lienzo.length; i += 4) if (lienzo[i] > 40) pintados++;
  return { lienzo, pintados };
}

async function dibujarEntidad(e) {
  const archivo = ruta(e.anm2path);
  if (!archivo) return undefined;
  const texto = readFileSync(archivo, 'utf8');
  const carpeta = e.anm2path.replaceAll('\\', '/').split('/').slice(0, -1).map((c) => `${c}/`).join('');
  const paginas = new Map(etiquetas(texto, 'Spritesheet').map((h) => [h.id, h.path]));
  const capas = new Map(etiquetas(texto, 'Layer').map((c) => [c.id, c.spritesheetid]));
  const hojaDe = (id) => {
    const h = paginas.get(capas.get(id));
    if (!h) return undefined;
    // Las rutas son relativas al .anm2 y pueden subir de carpeta.
    const partes = [];
    for (const c of `${carpeta}${h}`.replaceAll('\\', '/').split('/')) c === '..' ? partes.pop() : c && partes.push(c);
    return ruta(partes.join('/'));
  };
  const animacion = (nombre) => texto.split('<Animation ').slice(1).find((a) => atributos(a.slice(0, a.indexOf('>'))).name === nombre);
  const base = animacion(e.anim) ?? animacion(etiquetas(texto, 'Animations')[0].defaultanimation), encima = e.overlay && animacion(e.overlay);
  if (!base) return undefined;
  const duracion = Number(atributos(base.slice(0, base.indexOf('>'))).framenum) || 1;
  const encimaCapas = encima ? fotograma(encima, 0) : [];
  // El primer fotograma suele ser el mejor. Si casi no se ve (enemigos que salen del suelo), se busca otro.
  const pruebas = [];
  for (const parte of [0, 0.25, 0.5, 0.75, 0.99]) pruebas.push(await dibujar([...fotograma(base, Math.floor(duracion * parte)), ...encimaCapas], hojaDe));
  const mayor = Math.max(...pruebas.map((p) => p.pintados));
  if (mayor === 0) return undefined;
  const { lienzo } = pruebas.find((p) => p.pintados >= mayor * 0.6);
  return sharp(await sharp(lienzo, { raw: { width: LIENZO, height: LIENZO, channels: 4 } }).png().toBuffer()).trim();
}

/** Algunos retratos llevan a la derecha una pieza suelta que el juego anima aparte: se quita. */
async function sinPiezaSuelta(archivo) {
  const { data, info } = await sharp(archivo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let hueco = 0, empezado = false, ancho = info.width;
  for (let x = 0; x < info.width && ancho === info.width; x++) {
    let lleno = false;
    for (let y = 0; y < info.height && !lleno; y++) lleno = data[(y * info.width + x) * 4 + 3] > 10;
    empezado ||= lleno;
    hueco = lleno || !empezado ? 0 : hueco + 1;
    if (hueco === 25) ancho = x - 24;
  }
  return sharp(await sharp(archivo).extract({ left: 0, top: 0, width: ancho, height: info.height }).png().toBuffer()).trim();
}

await enlazar('bestiario', 'id', async ({ nombre, entidad }) => {
  const e = entidades.get(entidad);
  // Comparte retrato con Ultra Greed, en gris: se usa su dibujo de combate, que es dorado.
  if (nombre === 'Ultra Greedier') return dibujarEntidad({ ...e, anim: 'Idle' });
  // Su retrato es una cara casi negra sobre un cuadrado negro: se usa la cabeza del combate.
  if (nombre === 'Mega Satan') return dibujarEntidad({ ...e, anim: 'Idle', overlay: undefined });
  const archivo = e?.bossid && jefes.has(e.bossid) && ruta(`ui/boss/${jefes.get(e.bossid)}`);
  if (!archivo) return e && dibujarEntidad(e);
  // El retrato de Mother incluye las manos muy separadas: se recorta la cabeza.
  if (nombre === 'Mother') return sharp(archivo).extract({ left: 150, top: 0, width: 175, height: 145 });
  return sinPiezaSuelta(archivo);
});

// --- Consumibles ------------------------------------------------------------
// El fotograma n de "CardFronts" es la carta n. Las que no tienen dibujo propio repiten el de Joker.
const RUNAS = ['01_hagalaz', '02_jera', '03_ehwaz', '04_dagaz', '05_ansuz', '06_perthro', '07_berkand', '08_algiz'];
const caras = etiquetas(readFileSync(ruta('ui/ui_cardspills.anm2'), 'utf8').match(/<Animation Name="CardFronts"[\s\S]*?<\/Animation>/)[0].match(/<LayerAnimation [\s\S]*?<\/LayerAnimation>/)[0], 'Frame').flatMap((f) => Array(Number(f.delay)).fill(f));
const JOKER = 31;
const recogibles = new Map(etiquetas(xml('entities2.xml'), 'entity').filter((e) => e.id === '5' && e.variant === '300').map((e) => [e.subtype, e.anm2path]));
const bolsillo = new Map(etiquetas(xml('pocketitems.xml'), 'card|rune').map((c) => [Number(c.id), c.pickup]));
await enlazar('consumibles', 'id', async ({ numero }) => {
  if (numero === 0) return dibujarEntidad({ anm2path: '005.071_Pill Blue-Blue.anm2', anim: 'Idle' });
  const runa = RUNAS[numero - 32];
  if (runa) return sharp(ruta(`ui/giantbook/rune_${runa}.png`)).trim();
  const f = caras[numero];
  const esJoker = f && f.xcrop === caras[JOKER].xcrop && f.ycrop === caras[JOKER].ycrop;
  if (f && (!esJoker || numero === JOKER)) return sharp(ruta('ui/ui_cardfronts.png')).extract({ left: Number(f.xcrop), top: Number(f.ycrop), width: Number(f.width), height: Number(f.height) });
  return dibujarEntidad({ anm2path: recogibles.get(bolsillo.get(numero)), anim: 'Idle' });
});

// --- Iconos de versiones y lugares ------------------------------------------
const guardarIcono = async (carpeta, id, imagen) => {
  if (!imagen) throw new Error(`Falta el icono de ${id}`);
  mkdirSync(join(RAIZ, 'public/img', carpeta), { recursive: true });
  await imagen.png({ compressionLevel: 9 }).toFile(join(RAIZ, 'public/img', carpeta, `${id}.png`));
};
// El juego solo trae la cruz azul (The Relic). Las demás son la misma con otros colores.
const recorteReliquia = await (await objeto('collectibles', gfxItems)({ numero: 98 })).png().toBuffer();
const reliquia = await sharp(recorteReliquia).trim().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const cruz = (color) => {
  const datos = Buffer.from(reliquia.data);
  for (let i = 0; i < datos.length; i += 4) if (datos[i + 3]) datos.set(color({ r: datos[i], g: datos[i + 1], b: datos[i + 2] }), i);
  const { width, height, channels } = reliquia.info;
  return sharp(datos, { raw: { width, height, channels } });
};
const roja = ({ r, b }) => [b, r >> 1, r >> 1];
await guardarIcono('versiones', 'rebirth', cruz(({ r, g, b }) => [r, g, b]));
await guardarIcono('versiones', 'afterbirth', cruz(roja));
await guardarIcono('versiones', 'afterbirth-plus', cruz(roja).flip());
// Negra con el borde claro: sobre el fondo oscuro de la web no se vería.
await guardarIcono('versiones', 'repentance', cruz(({ b }) => (b < 40 ? [217, 201, 174] : [b >> 3, b >> 3, b >> 3])));

const enMapa = { tienda: 'IconShop', secreta: 'IconSecretRoom', ultrasecreta: 'IconUltraSecretRoom', biblioteca: 'IconLibrary', tesoro: 'IconTreasureRoom', angel: 'IconAngelRoom', diablo: 'IconDevilRoom', boss: 'IconBoss', maldita: 'IconCurseRoom', planetario: 'IconPlanetarium' };
const mapa = readFileSync(ruta('ui/minimap_icons.anm2'), 'utf8').split('<Animation ');
for (const [id, nombre] of Object.entries(enMapa)) {
  const f = etiquetas(mapa.find((a) => a.startsWith(`Name="${nombre}"`)), 'Frame').find((x) => x.width);
  const recorte = await sharp(ruta('ui/minimap_icons.png')).extract({ left: Number(f.xcrop), top: Number(f.ycrop), width: Number(f.width), height: Number(f.height) }).png().toBuffer();
  await guardarIcono('lugares', id, sharp(recorte).trim());
}
const enSala = {
  mendigo: '006.004_beggar', 'mendigo-demoniaco': '006.005_devil beggar', trilero: '006.006_shell game', 'mendigo-llaves': '006.007_key master',
  'mendigo-bombas': '006.009_bomb bum', 'mendigo-baterias': '006.013_battery bum', 'maquina-gancho': '006.016_crane game', 'mendigo-podrido': '006.018_rotten beggar',
  'cofre-viejo': '005.055_old chest', 'cofre-madera': '005.056_wooden chest', 'cofre-dorado': '005.060_locked chest', 'cofre-rojo': '005.360_red chest', 'cofre-mama': '005.390_moms chest',
};
for (const [id, archivo] of Object.entries(enSala)) await guardarIcono('lugares', id, await dibujarEntidad({ anm2path: `${archivo}.anm2`, anim: 'Idle' }));

// --- Transformaciones: Isaac con el disfraz puesto, montado con los .anm2 -----
const PIELES = { 1: '_black', 2: '_blue', 3: '_red', 4: '_green', 5: '_grey' };
const DISFRACES = {
  Guppy: 'n005_guppy', Beelzebub: '263_lordoftheflies', 'Fun Guy': 'n020_transformation mushroom', Seraphim: 'n021_transformation_angel',
  Bob: 'n022_transformation_bob', Spun: 'n023_transformation_drugs', 'Yes Mother?': 'n024_transformation_mom', Conjoined: 'n025_transformation_baby',
  Leviathan: 'n026_transformation_evilangel', 'Oh Crap': 'n027_transformation_poop', Bookworm: 'n032_transformation_bookworm', 'Spider Baby': 'n034_transformation_spiderbaby',
  Adult: 'n033_transformation_adulthood',
};
const pieles = new Map(etiquetas(xml('costumes2.xml'), 'costume').map((c) => [c.anm2path.toLowerCase().replace('.anm2', ''), Number(c.skincolor ?? -1)]));

/** Primer fotograma de cada capa, mirando hacia abajo. */
function capas(archivo, carpeta) {
  const texto = readFileSync(archivo, 'utf8');
  const hojas = new Map(etiquetas(texto, 'Spritesheet').map((h) => [h.id, h.path]));
  const definidas = new Map(etiquetas(texto, 'Layer').map((c) => [c.id, c]));
  const resultado = [];
  for (const animacion of ['WalkDown', 'HeadDown']) {
    const cuerpo = texto.match(new RegExp(`<Animation\\b[^>]*\\bName="${animacion}"[\\s\\S]*?</Animation>`))?.[0] ?? '';
    for (const [, cabecera, fotogramas] of cuerpo.matchAll(/<LayerAnimation ([^>]*[^/])>([\s\S]*?)<\/LayerAnimation>/g)) {
      const capa = definidas.get(atributos(cabecera).layerid);
      const f = etiquetas(fotogramas, 'Frame')[0];
      if (!f || f.visible === 'false' || !(Number(f.width) > 0)) continue;
      resultado.push({ nombre: capa.name, hoja: `${carpeta}${hojas.get(capa.spritesheetid)}`, f });
    }
  }
  return resultado;
}

/** Un personaje de frente, tal como se ve en la partida: cuerpo, cabeza y disfraz (pelo, parche, cuernos...). */
async function montar(hojaCuerpo, disfraz, sinCapas = []) {
  const cuerpo = `characters/costumes/${hojaCuerpo}`;
  const base = capas(ruta('001.000_player.anm2'), '').filter((c) => c.nombre === 'body' || c.nombre === 'head').map((c) => ({ ...c, hoja: cuerpo }));
  const puesto = (disfraz ? capas(ruta(`characters/${disfraz}.anm2`), 'characters/') : []).filter((c) => !sinCapas.includes(c.nombre));
  const nombres = new Set(puesto.map((c) => c.nombre));
  const detras = (c) => (/back|glow/.test(c.nombre) ? 0 : c.nombre.startsWith('body') ? 1 : 2);
  const todas = [...base.filter((c) => !nombres.has(c.nombre)), ...puesto].sort((a, b) => detras(a) - detras(b) || a.nombre.localeCompare(b.nombre));
  const LADO = 128;
  const piezas = await Promise.all(todas.map(async ({ hoja, f }) => {
    const n = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v)]));
    const archivo = ruta(hoja);
    if (!archivo) throw new Error(`Falta ${hoja}`);
    // Algún recorte es mayor que su hoja; el juego dibuja solo la parte que existe.
    const hojaReal = await sharp(archivo).metadata();
    const width = Math.min(n.width, hojaReal.width - n.xcrop);
    const height = Math.min(n.height, hojaReal.height - n.ycrop);
    return {
      input: await sharp(archivo).extract({ left: n.xcrop, top: n.ycrop, width, height }).toBuffer(),
      left: LADO / 2 + n.xposition - n.xpivot,
      top: LADO - 32 + n.yposition - n.ypivot,
    };
  }));
  const lienzo = await sharp({ create: { width: LADO, height: LADO, channels: 4, background: '#0000' } }).composite(piezas).png().toBuffer();
  return sharp(await sharp(lienzo).trim().png().toBuffer());
}

await enlazar('transformaciones', 'id', async ({ nombre }) => {
  // Estas no tienen disfraz: Super Bum es un familiar y Necromancer cambia el libro.
  if (nombre === 'Super Bum') return dibujarEntidad({ anm2path: '003.102_SuperBum.anm2' });
  if (nombre === 'Necromancer') return objeto('collectibles', gfxItems)({ numero: 35 });
  const disfraz = DISFRACES[nombre];
  if (!disfraz && nombre !== 'Stompy') return undefined;
  const piel = PIELES[pieles.get(disfraz)] ?? '';
  // La cabeza del disfraz de Seraphim no trae cara: se deja la de Isaac.
  return montar(`character_001_isaac${piel}.png`, disfraz, nombre === 'Seraphim' ? ['head'] : []);
});

// --- Personajes, como se ven en la partida ----------------------------------
const jugadores = new Map(etiquetas(xml('players.xml'), 'player').map((p) => [Number(p.id), p]));
// Los disfraces de items repiten los mismos números: los de personajes son los de tipo "none".
const disfraces = new Map(etiquetas(xml('costumes2.xml'), 'costume').filter((c) => c.type === 'none').map((c) => [c.id, c.anm2path.replace(/\.anm2$/i, '')]));
const enPartida = (id) => montar(jugadores.get(id).skin, disfraces.get(jugadores.get(id).costume));
const ESAU = 20;
mkdirSync(join(RAIZ, 'public/img/retratos'), { recursive: true });
await enlazar('personajes', 'id', async (ficha) => {
  ficha.retrato = `/img/retratos/${ficha.id}.png`;
  await (await retrato(ficha.numero)).png({ compressionLevel: 9 }).toFile(join(RAIZ, 'public', ficha.retrato));
  const imagen = await enPartida(ORDEN[ficha.numero - 1]);
  if (ORDEN[ficha.numero - 1] !== ESAU - 1) return imagen;
  // Jacob y Esau se manejan a la vez: van los dos juntos.
  const pareja = await Promise.all([imagen, await enPartida(ESAU)].map((i) => i.png().toBuffer({ resolveWithObject: true })));
  const height = Math.max(...pareja.map((i) => i.info.height));
  return sharp(await sharp({ create: { width: pareja[0].info.width + pareja[1].info.width, height, channels: 4, background: '#0000' } })
    .composite(pareja.map((i, n) => ({ input: i.data, left: n * pareja[0].info.width, top: height - i.info.height }))).png().toBuffer());
});

// --- Iconos de las secciones ------------------------------------------------
const imagenDe = (coleccion, id) => sharp(join(RAIZ, 'public/img', coleccion, `${id}.png`));
/** El premio de Consolation Prize, con sus tres marrones cambiados por dorados. */
async function medalla() {
  const ORO = { '117,89,75': [236, 166, 24], '80,61,51': [178, 110, 10], '53,40,34': [104, 62, 8] };
  const { data, info } = await imagenDe('items', 644).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) data.set(ORO[data.subarray(i, i + 3).join()] ?? [], i);
  return sharp(data, { raw: info });
}
const SECCIONES = {
  personajes: imagenDe('personajes', 'isaac'),
  items: imagenDe('items', 331), // Godhead
  trinkets: imagenDe('trinkets', 1), // Swallowed Penny
  consumibles: imagenDe('consumibles', 'pildoras'),
  transformaciones: imagenDe('transformaciones', 'oh-crap'),
  desafios: sharp(ruta('items/pick ups/trophy.png')),
  logros: await medalla(),
  bestiario: imagenDe('bestiario', 'gaper'),
  progreso: sharp(ruta('ui/completion_widget.png')).extract({ left: 0, top: 224, width: 96, height: 96 }), // La nota de un personaje completo
};
for (const [id, imagen] of Object.entries(SECCIONES)) await guardarIcono('secciones', id, sharp(await imagen.png().toBuffer()).trim());

// --- Nota de marcas de cada personaje ---------------------------------------
// Papeles 0-2: sin Delirium, en normal y en difícil; 3-5, los mismos para los corruptos.
const hojaNota = ruta('ui/completion_widget.png');
const widget = readFileSync(ruta('ui/completion_widget.anm2'), 'utf8');
const capasNota = new Map(etiquetas(widget, 'Layer').map((c) => [c.id, c.name.toLowerCase()]));
for (const [bloque, id] of widget.match(/<Animation Name="Idle"[\s\S]*?<\/Animation>/)[0].matchAll(/<LayerAnimation LayerId="(\d+)"[\s\S]*?<\/LayerAnimation>/g)) {
  const capa = capasNota.get(id), fotogramas = etiquetas(bloque, 'Frame');
  // Se dejan fuera las variantes de las partidas en línea de Repentance+.
  for (const [n, numero] of (capa === 'paper' ? [0, 1, 2, 5, 6, 7] : [0, 1, 2]).entries()) {
    const f = fotogramas[numero];
    const recorte = sharp(hojaNota).extract({ left: Number(f.xcrop), top: Number(f.ycrop), width: Number(f.width), height: Number(f.height) });
    if (f.visible === 'true') await guardarIcono('nota', `${capa}-${n}`, recorte);
  }
}
