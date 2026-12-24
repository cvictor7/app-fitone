import { ImageFormat, Skia } from '@shopify/react-native-skia';
import { cacheDirectory, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';

// Imagem do treino no celular (app nativo): junta foto + selo com o Skia, compartilha e salva na
// galeria. A versão do navegador fica em imagem-treino.web.ts (mesmas funções).

export type Composicao = {
  fotoUri: string;
  fotoW: number;
  fotoH: number;
  seloUri: string;
  cx: number; // centro do selo, em pixels da foto
  cy: number;
  sw: number; // tamanho do selo, em pixels da foto
  sh: number;
};

/** Foto original (resolução cheia) + selo por cima. Devolve o endereço do JPEG. */
export async function comporFotoComSelo(c: Composicao): Promise<string> {
  const [dadosFoto, dadosSelo] = await Promise.all([Skia.Data.fromURI(c.fotoUri), Skia.Data.fromURI(c.seloUri)]);
  const imgFoto = Skia.Image.MakeImageFromEncoded(dadosFoto);
  const imgSelo = Skia.Image.MakeImageFromEncoded(dadosSelo);
  const superficie = Skia.Surface.Make(c.fotoW, c.fotoH);
  if (!imgFoto || !imgSelo || !superficie) throw new Error('Foto grande demais para este celular. Tente outra.');

  const tela = superficie.getCanvas();
  const pincel = Skia.Paint();
  tela.drawImageRect(imgFoto, Skia.XYWHRect(0, 0, imgFoto.width(), imgFoto.height()), Skia.XYWHRect(0, 0, c.fotoW, c.fotoH), pincel);
  tela.drawImageRect(
    imgSelo,
    Skia.XYWHRect(0, 0, imgSelo.width(), imgSelo.height()),
    Skia.XYWHRect(c.cx - c.sw / 2, c.cy - c.sh / 2, c.sw, c.sh),
    pincel,
  );
  superficie.flush();

  const base64 = superficie.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 95);
  const destino = `${cacheDirectory}fitone-treino-${Date.now()}.jpg`;
  await writeAsStringAsync(destino, base64, { encoding: EncodingType.Base64 });
  return destino;
}

export async function compartilharImagem(uri: string, jpg: boolean) {
  await Sharing.shareAsync(uri, {
    mimeType: jpg ? 'image/jpeg' : 'image/png',
    dialogTitle: 'Compartilhar treino',
    UTI: jpg ? 'public.jpeg' : 'public.png',
  });
}

/** Salva na galeria. Devolve false se a pessoa não deu permissão. */
export async function salvarImagem(uri: string): Promise<'salvo' | 'sem-permissao' | 'menu'> {
  const p = await MediaLibrary.requestPermissionsAsync(true);
  if (!p.granted) return 'sem-permissao';
  await MediaLibrary.saveToLibraryAsync(uri);
  return 'salvo';
}
