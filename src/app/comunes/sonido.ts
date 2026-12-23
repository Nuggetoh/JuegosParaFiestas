// Los navegadores solo permiten sonido después de que la persona toca la pantalla
let audio: AudioContext | undefined;
addEventListener(
  'pointerdown',
  () => {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  },
  true,
);

export function pip(frecuencia = 880, dura = 0.12, volumen = 0.2, espera = 0) {
  if (audio?.state !== 'running') return;
  const t = audio.currentTime + espera;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.frequency.value = frecuencia;
  g.gain.setValueAtTime(volumen, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dura);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + dura);
}
export const fanfarria = () =>
  [523, 659, 784, 1047].forEach((f, i) => pip(f, i === 3 ? 0.6 : 0.16, 0.25, i * 0.13));
