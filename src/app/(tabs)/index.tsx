import { Link, router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from '@/lib/area-segura';
import Svg, { Path } from 'react-native-svg';

import { AtalhosConversa } from '@/components/atalhos-conversa';
import { AvisosAcademia } from '@/components/avisos-academia';
import { BotaoCheckin } from '@/components/botao-checkin';
import { BotaoSeta } from '@/components/botao';
import { CardFeitoHoje } from '@/components/card-feito-hoje';
import { ChipModalidade } from '@/components/chip-modalidade';
import { Texto } from '@/components/texto';
import { Recursos } from '@/constants/recursos';
import { Cores, Espaco, Fontes, ListaModalidades, Raio, TemaAtual, fundoModalidade, infoModalidade } from '@/constants/theme';
import { META_SEMANAL, resumoTreino, rotaPorContaPropria, textoQuando, useDadosAluno, type Treino } from '@/lib/dados';
import { enviarFila, usePendentes } from '@/lib/fila-envio';
import { contarNaoLidas } from '@/lib/notificacoes';
import { useSessao } from '@/lib/sessao';
import { lerTreinoAtivo, type TreinoAtivo } from '@/lib/treino-ativo';
import { useEspacoAbas } from '@/components/barra-abas';

// Tela "Hoje" (visual novo): bloco verde no topo com o treino do dia e a barra "Começar treino",
// depois a semana em quadradinhos, sequência e recorde, e o que dá para fazer por conta própria.
// O app não sugere troca: para fazer outro, o aluno abre "Ver todos os meus treinos".

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia,' : h < 18 ? 'Boa tarde,' : 'Boa noite,';
}

