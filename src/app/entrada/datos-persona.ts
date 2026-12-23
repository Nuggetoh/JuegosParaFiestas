import { Component, input, output, signal } from '@angular/core';
import { Sexo } from '../modelos';

let n = 0;

@Component({
  selector: 'app-datos-persona',
  template: `
    <form class="columna" (submit)="enviar($event, apodo.value)">
      <label [for]="id">Tu apodo para esta yincana</label>
      <input #apodo [id]="id" [value]="apodoInicial()" maxlength="16" autocomplete="off" required />
      <fieldset>
        <legend>Sexo</legend>
        <div class="opciones">
          @for (o of sexos; track o[0]) {
            <button
              type="button"
              [class.elegido]="(sexo() ?? sexoInicial()) === o[0]"
              [attr.aria-pressed]="(sexo() ?? sexoInicial()) === o[0]"
              (click)="sexo.set(o[0])"
            >
              {{ o[1] }}
            </button>
          }
        </div>
      </fieldset>
      <button class="grande" [disabled]="!(sexo() ?? sexoInicial())">{{ boton() }}</button>
    </form>
  `,
})
export class DatosPersona {
  readonly apodoInicial = input('');
  readonly sexoInicial = input<Sexo | null>(null);
  readonly boton = input('Entrar');
  readonly listo = output<{ apodo: string; sexo: Sexo }>();
  readonly sexo = signal<Sexo | null>(null);
  readonly id = 'apodo-' + n++;
  readonly sexos: [Sexo, string][] = [
    ['mujer', 'Mujer'],
    ['hombre', 'Hombre'],
    ['otro', 'Otro'],
  ];

  enviar(e: Event, apodo: string) {
    e.preventDefault();
    const sexo = this.sexo() ?? this.sexoInicial();
    if (sexo) this.listo.emit({ apodo, sexo });
  }
}
