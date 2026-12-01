import { View } from 'react-native';

// No navegador não tem mapa (react-native-maps só roda no celular): mostra um quadro vazio.
export function MapaPercurso({ style }: any) {
  return <View style={[{ backgroundColor: '#1d211d', borderRadius: 16 }, style]} />;
}
