import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Cores, FundoModalidade, Fontes, Modalidades, Raio, ToqueMinimo } from '@/constants/theme';

// No tema claro as cores de modalidade ficam mais fortes (para texto). No fundo do botão usa a versão viva.
function corDeFundo(cor: string) {
  for (const [m, info] of Object.entries(Modalidades)) if (info.cor === cor) return FundoModalidade[m as keyof typeof FundoModalidade];
  return cor;
}

type Props = Omit<PressableProps, 'children'> & {
  titulo: string;
  tipo?: 'principal' | 'secundario';
  cor?: string; // cor da modalidade; padrão é o verde da marca
};

export function Botao({ titulo, tipo = 'principal', cor = Cores.verde, onPress, style, ...resto }: Props) {
  const principal = tipo === 'principal';
  // no secundário o texto e a borda usam a cor de leitura (no tema claro o verde fica mais escuro)
  const corLinha = cor === Cores.verde ? Cores.verdeTexto : cor;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={(e) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.(e);
      }}
      style={(estado) => [
        estilos.base,
        principal ? { backgroundColor: corDeFundo(cor) } : { borderColor: corLinha, borderWidth: 2 },
        estado.pressed && estilos.pressionado,
        typeof style === 'function' ? style(estado) : style,
      ]}
      {...resto}>
      {/* nunca quebra a palavra em duas linhas: se não couber, a letra diminui um pouco */}
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[estilos.texto, { color: principal ? Cores.preto : corLinha }]}>
        {titulo}
      </Text>
    </Pressable>
  );
}

type PropsSeta = Omit<PressableProps, 'children'> & {
  titulo: string;
  fundo?: string; // cor da barra (padrão: preto)
  destaque?: string; // cor do texto e da bolinha da seta (padrão: verde)
};

// Barra "Começar treino": pílula com o texto à esquerda e a bolinha com seta à direita.
export function BotaoSeta({ titulo, fundo = Cores.preto, destaque = Cores.verde, onPress, style, ...resto }: PropsSeta) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={(e) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.(e);
      }}
      style={(estado) => [
        estilos.seta,
        { backgroundColor: fundo },
        estado.pressed && estilos.pressionado,
        typeof style === 'function' ? style(estado) : style,
      ]}
      {...resto}>
      <Text numberOfLines={1} style={[estilos.setaTexto, { color: destaque }]}>
        {titulo}
      </Text>
      <View style={[estilos.bolinha, { backgroundColor: destaque }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          <Path d="M5 12h14M13 6l6 6-6 6" stroke={fundo} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: ToqueMinimo + 4,
    borderRadius: Raio.pilula,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  pressionado: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  texto: {
    fontFamily: Fontes.display,
    fontSize: 24,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  seta: {
    height: ToqueMinimo + 6,
    borderRadius: Raio.pilula,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 24,
    paddingRight: 7,
    gap: 12,
  },
  setaTexto: { flex: 1, fontFamily: Fontes.textoNegrito, fontSize: 18 },
  bolinha: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
