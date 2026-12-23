import { Component, inject } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

function saltarin(
  x: number,
  y: number,
  e: number,
  giro: number,
  polera: string,
  pelo: string[],
  piel: string,
) {
  return `<ellipse cx="${x}" cy="372" rx="${62 * e}" ry="9" fill="#17636a" opacity=".45"/><g transform="translate(${x} ${y}) rotate(${giro}) scale(${e})">
  <path d="M-42-92C-70-84-72-50-44-34M42-92C70-84 72-50 44-34" fill="none" stroke="${piel}" stroke-width="17" stroke-linecap="round"/>
  <path d="M-42-46v-44q0-24 26-24h32q26 0 26 24v44z" fill="${polera}"/><path d="M18-114h-2q26 0 26 24v44h-20z" fill="#000" opacity=".14"/>
  <path d="M-11-128h22v18q-11 9-22 0z" fill="${piel}"/><circle cy="-150" r="33" fill="${piel}"/>
  <path d="${pelo[1]}" fill="${pelo[0]}"/>
  <path d="M-15-150q4-6 8 0M9-150q4-6 8 0" fill="none" stroke="#36101a" stroke-width="3.5" stroke-linecap="round"/><path d="M-13-138q14 5 28 0-3 15-14 15t-14-15z" fill="#7d1626"/><path d="M-10-137q11 4 22 0l-2 5h-18z" fill="#fff"/>
  <path d="M-48-52q48 14 96 0l10 92q2 22-20 24-38 8-76 0-22-2-20-24z" fill="#d6a566"/><path d="M20-46q16-2 28-6l10 92q2 22-20 24l-18 3q14-50 0-113z" fill="#a8743b" opacity=".55"/>
  <path d="M-49-54q49 15 98 0l2 14q-51 15-102 0z" fill="#8f6331"/><path d="M-20 8q20 7 40 0M-24 30q24 8 46 1" stroke="#8f6331" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="-44" cy="-34" r="10" fill="${piel}"/><circle cx="44" cy="-34" r="10" fill="${piel}"/></g>`;
}
const AFICHE = (() => {
  const guirnalda = (x0: number, y0: number, x1: number, y1: number, c: number, n: number) => {
    let s = `<path d="M${x0} ${y0}Q${(x0 + x1) / 2} ${c} ${x1} ${y1}" fill="none" stroke="#36101a" stroke-width="3"/>`;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = (1 - t) ** 2 * x0 + (2 * t * (1 - t) * (x0 + x1)) / 2 + t * t * x1,
        y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * c + t * t * y1;
      s += `<path d="M${x - 17} ${y}h34l-17 38z" fill="${['#ffd257', '#fff', '#087680'][i % 3]}"/><path d="M${x} ${y}h17l-17 38z" fill="#36101a" opacity=".13"/>`;
    }
    return s;
  };
  return `<svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Tres amigos saltando en una carrera de sacos bajo guirnaldas">
  <defs><linearGradient id="pasto" x2="0" y2="1"><stop stop-color="#2fa79f"/><stop offset="1" stop-color="#0d7f86"/></linearGradient></defs>
  <circle cx="860" cy="215" r="135" fill="#ffd257"/><path d="M0 262q170-84 360-32t380-14 460 22v162H0z" fill="#d43f36"/><path d="M0 300q240-62 520-22t680-18v140H0z" fill="#a82a3a"/>
  <path d="M0 326q300-34 620-14t580-6v94H0z" fill="url(#pasto)"/><path d="M0 356q500-20 1200-8M0 388q500-14 1200-6" stroke="#fff" stroke-width="5" fill="none" opacity=".7"/>
  ${guirnalda(560, 20, 1230, 30, 120, 15)}
  <g id="amigos">${saltarin(400, 292, 1, -7, '#ffd257', ['#36101a', 'M-34-148q-4-40 34-38 40 0 33 38-10-16-24-18-20 10-43 18z'], '#c98a62')}
  ${saltarin(620, 268, 1.12, 5, '#fff', ['#8a3a1c', 'M-33-140q-12-48 32-48 48 0 36 50l8 34q-18-6-18-46-12-4-20-14-14 12-30 14 0 34-16 42z'], '#f0bd98')}
  ${saltarin(830, 296, 0.98, 9, '#087680', ['#1d0a10', 'M-35-146a14 14 0 0 1 5-24 16 16 0 0 1 22-14 17 17 0 0 1 28 4 15 15 0 0 1 14 34q-10-14-22-16-24 8-47 16z'], '#8a5638')}</g>
  </svg>`;
})();

@Component({ selector: 'app-afiche', template: `<div class="dibujo" [innerHTML]="svg"></div>` })
export class Afiche {
  readonly svg = inject(DomSanitizer).bypassSecurityTrustHtml(AFICHE);
}
