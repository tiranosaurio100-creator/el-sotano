export const VERSIONES = [
  'rebirth',
  'afterbirth',
  'afterbirth-plus',
  'repentance',
  'repentance-plus',
] as const;

export type Version = (typeof VERSIONES)[number];

export const NOMBRE_VERSION: Record<Version, string> = {
  rebirth: 'Rebirth',
  afterbirth: 'Afterbirth',
  'afterbirth-plus': 'Afterbirth+',
  repentance: 'Repentance',
  'repentance-plus': 'Repentance+',
};
/** Repentance+ casi no añadió fichas, así que no tiene filtro ni icono propios. */
export const VERSIONES_CON_ICONO = VERSIONES.filter((v) => v !== 'repentance-plus');

export const iconoVersion = (v: Version) => (v === 'repentance-plus' ? undefined : `/img/versiones/${v}.png`);
