import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraTopo } from '@/components/barra-topo';
import { Botao } from '@/components/botao';
import { BotaoVoz } from '@/components/botao-voz';
import { EditorBlocos } from '@/components/editor-blocos';
import { Texto } from '@/components/texto';
import { Cores, Espaco, Fontes, Raio, infoModalidade, type Modalidade } from '@/constants/theme';
import {
  deEstacoes,
  limparBlocos,
  mmss,
  nomeBloco,
  resumoBlocos,
  textoMovimento,
  textoResultado,
  tituloFormato,
  type Bloco,
  type ResultadoBloco,
} from '@/lib/blocos';
import { useDadosAluno } from '@/lib/dados';
import { erroDeConexao, guardarSessaoNaFila } from '@/lib/fila-envio';
import { useSessao } from '@/lib/sessao';
import { supabase } from '@/lib/supabase';
import { falar } from '@/lib/voz';

// Treino em blocos (Hybrid e Cross): monta (ou abre o que o personal mandou), faz bloco por bloco
// com o relógio certo para cada formato e salva o resultado de cada um.
//  - Por tempo: um toque por volta (não precisa apertar a cada movimento)
//  - AMRAP: conta as voltas; no fim pergunta as reps da volta incompleta
//  - EMOM / Intervalo: passa sozinho, com voz e vibração
//  - Livre: relógio correndo e "Feito"
// Entre um bloco e outro a pessoa respira e toca em "Começar" quando quiser.

type Etapa = 'montar' | 'contagem' | 'bloco' | 'amrapFim' | 'entre' | 'fim';
const CHAVE_ULTIMO = 'fitone:blocos-ultimo';
const SENSACOES = ['Muito leve', 'Leve', 'Na medida', 'Pesado', 'No limite'];

