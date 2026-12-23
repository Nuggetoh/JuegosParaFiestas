import { Component } from '@angular/core';

const COLORES = ['#ffd257', '#ffffff', '#f2553d', '#4cc9cf', '#e0608f', '#8fd14f'];

@Component({
  selector: 'app-confeti',
  template: `<div class="confeti" aria-hidden="true">
    @for (x of papeles; track $index) {
      <i
        [style.left.%]="x.x"
        [style.background]="x.color"
        [style.animation-duration.s]="x.dura"
        [style.animation-delay.s]="x.espera"
        [style.--giro]="x.giro + 'deg'"
        [style.--viento]="x.viento + 'vw'"
      ></i>
    }
  </div>`,
})
export class Confeti {
  readonly papeles = Array.from({ length: 70 }, (_, i) => ({
    x: Math.random() * 100,
    color: COLORES[i % COLORES.length],
    dura: 2.4 + Math.random() * 2.2,
    espera: Math.random() * 2.5,
    giro: 360 + Math.random() * 900,
    viento: Math.random() * 16 - 8,
  }));
}
