import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import qrcode from 'qrcode-generator';

@Component({
  selector: 'app-qr',
  template: `<div class="qr" role="img" aria-label="Código QR" [innerHTML]="svg()"></div>`,
})
export class Qr {
  readonly texto = input.required<string>();
  private readonly limpio = inject(DomSanitizer);
  readonly svg = computed(() => {
    const q = qrcode(0, 'M');
    // La biblioteca escribe bytes, así que el texto va en UTF-8
    q.addData(String.fromCharCode(...new TextEncoder().encode(this.texto())), 'Byte');
    q.make();
    return this.limpio.bypassSecurityTrustHtml(
      q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }),
    );
  });
}
