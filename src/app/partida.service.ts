import { Injectable, computed, signal } from '@angular/core';
import { COLORES, JUEGOS, Vista } from './modelos';

const VACIA: Vista = {
  fase: 'sala',
  modo: null,
  rol: 'nadie',
  yo: null,
  hostConectado: false,
  personas: [],
  equipos: [],
  excluidos: [],
  menor: 0,
  meta: 0,
  materiales: [],
  minutos: 0,
  juego: null,
  totalJuegos: 0,
  ronda: 0,
  paso: 'tutorial',
  desde: null,
  ganadores: [],
  ahora: Date.now(),
  urls: [],
};

// La ficha identifica a este aparato mientras la pestaña siga abierta. No queda guardada después.
function leerFicha(): string {
  let f = sessionStorage.getItem('ficha');
  if (!f) {
    f = [...crypto.getRandomValues(new Uint8Array(20))]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    sessionStorage.setItem('ficha', f);
  }
  return f;
}

@Injectable({ providedIn: 'root' })
export class PartidaService {
  readonly vista = signal<Vista>(VACIA);
  readonly cargando = signal(true);
  readonly conectado = signal(true);
  readonly aviso = signal('');
  /** Hora del servidor, para que la cuenta regresiva coincida en todos los aparatos. */
  readonly ahora = signal(Date.now());

  readonly yo = computed(() => this.vista().personas.find((p) => p.id === this.vista().yo));
  readonly miEquipo = computed(() => {
    const e = this.yo()?.equipo;
    return e == null ? undefined : this.vista().equipos[e];
  });
  readonly juego = computed(() => JUEGOS.get(this.vista().juego ?? ''));
  /** El servidor pasa de cuenta a activo cuando alguien presiona; la pantalla lo hace por hora. */
  readonly paso = computed(() => {
    const v = this.vista();
    return v.paso === 'cuenta' && this.ahora() >= (v.desde ?? 0) ? 'activo' : v.paso;
  });

  private readonly ficha = leerFicha();
  private canal?: EventSource;
  private ultimo = Date.now();
  private desfase = 0;
  private tAviso?: ReturnType<typeof setTimeout>;

  constructor() {
    this.abrir();
    setInterval(() => this.ahora.set(Date.now() + this.desfase), 200);
    setInterval(() => this.vigilar(), 5000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.vigilar();
    });
  }

  nombreEquipo(i: number): string {
    const v = this.vista();
    if (v.equipos[i]?.nombre) return v.equipos[i].nombre;
    if (v.modo === 'mixto') return i ? 'Hombres' : 'Mujeres';
    return i ? 'Equipo azul' : 'Equipo rojo';
  }
  /** Color elegido por el líder. Antes de elegir, rojo o azul según cuál esté libre. */
  color(i: number | null): string {
    if (i === null) return 'transparent';
    const e = this.vista().equipos;
    if (e[i]?.color) return e[i].color;
    const propio = COLORES[i].valor;
    return e[1 - i]?.color === propio ? COLORES[1 - i].valor : propio;
  }
  miembros(i: number | null) {
    return this.vista().personas.filter((p) => p.equipo === i);
  }
  persona(id: string | null) {
    return this.vista().personas.find((p) => p.id === id);
  }

  async hacer(tipo: string, datos: object = {}): Promise<boolean> {
    try {
      const r = await this.enviar('/api/accion', { op: { ...datos, tipo } });
      const { error } = await r.json();
      if (error) this.avisar(error);
      return !error;
    } catch {
      this.avisar('Se perdió la conexión con la fiesta.');
      return false;
    }
  }

  async subirFoto(imagen: Blob): Promise<boolean> {
    try {
      const r = await fetch('/api/foto', {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg', 'X-Ficha': this.ficha },
        body: imagen,
      });
      const { error } = await r.json();
      if (error) this.avisar(error);
      return !error;
    } catch {
      this.avisar('No se pudo subir la foto. Intenta otra vez.');
      return false;
    }
  }

  avisar(texto: string) {
    this.aviso.set(texto);
    clearTimeout(this.tAviso);
    this.tAviso = setTimeout(() => this.aviso.set(''), 3500);
  }

  private enviar(ruta: string, cuerpo: object) {
    return fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...cuerpo, ficha: this.ficha }),
    });
  }
  private abrir() {
    this.canal?.close();
    this.ultimo = Date.now();
    const canal = (this.canal = new EventSource('/api/eventos?ficha=' + this.ficha));
    const viva = () => {
      this.ultimo = Date.now();
      this.conectado.set(true);
    };
    canal.onmessage = (m) => {
      viva();
      const v: Vista = JSON.parse(m.data);
      this.desfase = v.ahora - Date.now();
      this.ahora.set(v.ahora);
      this.vista.set(v);
      this.cargando.set(false);
    };
    canal.addEventListener('latido', viva);
    canal.onerror = () => this.conectado.set(false);
  }
  private vigilar() {
    if (Date.now() - this.ultimo > 12_000 || this.canal?.readyState === EventSource.CLOSED)
      this.abrir();
    else this.enviar('/api/latido', {}).catch(() => {});
  }
}
