import type { ComponentRef, Ref } from 'react';
import { type LayoutChangeEvent, View, type TextStyle } from 'react-native';

import { Logo } from '@/components/logo';
import { Texto } from '@/components/texto';
import { Cores, infoModalidade } from '@/constants/theme';
import type { ResumoSessao } from '@/lib/sessao-resumo';
import { semTempos } from '@/lib/timer';

// O selo do treino que vai para o Story. Quatro modelos, três cores e três fundos.
// Sem fundo ele sai transparente (adesivo). Nunca mostra peso corporal.

export type ModeloSelo = 'numeros' | 'faixa' | 'lista' | 'marca';
export type CorSelo = 'branco' | 'preto' | 'fitone';
export type FundoSelo = 'nenhum' | 'escuro' | 'claro';

export const MODELOS: { id: ModeloSelo; nome: string }[] = [
  { id: 'numeros', nome: 'Números' },
  { id: 'faixa', nome: 'Faixa' },
  { id: 'lista', nome: 'Lista' },
  { id: 'marca', nome: 'Só a marca' },
];

/** Cores que dá para ler em cada fundo (branco some no fundo claro, preto some no escuro). */
export function coresPermitidas(fundo: FundoSelo): CorSelo[] {
  if (fundo === 'claro') return ['preto', 'fitone'];
  if (fundo === 'escuro') return ['branco', 'fitone'];
  return ['branco', 'preto', 'fitone'];
}

type Props = {
  resumo: ResumoSessao;
  modelo: ModeloSelo;
  cor: CorSelo;
  fundo: FundoSelo;
  mostrarTempo: boolean;
  e: number; // escala: 1 = selo pensado para 360 px de largura
  sombra?: boolean; // por cima de foto, sem fundo: sombra nas letras
  onLayout?: (ev: LayoutChangeEvent) => void;
  ref?: Ref<ComponentRef<typeof View>>; // para capturar a imagem
};

type Numero = { rotulo: string; partes: { n: string; u?: string }[]; destaque?: boolean };

const SENSACOES = ['Muito leve', 'Leve', 'Na medida', 'Pesado', 'No limite'];

