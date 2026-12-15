import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Botao } from '@/components/botao';
import { Texto } from '@/components/texto';
import { Cores, Espaco, Fontes, Raio } from '@/constants/theme';
import {
  EXPLICA_FORMATO,
  lerTexto,
  NOMES_FORMATO,
  nomeBloco,
  novoBloco,
  novoMovimento,
  tituloFormato,
  UNIDADES,
  type Bloco,
  type FormatoBloco,
  type Movimento,
  type Unidade,
} from '@/lib/blocos';

// Montar um treino Hybrid/Cross em blocos, como no quadro da aula. Cada bloco tem um formato
// (Livre, Por tempo, AMRAP, EMOM, Intervalo) e os movimentos (quantidade, unidade, nome, carga).
// "Colar treino": cola o texto do WhatsApp e os blocos se montam sozinhos.
// Usado pelo personal (plano) e pelo aluno (treino por conta própria).

const FORMATOS: FormatoBloco[] = ['tempo', 'amrap', 'emom', 'intervalo', 'livre'];

const RAPIDOS: Partial<Movimento>[] = [
  { nome: 'Corrida', qtd: 1, unidade: 'km' },
  { nome: 'Corrida', qtd: 400, unidade: 'm' },
  { nome: 'SkiErg', qtd: 1000, unidade: 'm' },
  { nome: 'Remo', qtd: 1000, unidade: 'm' },
  { nome: 'Air bike', qtd: 15, unidade: 'cal' },
  { nome: 'Sled push', qtd: 50, unidade: 'm' },
  { nome: 'Sled pull', qtd: 50, unidade: 'm' },
  { nome: 'Burpee broad jump', qtd: 80, unidade: 'm' },
  { nome: 'Farmer carry', qtd: 200, unidade: 'm' },
  { nome: 'Avanço com saco', qtd: 100, unidade: 'm' },
  { nome: 'Wall ball', qtd: 20, unidade: 'reps' },
  { nome: 'Burpee', qtd: 10, unidade: 'reps' },
  { nome: 'Kettlebell swing', qtd: 15, unidade: 'reps' },
  { nome: 'Box jump', qtd: 12, unidade: 'reps' },
];

const EXEMPLO = `Aquecimento
10 min trote leve

EMOM 12
12 wall ball 9kg
15 cal remo
10 burpee

Por tempo 3 voltas (limite 25)
1 km corrida
50m sled push 100kg
20 avanço`;

const numero = (t: string) => {
  const v = Number(t.replace(',', '.').replace(/[^0-9.]/g, ''));
  return Number.isFinite(v) ? v : 0;
};

