// Evita que se apague la pantalla. Los navegadores solo lo permiten con https, es decir, al
// entrar por el enlace de Cloudflare.
let activo = false;
let candado: WakeLockSentinel | undefined;

async function pedir() {
  if (!activo || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
  if (candado && !candado.released) return;
  candado = await navigator.wakeLock.request('screen').catch(() => undefined);
}
document.addEventListener('visibilitychange', pedir);
addEventListener('pointerdown', pedir);

export function mantenerDespierto(si: boolean) {
  activo = si;
  if (si) pedir();
  else candado?.release().catch(() => {});
}
