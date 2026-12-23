import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Marcador } from '../comunes/marcador';
import { fanfarria, pip } from '../comunes/sonido';
import { DatosPersona } from '../entrada/datos-persona';
import { COLORES } from '../modelos';
import { PartidaService } from '../partida.service';

@Component({
  selector: 'app-movil',
  imports: [DatosPersona, Marcador, NgTemplateOutlet],
  templateUrl: './movil.html',
})
export class Movil {
  readonly p = inject(PartidaService);
  readonly colores = COLORES;
  readonly cambiando = signal(false);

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
    return v.ganadores[v.ronda] === this.p.yo()?.equipo;
  });

  constructor() {
    effect(() => {
      if (!this.soyBoton()) return;
      const paso = this.p.paso();
      if (paso === 'activo') pip(1200, 0.3);
      if (paso === 'ganado' && this.gane()) fanfarria();
    });
  }

  async cambiar(datos: object) {
    if (await this.p.hacer('cambiar', datos)) this.cambiando.set(false);
  }
  nombrar(e: Event, nombre: string) {
    e.preventDefault();
    this.p.hacer('nombreEquipo', { nombre });
  }
  presionar() {
    if (this.p.paso() === 'activo') this.p.hacer('presionar', { ronda: this.p.vista().ronda });
  }
}