function CampoNumero({ rotulo, valor, aoMudar, sufixo }: { rotulo: string; valor: number; aoMudar: (v: number) => void; sufixo?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
      <Texto variante="legenda">{rotulo}</Texto>
      <View style={estilos.numeroCaixa}>
        <TextInput
          value={valor ? String(valor) : ''}
          onChangeText={(t) => aoMudar(numero(t))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={Cores.textoApagado}
          style={[estilos.campo, { flex: 1, minWidth: 0, textAlign: 'center' }]}
        />
        {sufixo ? (
          <Texto variante="legenda" style={{ paddingHorizontal: 6 }}>
            {sufixo}
          </Texto>
        ) : null}
      </View>
    </View>
  );
}

export function EditorBlocos({ blocos, aoMudar, cor = Cores.verde }: { blocos: Bloco[]; aoMudar: (b: Bloco[]) => void; cor?: string }) {
  const [colando, setColando] = useState(false);
  const [texto, setTexto] = useState('');
  const [aberto, setAberto] = useState<string | null>(blocos[0]?.id ?? null);

  const mudarBloco = (id: string, parte: Partial<Bloco>) => aoMudar(blocos.map((b) => (b.id === id ? { ...b, ...parte } : b)));
  const mudarMov = (b: Bloco, mid: string, parte: Partial<Movimento>) =>
    mudarBloco(b.id, { movimentos: b.movimentos.map((m) => (m.id === mid ? { ...m, ...parte } : m)) });
  const moverBloco = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= blocos.length) return;
    const nova = [...blocos];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    aoMudar(nova);
  };
  const moverMov = (b: Bloco, i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= b.movimentos.length) return;
    const nova = [...b.movimentos];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    mudarBloco(b.id, { movimentos: nova });
  };

  function montarDoTexto() {
    const novos = lerTexto(texto);
    if (novos.length === 0) {
      Alert.alert('Não achei nenhum movimento', 'Escreva um movimento por linha. Ex.: "12 wall ball 9kg".');
      return;
    }
    const aplicar = (lista: Bloco[]) => {
      aoMudar(lista);
      setAberto(novos[0].id);
      setColando(false);
      setTexto('');
    };
    if (blocos.length === 0) return aplicar(novos);
    Alert.alert('Já tem blocos montados', 'O que fazer com o texto colado?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Adicionar no fim', onPress: () => aplicar([...blocos, ...novos]) },
      { text: 'Trocar tudo', style: 'destructive', onPress: () => aplicar(novos) },
    ]);
  }

  function adicionarBloco() {
    const b = novoBloco('tempo');
    aoMudar([...blocos, b]);
    setAberto(b.id);
  }

  return (
    <View style={{ gap: Espaco.md }}>
      <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
        <Pressable onPress={() => setColando(true)} style={[estilos.botaoTopo, { borderColor: cor }]}>
          <Texto variante="corpo" cor={cor} style={{ fontFamily: Fontes.textoSemi }}>
            📋 Colar treino
          </Texto>
        </Pressable>
        <Pressable onPress={adicionarBloco} style={estilos.botaoTopo}>
          <Texto variante="corpo" style={{ fontFamily: Fontes.textoSemi }}>
            + Bloco
          </Texto>
        </Pressable>
      </View>

      {blocos.length === 0 ? (
        <Texto variante="legenda">
          Cole o treino do jeito que você escreve no WhatsApp ou monte bloco por bloco. Ex.: Aquecimento → EMOM 12 → Por tempo 3 voltas.
        </Texto>
      ) : null}

      {blocos.map((b, i) => {
        const estaAberto = aberto === b.id;
        return (
          <View key={b.id} style={[estilos.bloco, estaAberto && { borderColor: cor }]}>
            <Pressable onPress={() => setAberto(estaAberto ? null : b.id)} style={estilos.blocoTopo}>
              <View style={{ flex: 1 }}>
                <Texto variante="subtitulo" style={{ fontSize: 18, lineHeight: 22 }}>
                  {nomeBloco(b, i)}
                </Texto>
                <Texto variante="legenda" cor={cor}>
                  {tituloFormato(b)} · {b.movimentos.length} {b.movimentos.length === 1 ? 'movimento' : 'movimentos'}
                </Texto>
              </View>
              <Pressable onPress={() => moverBloco(i, -1)} hitSlop={6} style={estilos.acao}>
                <Texto variante="corpo" cor={i === 0 ? Cores.textoApagado : Cores.texto}>
                  ↑
                </Texto>
              </Pressable>
              <Pressable onPress={() => moverBloco(i, 1)} hitSlop={6} style={estilos.acao}>
                <Texto variante="corpo" cor={i === blocos.length - 1 ? Cores.textoApagado : Cores.texto}>
                  ↓
                </Texto>
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert(`Tirar ${nomeBloco(b, i)}?`, undefined, [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Tirar', style: 'destructive', onPress: () => aoMudar(blocos.filter((x) => x.id !== b.id)) },
                  ])
                }
                hitSlop={6}
                style={estilos.acao}>
                <Texto variante="corpo" cor={Cores.perigo}>
                  ✕
                </Texto>
              </Pressable>
            </Pressable>

            {!estaAberto ? (
              b.movimentos.length ? (
                <Texto variante="legenda" numberOfLines={2}>
                  {b.movimentos.map((m) => [m.qtd != null ? `${m.qtd}${m.unidade === 'reps' ? '' : ` ${m.unidade}`}` : '', m.nome].filter(Boolean).join(' ')).join(' · ')}
                </Texto>
              ) : null
            ) : (
              <View style={{ gap: Espaco.sm }}>
                <TextInput
                  value={b.nome}
                  onChangeText={(t) => mudarBloco(b.id, { nome: t.slice(0, 30) })}
                  placeholder={`Nome (ex.: Aquecimento, Bloco ${String.fromCharCode(65 + i)})`}
                  placeholderTextColor={Cores.textoApagado}
                  style={estilos.campo}
                />

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
                  {FORMATOS.map((f) => {
                    const on = b.formato === f;
                    return (
                      <Pressable key={f} onPress={() => mudarBloco(b.id, { formato: f })} style={[estilos.chip, on && { backgroundColor: cor, borderColor: cor }]}>
                        <Texto variante="legenda" cor={on ? Cores.preto : Cores.texto} style={{ fontFamily: Fontes.textoSemi }}>
                          {NOMES_FORMATO[f]}
                        </Texto>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Texto variante="legenda">{EXPLICA_FORMATO[b.formato]}</Texto>

                {b.formato === 'tempo' ? (
                  <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
                    <CampoNumero rotulo="Voltas" valor={b.voltas} aoMudar={(v) => mudarBloco(b.id, { voltas: v })} />
                    <CampoNumero rotulo="Limite (0 = sem)" valor={b.limiteMin} sufixo="min" aoMudar={(v) => mudarBloco(b.id, { limiteMin: v })} />
                  </View>
                ) : b.formato === 'amrap' ? (
                  <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
                    <CampoNumero rotulo="Duração" valor={b.minutos} sufixo="min" aoMudar={(v) => mudarBloco(b.id, { minutos: v })} />
                    <View style={{ flex: 1 }} />
                  </View>
                ) : b.formato === 'emom' ? (
                  <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
                    <CampoNumero rotulo="Rodadas" valor={b.rodadas} aoMudar={(v) => mudarBloco(b.id, { rodadas: v })} />
                    <CampoNumero rotulo="A cada" valor={b.cadaS} sufixo="s" aoMudar={(v) => mudarBloco(b.id, { cadaS: v })} />
                  </View>
                ) : b.formato === 'intervalo' ? (
                  <View style={{ flexDirection: 'row', gap: Espaco.sm }}>
                    <CampoNumero rotulo="Trabalho" valor={b.trabalhoS} sufixo="s" aoMudar={(v) => mudarBloco(b.id, { trabalhoS: v })} />
                    <CampoNumero rotulo="Descanso" valor={b.descansoS} sufixo="s" aoMudar={(v) => mudarBloco(b.id, { descansoS: v })} />
                    <CampoNumero rotulo="Voltas" valor={b.voltas} aoMudar={(v) => mudarBloco(b.id, { voltas: v })} />
                  </View>
                ) : null}

                <Texto variante="rotulo" style={{ marginTop: 4 }}>
                  MOVIMENTOS
                </Texto>
                {b.movimentos.map((m, mi) => (
                  <View key={m.id} style={estilos.mov}>
                    <TextInput
                      value={m.qtd != null ? String(m.qtd).replace('.', ',') : ''}
                      onChangeText={(t) => mudarMov(b, m.id, { qtd: t.trim() ? numero(t) : null })}
                      keyboardType="decimal-pad"
                      placeholder="qtd"
                      placeholderTextColor={Cores.textoApagado}
                      style={[estilos.campo, { width: 54, textAlign: 'center', paddingHorizontal: 4 }]}
                    />
                    <Pressable
                      onPress={() => mudarMov(b, m.id, { unidade: UNIDADES[(UNIDADES.indexOf(m.unidade) + 1) % UNIDADES.length] as Unidade })}
                      style={estilos.unidade}
                      hitSlop={4}>
                      <Texto variante="legenda" cor={Cores.texto} style={{ fontFamily: Fontes.textoSemi }}>
                        {m.unidade}
                      </Texto>
                    </Pressable>
                    <TextInput
                      value={m.nome}
                      onChangeText={(t) => mudarMov(b, m.id, { nome: t.slice(0, 40) })}
                      placeholder="Movimento"
                      placeholderTextColor={Cores.textoApagado}
                      style={[estilos.campo, { flex: 1, minWidth: 0 }]}
                    />
                    <TextInput
                      value={m.kg != null ? String(m.kg).replace('.', ',') : ''}
                      onChangeText={(t) => mudarMov(b, m.id, { kg: t.trim() ? numero(t) : null })}
                      keyboardType="decimal-pad"
                      placeholder="kg"
                      placeholderTextColor={Cores.textoApagado}
                      style={[estilos.campo, { width: 48, textAlign: 'center', paddingHorizontal: 4 }]}
                    />
                    <View>
                      <Pressable onPress={() => moverMov(b, mi, -1)} hitSlop={4} style={estilos.acaoMini}>
                        <Texto variante="legenda" cor={mi === 0 ? Cores.textoApagado : Cores.texto}>
                          ↑
                        </Texto>
                      </Pressable>
                      <Pressable onPress={() => mudarBloco(b.id, { movimentos: b.movimentos.filter((x) => x.id !== m.id) })} hitSlop={4} style={estilos.acaoMini}>
                        <Texto variante="legenda" cor={Cores.perigo}>
                          ✕
                        </Texto>
                      </Pressable>
                    </View>
                  </View>
                ))}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }} keyboardShouldPersistTaps="handled">
                  <Pressable onPress={() => mudarBloco(b.id, { movimentos: [...b.movimentos, novoMovimento()] })} style={[estilos.chip, { borderColor: cor }]}>
                    <Texto variante="legenda" cor={cor}>
                      + Outro
                    </Texto>
                  </Pressable>
                  {RAPIDOS.map((r) => (
                    <Pressable
                      key={`${r.nome}-${r.qtd}`}
                      onPress={() => mudarBloco(b.id, { movimentos: [...b.movimentos, novoMovimento(r)] })}
                      style={estilos.chip}>
                      <Texto variante="legenda" cor={Cores.texto}>
                        + {r.nome} {r.qtd}
                        {r.unidade === 'reps' ? '' : ` ${r.unidade}`}
                      </Texto>
                    </Pressable>
                  ))}
                </ScrollView>
                <TextInput
                  value={b.texto}
                  onChangeText={(t) => mudarBloco(b.id, { texto: t.slice(0, 300) })}
                  placeholder="Observação do bloco (opcional). Ex.: pace confortável, pegada neutra"
                  placeholderTextColor={Cores.textoApagado}
                  multiline
                  style={[estilos.campo, { minHeight: 44, paddingTop: 10 }]}
                />
              </View>
            )}
          </View>
        );
      })}

      <Modal visible={colando} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setColando(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: Cores.fundo }} edges={['top', 'bottom']}>
          <View style={estilos.modalTopo}>
            <Pressable onPress={() => setColando(false)} hitSlop={10}>
              <Texto variante="corpo" cor={Cores.textoSecundario}>
                Cancelar
              </Texto>
            </Pressable>
            <Texto variante="subtitulo">Colar treino</Texto>
            <Pressable onPress={() => setTexto(EXEMPLO)} hitSlop={10}>
              <Texto variante="corpo" cor={cor}>
                Exemplo
              </Texto>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: Espaco.lg, gap: Espaco.md }} keyboardShouldPersistTaps="handled">
            <Texto variante="legenda">
              Cole do WhatsApp ou escreva. Um título por bloco (Aquecimento, EMOM 12, AMRAP 10, Por tempo 3 voltas, Tabata, 40/20 x 8) e um movimento
              por linha (12 wall ball 9kg, 1 km corrida, 15 cal remo). Depois dá para ajustar.
            </Texto>
            <TextInput
              value={texto}
              onChangeText={setTexto}
              multiline
              autoFocus
              placeholder={EXEMPLO}
              placeholderTextColor={Cores.textoApagado}
              style={[estilos.campo, { minHeight: 280, paddingTop: 12, textAlignVertical: 'top', fontSize: 16 }]}
            />
            <Botao titulo="Montar blocos" cor={cor} disabled={!texto.trim()} style={!texto.trim() && { opacity: 0.4 }} onPress={montarDoTexto} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  botaoTopo: {
    flex: 1,
    minHeight: 48,
    borderRadius: Raio.md,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloco: {
    backgroundColor: Cores.superficie,
    borderRadius: Raio.lg,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    padding: Espaco.md,
    gap: Espaco.sm,
  },
  blocoTopo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  acao: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  acaoMini: { width: 26, height: 22, alignItems: 'center', justifyContent: 'center' },
  campo: {
    minHeight: 42,
    borderRadius: 8,
    backgroundColor: Cores.superficieAlta,
    paddingHorizontal: 10,
    color: Cores.texto,
    fontFamily: Fontes.texto,
    fontSize: 15,
  },
  numeroCaixa: { flexDirection: 'row', alignItems: 'center', backgroundColor: Cores.superficieAlta, borderRadius: 8 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Raio.pilula,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    justifyContent: 'center',
  },
  mov: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  unidade: {
    width: 40,
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Espaco.lg,
    paddingVertical: Espaco.md,
    borderBottomWidth: 1,
    borderBottomColor: Cores.borda,
  },
});
