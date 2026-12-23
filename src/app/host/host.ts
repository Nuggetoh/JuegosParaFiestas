import { Component, computed, effect, inject, signal } from '@angular/core';
import { Beber } from '../beber/beber';
import { Cancha } from '../comunes/cancha';
import { Marcador } from '../comunes/marcador';
import { Qr } from '../comunes/qr';
import { fanfarria, pip } from '../comunes/sonido';
import { COLORES, JUEGOS, LUGARES, Material, Modo } from '../modelos';
import { PartidaService } from '../partida.service';

// Lo que se gasta se suma entre juegos; lo demás se reutiliza
const SE_GASTA = /globo|galleta|servilleta|pan chico|papel|hoja|poroto|hilo/i;

@Component({
  selector: 'app-host',
  imports: [Beber, Cancha, Marcador, Qr],
  templateUrl: './host.html',
})
export class Host {
  readonly p = inject(PartidaService);
  readonly colores = COLORES;
  readonly lugares = LUGARES;
  readonly beber = signal(false);
  readonly terminar = signal(false);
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
  readonly elegidos = computed(() => this.p.vista().juegos.map((id) => JUEGOS.get(id)!));
  readonly minutos = computed(() => this.elegidos().reduce((a, j) => a + j.minutos, 0));
  readonly materiales = computed(() => {
    const gente = this.p.vista().personas.filter((x) => x.equipo !== null).length;
    const suma = new Map<string, Material>();
    for (const j of this.elegidos())
      for (const m of j.materiales) {
        const cantidad = m.cantidad * (m.para === 'e' ? 2 : m.para === 'j' ? gente : 1);
        const antes = suma.get(m.nombre)?.cantidad ?? 0;
        suma.set(m.nombre, {
          ...m,
          cantidad: SE_GASTA.test(m.nombre) ? antes + cantidad : Math.max(antes, cantidad),
        });
      }
    const lista = [...suma.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return [
      { titulo: 'En casa', lista: lista.filter((m) => m.donde === 'c') },
      { titulo: 'En el almacén', lista: lista.filter((m) => m.donde === 'a') },
    ];
  });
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

  constructor() {
    effect(() => {
      const paso = this.p.paso();
      if (this.p.vista().fase !== 'juego') return;
      if (paso === 'cuenta') pip(this.cuenta() > 0 ? 660 : 880);
      if (paso === 'activo') pip(1200, 0.5, 0.3);
      if (paso === 'ganado') fanfarria();
    });
  }

  para(m: Material) {
    return { e: 'por equipo', j: 'por persona', g: 'en total' }[m.para];
  }
  pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  cancelar() {
    this.terminar.set(false);
    this.p.hacer('cancelar');
  }
}
