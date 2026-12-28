import { useState } from 'react';
import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Cores, Fontes } from '@/constants/theme';

type Variante = 'display' | 'titulo' | 'subtitulo' | 'numero' | 'corpo' | 'legenda' | 'rotulo';

type Props = TextProps & {
  variante?: Variante;
  cor?: string;
};

export function Texto({ variante = 'corpo', cor, style, ...resto }: Props) {
  if (Platform.OS === 'web' && resto.adjustsFontSizeToFit && resto.numberOfLines === 1) {
    return <TextoQueCabe variante={variante} cor={cor} style={style} {...resto} />;
  }
  return <Text style={[estilos[variante], cor ? { color: cor } : null, style]} {...resto} />;
}

// No navegador o "adjustsFontSizeToFit" não existe: a palavra grande era cortada (ex.: DIA DE DESCANSO).
// Aqui mede a largura disponível e diminui a letra para caber numa linha.
function TextoQueCabe({ variante = 'corpo', cor, style, children, ...resto }: Props) {
  const [largura, setLargura] = useState(0);
  const base = StyleSheet.flatten([estilos[variante], style]) ?? {};
  const tamanho = Number(base.fontSize ?? 16);
  const texto = typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : String(children ?? '');
  // largura média de uma letra condensada em caixa alta (~0,5 do tamanho)
  const cabe = largura > 0 ? Math.min(tamanho, largura / Math.max(1, texto.length * 0.52)) : tamanho;
  const escala = cabe / tamanho;
  const altura = base.lineHeight ? Number(base.lineHeight) * escala : undefined;
  return (
    <Text
      {...resto}
      onLayout={(e) => {
        resto.onLayout?.(e);
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - largura) > 2) setLargura(w);
      }}
      style={[estilos[variante], cor ? { color: cor } : null, style, { fontSize: cabe, lineHeight: altura, alignSelf: 'stretch' }]}>
      {children}
    </Text>
  );
}

const estilos = StyleSheet.create({
  // Letra do treino, números gigantes
  display: {
    fontFamily: Fontes.display,
    fontSize: 96,
    lineHeight: 96,
    color: Cores.texto,
  },
  titulo: {
    fontFamily: Fontes.display,
    fontSize: 34,
    lineHeight: 36,
    color: Cores.texto,
    textTransform: 'uppercase',
  },
  subtitulo: {
    fontFamily: Fontes.titulo,
    fontSize: 22,
    lineHeight: 26,
    color: Cores.texto,
    textTransform: 'uppercase',
  },
  numero: {
    fontFamily: Fontes.display,
    fontSize: 40,
    lineHeight: 42,
    color: Cores.texto,
  },
  corpo: {
    fontFamily: Fontes.texto,
    fontSize: 16,
    lineHeight: 22,
    color: Cores.texto,
  },
  legenda: {
    fontFamily: Fontes.texto,
    fontSize: 13,
    lineHeight: 18,
    color: Cores.textoSecundario,
  },
  rotulo: {
    fontFamily: Fontes.textoSemi,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    color: Cores.textoSecundario,
  },
});
