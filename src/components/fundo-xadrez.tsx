import { StyleSheet } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

// Xadrez cinza da prévia: mostra que ali é transparente (não sai na imagem).
export function FundoXadrez({ claro = false, lado = 10 }: { claro?: boolean; lado?: number }) {
  const a = claro ? '#e9e9e9' : '#2a2c2a';
  const b = claro ? '#ffffff' : '#1d1f1d';
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="xadrez" width={lado * 2} height={lado * 2} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={lado * 2} height={lado * 2} fill={b} />
          <Rect x={0} y={0} width={lado} height={lado} fill={a} />
          <Rect x={lado} y={lado} width={lado} height={lado} fill={a} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill="url(#xadrez)" />
    </Svg>
  );
}
