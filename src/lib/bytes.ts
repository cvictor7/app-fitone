import { File } from 'expo-file-system';
import { Platform } from 'react-native';

/** Lê um arquivo local (foto/vídeo escolhido) como bytes, no celular e no navegador. */
export async function lerBytes(uri: string): Promise<ArrayBuffer> {
  if (Platform.OS === 'web') return (await fetch(uri)).arrayBuffer();
  return new File(uri).arrayBuffer();
}