function mmss(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, '0')}`;
}

function partesDuracao(s: number): { n: string; u?: string }[] {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  if (h > 0) return [{ n: String(h), u: 'h' }, { n: String(m).padStart(2, '0'), u: 'min' }];
  if (m > 0) return [{ n: String(m), u: 'min' }, { n: String(ss), u: 's' }];
  return [{ n: String(ss), u: 's' }];
}

function numerosDoTreino(r: ResumoSessao, mostrarTempo: boolean): Numero[] {
  const musculacao = r.series > 0;
  const lista: Numero[] = [];
  if (mostrarTempo && r.duracaoS > 0) lista.push({ rotulo: 'Duração', partes: partesDuracao(r.duracaoS) });
  if (r.distanciaM) {
    lista.push({ rotulo: 'Distância', partes: [{ n: (r.distanciaM / 1000).toFixed(2).replace('.', ','), u: 'km' }] });
    if (mostrarTempo && r.distanciaM >= 200 && r.duracaoS > 0) {
      const pace = r.duracaoS / (r.distanciaM / 1000);
      lista.push({ rotulo: 'Ritmo', partes: [{ n: mmss(pace), u: '/km' }] });
    }
  }
  if (musculacao && r.volumeKg > 0) lista.push({ rotulo: 'Volume', partes: [{ n: Math.round(r.volumeKg).toLocaleString('pt-BR'), u: 'kg' }] });
  if (musculacao) lista.push({ rotulo: 'Séries', partes: [{ n: String(r.series) }] });
  if (r.recordes.length > 0) lista.push({ rotulo: r.recordes.length === 1 ? 'Recorde' : 'Recordes', partes: [{ n: String(r.recordes.length) }], destaque: true });
  if (!musculacao && !r.distanciaM && r.sensacao) lista.push({ rotulo: 'Como foi', partes: [{ n: SENSACOES[r.sensacao - 1] }] });
  return lista;
}

type Linha = { esq: string; dir?: string; extra?: boolean };

function linhasDoTreino(r: ResumoSessao, mostrarTempo: boolean): { titulo?: string; linhas: Linha[] } {
  if (r.exercicios.length > 0) {
    return {
      linhas: r.exercicios.map((x) => ({
        esq: x.nome,
        dir:
          x.kg > 0
            ? `${x.reps} × ${x.kg.toLocaleString('pt-BR')} kg`
            : x.tempoS > 0
              ? `${x.tempoS} s`
              : x.reps > 0
                ? `${x.reps} reps`
                : undefined,
      })),
    };
  }
  if (r.parciaisKm.length > 0 && mostrarTempo) {
    return { linhas: r.parciaisKm.map((s, i) => ({ esq: `Km ${i + 1}`, dir: mmss(s) })) };
  }
  if (r.observacao) {
    const texto = mostrarTempo ? r.observacao : semTempos(r.observacao);
    const [primeira, segunda, ...resto] = texto.split('\n');
    const estacoes = (segunda ?? '').split(' · ').filter(Boolean);
    const linhas: Linha[] = estacoes.map((t) => {
      const m = t.match(/^(.*?)\s+(\d{1,2}:\d{2}(?::\d{2})?|–)$/);
      return m ? { esq: m[1], dir: m[2] } : { esq: t };
    });
    resto.filter((l) => l.startsWith('Em dupla')).forEach((l) => linhas.push({ esq: l, extra: true }));
    return { titulo: primeira, linhas };
  }
  return { linhas: [] };
}

export function SeloTreino({ resumo, modelo, cor, fundo, mostrarTempo, e, sombra, onLayout, ref }: Props) {
  const claro = fundo === 'claro';
  const txt = cor === 'preto' ? Cores.preto : cor === 'branco' ? Cores.branco : claro ? Cores.preto : Cores.branco;
  const destaque = cor === 'fitone' ? (claro ? '#2f6b00' : Cores.verde) : txt;
  const apagado = txt === Cores.preto ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.72)';
  const logoFundo = txt === Cores.preto ? 'claro' : 'escuro';
  const sb: TextStyle | null =
    sombra && fundo === 'nenhum'
      ? {
          textShadowColor: txt === Cores.preto ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.85)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 8 * e,
        }
      : null;
  const caixa =
    fundo === 'escuro'
      ? { backgroundColor: 'rgba(12,13,12,0.94)' }
      : fundo === 'claro'
        ? { backgroundColor: '#ffffff' }
        : null;

  const info = infoModalidade(resumo.modalidade);
  const numeros = numerosDoTreino(resumo, mostrarTempo);
  const curto = resumo.rotulo.length <= 2;
  const nomeExtra = resumo.nome && resumo.nome.toUpperCase() !== resumo.rotulo ? resumo.nome : '';

  const numeroGrande = (x: Numero, tam: number) => (
    <Texto variante="numero" cor={x.destaque ? destaque : txt} numberOfLines={1} style={[{ fontSize: tam * e, lineHeight: tam * 1.05 * e }, sb]}>
      {x.partes.map((p, i) => (
        <Texto key={i} variante="numero" cor={x.destaque ? destaque : txt} style={{ fontSize: tam * e }}>
          {p.n}
          {p.u ? (
            <Texto variante="corpo" cor={x.destaque ? destaque : txt} style={{ fontSize: tam * 0.42 * e, fontFamily: 'Archivo_600SemiBold' }}>
              {p.u}
              {i < x.partes.length - 1 ? ' ' : ''}
            </Texto>
          ) : null}
        </Texto>
      ))}
    </Texto>
  );

  // tamanho da palavra grande: encolhe pelo número de letras para nunca cortar
  const rotulo = (tam: number, larguraMax: number) => {
    const t = Math.min(tam, larguraMax / Math.max(1, resumo.rotulo.length * 0.5));
    return (
      <Texto
        variante="display"
        cor={destaque}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[{ fontSize: t * e, lineHeight: t * 0.98 * e }, sb]}>
        {resumo.rotulo}
      </Texto>
    );
  };

  const rodape = (
    <Texto variante="legenda" cor={apagado} style={[{ fontSize: 11 * e, lineHeight: 15 * e, letterSpacing: 0.5 }, sb]}>
      Fit One Manaus · Vila da Prata
    </Texto>
  );

  const base = { borderRadius: 22 * e, ...caixa };

  // ---------- Faixa: tudo numa linha ----------
  if (modelo === 'faixa') {
    return (
      <View
        ref={ref}
        collapsable={false}
        onLayout={onLayout}
        style={[base, { width: 340 * e, paddingVertical: 14 * e, paddingHorizontal: 16 * e, gap: 10 * e }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * e }}>
          <Logo largura={64 * e} comCidade={false} fundo={logoFundo} />
          <View style={{ flex: 1 }}>{rotulo(34, 230)}</View>
        </View>
        {numeros.length > 0 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 * e }}>
            {numeros.slice(0, 3).map((x) => (
              <View key={x.rotulo} style={{ flexShrink: 1 }}>
                <Texto variante="legenda" cor={apagado} style={[{ fontSize: 11 * e, lineHeight: 14 * e }, sb]}>
                  {x.rotulo}
                </Texto>
                {numeroGrande(x, 24)}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  // ---------- Só a marca ----------
  if (modelo === 'marca') {
    return (
      <View
        ref={ref}
        collapsable={false}
        onLayout={onLayout}
        style={[base, { width: 300 * e, alignItems: 'center', gap: 6 * e, paddingVertical: 20 * e, paddingHorizontal: 16 * e }]}>
        <Logo largura={110 * e} comCidade={false} fundo={logoFundo} />
        <View style={{ maxWidth: 270 * e, marginTop: 4 * e }}>{rotulo(curto ? 150 : 90, 260)}</View>
        {nomeExtra ? (
          <Texto variante="subtitulo" cor={txt} numberOfLines={2} style={[{ fontSize: 20 * e, lineHeight: 24 * e, textAlign: 'center' }, sb]}>
            {nomeExtra}
          </Texto>
        ) : null}
        <View style={{ borderColor: destaque, borderWidth: 1.5 * e, borderRadius: 99, paddingHorizontal: 12 * e, paddingVertical: 4 * e, marginTop: 4 * e }}>
          <Texto variante="subtitulo" cor={txt} style={[{ fontSize: 13 * e, lineHeight: 17 * e, letterSpacing: 1 }, sb]}>
            {info.nome}
          </Texto>
        </View>
      </View>
    );
  }

  // ---------- Lista: cada exercício com a melhor série (ou estações, ou km) ----------
  if (modelo === 'lista') {
    const { titulo, linhas } = linhasDoTreino(resumo, mostrarTempo);
    const max = 12;
    const mostradas = linhas.slice(0, max);
    const rodapeNumeros = numeros.filter((x) => x.rotulo !== 'Séries').slice(0, 2);
    return (
      <View
        ref={ref}
        collapsable={false}
        onLayout={onLayout}
        style={[base, { width: 330 * e, paddingVertical: 18 * e, paddingHorizontal: 18 * e, gap: 8 * e }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 * e }}>
          <View style={{ flex: 1 }}>{rotulo(40, 210)}</View>
          <Logo largura={58 * e} comCidade={false} fundo={logoFundo} />
        </View>
        {nomeExtra ? (
          <Texto variante="subtitulo" cor={txt} numberOfLines={2} style={[{ fontSize: 15 * e, lineHeight: 19 * e }, sb]}>
            {nomeExtra}
          </Texto>
        ) : null}
        {titulo ? (
          <Texto variante="legenda" cor={apagado} numberOfLines={1} style={[{ fontSize: 12 * e, lineHeight: 16 * e }, sb]}>
            {titulo}
          </Texto>
        ) : null}
        {mostradas.length > 0 ? (
          <View style={{ gap: 7 * e, marginTop: 2 * e }}>
            {resumo.exercicios.length > 0 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Texto variante="legenda" cor={apagado} style={[{ fontSize: 10 * e, lineHeight: 13 * e }, sb]}>
                  Exercício
                </Texto>
                <Texto variante="legenda" cor={apagado} style={[{ fontSize: 10 * e, lineHeight: 13 * e }, sb]}>
                  Melhor série
                </Texto>
              </View>
            ) : null}
            {mostradas.map((l, i) =>
              l.extra ? (
                <Texto key={i} variante="legenda" cor={apagado} style={[{ fontSize: 12 * e, lineHeight: 16 * e }, sb]}>
                  {l.esq}
                </Texto>
              ) : (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 * e }}>
                <Texto variante="legenda" cor={apagado} style={[{ fontSize: 12 * e, lineHeight: 16 * e, width: 16 * e }, sb]}>
                  {i + 1}
                </Texto>
                <Texto variante="corpo" cor={txt} numberOfLines={1} style={[{ flex: 1, fontSize: 14 * e, lineHeight: 18 * e, fontFamily: 'Archivo_600SemiBold' }, sb]}>
                  {l.esq}
                </Texto>
                {l.dir ? (
                  <Texto variante="numero" cor={txt} style={[{ fontSize: 16 * e, lineHeight: 18 * e }, sb]}>
                    {l.dir}
                  </Texto>
                ) : null}
              </View>
              ),
            )}
            {linhas.length > max ? (
              <Texto variante="legenda" cor={apagado} style={[{ fontSize: 12 * e, lineHeight: 16 * e }, sb]}>
                + {linhas.length - max} {resumo.exercicios.length > 0 ? 'exercícios' : 'itens'}
              </Texto>
            ) : null}
          </View>
        ) : null}
        {rodapeNumeros.length > 0 ? (
          <View
            style={{
              flexDirection: 'row',
              gap: 22 * e,
              marginTop: 4 * e,
              paddingTop: 10 * e,
              borderTopWidth: 1,
              borderTopColor: txt === Cores.preto ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.18)',
            }}>
            {rodapeNumeros.map((x) => (
              <View key={x.rotulo}>
                <Texto variante="legenda" cor={apagado} style={[{ fontSize: 11 * e, lineHeight: 14 * e }, sb]}>
                  {x.rotulo}
                </Texto>
                {numeroGrande(x, 24)}
              </View>
            ))}
          </View>
        ) : null}
        {rodape}
      </View>
    );
  }

  // ---------- Números (padrão): um embaixo do outro ----------
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={[base, { width: 280 * e, paddingVertical: 20 * e, paddingHorizontal: 20 * e, gap: 10 * e }]}>
      <Logo largura={84 * e} comCidade={false} fundo={logoFundo} />
      {rotulo(curto ? 96 : 60, 240)}
      {nomeExtra ? (
        <Texto variante="subtitulo" cor={txt} numberOfLines={2} style={[{ fontSize: 16 * e, lineHeight: 20 * e, marginTop: -4 * e }, sb]}>
          {nomeExtra}
        </Texto>
      ) : null}
      {numeros.slice(0, 4).map((x) => (
        <View key={x.rotulo}>
          <Texto variante="legenda" cor={apagado} style={[{ fontSize: 13 * e, lineHeight: 17 * e }, sb]}>
            {x.rotulo}
          </Texto>
          {numeroGrande(x, 46)}
        </View>
      ))}
      {rodape}
    </View>
  );
}
