import { Component, effect, inject } from '@angular/core';
import { fanfarria, pip } from '../comunes/sonido';
import { PartidaService } from '../partida.service';

// Estrella de cómic con puntas irregulares
function estallido(puntas: number, dentro: number, fuera: number): string {
  return Array.from({ length: puntas * 2 }, (_, i) => {
    const r = i % 2 ? dentro : fuera * (0.86 + 0.14 * Math.abs(Math.sin(i * 2.7)));
    const a = (i * Math.PI) / puntas;
    return `${(500 + r * Math.cos(a)).toFixed(0)},${(300 + r * 0.6 * Math.sin(a)).toFixed(0)}`;
  }).join(' ');
}

/** Presenta a los equipos y anuncia el comienzo. Al terminar abre el primer tutorial. */
@Component({
  selector: 'app-presentacion',
  template: `
    <section class="presentacion">
      @for (e of p.vista().equipos; track $index) {
        <div class="cortina" [style.background]="p.color($index)">
          @if (e.foto) {
            <img [src]="'/api/foto/' + e.foto" [alt]="'Foto de ' + e.nombre" />
          }
          <h1>{{ e.nombre }}</h1>
        </div>
      }
      <p class="versus" aria-hidden="true">VS</p>
      <div class="comic">
        <svg viewBox="0 0 1000 600" aria-hidden="true">
          <defs>
            <pattern id="trama" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="11" cy="11" r="5" fill="#ff9d1e" />
            </pattern>
          </defs>
          <polygon
            [attr.points]="grande"
            fill="#e1251b"
            stroke="#17070a"
            stroke-width="12"
            stroke-linejoin="round"
          />
          <polygon
            [attr.points]="chica"
            fill="#ffdf2b"
            stroke="#17070a"
            stroke-width="8"
            stroke-linejoin="round"
          />
          <polygon [attr.points]="chica" fill="url(#trama)" opacity=".55" />
        </svg>
        <h1>¡Comienzan<br />los juegos!</h1>
      </div>
      <button class="suave saltar" (click)="p.hacer('finIntro')">Saltar</button>
    </section>
  `,
})
export class Presentacion {
  readonly p = inject(PartidaService);
  readonly grande = estallido(17, 350, 495);
  readonly chica = estallido(17, 300, 425);
  private listo = false;

  constructor() {
    pip(330, 0.4);
    pip(440, 0.4, 0.2, 1.2);
    setTimeout(fanfarria, 4200);
    effect(() => {
      if (this.listo || this.p.ahora() < (this.p.vista().desde ?? Infinity)) return;
      this.listo = true;
      this.p.hacer('finIntro');
    });
  }
}