export default function TreinoEmBlocos() {
  useKeepAwake();
  const { treino: treinoId, modalidade: modParam } = useLocalSearchParams<{ treino?: string; modalidade?: Modalidade }>();
  const { gymId } = useSessao();
  const dados = useDadosAluno();
  const treinoDoPlano = treinoId ? dados.plano?.treinos.find((t) => t.id === treinoId) : undefined;
  const modalidade: Modalidade = (treinoDoPlano?.modalidade as Modalidade) ?? modParam ?? 'hybrid';
  const info = infoModalidade(modalidade);

  const [blocos, setBlocos] = useState<Bloco[]>([]);
  const [dupla, setDupla] = useState('');
  const [etapa, setEtapa] = useState<Etapa>('montar');
  const [idx, setIdx] = useState(0);
  const [agora, setAgora] = useState(Date.now());
  const [inicioTreino, setInicioTreino] = useState(0);
  const [inicioBloco, setInicioBloco] = useState(0);
  const [contagemAte, setContagemAte] = useState(0);
  const [pausadoEm, setPausadoEm] = useState<number | null>(null);
  const [pausadoTotal, setPausadoTotal] = useState(0);
  const [parciais, setParciais] = useState<number[]>([]); // por tempo: fim de cada volta (s desde o início do bloco)
  const [voltasAmrap, setVoltasAmrap] = useState(0);
  const [repsExtra, setRepsExtra] = useState(0);
  const [resultados, setResultados] = useState<ResultadoBloco[]>([]);
  const [fimTotalS, setFimTotalS] = useState(0);
  const [sensacao, setSensacao] = useState<number | null>(null);
  const [nota, setNota] = useState('');
  const [salvando, setSalvando] = useState(false);
  const preencheu = useRef(false);
  const ultimoAviso = useRef('');

  // o que o personal mandou (ou o último que a pessoa montou)
  useEffect(() => {
    if (preencheu.current) return;
    if (treinoId && !treinoDoPlano) return; // espera o plano carregar
    preencheu.current = true;
    if (treinoDoPlano) {
      const t = treinoDoPlano.timer;
      if (t?.blocos?.length) setBlocos(t.blocos);
      else if (t?.estacoes?.length) setBlocos(deEstacoes(t));
      return;
    }
    AsyncStorage.getItem(CHAVE_ULTIMO)
      .then((s) => s && setBlocos(JSON.parse(s)))
      .catch(() => {});
  }, [treinoId, treinoDoPlano]);

  const bloco = blocos[idx];
  const rodando = etapa === 'bloco' || etapa === 'contagem';

  useEffect(() => {
    if (!rodando) return;
    const t = setInterval(() => setAgora(Date.now()), 200);
    return () => clearInterval(t);
  }, [rodando]);

  const pausaAtual = pausadoEm ? agora - pausadoEm : 0;
  const dec = etapa === 'bloco' ? Math.max(0, (agora - inicioBloco - pausadoTotal - pausaAtual) / 1000) : 0;

  // ---------- começar / terminar blocos ----------
  function comecarTreino() {
    const limpos = limparBlocos(blocos);
    if (limpos.length === 0) {
      Alert.alert('Treino vazio', 'Monte pelo menos um bloco com um movimento.');
      return;
    }
    setBlocos(limpos);
    if (!treinoDoPlano) AsyncStorage.setItem(CHAVE_ULTIMO, JSON.stringify(limpos)).catch(() => {});
    setResultados([]);
    setIdx(0);
    setInicioTreino(Date.now());
    iniciarBloco(limpos[0]);
  }

  function iniciarBloco(b: Bloco) {
    setParciais([]);
    setVoltasAmrap(0);
    setRepsExtra(0);
    setPausadoEm(null);
    setPausadoTotal(0);
    ultimoAviso.current = '';
    if (b.formato === 'livre') {
      setInicioBloco(Date.now());
      setAgora(Date.now());
      setEtapa('bloco');
      return;
    }
    setContagemAte(Date.now() + 3000);
    setAgora(Date.now());
    setEtapa('contagem');
    falar('Três', { interromper: true });
  }

  // contagem 3, 2, 1
  useEffect(() => {
    if (etapa !== 'contagem') return;
    const falta = Math.ceil((contagemAte - agora) / 1000);
    const chave = `c${falta}`;
    if (falta <= 0) {
      setInicioBloco(Date.now());
      setEtapa('bloco');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      falar(bloco?.movimentos[0] && bloco.formato !== 'tempo' ? `Vai! ${textoMovimento(bloco.movimentos[0])}` : 'Vai!', { interromper: true });
      return;
    }
    if (ultimoAviso.current !== chave) {
      ultimoAviso.current = chave;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (falta < 3) falar(falta === 2 ? 'Dois' : 'Um', { interromper: true });
    }
  }, [etapa, agora, contagemAte, bloco]);

  function fecharBloco(r: Omit<ResultadoBloco, 'blocoId' | 'nome' | 'formato'>) {
    const b = blocos[idx];
    const novo: ResultadoBloco = { blocoId: b.id, nome: nomeBloco(b, idx), formato: b.formato, ...r };
    const lista = [...resultados.filter((x) => x.blocoId !== b.id), novo];
    setResultados(lista);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (idx + 1 >= blocos.length) {
      setFimTotalS(Math.round((Date.now() - inicioTreino) / 1000));
      setEtapa('fim');
      falar('Treino concluído!', { interromper: true });
    } else {
      setIdx(idx + 1);
      setEtapa('entre');
      falar(`${nomeBloco(b, idx)} feito. Próximo: ${nomeBloco(blocos[idx + 1], idx + 1)}.`, { interromper: true });
    }
  }

  // relógio de cada formato: avisos e fim automático
  useEffect(() => {
    if (etapa !== 'bloco' || !bloco || pausadoEm) return;
    const b = bloco;
    const aviso = (chave: string, f: () => void) => {
      if (ultimoAviso.current === chave) return;
      ultimoAviso.current = chave;
      f();
    };
    if (b.formato === 'tempo' && b.limiteMin > 0) {
      const lim = b.limiteMin * 60;
      if (dec >= lim) fecharBloco({ tempoS: lim, estourou: true, voltas: parciais.length, parciais });
      else if (lim - dec <= 60 && lim - dec > 59) aviso('lim60', () => falar('Falta um minuto'));
    }
    if (b.formato === 'amrap') {
      const total = b.minutos * 60;
      if (dec >= total) {
        aviso('amrapfim', () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          falar('Tempo!', { interromper: true });
          setEtapa('amrapFim');
        });
      } else if (total - dec <= 3) aviso(`a${Math.ceil(total - dec)}`, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
      else if (total >= 180 && Math.floor(dec) > 0 && Math.floor(dec) % 60 === 0) aviso(`m${Math.floor(dec)}`, () => falar(`Faltam ${Math.round((total - dec) / 60)} minutos`));
    }
    if (b.formato === 'emom') {
      const total = b.rodadas * b.cadaS;
      if (dec >= total) return fecharBloco({ tempoS: total });
      const rodada = Math.floor(dec / b.cadaS);
      const resta = b.cadaS - (dec % b.cadaS);
      if (rodada > 0) {
        const m = b.movimentos[rodada % Math.max(1, b.movimentos.length)];
        aviso(`r${rodada}`, () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          falar(`Rodada ${rodada + 1}${m ? `. ${textoMovimento(m)}` : ''}`, { interromper: true });
        });
      }
      if (resta <= 3 && resta > 0) aviso(`r${rodada}b${Math.ceil(resta)}`, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    }
    if (b.formato === 'intervalo') {
      const ciclo = b.trabalhoS + b.descansoS;
      const total = b.voltas * ciclo - b.descansoS;
      if (dec >= total) return fecharBloco({ tempoS: total });
      const v = Math.floor(dec / ciclo);
      const dentro = dec % ciclo;
      const trabalho = dentro < b.trabalhoS;
      const resta = trabalho ? b.trabalhoS - dentro : ciclo - dentro;
      const m = b.movimentos[v % Math.max(1, b.movimentos.length)];
      aviso(`${v}${trabalho ? 't' : 'd'}`, () => {
        if (v === 0 && trabalho) return;
        Haptics.notificationAsync(trabalho ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
        falar(trabalho ? `Vai! ${m ? textoMovimento(m) : ''}` : 'Descansa', { interromper: true });
      });
      if (resta <= 3 && resta > 0) aviso(`${v}${trabalho ? 't' : 'd'}b${Math.ceil(resta)}`, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agora, etapa]);

  function terminarVolta() {
    if (!bloco) return;
    const novas = [...parciais, dec];
    setParciais(novas);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (novas.length >= bloco.voltas) {
      const tempos = novas.map((t, i) => t - (i > 0 ? novas[i - 1] : 0));
      fecharBloco({ tempoS: dec, voltas: novas.length, parciais: tempos });
    } else {
      falar(`Volta ${novas.length} em ${mmss(dec - (parciais.at(-1) ?? 0)).replace(':', ' e ')}. Volta ${novas.length + 1}!`, { interromper: true });
    }
  }

  function pausar() {
    if (pausadoEm) {
      setPausadoTotal((p) => p + (Date.now() - pausadoEm));
      setPausadoEm(null);
    } else setPausadoEm(Date.now());
  }

  function pularBloco() {
    Alert.alert('Pular este bloco?', 'Ele fica marcado como pulado.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Pular', style: 'destructive', onPress: () => fecharBloco({ tempoS: Math.round(dec), pulado: true }) },
    ]);
  }

  function encerrar() {
    Alert.alert('Encerrar o treino?', 'O que já foi feito fica salvo.', [
      { text: 'Continuar treinando', style: 'cancel' },
      {
        text: 'Encerrar',
        style: 'destructive',
        onPress: () => {
          setFimTotalS(Math.round((Date.now() - inicioTreino) / 1000));
          setEtapa('fim');
        },
      },
    ]);
  }

  async function salvar() {
    if (!gymId) return;
    setSalvando(true);
    const fim = new Date();
    const idSessao = Crypto.randomUUID();
    const feitos = blocos.filter((b) => resultados.some((r) => r.blocoId === b.id));
    let observacao = resumoBlocos(feitos.length ? feitos : blocos, resultados, fimTotalS);
    if (dupla.trim()) observacao += `\nEm dupla com ${dupla.trim()}`;
    if (nota.trim()) observacao += `\n${nota.trim()}`;
    const linha = {
      id: idSessao,
      gym_id: gymId,
      modalidade,
      treino_id: treinoDoPlano?.id ?? null,
      origem: 'app',
      iniciada_em: new Date(fim.getTime() - fimTotalS * 1000).toISOString(),
      concluida_em: fim.toISOString(),
      duracao_s: fimTotalS,
      sensacao,
      observacao,
      status: 'concluida',
    };
    const { error } = await supabase.from('sessoes').insert(linha);
    if (error && erroDeConexao(error.message)) {
      await guardarSessaoNaFila(linha);
      setSalvando(false);
      Alert.alert('Guardado no celular', 'Está sem internet. Sobe sozinho quando a conexão voltar.');
      router.replace('/');
      return;
    }
    setSalvando(false);
    if (error && error.code !== '23505') {
      Alert.alert('Não deu para salvar', error.message);
      return;
    }
    router.replace(`/sessao/concluido/${idSessao}`);
  }

  const totalPrevisto = useMemo(
    () => limparBlocos(blocos).reduce((t, b) => t + (b.formato === 'amrap' ? b.minutos * 60 : b.formato === 'emom' ? b.rodadas * b.cadaS : b.formato === 'intervalo' ? b.voltas * (b.trabalhoS + b.descansoS) : 0), 0),
    [blocos],
  );

  // ======================= TELAS =======================

  if (etapa === 'montar') {
    return (
      <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
        <BarraTopo titulo={treinoDoPlano ? treinoDoPlano.rotulo : `${info.nome} em blocos`} direita={<BotaoVoz />} />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
            {treinoDoPlano?.descricao ? (
              <View style={[estilos.aviso, { borderLeftColor: info.cor }]}>
                <Texto variante="rotulo" cor={info.cor}>
                  DO SEU PERSONAL
                </Texto>
                <Texto variante="corpo">{treinoDoPlano.descricao}</Texto>
              </View>
            ) : null}
            <EditorBlocos blocos={blocos} aoMudar={setBlocos} cor={info.cor} />
            <TextInput
              value={dupla}
              onChangeText={(t) => setDupla(t.slice(0, 40))}
              placeholder="Em dupla com (opcional)"
              placeholderTextColor={Cores.textoApagado}
              style={estilos.campo}
            />
            {totalPrevisto > 0 ? (
              <Texto variante="legenda">Relógio fixo dos blocos: {mmss(totalPrevisto)} (sem contar os blocos por tempo e livres).</Texto>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
        <View style={estilos.rodape}>
          <Botao titulo="Começar" cor={info.cor} onPress={comecarTreino} />
        </View>
      </SafeAreaView>
    );
  }

  if (etapa === 'fim') {
    return (
      <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          <Texto variante="rotulo" cor={info.cor}>
            TREINO FEITO
          </Texto>
          <Texto variante="display" cor={info.cor} style={{ fontSize: 64, lineHeight: 66 }}>
            {mmss(fimTotalS)}
          </Texto>
          <View style={{ gap: Espaco.sm }}>
            {blocos.map((b, i) => {
              const r = resultados.find((x) => x.blocoId === b.id);
              return (
                <View key={b.id} style={estilos.linhaResultado}>
                  <View style={{ flex: 1 }}>
                    <Texto variante="corpo" style={{ fontFamily: Fontes.textoSemi }}>
                      {nomeBloco(b, i)}
                    </Texto>
                    <Texto variante="legenda">{tituloFormato(b)}</Texto>
                    {r?.parciais && r.parciais.length > 1 ? (
                      <Texto variante="legenda">Voltas: {r.parciais.map((p) => mmss(p)).join(' · ')}</Texto>
                    ) : null}
                  </View>
                  <Texto variante="numero" cor={r && !r.pulado ? Cores.texto : Cores.textoApagado} style={{ fontSize: 22, lineHeight: 26 }}>
                    {r ? textoResultado(r) : '—'}
                  </Texto>
                </View>
              );
            })}
          </View>
          <Texto variante="rotulo">COMO FOI?</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {SENSACOES.map((s, i) => (
              <Pressable key={s} onPress={() => setSensacao(i + 1)} style={[estilos.chip, sensacao === i + 1 && { backgroundColor: info.cor, borderColor: info.cor }]}>
                <Texto variante="legenda" cor={sensacao === i + 1 ? Cores.preto : Cores.texto} style={{ fontFamily: Fontes.textoSemi }}>
                  {s}
                </Texto>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={nota}
            onChangeText={(t) => setNota(t.slice(0, 300))}
            placeholder="Anotação (opcional). Ex.: sled pesado, baixar carga"
            placeholderTextColor={Cores.textoApagado}
            multiline
            style={[estilos.campo, { minHeight: 70, paddingTop: 10 }]}
          />
        </ScrollView>
        <View style={estilos.rodape}>
          <Botao titulo={salvando ? 'Salvando...' : 'Salvar treino'} cor={info.cor} disabled={salvando} onPress={salvar} />
        </View>
      </SafeAreaView>
    );
  }

  if (!bloco) return null;

  // ---------- entre blocos ----------
  if (etapa === 'entre') {
    const anterior = resultados.at(-1);
    return (
      <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
        <View style={[estilos.conteudo, { flex: 1, justifyContent: 'center' }]}>
          {anterior ? (
            <Texto variante="corpo" cor={Cores.textoSecundario}>
              {anterior.nome}: {textoResultado(anterior)} ✓
            </Texto>
          ) : null}
          <Texto variante="rotulo" cor={info.cor} style={{ marginTop: Espaco.lg }}>
            PRÓXIMO · {idx + 1} DE {blocos.length}
          </Texto>
          <Texto variante="display" cor={info.cor} style={{ fontSize: 52, lineHeight: 56 }}>
            {nomeBloco(bloco, idx)}
          </Texto>
          <Texto variante="subtitulo">{tituloFormato(bloco)}</Texto>
          <View style={{ gap: 6, marginTop: Espaco.sm }}>
            {bloco.movimentos.map((m) => (
              <Texto key={m.id} variante="corpo" style={{ fontSize: 18 }}>
                • {textoMovimento(m)}
              </Texto>
            ))}
          </View>
          <Texto variante="legenda" style={{ marginTop: Espaco.md }}>
            Respira, arruma o material e toca em começar quando estiver pronto.
          </Texto>
        </View>
        <View style={estilos.rodape}>
          <Botao titulo={`Começar ${nomeBloco(bloco, idx)}`} cor={info.cor} onPress={() => iniciarBloco(bloco)} />
          <Pressable onPress={encerrar} hitSlop={10} style={{ alignSelf: 'center', paddingTop: Espaco.sm }}>
            <Texto variante="corpo" cor={Cores.textoSecundario}>
              Encerrar treino
            </Texto>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  // ---------- AMRAP: reps da volta incompleta ----------
  if (etapa === 'amrapFim') {
    return (
      <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
        <View style={[estilos.conteudo, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}>
          <Texto variante="rotulo" cor={info.cor}>
            TEMPO! {nomeBloco(bloco, idx).toUpperCase()}
          </Texto>
          <Texto variante="display" style={{ fontSize: 72, lineHeight: 76 }}>
            {voltasAmrap} voltas
          </Texto>
          <Texto variante="subtitulo" style={{ marginTop: Espaco.lg }}>
            + reps da volta que ficou pela metade
          </Texto>
          <View style={estilos.contador}>
            <Pressable onPress={() => setRepsExtra((r) => Math.max(0, r - 1))} style={estilos.contadorBotao}>
              <Texto variante="titulo">−</Texto>
            </Pressable>
            <Texto variante="numero" style={{ fontSize: 48, lineHeight: 52, minWidth: 90, textAlign: 'center' }}>
              {repsExtra}
            </Texto>
            <Pressable onPress={() => setRepsExtra((r) => r + 1)} style={estilos.contadorBotao}>
              <Texto variante="titulo">+</Texto>
            </Pressable>
          </View>
        </View>
        <View style={estilos.rodape}>
          <Botao titulo="Confirmar" cor={info.cor} onPress={() => fecharBloco({ tempoS: bloco.minutos * 60, voltas: voltasAmrap, reps: repsExtra })} />
        </View>
      </SafeAreaView>
    );
  }

  // ---------- bloco rodando ----------
  const contando = etapa === 'contagem';
  const falta3 = Math.max(1, Math.ceil((contagemAte - agora) / 1000));
  let relogio = mmss(dec);
  let rotuloRelogio = 'tempo';
  let destaqueMov: number | null = null; // índice do movimento da vez (EMOM / intervalo)
  let fase: string | null = null;
  let corFase = info.cor;
  if (bloco.formato === 'amrap') {
    relogio = mmss(bloco.minutos * 60 - dec);
    rotuloRelogio = 'faltam';
  } else if (bloco.formato === 'tempo' && bloco.limiteMin > 0) {
    rotuloRelogio = `limite ${bloco.limiteMin} min`;
  } else if (bloco.formato === 'emom') {
    const rodada = Math.min(bloco.rodadas - 1, Math.floor(dec / bloco.cadaS));
    relogio = mmss(bloco.cadaS - (dec % bloco.cadaS));
    rotuloRelogio = `rodada ${rodada + 1} de ${bloco.rodadas}`;
    destaqueMov = bloco.movimentos.length ? rodada % bloco.movimentos.length : null;
  } else if (bloco.formato === 'intervalo') {
    const ciclo = bloco.trabalhoS + bloco.descansoS;
    const v = Math.min(bloco.voltas - 1, Math.floor(dec / ciclo));
    const dentro = dec % ciclo;
    const trabalho = dentro < bloco.trabalhoS;
    relogio = mmss(trabalho ? bloco.trabalhoS - dentro : ciclo - dentro);
    rotuloRelogio = `volta ${v + 1} de ${bloco.voltas}`;
    fase = trabalho ? 'TRABALHO' : 'DESCANSO';
    corFase = trabalho ? info.cor : Cores.textoSecundario;
    destaqueMov = bloco.movimentos.length ? v % bloco.movimentos.length : null;
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top', 'bottom']}>
      <View style={estilos.topoRodando}>
        <Pressable onPress={encerrar} hitSlop={10}>
          <Texto variante="corpo" cor={Cores.textoSecundario}>
            Encerrar
          </Texto>
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Texto variante="legenda">
            {idx + 1} de {blocos.length}
          </Texto>
          <BotaoVoz />
        </View>
        <Pressable onPress={pularBloco} hitSlop={10}>
          <Texto variante="corpo" cor={Cores.textoSecundario}>
            Pular
          </Texto>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[estilos.conteudo, { paddingTop: Espaco.sm }]}>
        <Texto variante="rotulo" cor={info.cor}>
          {nomeBloco(bloco, idx).toUpperCase()} · {tituloFormato(bloco).toUpperCase()}
        </Texto>

        <View style={{ alignItems: 'center', marginVertical: Espaco.md }}>
          {fase ? (
            <Texto variante="titulo" cor={corFase}>
              {fase}
            </Texto>
          ) : null}
          <Texto variante="display" cor={contando ? info.cor : Cores.texto} style={{ fontSize: 104, lineHeight: 108 }}>
            {contando ? falta3 : relogio}
          </Texto>
          <Texto variante="legenda">{contando ? 'prepara' : rotuloRelogio}</Texto>
        </View>

        {bloco.formato === 'tempo' && bloco.voltas > 1 ? (
          <Texto variante="subtitulo" cor={info.cor} style={{ textAlign: 'center' }}>
            VOLTA {Math.min(bloco.voltas, parciais.length + 1)} DE {bloco.voltas}
          </Texto>
        ) : null}
        {bloco.formato === 'amrap' ? (
          <Texto variante="subtitulo" cor={info.cor} style={{ textAlign: 'center' }}>
            {voltasAmrap} {voltasAmrap === 1 ? 'VOLTA' : 'VOLTAS'}
          </Texto>
        ) : null}

        <View style={{ gap: 6 }}>
          {bloco.movimentos.map((m, i) => {
            const vez = destaqueMov === i;
            return (
              <View key={m.id} style={[estilos.mov, vez && { borderColor: corFase, backgroundColor: Cores.superficieAlta }]}>
                <Texto variante={vez ? 'subtitulo' : 'corpo'} style={vez ? { fontSize: 24, lineHeight: 28 } : { fontSize: 18 }}>
                  {textoMovimento(m)}
                </Texto>
              </View>
            );
          })}
          {bloco.texto ? <Texto variante="legenda">{bloco.texto}</Texto> : null}
        </View>

        {parciais.length > 0 ? (
          <Texto variante="legenda" style={{ textAlign: 'center' }}>
            Voltas: {parciais.map((p, i) => mmss(p - (i > 0 ? parciais[i - 1] : 0))).join(' · ')}
          </Texto>
        ) : null}
      </ScrollView>

      {!contando ? (
        <View style={estilos.rodape}>
          {bloco.formato === 'tempo' ? (
            <Pressable onPress={terminarVolta} style={[estilos.botaoGrande, { backgroundColor: info.cor }]}>
              <Texto variante="display" cor={Cores.preto} style={{ fontSize: 34, lineHeight: 38 }}>
                {parciais.length + 1 >= bloco.voltas ? 'TERMINEI' : 'TERMINEI A VOLTA'}
              </Texto>
            </Pressable>
          ) : bloco.formato === 'amrap' ? (
            <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
              <Pressable onPress={() => setVoltasAmrap((v) => Math.max(0, v - 1))} style={[estilos.botaoGrande, { flex: 1, backgroundColor: Cores.superficie }]}>
                <Texto variante="display" style={{ fontSize: 34, lineHeight: 38 }}>
                  −1
                </Texto>
              </Pressable>
              <Pressable
                onPress={() => {
                  setVoltasAmrap((v) => v + 1);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                }}
                style={[estilos.botaoGrande, { flex: 3, backgroundColor: info.cor }]}>
                <Texto variante="display" cor={Cores.preto} style={{ fontSize: 34, lineHeight: 38 }}>
                  +1 VOLTA
                </Texto>
              </Pressable>
            </View>
          ) : bloco.formato === 'livre' ? (
            <Pressable onPress={() => fecharBloco({ tempoS: Math.round(dec) })} style={[estilos.botaoGrande, { backgroundColor: info.cor }]}>
              <Texto variante="display" cor={Cores.preto} style={{ fontSize: 34, lineHeight: 38 }}>
                FEITO
              </Texto>
            </Pressable>
          ) : null}
          <Pressable onPress={pausar} hitSlop={10} style={{ alignSelf: 'center', paddingTop: Espaco.sm }}>
            <Texto variante="corpo" cor={pausadoEm ? info.cor : Cores.textoSecundario}>
              {pausadoEm ? '▶ Continuar' : 'Pausar'}
            </Texto>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: Cores.fundo },
  conteudo: { padding: Espaco.lg, gap: Espaco.md, paddingBottom: Espaco.xl * 2 },
  rodape: { paddingHorizontal: Espaco.lg, paddingTop: Espaco.sm, paddingBottom: Espaco.xs, borderTopWidth: 1, borderTopColor: Cores.borda },
  campo: {
    minHeight: 48,
    borderRadius: Raio.md,
    backgroundColor: Cores.superficie,
    paddingHorizontal: 14,
    color: Cores.texto,
    fontFamily: Fontes.texto,
    fontSize: 16,
  },
  aviso: { backgroundColor: Cores.superficie, borderRadius: Raio.md, borderLeftWidth: 4, padding: Espaco.md, gap: 4 },
  topoRodando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Espaco.lg, paddingVertical: Espaco.sm },
  mov: { borderRadius: Raio.md, borderWidth: 1.5, borderColor: Cores.borda, paddingHorizontal: Espaco.md, paddingVertical: 12 },
  botaoGrande: { minHeight: 92, borderRadius: Raio.lg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Espaco.md },
  linhaResultado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espaco.md,
    backgroundColor: Cores.superficie,
    borderRadius: Raio.md,
    padding: Espaco.md,
  },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: Raio.pilula, borderWidth: 1.5, borderColor: Cores.borda, justifyContent: 'center' },
  contador: { flexDirection: 'row', alignItems: 'center', gap: Espaco.lg, marginTop: Espaco.md },
  contadorBotao: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: Cores.borda, alignItems: 'center', justifyContent: 'center' },
});
