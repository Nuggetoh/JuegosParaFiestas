import { Component } from '@angular/core';

const PLIEGUES = 8;

/** Fondo del HOST: escenario con focos y cortinas a los lados. */
@Component({
  selector: 'app-telon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg class="focos" viewBox="0 0 1280 720" preserveAspectRatio="none">
      <path class="lejos" d="M640-60 120 720h1040z" />
      <path class="cerca" d="M640-60 330 720h620z" />
      <path class="piso" d="M0 610q640-70 1280 0v110H0z" />
    </svg>
    @for (lado of ['izquierda', 'derecha']; track lado) {
      <svg [class]="'tela ' + lado" viewBox="0 0 208 720" preserveAspectRatio="none">
        @for (d of pliegues; track $index) {
          <path [attr.d]="d" [attr.fill]="$index % 2 ? '#b3202f' : '#8f1525'" />
        }
      </svg>
    }
  `,
})
export class Telon {
  // Cada pliegue es más corto que el anterior, como una cortina recogida
  readonly pliegues = Array.from(
    { length: PLIEGUES },
    (_, i) => `M${i * 26} 0h26v${650 - i * 50}q-13 18-26 0z`,
  );
}
