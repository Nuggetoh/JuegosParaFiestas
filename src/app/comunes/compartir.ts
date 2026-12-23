import { Component, computed, effect, inject, signal } from '@angular/core';
import { PartidaService } from '../partida.service';
import { DatosAfiche, crearAfiche } from './afiche-compartir';

/** Abre el menú de compartir del celular con una imagen de la yincana. */
@Component({
  selector: 'app-compartir',
  template: `
    <button class="suave" [disabled]="!archivo()" (click)="compartir()">
      {{ archivo() ? 'Compartir en Instagram' : 'Preparando la imagen…' }}
    </button>
  `,
})
export class Compartir {
  readonly p = inject(PartidaService);
  readonly archivo = signal<File | null>(null);
  // Como texto, para crear la imagen otra vez solo si cambió algo de lo que muestra
  private readonly datos = computed(() => {
    const v = this.p.vista();
    const final = v.fase === 'final';
    return JSON.stringify({
      final,
      equipos: v.equipos.map((e, i) => ({
        nombre: this.p.nombreEquipo(i),
        color: this.p.color(i),
        foto: e.foto,
        puntos: final ? e.puntos : 0,
      })),
    } satisfies DatosAfiche);
  });

  constructor() {
    // La imagen se prepara antes del toque: el menú solo se abre justo después de tocar
    effect((alCambiar) => {
      const datos: DatosAfiche = JSON.parse(this.datos());
      let vigente = true;
      alCambiar(() => (vigente = false));
      this.archivo.set(null);
      crearAfiche(datos).then(
        (b) => vigente && this.archivo.set(new File([b], 'yincana.jpg', { type: 'image/jpeg' })),
        () => vigente && this.p.avisar('No se pudo crear la imagen para compartir.'),
      );
    });
  }

  async compartir() {
    const files = [this.archivo()!];
    if (!navigator.canShare?.({ files })) return this.descargar(files[0]);
    try {
      await navigator.share({ files });
    } catch (e) {
      // AbortError: la persona cerró el menú
      if ((e as Error).name !== 'AbortError') this.descargar(files[0]);
    }
  }
  // Sin https o en navegadores sin menú de compartir
  private descargar(archivo: File) {
    const url = URL.createObjectURL(archivo);
    const a = document.createElement('a');
    a.href = url;
    a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    this.p.avisar('Imagen descargada. Súbela desde Instagram.');
  }
}
