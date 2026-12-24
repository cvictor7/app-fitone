import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/texto';
import { Cores, Espaco, Fontes, Raio } from '@/constants/theme';

// Aviso "Instale o app" na versão web, com o passo certo para cada navegador:
// - iPhone (Safari, Chrome, Edge...): Compartilhar → Adicionar à Tela de Início
// - Android (Chrome, Samsung Internet...): botão "Instalar" (evento beforeinstallprompt)
// Some quando o app já está instalado (abre em tela cheia) ou quando a pessoa fecha o aviso.

const CHAVE = 'fitone:instalar-fechado';

type Navegador = 'ios-safari' | 'ios-chrome' | 'ios-outro' | 'android' | 'computador';

function qualNavegador(): Navegador {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    if (/CriOS/.test(ua)) return 'ios-chrome';
    if (/FxiOS|EdgiOS|OPiOS/.test(ua)) return 'ios-outro';
    return 'ios-safari';
  }
  if (/Android/.test(ua)) return 'android';
  return 'computador';
}

function jaInstalado() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

const PASSOS: Record<Exclude<Navegador, 'android' | 'computador'>, string> = {
  'ios-safari': 'Toque em Compartilhar (quadrado com seta, embaixo) → "Adicionar à Tela de Início".',
  'ios-chrome': 'Toque em Compartilhar (quadrado com seta, ao lado do endereço) → "Adicionar à Tela de Início".',
  'ios-outro': 'Abra o menu de compartilhar do navegador → "Adicionar à Tela de Início".',
};

export function InstalarApp() {
  const [mostrar, setMostrar] = useState(false);
  const [nav, setNav] = useState<Navegador>('computador');
  const [pedido, setPedido] = useState<any>(null); // Android: evento para mostrar o "Instalar"

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (jaInstalado()) return;
    let fechado = false;
    try {
      fechado = localStorage.getItem(CHAVE) === '1';
    } catch {
      fechado = false;
    }
    if (fechado) return;
    const n = qualNavegador();
    setNav(n);
    if (n !== 'computador') setMostrar(true);
    const aoPedir = (e: Event) => {
      e.preventDefault();
      setPedido(e);
      setMostrar(true);
    };
    window.addEventListener('beforeinstallprompt', aoPedir);
    return () => window.removeEventListener('beforeinstallprompt', aoPedir);
  }, []);

  if (!mostrar) return null;

  const fechar = () => {
    try {
      localStorage.setItem(CHAVE, '1');
    } catch {
      // sem armazenamento: só esconde agora
    }
    setMostrar(false);
  };

  return (
    <View style={estilos.aviso} pointerEvents="box-none">
      <View style={estilos.caixa}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="corpo" style={{ fontFamily: Fontes.textoSemi }}>
            Instale o app da Fit One
          </Texto>
          <Texto variante="legenda">
            {nav === 'android'
              ? pedido
                ? 'Fica na tela inicial, abre em tela cheia e atualiza sozinho.'
                : 'No menu do navegador (⋮), toque em "Instalar app" ou "Adicionar à tela inicial".'
              : nav === 'computador'
                ? 'Instale pelo ícone na barra de endereço do navegador.'
                : PASSOS[nav]}
          </Texto>
        </View>
        {pedido ? (
          <Pressable
            onPress={async () => {
              pedido.prompt();
              await pedido.userChoice.catch(() => null);
              setPedido(null);
              setMostrar(false);
            }}
            style={estilos.botao}>
            <Texto variante="legenda" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
              Instalar
            </Texto>
          </Pressable>
        ) : null}
        <Pressable onPress={fechar} hitSlop={10} accessibilityLabel="Fechar aviso">
          <Texto variante="corpo" cor={Cores.textoSecundario}>
            ✕
          </Texto>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: Espaco.md, paddingBottom: Espaco.lg },
  caixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espaco.sm,
    backgroundColor: Cores.superficieAlta,
    borderRadius: Raio.lg,
    borderWidth: 1,
    borderColor: Cores.verde,
    padding: Espaco.md,
  },
  botao: { backgroundColor: Cores.verde, borderRadius: Raio.pilula, paddingHorizontal: 14, paddingVertical: 8 },
});
