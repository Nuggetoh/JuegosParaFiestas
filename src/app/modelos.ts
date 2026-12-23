import juegos from '../../compartido/yincana.json';

export type Fase =
  'sala' | 'modo' | 'equipos' | 'lider' | 'juegos' | 'preparar' | 'juego' | 'final';
export type Modo = 'azar' | 'elegir' | 'mixto';
export type Sexo = 'hombre' | 'mujer' | 'otro';

export interface Persona {
  id: string;
  apodo: string;
  sexo: Sexo;
  equipo: number | null;
  conectado: boolean;
  revisar: boolean;
}
export interface Equipo {
  nombre: string;
  lider: string | null;
  boton: string | null;
  votos: number;
  miVoto: string | null;
  puntos: number;
  color: string | null;
  foto: string | null;
  comenzar: boolean;
  pulsos: number;
}
export interface Vista {
  fase: Fase;
  modo: Modo | null;
  rol: 'host' | 'persona' | 'nadie';
  yo: string | null;
  hostConectado: boolean;
  personas: Persona[];
  equipos: Equipo[];
  excluidos: string[];
  menor: number;
  meta: number;
  materiales: MaterialLista[];
  minutos: number;
  juego: string | null;
  totalJuegos: number;
  ronda: number;
  paso: 'intro' | 'tutorial' | 'cuenta' | 'activo' | 'ganado';
  desde: number | null;
  ganadores: number[];
  ahora: number;
  version: string;
  tunel: boolean;
  urls: { red: string; url: string }[];
}
export interface MaterialLista {
  nombre: string;
  donde: string;
  cantidad: number;
  estado: 'busca' | 'listo' | null;
  quien: string | null;
}
export interface Material {
  nombre: string;
  cantidad: number;
  para: string; // e: cada equipo, j: cada participante, g: en total
  donde: string; // c: casa, a: almacén
}
export interface Juego {
  id: string;
  nombre: string;
  lugar: string;
  minutos: number;
  jugadores: number[];
  resumen: string;
  materiales: Material[];
  pasos: string[];
  boton: string; // completa la frase "cuando…"
  relevo: boolean; // cada participante termina su parte por separado
  cuidado: string;
  cancha: string;
}

export const JUEGOS = new Map((juegos as Juego[]).map((j) => [j.id, j]));
// Los mismos de servidor/partida.js. Los dos primeros se usan hasta que el líder elige.
export const COLORES = [
  { nombre: 'Rojo', valor: '#d92f23' },
  { nombre: 'Azul', valor: '#1f6fd6' },
  { nombre: 'Verde', valor: '#17834a' },
  { nombre: 'Morado', valor: '#7d3fc0' },
  { nombre: 'Naranja', valor: '#c85200' },
  { nombre: 'Rosado', valor: '#cf3476' },
  { nombre: 'Turquesa', valor: '#087f8c' },
  { nombre: 'Negro', valor: '#2b2b33' },
];
export const LUGARES: Record<string, string> = {
  aire: 'Aire libre',
  interior: 'Interior',
  agua: 'Con agua',
};
