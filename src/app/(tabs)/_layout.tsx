import { Tabs } from 'expo-router/tabs';

import { IconeComunidade, IconeEvolucao, IconeHoje, IconePerfil, IconeTreinar } from '@/components/icones';
import { BarraAbas } from '@/components/barra-abas';

export default function LayoutAbas() {
  return (
    <Tabs
      tabBar={(props) => <BarraAbas {...props} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Hoje', tabBarIcon: ({ color, size }) => <IconeHoje cor={String(color)} tamanho={size} /> }}
      />
      <Tabs.Screen
        name="treinar"
        options={{ title: 'Treinar', tabBarIcon: ({ color, size }) => <IconeTreinar cor={String(color)} tamanho={size} /> }}
      />
      <Tabs.Screen
        name="evolucao"
        options={{ title: 'Evolução', tabBarIcon: ({ color, size }) => <IconeEvolucao cor={String(color)} tamanho={size} /> }}
      />
      <Tabs.Screen
        name="comunidade"
        options={{ title: 'Social', tabBarIcon: ({ color, size }) => <IconeComunidade cor={String(color)} tamanho={size} /> }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: 'Perfil', tabBarIcon: ({ color, size }) => <IconePerfil cor={String(color)} tamanho={size} /> }}
      />
    </Tabs>
  );
}
