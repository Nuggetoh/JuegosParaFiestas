import { Component, computed, inject, signal } from '@angular/core';
import { Afiche } from '../comunes/afiche';
import { Qr } from '../comunes/qr';
import { PartidaService } from '../partida.service';
import { DatosPersona } from './datos-persona';

@Component({
  selector: 'app-entrada',
  imports: [Afiche, DatosPersona, Qr],
  template: `
    <header class="afiche">
      <h1>Juegos para la fiesta</h1>
      <app-afiche />
    </header>
    <main class="angosto columna">
      @if (p.enlace(); as e) {
        @if (e.tunel) {
          <section class="panel columna">
            <h2>Abran este enlace en los demás aparatos</h2>
            @if (e.url) {
              <app-qr [texto]="e.url" />
              <p class="direccion">{{ e.url }}</p>
              <p>
                Solo funciona con el wifi de la casa. Ábranlo primero en el televisor o la tablet
                que será el HOST.
              </p>
            } @else {
              <p>Preparando el enlace. Puede tardar hasta un minuto.</p>
            }
          </section>
        }
      }
      @if (ausentes().length) {
        <section class="panel columna">
          <h2>¿Se te cortó la conexión?</h2>
          <p>Toca tu apodo para volver a tu lugar.</p>
          <div class="opciones">
            @for (x of ausentes(); track x.id) {
              <button (click)="p.hacer('volver', { id: x.id })">
                @if (x.equipo !== null) {
                  <i class="punto" [style.background]="p.color(x.equipo)"></i>
                }
                Volver como {{ x.apodo }}
              </button>
            }
          </div>
        </section>
      }
      <section class="columna">
        <h2>Entrar a jugar</h2>
        @if (p.vista().fase !== 'sala' && p.vista().fase !== 'modo') {
          <p>Hay una yincana en curso. Verás el marcador y podrás jugar en la siguiente.</p>
        }
        <app-datos-persona (listo)="p.hacer('entrar', $event)" />
      </section>
      @if (!p.vista().hostConectado) {
        <section class="panel columna">
          <h2>¿Esta es la pantalla principal?</h2>
          <p>
            El HOST muestra los tutoriales y el marcador a todo el grupo. Usa un televisor o una
            tablet para que se vean bien.
          </p>
          @if (chica()) {
            <p><b>Esta pantalla es pequeña.</b> Los tutoriales se verán mejor en una más grande.</p>
          }
          <button class="suave" (click)="p.hacer('serHost')">
            {{ chica() ? 'Usarla igual como HOST' : 'Usar esta pantalla como HOST' }}
          </button>
        </section>
      }
    </main>
  `,
})
export class Entrada {
  readonly p = inject(PartidaService);
  readonly ausentes = computed(() => this.p.vista().personas.filter((x) => !x.conectado));
  readonly chica = signal(Math.min(innerWidth, innerHeight) < 600);
}
