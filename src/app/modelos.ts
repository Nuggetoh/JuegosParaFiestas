import juegos from '../../compartido/yincana.json';

export type Fase = 'sala' | 'modo' | 'equipos' | 'lider' | 'preparar' | 'juego' | 'final';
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
}
export interface Vista {
  fase: Fase;
  modo: Modo | null;
  rol: 'host' | 'persona' | 'nadie';
  yo: string | null;
  hostConectado: boolean;
  personas: Persona[];
  equipos: Equipo[];
  juegos: string[];
  ronda: number;
  paso: 'tutorial' | 'cuenta' | 'activo' | 'ganado';
  desde: number | null;
  ganadores: number[];
  listos: boolean;
  ahora: number;
  urls: { red: string; url: string }[];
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
  boton: string;
  cuidado: string;
  cancha: string;
}

export const JUEGOS = new Map((juegos as Juego[]).map((j) => [j.id, j]));
export const COLORES = ['#e23b2e', '#1f6fd6'];
export const LUGARES: Record<string, string> = {
  aire: 'Aire libre',
  interior: 'Interior',
  agua: 'Con agua',
};
