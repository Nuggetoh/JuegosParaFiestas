import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Beber } from '../beber/beber';
import { Cancha } from '../comunes/cancha';
import { Confeti } from '../comunes/confeti';
import { mantenerDespierto } from '../comunes/despierto';
import { Marcador } from '../comunes/marcador';
import { Materiales } from '../comunes/materiales';
import { Presentacion } from './presentacion';
import { Qr } from '../comunes/qr';
import { fanfarria, pip } from '../comunes/sonido';
import { Equipo, Juego, JUEGOS, LUGARES, Material, Modo } from '../modelos';
import { PartidaService } from '../partida.service';

@Component({
  selector: 'app-host',
  imports: [Beber, Cancha, Confeti, Marcador, Materiales, NgTemplateOutlet, Presentacion, Qr],
  templateUrl: './host.html',
})
export class Host {
  readonly p = inject(PartidaService);
  readonly lugares = LUGARES;
  readonly beber = signal(false);
  readonly terminar = signal<'cancelar' | 'terminarSesion' | null>(null);
  readonly direccion = signal(0);
  readonly modos: [Modo, string, string][] = [
    ['azar', 'Al azar', 'La página reparte a la gente de la sala.'],
    ['elegir', 'Cada quien elige', 'Las personas escogen equipo en su celular.'],
    [
      'mixto',
      'Hombres contra mujeres',
      'Quienes marcaron otro completan el equipo con menos gente.',
    ],
  ];

  readonly url = computed(
    () => (this.p.vista().urls[this.direccion()] ?? this.p.vista().urls[0])?.url,
  );
  readonly grupos = computed(() =>
    Object.entries(LUGARES).map(([lugar, titulo]) => {
      const lista = [...JUEGOS.values()].filter(
        (j) => j.lugar === lugar && j.jugadores[0] <= this.p.vista().menor,
      );
      return { titulo, lista, todos: lista.some((j) => !this.fuera(j)) };
    }),
  );
  readonly enSorteo = computed(() =>
    this.grupos().reduce((a, g) => a + g.lista.filter((j) => !this.fuera(j)).length, 0),
  );
  readonly cuenta = computed(() =>
    Math.max(1, Math.ceil(((this.p.vista().desde ?? 0) - this.p.ahora()) / 1000)),
  );
  readonly transcurrido = computed(() => {
    const s = Math.max(0, Math.floor((this.p.ahora() - (this.p.vista().desde ?? 0)) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  readonly campeon = computed(() => {
    const [a, b] = this.p.vista().equipos;
    return a?.puntos > b?.puntos ? 0 : 1;
  });

  readonly ganador = computed(() => {
    const v = this.p.vista();
    return v.fase === 'final' ? this.campeon() : v.ganadores[v.ronda];
  });

  constructor() {
    mantenerDespierto(true);
    effect(() => {
      const paso = this.p.paso();
      if (this.p.vista().fase !== 'juego') return;
      if (paso === 'cuenta') pip(this.cuenta() > 0 ? 660 : 880);
      if (paso === 'activo') pip(1200, 0.5, 0.3);
      if (paso === 'ganado') fanfarria();
    });
  }

  fuera(j: Juego) {
    return this.p.vista().excluidos.includes(j.id);
  }
  excluir(lista: Juego[], sacar: boolean) {
    this.p.hacer('excluir', { ids: lista.map((j) => j.id), sacar });
  }
  faltan(e: Equipo) {
    return [
      !e.nombre && 'nombre',
      !e.color && 'color',
      !e.boton && 'botón',
      !e.foto && 'foto (opcional)',
    ]
      .filter(Boolean)
      .join(', ');
  }
  instruccion(j: Juego) {
    return j.relevo
      ? `Cada participante presiona el botón al terminar su parte. Ganan cuando ${j.boton}.`
      : `Cuando ${j.boton}, corran al botón y presionen uno por uno.`;
  }
  para(m: Material) {
    return { e: 'por equipo', j: 'por persona', g: 'en total' }[m.para];
  }
  pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  confirmarTermino() {
    this.p.hacer(this.terminar()!);
    this.terminar.set(null);
  }
}
