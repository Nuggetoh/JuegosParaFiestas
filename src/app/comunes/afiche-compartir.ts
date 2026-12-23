/** Lo que aparece en la imagen para compartir. No incluye apodos. */
export interface DatosAfiche {
  final: boolean;
  equipos: { nombre: string; color: string; foto: string | null; puntos: number }[];
}

const ANCHO = 1080;
const ALTO = 1920; // formato vertical de las historias
const TINTA = '#17070a';

async function cargar(foto: string | null): Promise<HTMLImageElement | null> {
  if (!foto) return null;
  const img = new Image();
  img.src = '/api/foto/' + foto;
  try {
    await img.decode();
    return img;
  } catch {
    return null; // la imagen se crea igual, sin foto
  }
}

/** Dibuja la foto completando el recuadro, sin deformarla. */
function cubrir(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const escala = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const aw = w / escala;
  const ah = h / escala;
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, 36);
  c.clip();
  c.drawImage(img, (img.naturalWidth - aw) / 2, (img.naturalHeight - ah) / 2, aw, ah, x, y, w, h);
  c.restore();
  c.lineWidth = 12;
  c.strokeStyle = '#fff';
  c.beginPath();
  c.roundRect(x, y, w, h, 36);
  c.stroke();
}

/** Texto centrado en una línea, que se achica hasta caber. */
function texto(
  c: CanvasRenderingContext2D,
  t: string,
  y: number,
  tamano: number,
  { fuente = 'Lilita', color = '#fff', borde = 0, x = ANCHO / 2, ancho = ANCHO - 140 } = {},
) {
  const poner = (n: number) => (c.font = `${n}px ${fuente}, sans-serif`);
  poner(tamano);
  poner(Math.min(tamano, (tamano * ancho) / c.measureText(t).width));
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (borde) {
    c.lineWidth = borde;
    c.lineJoin = 'round';
    c.strokeStyle = TINTA;
    c.strokeText(t, x, y);
  }
  c.fillStyle = color;
  c.fillText(t, x, y);
}

function estallido(c: CanvasRenderingContext2D, y: number, rx: number, ry: number, color: string) {
  c.beginPath();
  for (let i = 0; i < 34; i++) {
    const r = i % 2 ? 0.74 : 0.88 + 0.12 * Math.abs(Math.sin(i * 2.7));
    const a = (i * Math.PI) / 17;
    c.lineTo(ANCHO / 2 + rx * r * Math.cos(a), y + ry * r * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
  c.lineWidth = 12;
  c.lineJoin = 'round';
  c.strokeStyle = TINTA;
  c.stroke();
}

export async function crearAfiche({ final, equipos }: DatosAfiche): Promise<Blob> {
  const [fotos] = await Promise.all([
    Promise.all(equipos.map((e) => cargar(e.foto))),
    document.fonts.load('80px Lilita'),
    document.fonts.load('80px Bangers'),
  ]);
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO;
  lienzo.height = ALTO;
  const c = lienzo.getContext('2d')!;

  if (final) {
    const g = equipos[0].puntos > equipos[1].puntos ? 0 : 1;
    const foto = fotos[g];
    c.fillStyle = equipos[g].color;
    c.fillRect(0, 0, ANCHO, ALTO);
    texto(c, 'Juegos para la fiesta', 240, 64);
    if (foto) cubrir(c, foto, 90, 330, 900, 760);
    const y = foto ? 1240 : 800;
    texto(c, equipos[g].nombre, y, foto ? 150 : 200, { color: '#ffdf2b', borde: 22 });
    texto(c, '¡gana la yincana!', y + 145, 100, { borde: 16 });
    equipos.forEach((e, i) => {
      const x = 90 + i * 460;
      c.fillStyle = e.color;
      c.strokeStyle = '#fff';
      c.lineWidth = 8;
      c.beginPath();
      c.roundRect(x, 1480, 440, 230, 28);
      c.fill();
      c.stroke();
      texto(c, e.nombre, 1535, 48, { x: x + 220, ancho: 390 });
      texto(c, String(e.puntos), 1632, 120, { x: x + 220 });
    });
  } else {
    equipos.forEach((e, i) => {
      c.fillStyle = e.color;
      c.fillRect(0, (i * ALTO) / 2, ANCHO, ALTO / 2);
      const foto = fotos[i];
      // El centro queda libre para el globo, y los bordes para los botones de Instagram
      if (foto) cubrir(c, foto, 240, i ? 1330 : 210, 600, 370);
      const y = foto ? (i ? 1250 : 650) : i ? 1430 : 440;
      texto(c, e.nombre, y, foto ? 110 : 160, { borde: 18 });
    });
    estallido(c, ALTO / 2, 530, 280, '#e1251b');
    estallido(c, ALTO / 2, 465, 232, '#ffdf2b');
    texto(c, '¡Comienzan', ALTO / 2 - 58, 125, { fuente: 'Bangers', color: '#e1251b', borde: 14 });
    texto(c, 'los juegos!', ALTO / 2 + 62, 125, { fuente: 'Bangers', color: '#e1251b', borde: 14 });
  }
  return new Promise((ok, mal) =>
    lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('Sin imagen'))), 'image/jpeg', 0.9),
  );
}
