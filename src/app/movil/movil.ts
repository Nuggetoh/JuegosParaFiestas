import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Compartir } from '../comunes/compartir';
import { Confeti } from '../comunes/confeti';
import { mantenerDespierto } from '../comunes/despierto';
import { Marcador } from '../comunes/marcador';
import { Materiales } from '../comunes/materiales';
import { reducir } from '../comunes/foto';
import { fanfarria, pip } from '../comunes/sonido';
import { DatosPersona } from '../entrada/datos-persona';
import { COLORES } from '../modelos';
import { PartidaService } from '../partida.service';

@Component({
  selector: 'app-movil',
  imports: [Compartir, Confeti, DatosPersona, Marcador, Materiales, NgTemplateOutlet],
  templateUrl: './movil.html',
})
export class Movil {
  readonly p = inject(PartidaService);
  readonly colores = COLORES;
  readonly cambiando = signal(false);
  readonly subiendo = signal(false);

  /** Número que muestra el botón: el participante que debe presionar ahora. */
  readonly turno = computed(() => (this.p.miEquipo()?.pulsos ?? 0) + 1);
  readonly esUltimo = computed(() => this.turno() >= this.p.vista().meta);
  readonly rival = computed(() => this.p.vista().equipos[1 - (this.p.yo()?.equipo ?? 0)]);

  readonly soyLider = computed(() => !!this.p.yo() && this.p.miEquipo()?.lider === this.p.yo()?.id);
  readonly soyBoton = computed(() => !!this.p.yo() && this.p.miEquipo()?.boton === this.p.yo()?.id);
  readonly botonPerdido = computed(() => {
    const b = this.p.miEquipo()?.boton;
    return !!b && !this.p.persona(b)?.conectado;
  });
  readonly cuenta = computed(() =>
    Math.max(1, Math.ceil(((this.p.vista().desde ?? 0) - this.p.ahora()) / 1000)),
  );
  readonly gane = computed(() => {
    const v = this.p.vista();
    const [a, b] = v.equipos;
    const gana = v.fase === 'final' ? (a.puntos > b.puntos ? 0 : 1) : v.ganadores[v.ronda];
    return gana === this.p.yo()?.equipo;
  });
  /** Pantalla de ganaste o perdiste, solo para quienes juegan. */
  readonly resultado = computed(() => {
    const v = this.p.vista();
    if (this.p.yo()?.equipo == null) return false;
    return v.fase === 'final' || (v.fase === 'juego' && v.paso === 'ganado');
  });

  constructor() {
    effect(() => mantenerDespierto(this.soyBoton()));
    effect(() => {
      const paso = this.p.paso();
      if (this.soyBoton() && paso === 'activo') pip(1200, 0.3);
      if (this.resultado() && this.gane()) fanfarria();
    });
  }

  async cambiar(datos: object) {
    if (await this.p.hacer('cambiar', datos)) this.cambiando.set(false);
  }
  nombrar(e: Event, nombre: string) {
    e.preventDefault();
    this.p.hacer('nombreEquipo', { nombre });
  }
  async foto(e: Event) {
    const campo = e.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    campo.value = '';
    if (!archivo) return;
    this.subiendo.set(true);
    try {
      await this.p.subirFoto(await reducir(archivo));
    } catch {
      this.p.avisar('No se pudo leer esa foto. Prueba con otra.');
    }
    this.subiendo.set(false);
  }
  // Cuenta al apoyar el dedo, así sirve también un manotazo que resbala o usa varios dedos
  tocar(e: PointerEvent) {
    if (e.isPrimary) this.presionar();
  }
  /** Con teclado no hay puntero. El clic que sigue a un toque se ignora: ya se contó. */
  teclado(e: MouseEvent) {
    if (e.detail === 0) this.presionar();
  }
  private presionar() {
    if (this.p.paso() !== 'activo') return;
    pip(this.esUltimo() ? 1400 : 700, 0.12);
    this.p.hacer('presionar', { ronda: this.p.vista().ronda, n: this.turno() });
  }
}
