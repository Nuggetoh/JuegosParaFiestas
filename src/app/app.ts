import { Component, inject } from '@angular/core';
import { Entrada } from './entrada/entrada';
import { Host } from './host/host';
import { Movil } from './movil/movil';
import { PartidaService } from './partida.service';

@Component({
  selector: 'app-root',
  imports: [Entrada, Host, Movil],
  template: `
    @if (!p.conectado()) {
      <p class="franja" role="alert">
        {{
          p.sinWifi()
            ? 'Saliste del wifi de la casa. Vuelve a conectarte para seguir jugando.'
            : 'Sin conexión con la fiesta. Revisa el wifi, volveremos a intentarlo.'
        }}
      </p>
    }
    @if (p.cargando()) {
      <main class="centro"><h1>Entrando a la fiesta…</h1></main>
    } @else {
      @switch (p.vista().rol) {
        @case ('host') {
          <app-host />
        }
        @case ('persona') {
          <app-movil />
        }
        @default {
          <app-entrada />
        }
      }
    }
    <div class="aviso" role="status" [class.ver]="p.aviso()">{{ p.aviso() }}</div>
  `,
})
export class App {
  readonly p = inject(PartidaService);
}
