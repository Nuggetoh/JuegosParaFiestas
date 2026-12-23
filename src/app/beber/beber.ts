import { Component, computed, effect, inject, output, signal } from '@angular/core';
import datos from '../../../compartido/beber.json';
import { pip } from '../comunes/sonido';
import { PartidaService } from '../partida.service';

const { juegos, mazos, rey, ruleta } = datos;
type Mazo = keyof typeof mazos;
const REY: Record<string, string[]> = rey;
const PALOS = ['♠', '♥', '♣', '♦'];
const FIGURAS: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
const azar = (n: number) => Math.floor(Math.random() * n);
const valor = (c: number) => (c % 13) + 1;

interface Mesa {
  titulo: string;
  texto: string;
  carta: number | null;
  turno: string;
  fin: number | null; // cuándo se acaba el tiempo
}
const VACIA: Mesa = { titulo: '¿Listos?', texto: '', carta: null, turno: '', fin: null };

/** Los juegos para beber se juegan completos en la pantalla HOST. */
@Component({ selector: 'app-beber', templateUrl: './beber.html' })
export class Beber {
  readonly salir = output<void>();
  readonly p = inject(PartidaService);
  readonly alcohol = signal(true);
  readonly grupos = [
    { titulo: 'En pantalla', lista: juegos.filter((j) => j.enPantalla) },
    { titulo: 'En la mesa', lista: juegos.filter((j) => !j.enPantalla) },
  ];
  readonly juego = signal<(typeof juegos)[number] | null>(null);
  readonly mesa = signal<Mesa>(VACIA);

  readonly restan = computed(() => {
    const f = this.mesa().fin;
    return f === null ? null : Math.max(0, Math.ceil((f - this.p.ahora()) / 1000));
  });
  readonly explotada = computed(() => this.juego()?.id === 'bomba' && this.restan() === 0);
  readonly botones = computed<[string, string][]>(() => {
    const m = this.mesa();
    switch (this.juego()?.id) {
      case 'nunca':
        return [['Otra frase', '']];
      case 'probable':
        return [['Otra pregunta', '']];
      case 'verdad':
        return m.titulo === '¿Verdad o reto?'
          ? [
              ['Verdad', 'verdad'],
              ['Reto', 'reto'],
            ]
          : [['Siguiente turno', '']];
      case 'rey':
        return [[this.reyes >= 4 ? 'Nueva partida' : 'Sacar carta', '']];
      case 'mayor':
        return [
          ['Mayor', 'mas'],
          ['Menor', 'menos'],
        ];
      case 'bomba':
        return m.fin === null || this.restan() === 0 ? [['Encender', '']] : [];
      case 'tres':
        return [[m.fin === null ? 'Empezar' : 'Siguiente', '']];
      case 'ruleta':
        return [['Girar', '']];
      default:
        return [];
    }
  });

  private usadas: Record<string, number[]> = {};
  private reyes = 0;
  private racha = 0;

  constructor() {
    effect(() => {
      const r = this.restan();
      if (r === 0) pip(200, 0.8, 0.35);
      else if (r !== null) pip(this.juego()?.id === 'bomba' ? 440 : 660, 0.06, 0.1);
    });
  }

  abrir(j: (typeof juegos)[number]) {
    this.usadas = {};
    this.reyes = this.racha = 0;
    this.juego.set(j);
    this.mesa.set(VACIA);
    if (j.enPantalla && !['bomba', 'tres', 'ruleta'].includes(j.id)) this.avanzar('');
    scrollTo(0, 0);
  }

