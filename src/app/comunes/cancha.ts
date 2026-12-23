import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

// Dibuja la cancha vista desde arriba. Cada marca es una letra con sus coordenadas:
// p y q participantes, l línea, m meta, a flecha, t texto, y el resto son objetos.
type Pieza = (x: number, y: number, a: number, b: number) => string;
const persona = (x: number, y: number, c: string) =>
  `<ellipse cx="${x}" cy="${y}" rx="9" ry="13" fill="${c}"/><circle cx="${x + 1}" cy="${y}" r="7" fill="#7a4a30"/><path d="M${x + 1} ${y - 7}a7 7 0 0 0 0 14z" fill="#36101a"/>`;
const PIEZA: Record<string, Pieza> = {
  p: (x, y) => persona(x, y, 'var(--equipo-a, #d92f23)'),
  q: (x, y) => persona(x, y, 'var(--equipo-b, #1f6fd6)'),
  n: (x, y) => persona(x, y, '#e0a100'),
  l: (x) =>
    `<path d="M${x} 10V122" stroke="currentColor" stroke-width="3" stroke-dasharray="7 6"/>`,
  m: (x) =>
    `<path d="M${x} 10V122" stroke="currentColor" stroke-width="7"/><path d="M${x} 10V122" stroke="#fff" stroke-width="7" stroke-dasharray="8 8"/>`,
  c: (x, y) =>
    `<path d="M${x - 11} ${y + 11}h22v-4h-3L${x + 2} ${y - 13}h-4L${x - 8} ${y + 7}h-3z" fill="#f2703d"/><path d="M${x - 5} ${y}h10l-2-5h-6z" fill="#fff"/>`,
  b: (x, y) =>
    `<path d="M${x - 13} ${y - 10}h26l-4 22h-18z" fill="#087680"/><ellipse cx="${x}" cy="${y - 10}" rx="13" ry="4.5" fill="#8fdcf0"/>`,
  f: (x, y) =>
    `<path d="M${x} ${y + 12}V${y - 34}" stroke="currentColor" stroke-width="3"/><path d="M${x} ${y - 34}l24 9-24 9z" fill="#e0608f"/>`,
  o: (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#36101a" stroke-width="2"/>`,
  g: (x, y) =>
    `<path d="M${x} ${y + 11}c-14-8-11-23 0-23s14 15 0 23l3 4h-6z" fill="#e0608f"/><path d="M${x - 5} ${y - 4}q1-4 4-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  v: (x, y) =>
    `<path d="M${x - 8} ${y - 10}h16l-3 21h-10z" fill="#e23b2e"/><path d="M${x - 9} ${y - 11}h18v4h-18z" fill="#fff"/>`,
  h: (x, y) => `<circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#e0608f" stroke-width="4"/>`,
  s: (x, y) =>
    `<path d="M${x - 11} ${y - 14}h22l3 28h-28z" fill="#c59457"/><path d="M${x - 11} ${y - 14}h22v5h-22z" fill="#8f6331"/>`,
  k: (x, y, w = 32, h = 24) =>
    `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="#fff" fill-opacity=".62" stroke="currentColor" stroke-width="2"/>`,
  r: (x, y, a, b) =>
    `<path d="M${x} ${y}L${a} ${b}" stroke="#a8713a" stroke-width="5" stroke-linecap="round"/>`,
  a: (x, y, a, b) => {
    const g = Math.atan2(b - y, a - x),
      f = (d: number) => `${a - 11 * Math.cos(g + d)} ${b - 11 * Math.sin(g + d)}`;
    return `<path d="M${x} ${y}L${a} ${b}M${f(0.55)}L${a} ${b}L${f(-0.55)}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
};

function dibujar(cancha: string): string {
  const marcas = cancha.split(';').map((m) => {
    const p = m.slice(1).split(',');
    if (m[0] === 't') return `<text x="${p[0]}" y="${p[1]}">${p.slice(2).join(',')}</text>`;
    const [x, y, a, b] = p.map(Number);
    return PIEZA[m[0]](x, y, a, b);
  });
  return `<svg viewBox="0 0 320 152" aria-hidden="true">${marcas.join('')}</svg>`;
}

@Component({
  selector: 'app-cancha',
  template: `<div class="cancha" [class]="lugar()" [innerHTML]="svg()"></div>`,
})
export class Cancha {
  readonly cancha = input.required<string>();
  readonly lugar = input('aire');
  private readonly limpio = inject(DomSanitizer);
  // Es seguro: el dibujo sale solo de compartido/yincana.json
  readonly svg = computed(() => this.limpio.bypassSecurityTrustHtml(dibujar(this.cancha())));
}
