import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from '@/lib/area-segura';

import { IconeSeta } from '@/components/icones';
import { Texto } from '@/components/texto';
import { Cores, Espaco, ListaModalidades, Modalidades, Raio, infoModalidade } from '@/constants/theme';
import { resumoTreino, textoQuando, useDadosAluno } from '@/lib/dados';
import { rotaPorContaPropria } from '@/lib/dados';
import { AtalhosConversa } from '@/components/atalhos-conversa';
import { Botao } from '@/components/botao';
import { useEspacoAbas } from '@/components/barra-abas';

// Aba "Treinar": os treinos do plano (qualquer um pode ser iniciado a qualquer hora)
// e "Por conta própria" com todas as modalidades, nenhuma escondida.

export default function Treinar() {
  const espacoAbas = useEspacoAbas();
  const dados = useDadosAluno();

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <ScrollView
        contentContainerStyle={[estilos.conteudo, { paddingBottom: espacoAbas }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={dados.recarregar} tintColor={Cores.verdeTexto} />}>
        <Texto variante="titulo" style={{ paddingTop: Espaco.sm }}>
          Treinar
        </Texto>

        <AtalhosConversa />

        <View style={{ gap: Espaco.sm }}>
          {dados.plano ? (
            <View style={{ gap: 2 }}>
              <Texto variante="subtitulo">{dados.plano.nome}</Texto>
              <Texto variante="legenda">
                {dados.plano.proprio ? 'Montado por você' : `Prescrito por ${dados.plano.personalNome}`}
                {dados.plano.inicio ? ` em ${dados.plano.inicio.toLocaleDateString('pt-BR')}` : ''}
                {dados.plano.fim ? ` · vence ${dados.plano.fim.toLocaleDateString('pt-BR')}` : ''}
              </Texto>
              {dados.plano.observacao ? (
                <Texto variante="legenda" cor={Cores.verdeTexto}>
                  {dados.plano.observacao}
                </Texto>
              ) : null}
            </View>
          ) : null}
          <View style={estilos.cabecalhoSecao}>
            <Texto variante="rotulo">MEUS TREINOS</Texto>
            {dados.plano ? (
              dados.plano.proprio ? (
                <Pressable onPress={() => router.push(`/meu-plano/${dados.plano!.id}`)} hitSlop={8}>
                  <Texto variante="legenda" cor={Cores.verdeTexto}>
                    Editar meu treino
                  </Texto>
                </Pressable>
              ) : (
                <Texto variante="legenda">por {dados.plano.personalNome}</Texto>
              )
            ) : null}
          </View>

          {dados.carregando ? (
            <ActivityIndicator color={Cores.verdeTexto} style={{ paddingVertical: Espaco.xl }} />
          ) : !dados.plano ? (
            <View style={estilos.vazio}>
              <Texto variante="corpo">Você ainda não tem treino montado.</Texto>
              <Texto variante="legenda">
                Se tiver personal, os treinos A, B, C aparecem aqui quando ele montar. Sem personal? Monte o seu: musculação,
                Cross, corrida, o que quiser.
              </Texto>
              <Botao titulo="Montar meu treino" onPress={() => router.push('/meu-plano/novo')} />
            </View>
          ) : (
            dados.plano.treinos.map((t) => {
              const hoje = dados.treinosDeHoje.some((x) => x.id === t.id);
              const cor = infoModalidade(t.modalidade).cor;
              return (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.rotulo}, ${t.nome}`}
                  onPress={() => router.push(`/treino/${t.id}`)}
                  style={({ pressed }) => [estilos.linhaTreino, hoje && { borderWidth: 1.5, borderColor: cor }, pressed && { opacity: 0.8 }]}>
                  <Texto
                    variante="display"
                    cor={hoje || t.modalidade !== 'musculacao' ? cor : Cores.texto}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={estilos.letra}>
                    {t.rotulo}
                  </Texto>
                  <View style={{ flex: 1, gap: 2 }}>
                    {hoje && (
                      <Texto variante="rotulo" cor={cor}>
                        HOJE
                      </Texto>
                    )}
                    <Texto variante="subtitulo" style={{ fontSize: 20 }}>
                      {t.nome}
                    </Texto>
                    <Texto variante="legenda">
                      {resumoTreino(t, infoModalidade(t.modalidade).nome)} · último: {textoQuando(t.ultimaVez)}
                    </Texto>
                  </View>
                  <IconeSeta cor={Cores.textoApagado} />
                </Pressable>
              );
            })
          )}
        </View>

        <View style={{ gap: Espaco.sm }}>
          <Texto variante="rotulo">POR CONTA PRÓPRIA</Texto>
          <View style={estilos.grade}>
            {ListaModalidades.filter((m) => m !== 'musculacao').map((m) => {
              const { nome, cor } = Modalidades[m];
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  onPress={() => router.push(rotaPorContaPropria(m) as any)}
                  style={({ pressed }) => [estilos.bloco, pressed && { backgroundColor: Cores.superficieAlta }]}>
                  <View style={[estilos.faixaCor, { backgroundColor: cor }]} />
                  <Texto variante="subtitulo" style={{ fontSize: 22 }}>
                    {nome}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Cores.fundo },
  conteudo: { paddingHorizontal: Espaco.lg - 4, paddingBottom: Espaco.xl, gap: Espaco.lg },
  cabecalhoSecao: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  vazio: { backgroundColor: Cores.superficie, borderRadius: Raio.md, padding: Espaco.md, gap: Espaco.xs },
  linhaTreino: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espaco.md,
    backgroundColor: Cores.superficie,
    borderRadius: Raio.md,
    padding: Espaco.md,
    minHeight: 88,
  },
  linhaHoje: { borderWidth: 1.5, borderColor: Cores.verde },
  letra: { fontSize: 34, lineHeight: 38, width: 80 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm },
  bloco: {
    width: '48.5%',
    minHeight: 76,
    backgroundColor: Cores.superficie,
    borderRadius: Raio.md,
    padding: Espaco.md,
    justifyContent: 'flex-end',
    gap: Espaco.sm,
    overflow: 'hidden',
  },
  faixaCor: { width: 28, height: 5, borderRadius: 3 },
});