function IconeSino({ cor }: { cor: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" stroke={cor} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10 21h4" stroke={cor} strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

export default function Hoje() {
  const espacoAbas = useEspacoAbas();
  const { perfil } = useSessao();
  const dados = useDadosAluno();
  const pendentes = usePendentes();
  const insets = useSafeAreaInsets();
  // feitos hoje fora do plano (registro livre, GPS, timer sem treino do plano)
  const avulsosHoje = dados.feitosHoje.filter((f) => !f.treinoId || !dados.treinosDeHoje.some((t) => t.id === f.treinoId));
  // quando um treino guardado sobe, atualiza a tela (aparece como feito)
  const antes = useRef(pendentes);
  useEffect(() => {
    if (pendentes < antes.current) dados.recarregar();
    antes.current = pendentes;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendentes]);
  const primeiroNome = perfil?.nome?.split(' ')[0] ?? '';
  const recorde = dados.recordes[0];
  const diasComTreino = dados.semana.filter((d) => d.feitos.length > 0).length;
  const [emAndamento, setEmAndamento] = useState<TreinoAtivo | null>(null);
  const [naoLidas, setNaoLidas] = useState(0);
  useFocusEffect(
    useCallback(() => {
      lerTreinoAtivo().then(setEmAndamento);
      contarNaoLidas()
        .then(setNaoLidas)
        .catch(() => {});
      // o topo é verde: no celular, a barra de status fica com letras escuras nesta tela
      if (Platform.OS !== 'web') setStatusBarStyle('dark');
      return () => {
        if (Platform.OS !== 'web') setStatusBarStyle(TemaAtual === 'claro' ? 'dark' : 'light');
      };
    }, []),
  );

  const feitoDe = (t: Treino) => dados.feitosHoje.find((f) => f.treinoId === t.id);
  const pendentesHoje = dados.treinosDeHoje.filter((t) => !feitoDe(t));
  const principal = pendentesHoje[0];
  const outrosPendentes = pendentesHoje.slice(1);
  const feitosDoPlano = dados.treinosDeHoje.filter((t) => feitoDe(t));
  const tudoFeito = dados.treinosDeHoje.length > 0 && !principal;
  const descanso = !!dados.plano && dados.treinosDeHoje.length === 0 && avulsosHoje.length === 0;
  const fundoTopo = principal ? fundoModalidade(principal.modalidade) : Cores.verde;
  const diaHoje = DIAS[new Date().getDay()].toUpperCase();

  return (
    <View style={estilos.tela}>
      <ScrollView
        contentContainerStyle={[estilos.conteudo, { paddingBottom: espacoAbas }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={false} onRefresh={dados.recarregar} tintColor={Cores.verdeTexto} />}>
        {/* ===== Bloco do topo ===== */}
        <View style={[estilos.topo, { backgroundColor: fundoTopo, paddingTop: insets.top + Espaco.sm }]}>
          <View style={estilos.linhaTopo}>
            <Pressable onPress={() => router.push('/perfil')} style={estilos.quem} accessibilityRole="button" accessibilityLabel="Abrir meu perfil">
              <View style={estilos.inicial}>
                <Texto variante="subtitulo" cor={fundoTopo} style={{ fontSize: 17, lineHeight: 20 }}>
                  {(primeiroNome[0] ?? 'F').toUpperCase()}
                </Texto>
              </View>
              <View>
                <Texto variante="legenda" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
                  {saudacao()}
                </Texto>
                <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoNegrito, fontSize: 15 }}>
                  {primeiroNome || 'atleta'}
                </Texto>
              </View>
            </Pressable>
            <Pressable onPress={() => router.push('/notificacoes')} style={estilos.sino} accessibilityRole="button" accessibilityLabel="Notificações">
              <IconeSino cor={Cores.preto} />
              {naoLidas > 0 ? <View style={estilos.pontoSino} /> : null}
            </Pressable>
          </View>

          {dados.carregando ? (
            <View style={{ paddingVertical: Espaco.xxl, alignItems: 'center' }}>
              <ActivityIndicator color={Cores.preto} />
            </View>
          ) : dados.erro ? (
            <View style={{ gap: Espaco.sm }}>
              <Texto variante="rotulo" cor={Cores.preto}>
                OPA
              </Texto>
              <Texto variante="subtitulo" cor={Cores.preto}>
                Não deu para carregar seus treinos.
              </Texto>
              <Texto variante="legenda" cor={Cores.preto}>
                {dados.erro}
              </Texto>
              <BotaoSeta titulo="Tentar de novo" onPress={dados.recarregar} />
            </View>
          ) : principal ? (
            <>
              <View style={estilos.linhaInfo}>
                <Texto variante="rotulo" cor={Cores.preto} style={{ flexShrink: 1 }}>
                  {dados.treinosDeHoje.length > 1
                    ? `HOJE · ${dados.treinosDeHoje.findIndex((t) => t.id === principal.id) + 1} DE ${dados.treinosDeHoje.length}`
                    : `HOJE · ${diaHoje}`}
                </Texto>
                <Texto variante="legenda" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
                  {infoModalidade(principal.modalidade).nome}
                </Texto>
              </View>
              <View>
                <Texto variante="display" cor={Cores.preto} numberOfLines={1} adjustsFontSizeToFit style={estilos.palavra}>
                  {principal.rotulo}
                </Texto>
                {principal.nome.toUpperCase() !== principal.rotulo ? (
                  <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi, fontSize: 15 }}>
                    {principal.nome}
                  </Texto>
                ) : null}
                <Texto variante="legenda" cor={Cores.preto} style={{ marginTop: 2 }}>
                  {resumoTreino(principal, infoModalidade(principal.modalidade).nome)}
                  {principal.cardio ? ' + cardio' : ''} · último: {textoQuando(principal.ultimaVez)}
                </Texto>
                {principal.observacao ? (
                  <Texto variante="legenda" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi, marginTop: 4 }}>
                    {principal.observacao}
                  </Texto>
                ) : null}
              </View>
              {emAndamento && emAndamento.treinoId === principal.id ? (
                <BotaoSeta titulo="Continuar treino" destaque={fundoTopo} onPress={() => router.push(`/sessao/${emAndamento.treinoId}`)} />
              ) : (
                <BotaoSeta titulo="Começar treino" destaque={fundoTopo} onPress={() => router.push(`/treino/${principal.id}`)} />
              )}
            </>
          ) : tudoFeito ? (
            <>
              <Texto variante="rotulo" cor={Cores.preto}>
                HOJE · {diaHoje} · FEITO ✓
              </Texto>
              <Texto variante="display" cor={Cores.preto} numberOfLines={1} adjustsFontSizeToFit style={estilos.palavra}>
                {feitosDoPlano.map((t) => t.rotulo).join(' + ')}
              </Texto>
              <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
                Treino do dia feito. Mandou bem!
              </Texto>
              <BotaoSeta titulo="Ver meus treinos" onPress={() => router.push('/treinar')} />
            </>
          ) : descanso ? (
            <>
              <Texto variante="rotulo" cor={Cores.preto}>
                HOJE · {diaHoje}
              </Texto>
              <Texto variante="display" cor={Cores.preto} numberOfLines={1} adjustsFontSizeToFit style={estilos.palavra}>
                DESCANSO
              </Texto>
              <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
                {dados.proximoTreino
                  ? `${dados.proximoTreino.quando}: ${dados.proximoTreino.treino.rotulo}. Descansar também é treino.`
                  : 'Descansar também é treino.'}
              </Texto>
              <BotaoSeta titulo="Treinar mesmo assim" onPress={() => router.push('/treinar')} />
            </>
          ) : !dados.plano && avulsosHoje.length === 0 ? (
            <>
              <Texto variante="rotulo" cor={Cores.preto}>
                SEM PLANO AINDA
              </Texto>
              <Texto variante="display" cor={Cores.preto} numberOfLines={1} adjustsFontSizeToFit style={estilos.palavra}>
                BORA?
              </Texto>
              <Texto variante="corpo" cor={Cores.preto} style={{ fontFamily: Fontes.textoSemi }}>
                Espere seu personal montar ou monte o seu agora. Dá também para treinar por conta própria aqui embaixo.
              </Texto>
              <BotaoSeta titulo="Montar meu treino" onPress={() => router.push('/meu-plano/novo')} />
            </>
          ) : (
            <>
              <Texto variante="rotulo" cor={Cores.preto}>
                HOJE · {diaHoje} · FEITO ✓
              </Texto>
              <Texto variante="display" cor={Cores.preto} numberOfLines={1} adjustsFontSizeToFit style={estilos.palavra}>
                {infoModalidade(avulsosHoje[0]?.modalidade).nome.toUpperCase()}
              </Texto>
              <BotaoSeta titulo="Ver meus treinos" onPress={() => router.push('/treinar')} />
            </>
          )}
        </View>

        <View style={estilos.corpo}>
          {pendentes > 0 || dados.semInternet ? (
            <Pressable
              onPress={async () => {
                await enviarFila();
                dados.recarregar();
              }}
              style={estilos.semNet}>
              <Texto variante="corpo" style={{ flex: 1 }}>
                {pendentes > 0
                  ? `${pendentes} ${pendentes === 1 ? 'treino esperando' : 'treinos esperando'} internet para subir.`
                  : 'Sem internet: mostrando seu plano guardado no celular. Dá para treinar normal.'}
              </Texto>
              <Texto variante="legenda" cor={Cores.verdeTexto}>
                Tentar
              </Texto>
            </Pressable>
          ) : null}

          {/* treino em andamento de outro treino (o do topo já mostra "Continuar") */}
          {emAndamento && emAndamento.treinoId !== principal?.id ? (
            <Pressable onPress={() => router.push(`/sessao/${emAndamento.treinoId}`)} style={estilos.andamento}>
              <View style={{ flex: 1 }}>
                <Texto variante="rotulo" cor={Cores.verdeTexto}>
                  TREINO EM ANDAMENTO
                </Texto>
                <Texto variante="subtitulo" style={{ fontSize: 20 }}>
                  {emAndamento.letra} · {emAndamento.nome}
                </Texto>
              </View>
              <Texto variante="subtitulo" cor={Cores.verdeTexto}>
                Continuar →
              </Texto>
            </Pressable>
          ) : null}

          <AtalhosConversa soNaoLidas />
          <AvisosAcademia />
          {Recursos.checkin ? <BotaoCheckin /> : null}

          {/* mais de um treino no dia (ex.: musculação + Hybrid): o segundo vem aqui */}
          {outrosPendentes.map((t) => {
            const info = infoModalidade(t.modalidade);
            return (
              <View key={t.id} style={estilos.card}>
                <Texto variante="rotulo" cor={info.cor}>
                  TAMBÉM HOJE · {info.nome.toUpperCase()}
                </Texto>
                <Texto variante="display" cor={info.cor} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 44, lineHeight: 44 }}>
                  {t.rotulo}
                </Texto>
                <Texto variante="legenda">{resumoTreino(t, info.nome)}</Texto>
                <BotaoSeta titulo="Começar treino" fundo={fundoModalidade(t.modalidade)} destaque={Cores.preto} onPress={() => router.push(`/treino/${t.id}`)} />
              </View>
            );
          })}

          {/* o que já foi feito hoje: números, melhor série, recordes */}
          {feitosDoPlano.map((t) => {
            const f = feitoDe(t);
            return f ? <CardFeitoHoje key={t.id} sessaoId={f.id} letra={t.rotulo} nome={t.nome} /> : null;
          })}
          {avulsosHoje.map((f) => {
            const nome = infoModalidade(f.modalidade).nome;
            return <CardFeitoHoje key={f.id} sessaoId={f.id} letra={nome.toUpperCase()} nome={nome} />;
          })}

          {/* ===== Semana ===== */}
          <View style={estilos.card}>
            <View style={estilos.linhaInfo}>
              <Texto variante="corpo" style={{ fontFamily: Fontes.textoNegrito }}>
                Sua semana
              </Texto>
              <Texto variante="legenda">
                {dados.treinosNaSemana} {dados.treinosNaSemana === 1 ? 'treino' : 'treinos'}
                {diasComTreino > 0 && diasComTreino !== dados.treinosNaSemana ? ` em ${diasComTreino} ${diasComTreino === 1 ? "dia" : "dias"}` : ''} · meta {META_SEMANAL}
              </Texto>
            </View>
            <View style={estilos.semana}>
              {dados.semana.map((d, i) => {
                const feito = d.feitos.length > 0;
                const corTexto = feito ? Cores.preto : d.hoje ? Cores.texto : Cores.textoApagado;
                return (
                  <View
                    key={i}
                    style={[
                      estilos.dia,
                      feito && { backgroundColor: fundoModalidade(d.feitos[0]) },
                      d.hoje && { borderColor: TemaAtual === 'claro' ? Cores.preto : Cores.verde },
                    ]}>
                    <Texto variante="legenda" cor={corTexto} style={{ fontSize: 10, lineHeight: 12 }}>
                      {d.rotulo}
                    </Texto>
                    <Texto variante="subtitulo" cor={corTexto} style={{ fontFamily: Fontes.display, fontSize: 17, lineHeight: 19 }}>
                      {d.data.getDate()}
                    </Texto>
                    {/* segundo treino no mesmo dia: bolinha com a cor da outra modalidade */}
                    {d.feitos.length > 1 ? (
                      <View style={[estilos.pontoExtra, { backgroundColor: d.feitos[1] === d.feitos[0] ? Cores.preto : fundoModalidade(d.feitos[1]) }]} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>

          {/* ===== Sequência e recorde ===== */}
          <View style={estilos.duas}>
            <View style={estilos.bloquinho}>
              <Texto variante="legenda" style={{ fontFamily: Fontes.textoSemi }}>
                Sequência
              </Texto>
              <Texto variante="numero" cor={dados.sequencia > 0 ? Cores.verdeTexto : Cores.texto} style={{ fontSize: 34, lineHeight: 36 }}>
                {dados.sequencia}
              </Texto>
              <Texto variante="legenda">
                {dados.sequencia === 1 ? 'semana' : 'semanas'} com {META_SEMANAL}+ treinos
              </Texto>
            </View>
            <View style={estilos.bloquinho}>
              <Texto variante="legenda" style={{ fontFamily: Fontes.textoSemi }}>
                Último recorde
              </Texto>
              {recorde ? (
                <>
                  <Texto variante="numero" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 30, lineHeight: 34 }}>
                    {`${recorde.valorKg.toLocaleString('pt-BR')} KG`}
                  </Texto>
                  <Texto variante="legenda" numberOfLines={2}>
                    {recorde.exercicio}, {textoQuando(recorde.quando)}
                  </Texto>
                </>
              ) : (
                <>
                  <Texto variante="numero" cor={Cores.textoApagado} style={{ fontSize: 34, lineHeight: 36 }}>
                    —
                  </Texto>
                  <Texto variante="legenda">seu primeiro recorde aparece aqui</Texto>
                </>
              )}
            </View>
          </View>

          {/* ===== Por conta própria ===== */}
          <View style={{ gap: Espaco.sm }}>
            <View style={estilos.linhaInfo}>
              <Texto variante="corpo" style={{ fontFamily: Fontes.textoNegrito }}>
                Por conta própria
              </Texto>
              <Link href="/treinar">
                <Texto variante="legenda" cor={Cores.verdeTexto} style={{ fontFamily: Fontes.textoSemi }}>
                  Todos os treinos
                </Texto>
              </Link>
            </View>
            <View style={estilos.chips}>
              {ListaModalidades.filter((m) => m !== 'musculacao').map((m) => (
                <ChipModalidade key={m} modalidade={m} onPress={() => router.push(rotaPorContaPropria(m) as any)} />
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Cores.fundo },
  conteudo: { paddingBottom: Espaco.lg },
  topo: {
    paddingHorizontal: Espaco.lg - 4,
    paddingBottom: Espaco.lg - 4,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: Espaco.sm + 4,
  },
  linhaTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  inicial: { width: 36, height: 36, borderRadius: 18, backgroundColor: Cores.preto, alignItems: 'center', justifyContent: 'center' },
  sino: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: Cores.preto,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pontoSino: { position: 'absolute', top: 6, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: Cores.preto },
  linhaInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Espaco.sm },
  palavra: { fontSize: 72, lineHeight: 70, marginLeft: -3, marginBottom: 2 },
  corpo: { paddingHorizontal: Espaco.lg - 4, paddingTop: Espaco.md, gap: Espaco.md },
  semNet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espaco.sm,
    padding: Espaco.md,
    borderRadius: Raio.lg,
    backgroundColor: Cores.superficie,
  },
  andamento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espaco.md,
    backgroundColor: Cores.superficie,
    borderWidth: 2,
    borderColor: Cores.verde,
    borderRadius: Raio.lg,
    padding: Espaco.md,
  },
  card: { backgroundColor: Cores.superficie, borderRadius: Raio.lg, padding: Espaco.md, gap: Espaco.md - 4 },
  semana: { flexDirection: 'row', gap: 6 },
  dia: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Cores.superficieAlta,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  pontoExtra: { position: 'absolute', top: 5, right: 5, width: 7, height: 7, borderRadius: 4 },
  duas: { flexDirection: 'row', gap: 10 },
  bloquinho: { flex: 1, minWidth: 0, backgroundColor: Cores.superficie, borderRadius: Raio.lg, padding: Espaco.md, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Espaco.sm },
});
