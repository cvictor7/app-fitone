import { useEffect, useState } from 'react';
import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';

// Área segura no app web (instalado na tela inicial do iPhone).
// O app desenha por trás da barra do relógio; aqui medimos o tamanho dessa barra
// (env(safe-area-inset-*) do navegador) e empurramos o conteúdo para baixo dela.

type Lado = 'top' | 'bottom' | 'left' | 'right';
type Medidas = Record<Lado, number>;

let atual: Medidas = { top: 0, bottom: 0, left: 0, right: 0 };
const ouvintes = new Set<() => void>();
let iniciado = false;

function medir(): Medidas {
  if (typeof document === 'undefined' || !document.body) return atual;
  const d = document.createElement('div');
  d.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);' +
    'padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
  document.body.appendChild(d);
  const c = window.getComputedStyle(d);
  const m = {
    top: parseFloat(c.paddingTop) || 0,
    bottom: parseFloat(c.paddingBottom) || 0,
    left: parseFloat(c.paddingLeft) || 0,
    right: parseFloat(c.paddingRight) || 0,
  };
  d.remove();
  // Se o app não chega até o fim da tela (iPhone instalado, ver pos-build-web.mjs), a barrinha
  // de baixo já fica fora dele: desconta o que falta entre o fim do app e o fim da tela.
  try {
    const instalado = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const raiz = document.getElementById('root')?.getBoundingClientRect();
    if (instalado && raiz && window.innerHeight > window.innerWidth) {
      const falta = Math.max(0, window.screen.height - raiz.bottom);
      m.bottom = Math.max(0, m.bottom - falta);
    }
  } catch {
    // sem essas informações: usa a medida do navegador
  }
  return m;
}

function atualizar() {
  const m = medir();
  if (m.top !== atual.top || m.bottom !== atual.bottom || m.left !== atual.left || m.right !== atual.right) {
    atual = m;
    ouvintes.forEach((f) => f());
  }
}

function iniciar() {
  if (iniciado || typeof window === 'undefined') return;
  iniciado = true;
  atualizar();
  window.addEventListener('resize', atualizar);
  window.addEventListener('orientationchange', atualizar);
  window.visualViewport?.addEventListener('resize', atualizar);
  document.addEventListener('visibilitychange', atualizar);
  // o iPhone às vezes só informa a medida certa depois que a tela termina de abrir
  setTimeout(atualizar, 300);
  setTimeout(atualizar, 1500);
}

export function useSafeAreaInsets(): Medidas {
  iniciar();
  const [, forcar] = useState(0);
  useEffect(() => {
    const f = () => forcar((x) => x + 1);
    ouvintes.add(f);
    atualizar();
    return () => {
      ouvintes.delete(f);
    };
  }, []);
  return atual;
}

const TODOS: Lado[] = ['top', 'right', 'bottom', 'left'];

export function SafeAreaView({ edges = TODOS, style, ...resto }: ViewProps & { edges?: readonly Lado[] }) {
  const a = useSafeAreaInsets();
  const s = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
  const base = (lado: Lado) => {
    const v =
      lado === 'top'
        ? s.paddingTop ?? s.paddingVertical ?? s.padding
        : lado === 'bottom'
          ? s.paddingBottom ?? s.paddingVertical ?? s.padding
          : lado === 'left'
            ? s.paddingLeft ?? s.paddingHorizontal ?? s.padding
            : s.paddingRight ?? s.paddingHorizontal ?? s.padding;
    return typeof v === 'number' ? v : 0;
  };
  const extra: { paddingTop?: number; paddingBottom?: number; paddingLeft?: number; paddingRight?: number } = {};
  if (edges.includes('top')) extra.paddingTop = base('top') + a.top;
  if (edges.includes('bottom')) extra.paddingBottom = base('bottom') + a.bottom;
  if (edges.includes('left')) extra.paddingLeft = base('left') + a.left;
  if (edges.includes('right')) extra.paddingRight = base('right') + a.right;
  return <View style={[style, extra]} {...resto} />;
}
