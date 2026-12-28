import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Cores, Fontes } from '@/constants/theme';
import { useSafeAreaInsets } from '@/lib/area-segura';

// Barra de abas em pílula (novo visual): fica solta no rodapé, a aba ativa vira um botão verde.
export function BarraAbas({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const area = useSafeAreaInsets();
  const rotas = state.routes.filter((r) => descriptors[r.key] && !(descriptors[r.key].options as { hidden?: boolean }).hidden);
  const focada = state.routes[state.index]?.key;

  return (
    <View style={[estilos.area, { paddingBottom: Math.max(insets.bottom, area.bottom, 10) }]}>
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
  area: { backgroundColor: Cores.fundo, paddingHorizontal: 14, paddingTop: 4 },
  pilula: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Cores.barraAbas,
    borderRadius: 30,
    padding: 5,
    gap: 2,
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