  avanzar(opcion: string) {
    const id = this.juego()!.id;
    const nueva = (m: Partial<Mesa>) => this.mesa.set({ ...VACIA, ...m });
    switch (id) {
      case 'nunca':
        return nueva({ texto: 'Yo nunca nunca…', titulo: this.sacar('nunca') });
      case 'probable':
        return nueva({
          texto: '¿Quién tiene más probabilidades de…',
          titulo: this.sacar('probable') + '?',
        });
      case 'verdad':
        if (opcion) {
          const titulo = this.sacar(opcion as Mazo);
          return nueva({
            turno: this.mesa().turno,
            titulo,
            texto: this.trago('Si no cumple, {t:2}.'),
          });
        }
        return nueva({ turno: this.sortear(), titulo: '¿Verdad o reto?' });
      case 'rey': {
        if (this.reyes >= 4) {
          this.usadas = {};
          this.reyes = 0;
        }
        const carta = this.robar('baraja', 52);
        if (valor(carta) === 13) this.reyes++;
        const [titulo, regla] = REY[valor(carta)];
        if (this.reyes >= 4)
          return nueva({
            carta,
            titulo: 'Cuarto rey',
            texto: 'Bebe un sorbo de la copa del centro. Fin de la partida.',
          });
        return nueva({ carta, titulo, texto: `${this.trago(regla)} Reyes: ${this.reyes} de 4.` });
      }
      case 'mayor': {
        const antes = this.mesa().carta;
        const carta = this.robar('baraja', 52);
        let titulo = '¿La próxima?';
        if (antes !== null) {
          const d = valor(carta) - valor(antes);
          if (d === 0) titulo = 'Son iguales, nadie pierde';
          else if (d > 0 === (opcion === 'mas')) {
            titulo = '¡Bien!';
            this.racha++;
          } else {
            titulo = this.trago(`Fallaste: {t:${Math.min(3, this.racha + 1)}}`);
            this.racha = 0;
          }
        }
        return nueva({ carta, titulo, texto: `Racha: ${this.racha}` });
      }
      case 'bomba':
        return nueva({
          titulo: this.sacar('bomba'),
          texto: 'Digan una y pasen el objeto.',
          fin: this.p.ahora() + 15_000 + azar(30_000),
        });
      case 'tres':
        return nueva({
          turno: this.sortear(),
          titulo: 'Nombra ' + this.sacar('tres'),
          fin: this.p.ahora() + 7000,
        });
      case 'ruleta': {
        const [corto, texto] = ruleta[azar(ruleta.length)];
        return nueva({ turno: this.sortear(), titulo: corto, texto: this.trago(texto) });
      }
    }
  }

  naipe(c: number) {
    return {
      valor: FIGURAS[valor(c)] ?? valor(c),
      palo: PALOS[Math.floor(c / 13)],
      rojo: Math.floor(c / 13) % 2 === 1,
    };
  }
  /** Cambia {t:n}, {T:n} (plural) y {r:n} (repartir) según se juegue con o sin alcohol. */
  trago(s: string): string {
    const conAlcohol = this.alcohol();
    const r = s.replace(/\{([tTr]):(\d)\}/g, (_, k, n) => {
      const unidad = (conAlcohol ? 'sorbo' : 'punto') + (n === '1' ? '' : 's');
      const verbo = k === 'r' ? 'reparte' : (conAlcohol ? 'toma' : 'suma') + (k === 'T' ? 'n' : '');
      return `${verbo} ${n} ${unidad}`;
    });
    return r[0].toUpperCase() + r.slice(1);
  }

  private sortear(): string {
    const gente = this.p
      .vista()
      .personas.map((x) => x.apodo)
      .filter((a) => a !== this.mesa().turno);
    return gente.length ? gente[azar(gente.length)] : '';
  }
  private sacar(mazo: Mazo): string {
    return mazos[mazo][this.robar(mazo, mazos[mazo].length)];
  }
  // Saca sin repetir hasta agotar el mazo
  private robar(mazo: string, total: number): number {
    if ((this.usadas[mazo]?.length ?? total) >= total) this.usadas[mazo] = [];
    const quedan = [...Array(total).keys()].filter((i) => !this.usadas[mazo].includes(i));
    const c = quedan[azar(quedan.length)];
    this.usadas[mazo].push(c);
    return c;
  }
}
