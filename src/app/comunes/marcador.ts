import { Component, inject } from '@angular/core';
import { PartidaService } from '../partida.service';

@Component({
  selector: 'app-marcador',
  template: `<div class="marcador" aria-label="Marcador">
    @for (e of p.vista().equipos; track $index) {
      <div
        [style.background]="p.color($index)"
        [class.brilla]="aPunto($index)"
        [class.lidera]="e.puntos > rival($index)"
      >
        <span
          >{{ p.nombreEquipo($index) }}
          @if (aPunto($index)) {
            <small>¡Le falta uno!</small>
          }</span
        ><b>{{ e.puntos }}</b>
      </div>
    }
  </div>`,
})
export class Marcador {
  readonly p = inject(PartidaService);
  /** Al equipo solo le falta la última pulsación para ganar este juego. */
  aPunto(i: number) {
    const v = this.p.vista();
    return v.fase === 'juego' && this.p.paso() === 'activo' && v.equipos[i].pulsos === v.meta - 1;
  }
  rival(i: number) {
    return this.p.vista().equipos[1 - i].puntos;
  }
}
