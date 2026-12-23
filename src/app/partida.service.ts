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
  version: '',
  tunel: false,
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
  /** El aparato salió del wifi de la casa. */
  readonly sinWifi = signal(false);
  readonly aviso = signal('');
  /** Enlace de Cloudflare, solo en el computador donde corre el servidor. */
  readonly enlace = signal<{ tunel: boolean; url: string | null } | null>(null);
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
  private consulta?: AbortController;
  private desfase = 0;
  private tAviso?: ReturnType<typeof setTimeout>;

  constructor() {
    this.escuchar();
    setInterval(() => this.ahora.set(Date.now() + this.desfase), 200);
    // Al desbloquear el celular la consulta anterior puede haber quedado muerta
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.consulta?.abort();
    });
    if (location.hostname === 'localhost') this.buscarEnlace();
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
  // Pide el estado una y otra vez. El servidor responde cuando algo cambia o tras 20 segundos.
  private async escuchar() {
    for (;;) {
      this.consulta = new AbortController();
      const limite = setTimeout(() => this.consulta?.abort(), 30_000);
      try {
        const q = new URLSearchParams({ ficha: this.ficha, v: this.vista().version });
        const r = await fetch('/api/estado?' + q, { signal: this.consulta.signal });
        const v = await r.json();
        this.sinWifi.set(!!v.wifi);
        if (!r.ok) throw new Error(v.error);
        this.desfase = v.ahora - Date.now();
        this.ahora.set(v.ahora);
        this.vista.set(v);
        this.conectado.set(true);
        this.cargando.set(false);
      } catch {
        // Un corte pedido por la propia página se reintenta de inmediato
        if (!this.consulta.signal.aborted) {
          this.conectado.set(false);
          await new Promise((ok) => setTimeout(ok, 1500));
        }
      }
      clearTimeout(limite);
    }
  }
  // Muestra el enlace y autoriza la red de este computador, que puede salir por IPv4 o IPv6
  private async buscarEnlace() {
    try {
      const { tunel, url, codigo } = await (await fetch('/api/enlace')).json();
      this.enlace.set({ tunel, url });
      if (!tunel) return;
      if (url) await fetch(`${url}/api/red?codigo=${codigo}`, { method: 'POST', mode: 'no-cors' });
    } catch {
      // El túnel todavía arranca
    }
    setTimeout(() => this.buscarEnlace(), this.enlace()?.url ? 60_000 : 2000);
  }
}
