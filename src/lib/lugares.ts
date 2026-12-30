/** Salas del modo normal en las que puede aparecer un item, en el orden del filtro. */
export const SALAS = {
  tesoro: 'Sala del tesoro',
  tienda: 'Tienda',
  boss: 'Sala del boss',
  diablo: 'Sala del diablo',
  angel: 'Sala del ángel',
  secreta: 'Sala secreta',
  ultrasecreta: 'Sala ultrasecreta',
  maldita: 'Sala maldita',
  biblioteca: 'Biblioteca',
  planetario: 'Planetario',
} as const;

const OTROS = {
  'Tienda de familiares': 'tienda',
  Mendigo: 'mendigo',
  'Mendigo demoníaco': 'mendigo-demoniaco',
  'Mendigo de llaves': 'mendigo-llaves',
  'Mendigo de bombas': 'mendigo-bombas',
  'Mendigo de baterías': 'mendigo-baterias',
  'Mendigo podrido': 'mendigo-podrido',
  'Cofre de madera': 'cofre-madera',
  'Cofre dorado': 'cofre-dorado',
  'Cofre rojo': 'cofre-rojo',
  'Cofre viejo': 'cofre-viejo',
  'Cofre de Mamá': 'cofre-mama',
  'Máquina de gancho': 'maquina-gancho',
  Trilero: 'trilero',
};
const ICONOS = new Map<string, string>([...Object.entries(SALAS).map(([id, nombre]): [string, string] => [nombre, id]), ...Object.entries(OTROS)]);
const GREED = ' (modo Greed)';

export const iconoSala = (id: string) => `/img/lugares/${id}.png`;

/** Separa los lugares de un item por modo de juego y les pone su icono. */
export function lugaresPorModo(lugares: string[]) {
  const conIcono = (nombre: string) => {
    const id = ICONOS.get(nombre);
    if (!id) throw new Error(`El lugar "${nombre}" no tiene icono en src/lib/lugares.ts`);
    return { nombre, icono: iconoSala(id) };
  };
  return {
    normal: lugares.filter((l) => !l.endsWith(GREED)).map(conIcono),
    greed: lugares.filter((l) => l.endsWith(GREED)).map((l) => conIcono(l.slice(0, -GREED.length))),
  };
}

/** Todos los lugares, agrupados para elegirlos en una lista. */
export const GRUPOS_LUGARES = [
  { titulo: 'Salas (modo normal)', lugares: Object.values(SALAS) as string[] },
  { titulo: 'Cofres, mendigos y máquinas', lugares: Object.keys(OTROS) },
  { titulo: 'Salas (modo Greed)', lugares: Object.values(SALAS).map((nombre) => nombre + GREED) },
];

/** Nombre de un lugar apto para una dirección: "Sala del ángel" es "sala-del-angel". */
export const claveLugar = (nombre: string) =>
  nombre.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');

/** Ids de las salas del modo normal en las que puede aparecer. */
export const salasDe = (lugares: string[]) =>
  Object.entries(SALAS).filter(([, nombre]) => lugares.includes(nombre)).map(([id]) => id);
