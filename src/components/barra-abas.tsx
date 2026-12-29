import type { BottomTabBarProps } from 'expo-router/tabs';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Cores, Fontes } from '@/constants/theme';
import { useSafeAreaInsets } from '@/lib/area-segura';

// Barra de abas em pílula (novo visual): flutua por cima da tela, perto da borda de baixo,
// e o conteúdo rola por trás dela até o fim da tela. A aba ativa vira um botão verde.

const ALTURA_PILULA = 58; // 48 do botão + 5 de borda em cima e embaixo

// distância da pílula até a borda de baixo: entra um pouco na área da barrinha do iPhone, como nos apps do sistema
const distanciaFundo = (inferior: number) => Math.max(inferior - 14, 10);

// quanto as telas com abas precisam deixar livre no fim da lista para nada ficar escondido atrás da pílula
export function useEspacoAbas() {
  const area = useSafeAreaInsets();
  return ALTURA_PILULA + distanciaFundo(area.bottom) + 16;
}

export function BarraAbas({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const area = useSafeAreaInsets();
  const inferior = Platform.OS === 'web' ? area.bottom : Math.max(insets.bottom, area.bottom);
  const rotas = state.routes.filter((r) => descriptors[r.key] && !(descriptors[r.key].options as { hidden?: boolean }).hidden);
  const focada = state.routes[state.index]?.key;

  return (
    <View pointerEvents="box-none" style={[estilos.area, { bottom: distanciaFundo(inferior) }]}>
      <View style={estilos.pilula} role="tablist">
        {rotas.map((rota) => {
          const { options } = descriptors[rota.key];
          const ativa = rota.key === focada;
          const titulo = typeof options.title === 'string' ? options.title : rota.name;
          const cor = ativa ? Cores.preto : '#8A8F8A';
          const aoTocar = () => {
            const ev = emitter.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });
            if (!ativa && !ev.defaultPrevented) navigateToTab(rota.key);
          };
          return (
            <Pressable
              key={rota.key}
              role="tab"
              aria-selected={ativa}
              accessibilityLabel={titulo}
              onPress={aoTocar}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: rota.key })}
              style={[estilos.item, ativa && estilos.itemAtivo]}>
              {options.tabBarIcon ? options.tabBarIcon({ focused: ativa, color: cor, size: 20 }) : null}
              <Text numberOfLines={1} style={[estilos.rotulo, { color: cor }]}>
                {titulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  area: { position: 'absolute', left: 14, right: 14 },
  pilula: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Cores.barraAbas,
    borderRadius: 30,
    padding: 5,
    gap: 2,
    // sombra para separar do conteúdo que passa por trás
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  item: {
    flex: 1,
    minWidth: 0,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemAtivo: { backgroundColor: Cores.verde },
  rotulo: { fontFamily: Fontes.textoSemi, fontSize: 10 },
});
