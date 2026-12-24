// Vibração na versão web (o app no navegador / instalado na tela de início).
// - Android: navigator.vibrate (padrão da web).
// - iPhone: o Safari não tem navigator.vibrate. O truque é um <input type="checkbox" switch>
//   escondido: quando ele é "clicado", o iPhone dá um toque do Taptic Engine (iOS 17.4+/18).
//   Só existe um tipo de toque, então leve e forte ficam iguais. Pode não vibrar quando não veio
//   de um toque na tela (ex.: contagem automática), porque o iOS limita isso.
// O metro.config.js troca o 'expo-haptics' por este arquivo só na web.

export enum NotificationFeedbackType {
  Success = 'success',
  Warning = 'warning',
  Error = 'error',
}
export enum ImpactFeedbackStyle {
  Light = 'light',
  Medium = 'medium',
  Heavy = 'heavy',
  Soft = 'soft',
  Rigid = 'rigid',
}
export enum AndroidHaptics {
  Confirm = 'confirm',
  Reject = 'reject',
}

let label: HTMLLabelElement | null = null;

function toqueIOS() {
  if (typeof document === 'undefined') return;
  if (!label) {
    label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
  }
  label.click();
}

function vibrar(padrao: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(padrao);
      return;
    }
    const vezes = Array.isArray(padrao) ? Math.ceil(padrao.length / 2) : 1;
    toqueIOS();
    for (let i = 1; i < vezes; i++) setTimeout(toqueIOS, i * 120);
  } catch {
    // sem vibração neste navegador
  }
}

export async function notificationAsync(tipo: NotificationFeedbackType = NotificationFeedbackType.Success) {
  vibrar(tipo === NotificationFeedbackType.Error ? [40, 60, 40, 60, 40] : [40, 80, 40]);
}

export async function impactAsync(estilo: ImpactFeedbackStyle = ImpactFeedbackStyle.Medium) {
  vibrar(estilo === ImpactFeedbackStyle.Heavy || estilo === ImpactFeedbackStyle.Rigid ? 50 : 25);
}

export async function selectionAsync() {
  vibrar(10);
}

export async function performAndroidHapticsAsync(_tipo: AndroidHaptics) {
  vibrar(20);
}
