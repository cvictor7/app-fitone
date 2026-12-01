import { ImageFormat, Skia } from '@shopify/react-native-skia';
import { cacheDirectory, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { BarraTopo } from '@/components/barra-topo';
import { FundoXadrez } from '@/components/fundo-xadrez';
import {
  coresPermitidas,
  MODELOS,
  SeloTreino,
  type CorSelo,
  type FundoSelo,
  type ModeloSelo,
} from '@/components/selo-treino';
import { Texto } from '@/components/texto';
import { Cores, Espaco, Fontes, Raio } from '@/constants/theme';
import { buscarResumo, type ResumoSessao } from '@/lib/sessao-resumo';

// Compartilhar o treino (estilo "criar sticker" dos apps de treino):
// - Adesivo: o selo sozinho, sem fundo (ou com caixa escura/clara). Cole no Story por cima
//   da sua foto ou vídeo e ajuste lá. O xadrez da prévia não sai na imagem.
// - Com foto: o selo em cima de uma foto sua, montado aqui. Arraste com um dedo e aumente com
//   dois. A foto nunca é cortada e sai na resolução original.
// Modelos: Números, Faixa, Lista (melhor série de cada exercício / estações / km) e Só a marca.

type Tipo = 'adesivo' | 'foto';
const MIN = 0.35;
const MAX = 1.6;

const NOMES_COR: Record<CorSelo, string> = { branco: 'Branco', preto: 'Preto', fitone: 'Fit One' };
const NOMES_FUNDO: Record<FundoSelo, string> = { nenhum: 'Nenhum', escuro: 'Escuro', claro: 'Claro' };

export default function Compartilhar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [resumo, setResumo] = useState<ResumoSessao | null>(null);
  const [tipo, setTipo] = useState<Tipo>('adesivo');
  const [foto, setFoto] = useState<{ uri: string; w: number; h: number } | null>(null);
  const [modelo, setModelo] = useState<ModeloSelo>('numeros');
  const [cor, setCor] = useState<CorSelo>('fitone');
  const [fundo, setFundo] = useState<FundoSelo>('nenhum');
  const [mostrarTempo, setMostrarTempo] = useState(true);
  const [palco, setPalco] = useState({ w: 0, h: 0 });
  const [selo, setSelo] = useState({ w: 0, h: 0 }); // tamanho natural do selo
  const [gerando, setGerando] = useState<null | 'salvar' | 'compartilhar'>(null);
  const alvoSelo = useRef<ComponentRef<typeof View>>(null);

  // posição (a partir do centro) e tamanho escolhidos pela pessoa (só no "Com foto")
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const escala = useRef(new Animated.Value(1)).current;
  const atual = useRef({ x: 0, y: 0, s: 1 });
  const gesto = useRef({ x: 0, y: 0, s: 1, dist: 0 });

  useEffect(() => {
    buscarResumo(id).then((r) => {
      setResumo(r);
      // musculação com exercícios abre na Lista (o "recibo" do treino); o resto em Números
      if (r && r.exercicios.length >= 3) setModelo('lista');
    });
  }, [id]);

  // fundo mudou: se a cor não dá para ler nele, troca sozinho
  useEffect(() => {
    const ok = coresPermitidas(fundo);
    if (!ok.includes(cor)) setCor(ok[ok.length - 1]);
  }, [fundo, cor]);

  function aplicar(x: number, y: number, s: number) {
    const sc = Math.max(MIN, Math.min(MAX, s));
    atual.current = { x, y, s: sc };
    pos.setValue({ x, y });
    escala.setValue(sc);
  }

  const distancia = (t: readonly { pageX: number; pageY: number }[]) =>
    Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);

  const arrastar = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        gesto.current = { ...atual.current, dist: 0 };
      },
      onPanResponderMove: (ev, g) => {
        const toques = ev.nativeEvent.touches;
        if (toques.length >= 2) {
          const d = distancia(toques);
          if (!gesto.current.dist) gesto.current = { ...atual.current, dist: d };
          else aplicar(atual.current.x, atual.current.y, (gesto.current.s * d) / gesto.current.dist);
        } else if (!gesto.current.dist) {
          aplicar(gesto.current.x + g.dx, gesto.current.y + g.dy, atual.current.s);
        }
      },
      onPanResponderRelease: () => {
        gesto.current.dist = 0;
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  async function escolherFoto() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert('Sem permissão', 'Libere as fotos nos Ajustes do celular.');
      return;
    }
    // sem recorte e sem compressão: a foto entra inteira
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
    if (r.canceled || !r.assets[0]) return;
    try {
      setGerando('compartilhar');
      const a = r.assets[0];
      const maior = Math.max(a.width || 0, a.height || 0);
      let ctx = ImageManipulator.manipulate(a.uri);
      if (maior > 4096) ctx = a.width >= a.height ? ctx.resize({ width: 4096 }) : ctx.resize({ height: 4096 });
      const img = await ctx.renderAsync();
      const salva = await img.saveAsync({ compress: 1, format: SaveFormat.JPEG });
      setFoto({ uri: salva.uri, w: salva.width, h: salva.height });
      setTipo('foto');
    } catch (e: any) {
      Alert.alert('Não deu para abrir a foto', String(e?.message ?? e));
    } finally {
      setGerando(null);
    }
  }

  const aoMedirPalco = (ev: LayoutChangeEvent) => setPalco({ w: ev.nativeEvent.layout.width, h: ev.nativeEvent.layout.height });

  // Área da prévia. Com foto: no formato da foto (sem cortar). Adesivo: a caixa toda.
  const comFoto = tipo === 'foto' && !!foto;
  const proporcao = comFoto && foto!.h > 0 ? foto!.w / foto!.h : palco.h > 0 ? palco.w / palco.h : 1;
  const largura = Math.max(0, Math.min(palco.w, palco.h * proporcao));
  const altura = proporcao > 0 ? largura / proporcao : 0;
  // escala do desenho do selo: no adesivo é fixa (1); na foto acompanha o tamanho da foto na tela
  const e = comFoto ? Math.min(largura, altura * (9 / 16)) / 360 : 1;
  // encolhe o selo para caber inteiro na prévia
  const base = selo.h > 0 ? Math.min(comFoto ? 1 : 1.2, (altura * 0.9) / selo.h, (largura * 0.92) / selo.w) : 1;

  // Com foto: junta a foto ORIGINAL (resolução cheia) com o selo desenhado no tamanho final.
  async function montarComFoto(f: { uri: string; w: number; h: number }) {
    const k = f.w / largura; // pontos da tela -> pixels da foto
    const s = atual.current.s * base;
    const sw = Math.round(selo.w * s * k);
    const sh = Math.round(selo.h * s * k);
    const seloUri = await captureRef(alvoSelo as any, { format: 'png', quality: 1, result: 'tmpfile', width: sw, height: sh });

    const [dadosFoto, dadosSelo] = await Promise.all([Skia.Data.fromURI(f.uri), Skia.Data.fromURI(seloUri)]);
    const imgFoto = Skia.Image.MakeImageFromEncoded(dadosFoto);
    const imgSelo = Skia.Image.MakeImageFromEncoded(dadosSelo);
    const superficie = Skia.Surface.Make(f.w, f.h);
    if (!imgFoto || !imgSelo || !superficie) throw new Error('Foto grande demais para este celular. Tente outra.');

    const tela = superficie.getCanvas();
    const pincel = Skia.Paint();
    tela.drawImageRect(imgFoto, Skia.XYWHRect(0, 0, imgFoto.width(), imgFoto.height()), Skia.XYWHRect(0, 0, f.w, f.h), pincel);
    const cx = (largura / 2 + atual.current.x) * k;
    const cy = (altura / 2 + atual.current.y) * k;
    tela.drawImageRect(imgSelo, Skia.XYWHRect(0, 0, imgSelo.width(), imgSelo.height()), Skia.XYWHRect(cx - sw / 2, cy - sh / 2, sw, sh), pincel);
    superficie.flush();

    const base64 = superficie.makeImageSnapshot().encodeToBase64(ImageFormat.JPEG, 95);
    const destino = `${cacheDirectory}fitone-treino-${Date.now()}.jpg`;
    await writeAsStringAsync(destino, base64, { encoding: EncodingType.Base64 });
    return destino;
  }

  async function gerarImagem(): Promise<{ uri: string; jpg: boolean }> {
    if (comFoto) return { uri: await montarComFoto(foto!), jpg: true };
    // adesivo: PNG transparente grande (dá para aumentar no Instagram sem borrar)
    const w = 1600;
    const uri = await captureRef(alvoSelo as any, {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
      width: w,
      height: Math.round((w * selo.h) / Math.max(1, selo.w)),
    });
    return { uri, jpg: false };
  }

  async function compartilhar() {
    if (tipo === 'foto' && !foto) return escolherFoto();
    setGerando('compartilhar');
    try {
      const { uri, jpg } = await gerarImagem();
      await Sharing.shareAsync(uri, {
        mimeType: jpg ? 'image/jpeg' : 'image/png',
        dialogTitle: 'Compartilhar treino',
        UTI: jpg ? 'public.jpeg' : 'public.png',
      });
    } catch (e: any) {
      Alert.alert('Não deu para gerar a imagem', String(e?.message ?? e));
    } finally {
      setGerando(null);
    }
  }

  async function salvar() {
    if (tipo === 'foto' && !foto) return escolherFoto();
    setGerando('salvar');
    try {
      const p = await MediaLibrary.requestPermissionsAsync(true);
      if (!p.granted) {
        Alert.alert('Sem permissão', 'Libere a galeria nos Ajustes do celular para salvar a imagem.');
        return;
      }
      const { uri } = await gerarImagem();
      await MediaLibrary.saveToLibraryAsync(uri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Salvo na galeria', comFoto ? 'A imagem está nas suas fotos.' : 'O adesivo está nas suas fotos, com fundo transparente.');
    } catch (e: any) {
      Alert.alert('Não deu para salvar', String(e?.message ?? e));
    } finally {
      setGerando(null);
    }
  }

  // reposiciona o selo quando muda o jeito, a foto, o modelo ou o tamanho
  const chave = `${tipo}-${foto?.uri ?? ''}-${modelo}-${Math.round(selo.h)}-${Math.round(altura)}`;
  const ultimaChave = useRef('');
  useEffect(() => {
    if (!selo.h || !altura || ultimaChave.current === chave) return;
    ultimaChave.current = chave;
    if (comFoto) {
      const s = 0.85;
      aplicar(0, altura / 2 - (selo.h * base * s) / 2 - altura * 0.05, s);
    } else aplicar(0, 0, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  if (!resumo) {
    return (
      <SafeAreaView style={estilos.tela}>
        <BarraTopo titulo="Compartilhar" />
        <ActivityIndicator color={Cores.verde} style={{ marginTop: 120 }} />
      </SafeAreaView>
    );
  }

  const xadrezClaro = cor === 'preto' || fundo === 'claro';
  const permitidas = coresPermitidas(fundo);

  return (
    <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
      <BarraTopo titulo="Compartilhar" />

      <View style={estilos.seletor}>
        {(['adesivo', 'foto'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => (t === 'foto' && !foto ? escolherFoto() : setTipo(t))}
            style={[estilos.opcaoTopo, tipo === t && { backgroundColor: Cores.verde }]}>
            <Texto variante="corpo" cor={tipo === t ? Cores.preto : Cores.textoSecundario} style={{ fontFamily: Fontes.textoSemi }}>
              {t === 'adesivo' ? 'Adesivo' : 'Com foto'}
            </Texto>
          </Pressable>
        ))}
      </View>

      {/* Prévia */}
      <View style={estilos.palco} onLayout={aoMedirPalco}>
        {largura > 0 ? (
          <View style={{ width: largura, height: altura, borderRadius: comFoto ? 14 : Raio.lg, overflow: 'hidden' }}>
            {comFoto ? (
              <Image source={{ uri: foto!.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <FundoXadrez claro={xadrezClaro} />
            )}
            <Animated.View
              {...(comFoto ? arrastar.panHandlers : {})}
              style={{
                position: 'absolute',
                left: (largura - selo.w) / 2,
                top: (altura - selo.h) / 2,
                opacity: selo.h ? 1 : 0,
                transform: comFoto
                  ? [{ translateX: pos.x }, { translateY: pos.y }, { scale: Animated.multiply(escala, base) }]
                  : [{ scale: base }],
              }}>
              <SeloTreino
                ref={alvoSelo}
                resumo={resumo}
                modelo={modelo}
                cor={cor}
                fundo={fundo}
                mostrarTempo={mostrarTempo}
                e={e}
                sombra={comFoto}
                onLayout={(ev) => {
                  const { width, height } = ev.nativeEvent.layout;
                  if (Math.abs(width - selo.w) > 1 || Math.abs(height - selo.h) > 1) setSelo({ w: width, h: height });
                }}
              />
            </Animated.View>
          </View>
        ) : null}
      </View>

      {comFoto ? (
        <View style={estilos.ajustes}>
          <Pressable hitSlop={8} style={estilos.ajuste} onPress={() => aplicar(atual.current.x, atual.current.y, atual.current.s - 0.1)}>
            <Texto variante="subtitulo">−</Texto>
          </Pressable>
          <Texto variante="legenda" style={{ flex: 1, textAlign: 'center' }}>
            Arraste o selo · dois dedos para aumentar
          </Texto>
          <Pressable hitSlop={8} style={estilos.ajuste} onPress={() => aplicar(atual.current.x, atual.current.y, atual.current.s + 0.1)}>
            <Texto variante="subtitulo">+</Texto>
          </Pressable>
          <Pressable hitSlop={8} style={[estilos.ajuste, { width: 'auto', paddingHorizontal: 12 }]} onPress={escolherFoto}>
            <Texto variante="legenda" cor={Cores.texto}>
              Trocar foto
            </Texto>
          </Pressable>
        </View>
      ) : (
        <Texto variante="legenda" style={{ textAlign: 'center', marginBottom: Espaco.xs }}>
          Prévia. O xadrez não aparece na imagem.
        </Texto>
      )}

      {/* Opções */}
      <ScrollView style={{ flexGrow: 0, maxHeight: 290 }} contentContainerStyle={estilos.opcoes}>
        <Texto variante="rotulo">MODELO</Texto>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Espaco.sm }}>
          {MODELOS.map((m) => {
            const ativo = modelo === m.id;
            return (
              <Pressable key={m.id} onPress={() => setModelo(m.id)} style={{ alignItems: 'center', gap: 4 }}>
                <View style={[estilos.miniatura, ativo && { borderColor: Cores.verde }]}>
                  <Miniatura modelo={m.id} />
                </View>
                <Texto variante="legenda" cor={ativo ? Cores.verde : Cores.textoSecundario}>
                  {m.nome}
                </Texto>
              </Pressable>
            );
          })}
        </ScrollView>

        <Texto variante="rotulo" style={{ marginTop: Espaco.sm }}>
          APARÊNCIA
        </Texto>
        <Linha titulo="Fundo">
          {(['nenhum', 'escuro', 'claro'] as const).map((f) => (
            <Chip key={f} ativo={fundo === f} texto={NOMES_FUNDO[f]} aoTocar={() => setFundo(f)} />
          ))}
        </Linha>
        <Linha titulo="Cor">
          {(['branco', 'preto', 'fitone'] as const).map((c) => (
            <Chip key={c} ativo={cor === c} texto={NOMES_COR[c]} desligado={!permitidas.includes(c)} aoTocar={() => setCor(c)} />
          ))}
        </Linha>
        <Linha titulo="Mostrar o tempo">
          <Switch
            value={mostrarTempo}
            onValueChange={setMostrarTempo}
            trackColor={{ true: Cores.verde, false: Cores.superficieAlta }}
            thumbColor={Cores.branco}
          />
        </Linha>
      </ScrollView>

      <View style={estilos.rodape}>
        <Pressable onPress={salvar} disabled={!!gerando} style={[estilos.botao, estilos.botaoContorno, !!gerando && { opacity: 0.5 }]}>
          <Texto variante="corpo" style={{ fontFamily: Fontes.textoSemi }} numberOfLines={1}>
            {gerando === 'salvar' ? 'Salvando...' : '⤓ Salvar na galeria'}
          </Texto>
        </Pressable>
        <Pressable onPress={compartilhar} disabled={!!gerando} style={[estilos.botao, { backgroundColor: Cores.verde }, !!gerando && { opacity: 0.5 }]}>
          <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }} numberOfLines={1}>
            {gerando === 'compartilhar' ? 'Gerando...' : tipo === 'foto' && !foto ? 'Escolher foto' : 'Compartilhar'}
          </Texto>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Linha({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={estilos.linha}>
      <Texto variante="corpo">{titulo}</Texto>
      <View style={{ flexDirection: 'row', gap: 6 }}>{children}</View>
    </View>
  );
}

function Chip({ ativo, texto, aoTocar, desligado }: { ativo: boolean; texto: string; aoTocar: () => void; desligado?: boolean }) {
  return (
    <Pressable
      onPress={aoTocar}
      disabled={desligado}
      hitSlop={4}
      style={[estilos.chip, ativo && { backgroundColor: Cores.verde, borderColor: Cores.verde }, desligado && { opacity: 0.3 }]}>
      <Texto variante="legenda" cor={ativo ? Cores.preto : Cores.texto} style={{ fontFamily: Fontes.textoSemi }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

// Desenho simplificado de cada modelo (só para escolher)
function Miniatura({ modelo }: { modelo: ModeloSelo }) {
  const barra = (w: number, h = 4, cor: string = Cores.textoSecundario) => (
    <View style={{ width: w, height: h, borderRadius: 2, backgroundColor: cor }} />
  );
  if (modelo === 'faixa')
    return (
      <View style={{ gap: 5 }}>
        {barra(34, 6, Cores.verde)}
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {barra(12, 6, Cores.texto)}
          {barra(12, 6, Cores.texto)}
          {barra(12, 6, Cores.texto)}
        </View>
      </View>
    );
  if (modelo === 'lista')
    return (
      <View style={{ gap: 3 }}>
        {barra(26, 5, Cores.verde)}
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
            {barra(24, 3)}
            {barra(10, 3, Cores.texto)}
          </View>
        ))}
      </View>
    );
  if (modelo === 'marca')
    return (
      <View style={{ alignItems: 'center', gap: 4 }}>
        {barra(18, 4, Cores.texto)}
        {barra(36, 12, Cores.verde)}
      </View>
    );
  return (
    <View style={{ gap: 4 }}>
      {barra(22, 6, Cores.verde)}
      {barra(30, 7, Cores.texto)}
      {barra(24, 7, Cores.texto)}
      {barra(14, 7, Cores.texto)}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Cores.fundo },
  seletor: { flexDirection: 'row', backgroundColor: Cores.superficie, borderRadius: 12, padding: 4, gap: 4, marginHorizontal: Espaco.lg },
  opcaoTopo: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  palco: { flex: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: Espaco.lg, marginVertical: Espaco.sm },
  ajustes: { flexDirection: 'row', alignItems: 'center', gap: Espaco.sm, paddingHorizontal: Espaco.lg, marginBottom: Espaco.xs },
  ajuste: {
    width: 44,
    height: 38,
    borderRadius: Raio.md,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcoes: { paddingHorizontal: Espaco.lg, gap: Espaco.sm, paddingBottom: Espaco.sm },
  miniatura: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Cores.borda,
    backgroundColor: Cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Raio.pilula,
    borderWidth: 1.5,
    borderColor: Cores.borda,
  },
  rodape: {
    flexDirection: 'row',
    gap: Espaco.sm,
    paddingHorizontal: Espaco.lg,
    paddingTop: Espaco.sm,
    paddingBottom: Espaco.xs,
    borderTopWidth: 1,
    borderTopColor: Cores.borda,
  },
  botao: { flex: 1, height: 54, borderRadius: Raio.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  botaoContorno: { borderWidth: 1.5, borderColor: Cores.borda },
});
