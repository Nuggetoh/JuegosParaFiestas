import { Component, computed, inject, input } from '@angular/core';
import { MaterialLista } from '../modelos';
import { PartidaService } from '../partida.service';

/** Lista compartida: cada persona avisa qué busca y qué ya consiguió. */
@Component({
  selector: 'app-materiales',
  template: `
    <h2>
      {{ faltan() ? 'Faltan ' + faltan() + ' materiales' : 'Ya tienen todos los materiales' }}
    </h2>
    <div class="dos">
      @for (g of grupos(); track g.titulo) {
        @if (g.lista.length) {
          <section>
            <h2>{{ g.titulo }}</h2>
            <ul class="lista">
              @for (m of g.lista; track m.nombre) {
                <li [class.conseguido]="m.estado === 'listo'">
                  <span
                    ><b>{{ m.cantidad }}</b> {{ m.nombre }}
                    @if (m.quien) {
                      <small>{{
                        (m.estado === 'listo' ? 'Lo trajo ' : 'Lo busca ') + m.quien
                      }}</small>
                    }
                  </span>
                  @if (host() && m.estado !== 'listo') {
                    <button
                      class="suave"
                      [attr.aria-label]="'No hay ' + m.nombre + ', cambiar el juego'"
                      (click)="p.hacer('sinMaterial', { nombre: m.nombre })"
                    >
                      No hay
                    </button>
                  }
                  <button [class.suave]="m.estado === 'listo'" (click)="avanzar(m)">
                    {{ texto(m) }}
                  </button>
                </li>
              }
            </ul>
          </section>
        }
      }
    </div>
    @if (host()) {
      <p>"No hay" cambia los juegos que usan ese material por otros del sorteo.</p>
    }
  `,
})
export class Materiales {
  readonly host = input(false);
  readonly p = inject(PartidaService);
  readonly faltan = computed(
    () => this.p.vista().materiales.filter((m) => m.estado !== 'listo').length,
  );
  readonly grupos = computed(() => {
    const l = this.p.vista().materiales;
    return [
      { titulo: 'Buscar en casa', lista: l.filter((m) => m.donde === 'c') },
      { titulo: 'Comprar en el almacén', lista: l.filter((m) => m.donde === 'a') },
    ];
  });

  texto(m: MaterialLista) {
    if (m.estado === 'listo') return 'Deshacer';
    return m.estado === 'busca' || this.host() ? 'Ya está' : 'Yo lo busco';
  }
  avanzar(m: MaterialLista) {
    const estado =
      m.estado === 'listo' ? null : m.estado === 'busca' || this.host() ? 'listo' : 'busca';
    this.p.hacer('material', { nombre: m.nombre, estado });
  }
}
