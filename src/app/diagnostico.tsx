import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Texto } from '@/components/texto';
import { Cores, Espaco } from '@/constants/theme';
import { useSafeAreaInsets } from '@/lib/area-segura';

// Tela temporária para descobrir como o iPhone/Android mede a tela do app instalado.
// A faixa vermelha fica colada no fim da área que o app enxerga: se aparecer preto abaixo dela,
// o sistema está cortando a tela do app. Tirar quando o problema da barra de baixo estiver resolvido.

function lerMedidas() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return {};
  const d = document.createElement('div');
  d.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(d);
  const c = getComputedStyle(d);
  const envTop = c.paddingTop;
  const envBottom = c.paddingBottom;
  d.remove();
  const root = document.getElementById('root')?.getBoundingClientRect();
  return {
    versao: (window as { __VERSAO?: string }).__VERSAO ?? '?',
    janela: `${window.innerWidth} × ${window.innerHeight}`,
    tela: `${window.screen.width} × ${window.screen.height}`,
    visivel: `${Math.round(window.visualViewport?.height ?? 0)}`,
    html: `${document.documentElement.clientHeight}`,
    root: root ? `${Math.round(root.top)} até ${Math.round(root.bottom)}` : '?',
    env: `topo ${envTop} · baixo ${envBottom}`,
    falta: document.documentElement.style.getPropertyValue('--falta') || '0px',
    instalado: String(window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true),
    sistema: navigator.userAgent.replace(/^Mozilla\/5\.0 \(/, '').slice(0, 70),
  };
}

export default function Diagnostico() {
  const area = useSafeAreaInsets();
  const [m, setM] = useState<Record<string, string>>({});
  useEffect(() => {
    const ler = () => setM(lerMedidas() as Record<string, string>);
    ler();
    const id = setInterval(ler, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={estilos.tela}>
      <ScrollView contentContainerStyle={{ padding: Espaco.lg, paddingTop: area.top + Espaco.lg, gap: 6 }}>
        <Texto variante="titulo">DIAGNÓSTICO</Texto>
        <Texto variante="legenda">Tira um print desta tela e manda no chat.</Texto>
        {Object.entries(m).map(([k, v]) => (
          <Texto key={k} variante="corpo">
            <Texto variante="corpo" cor={Cores.verdeTexto}>
              {k}:{' '}
            </Texto>
            {v}
          </Texto>
        ))}
        <Texto variante="corpo">
          <Texto variante="corpo" cor={Cores.verdeTexto}>
            app usa:{' '}
          </Texto>
          topo {area.top} · baixo {area.bottom}
        </Texto>
        <Pressable onPress={() => router.back()} style={estilos.voltar}>
          <Texto variante="corpo" cor={Cores.preto}>
            Voltar
          </Texto>
        </Pressable>
      </ScrollView>
      {/* faixa colada no fim da área do app */}
      <View style={estilos.faixa}>
        <Texto variante="legenda" cor={Cores.branco}>
          fim da tela do app
        </Texto>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#123A7A' },
  voltar: { marginTop: Espaco.lg, alignSelf: 'flex-start', backgroundColor: Cores.verde, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24 },
  faixa: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 24, backgroundColor: '#E0002A', alignItems: 'center', justifyContent: 'center' },
});
