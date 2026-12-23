import { Component, inject } from '@angular/core';
import { COLORES } from '../modelos';
import { PartidaService } from '../partida.service';

@Component({
  selector: 'app-marcador',
  template: `<div class="marcador" aria-label="Marcador">
    @for (e of p.vista().equipos; track $index) {
      <div [style.background]="colores[$index]">
        <span>{{ p.nombreEquipo($index) }}</span><b>{{ e.puntos }}</b>
      </div>
    }
  </div>`,
})
export class Marcador {
  readonly p = inject(PartidaService);
  readonly colores = COLORES;
}
