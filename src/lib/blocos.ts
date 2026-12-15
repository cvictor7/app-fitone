// Treino em blocos (Hybrid e Cross), escrito do jeito que o coach escreve no quadro:
//
//   AQUECIMENTO
//     10 min trote
//   BLOCO A · EMOM 12
//     12 wall ball 9 kg
//     15 cal remo
//   BLOCO B · POR TEMPO · 3 voltas · limite 25 min
//     1 km corrida
//     50 m sled push 100 kg
//
// Cada bloco tem um formato (Livre, Por tempo, AMRAP, EMOM, Intervalo) e uma lista de movimentos
// (quantidade + unidade + nome + carga). Fica guardado dentro de treinos.timer (jsonb), em "blocos".
// "Colar treino": o personal cola o texto do WhatsApp e lerTexto() monta os blocos.

export type FormatoBloco = 'livre' | 'tempo' | 'amrap' | 'emom' | 'intervalo';
export type Unidade = 'reps' | 'm' | 'km' | 'cal' | 's' | 'min';

export type Movimento = {
  id: string;
  nome: string;
  qtd: number | null;
  unidade: Unidade;
  kg: number | null;
};

export type Bloco = {
  id: string;
  nome: string; // "Aquecimento", "Bloco A"...
  formato: FormatoBloco;
  voltas: number; // por tempo e intervalo
  limiteMin: number; // por tempo (0 = sem limite)
  minutos: number; // AMRAP
  rodadas: number; // EMOM: quantas rodadas
  cadaS: number; // EMOM: a cada X segundos (60 = minuto)
  trabalhoS: number; // intervalo
  descansoS: number; // intervalo
  texto: string; // observação do bloco (livre)
  movimentos: Movimento[];
};

export const NOMES_FORMATO: Record<FormatoBloco, string> = {
  livre: 'Livre',
  tempo: 'Por tempo',
  amrap: 'AMRAP',
  emom: 'EMOM',
  intervalo: 'Intervalo',
};

export const EXPLICA_FORMATO: Record<FormatoBloco, string> = {
  livre: 'Sem relógio mandando. Faz e toca em "Feito".',
  tempo: 'Faz as voltas o mais rápido possível. Um toque por volta.',
  amrap: 'Máximo de voltas no tempo. Conta as voltas.',
  emom: 'A cada minuto (ou X segundos) um movimento. Passa sozinho.',
  intervalo: 'Trabalho e descanso alternando. Passa sozinho.',
};

export const UNIDADES: Unidade[] = ['reps', 'm', 'km', 'cal', 's', 'min'];

const id = () => Math.random().toString(36).slice(2, 10);

export function novoMovimento(p: Partial<Movimento> = {}): Movimento {
  return { id: id(), nome: '', qtd: null, unidade: 'reps', kg: null, ...p };
}

export function novoBloco(formato: FormatoBloco = 'tempo', p: Partial<Bloco> = {}): Bloco {
  return {
    id: id(),
    nome: '',
    formato,
    voltas: 1,
    limiteMin: 0,
    minutos: 10,
    rodadas: 10,
    cadaS: 60,
    trabalhoS: 40,
    descansoS: 20,
    texto: '',
    movimentos: [],
    ...p,
  };
}

const num = (s: string) => Number(s.replace(',', '.'));

export function mmss(s: number) {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function textoQtd(m: Movimento) {
  if (m.qtd == null) return '';
  const q = String(m.qtd).replace('.', ',');
  if (m.unidade === 'reps') return q;
  if (m.unidade === 'cal') return `${q} cal`;
  return `${q} ${m.unidade}`;
}

export function textoMovimento(m: Movimento) {
  const partes = [textoQtd(m), m.nome.trim()].filter(Boolean).join(' ');
  return m.kg ? `${partes} · ${String(m.kg).replace('.', ',')} kg` : partes;
}

export function tituloFormato(b: Bloco) {
  switch (b.formato) {
    case 'tempo': {
      const p = ['Por tempo'];
      if (b.voltas > 1) p.push(`${b.voltas} voltas`);
      if (b.limiteMin > 0) p.push(`limite ${b.limiteMin} min`);
      return p.join(' · ');
    }
    case 'amrap':
      return `AMRAP ${b.minutos} min`;
    case 'emom':
      return b.cadaS === 60 ? `EMOM ${b.rodadas}` : `A cada ${b.cadaS} s × ${b.rodadas}`;
    case 'intervalo':
      return `${b.trabalhoS} s trabalho / ${b.descansoS} s descanso × ${b.voltas}`;
    default:
      return 'Livre';
  }
}

export function nomeBloco(b: Bloco, i: number) {
  return b.nome.trim() || `Parte ${i + 1}`;
}

/** Duração prevista do bloco (segundos), quando o formato tem relógio fixo. */
export function duracaoPrevistaS(b: Bloco): number | null {
  if (b.formato === 'amrap') return b.minutos * 60;
  if (b.formato === 'emom') return b.rodadas * b.cadaS;
  if (b.formato === 'intervalo') return b.voltas * (b.trabalhoS + b.descansoS) - b.descansoS;
  if (b.formato === 'tempo' && b.limiteMin > 0) return b.limiteMin * 60;
  return null;
}

/** Bloco que dá para fazer (tem formato com relógio ou pelo menos um movimento/texto). */
export function blocoValido(b: Bloco) {
  return b.movimentos.some((m) => m.nome.trim()) || !!b.texto.trim() || b.formato === 'amrap' || b.formato === 'emom' || b.formato === 'intervalo';
}

export function limparBlocos(bs: Bloco[]): Bloco[] {
  return bs
    .map((b) => ({
      ...b,
      nome: b.nome.trim(),
      texto: b.texto.trim(),
      voltas: Math.max(1, Math.min(50, b.voltas || 1)),
      limiteMin: Math.max(0, Math.min(180, b.limiteMin || 0)),
      minutos: Math.max(1, Math.min(90, b.minutos || 1)),
      rodadas: Math.max(1, Math.min(90, b.rodadas || 1)),
      cadaS: Math.max(10, Math.min(600, b.cadaS || 60)),
      trabalhoS: Math.max(5, Math.min(900, b.trabalhoS || 20)),
      descansoS: Math.max(0, Math.min(900, b.descansoS || 0)),
      movimentos: b.movimentos.filter((m) => m.nome.trim()).map((m) => ({ ...m, nome: m.nome.trim() })),
    }))
    .filter(blocoValido);
}

// ---------------------------------------------------------------------------------------------
// Ler o texto colado (WhatsApp, bloco de notas). Aceita o jeito comum de escrever:
//   "EMOM 12", "AMRAP 10", "For time", "Por tempo", "3 rounds", "3x", "Tabata", "40/20 x 8",
//   "time cap 20", "limite 20 min", "Aquecimento:", "Bloco B -", "A)"...
//   movimentos: "12 wall ball 9kg", "1km corrida", "Corrida 1 km", "15 cal remo", "30s prancha"

const RE_UNID = '(km|m|cal|kcal|s|seg|segundos|min|minutos|reps?|x)';

function lerUnidade(u: string | undefined): Unidade {
  const x = (u ?? '').toLowerCase();
  if (x === 'km') return 'km';
  if (x === 'm') return 'm';
  if (x === 'cal' || x === 'kcal') return 'cal';
  if (x === 's' || x === 'seg' || x === 'segundos') return 's';
  if (x === 'min' || x === 'minutos') return 'min';
  return 'reps';
}

export function lerMovimento(linha: string): Movimento | null {
  let t = linha
    .replace(/^[\s\-–—•*·>]+/, '')
    .replace(/^\d+[).]\s+/, '') // "1) " ou "1. "
    .trim();
  if (!t) return null;

  let kg: number | null = null;
  const mKg = t.match(/[@(]?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kgs|quilos?)\b\)?/i);
  if (mKg) {
    kg = num(mKg[1]);
    t = (t.slice(0, mKg.index) + t.slice(mKg.index! + mKg[0].length)).replace(/\s{2,}/g, ' ').trim();
  }

  // quantidade no começo: "12 wall ball", "1km corrida", "15 cal remo", "30s prancha", "10x burpee"
  const ini = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*${RE_UNID}?\\b\\.?\\s+(.+)$`, 'i'));
  if (ini) {
    return novoMovimento({ qtd: num(ini[1]), unidade: lerUnidade(ini[2]), nome: limparNome(ini[3]), kg });
  }
  // quantidade no fim: "Corrida 1 km", "Burpee 20", "Remo 500m"
  const fim = t.match(new RegExp(`^(.+?)\\s+(\\d+(?:[.,]\\d+)?)\\s*${RE_UNID}?$`, 'i'));
  if (fim) {
    return novoMovimento({ qtd: num(fim[2]), unidade: lerUnidade(fim[3]), nome: limparNome(fim[1]), kg });
  }
  return novoMovimento({ nome: limparNome(t), kg });
}

function limparNome(s: string) {
  const n = s.replace(/[:\-–—]+$/, '').replace(/\s{2,}/g, ' ').trim();
  return n.charAt(0).toUpperCase() + n.slice(1);
}

type Cabecalho = { nome: string; bloco: Partial<Bloco> & { formato: FormatoBloco } } | null;

function lerCabecalho(linha: string): Cabecalho {
  const t = linha.trim().replace(/[*_]/g, '');
  const baixo = t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

  // nome do bloco: "Bloco A", "Parte 2", "A)", "Aquecimento", "Finisher", "Metcon"
  let nome = '';
  const mNome = t.match(/^(bloco\s+\w+|parte\s+\w+|[A-F]\)|aquecimento|warm[\s-]?up|finisher|metcon|wod|core|forca|força|skill|desaquecimento|alongamento)/i);
  if (mNome) nome = mNome[1].replace(/\)$/, '');

  const n = (re: RegExp) => {
    const m = baixo.match(re);
    return m ? Number(m[1]) : null;
  };

  const emom = n(/\bemom\s*(\d+)/);
  const cadaMin = n(/a cada\s*(\d+)\s*min/);
  const cadaS = n(/(?:a cada|every|e)\s*(\d+)\s*(?:s|seg|")/);
  const amrap = n(/\bamrap\s*(\d+)/);
  const tabata = /\btabata\b/.test(baixo);
  const intervalo = baixo.match(/(\d+)\s*(?:s|seg|")?\s*(?:on|trabalho)?\s*\/\s*(\d+)\s*(?:s|seg|")?\s*(?:off|descanso)?\s*(?:x|×)\s*(\d+)/);
  const porTempo = /\b(for time|por tempo|ft|rft)\b/.test(baixo);
  const voltas = n(/(\d+)\s*(?:voltas?|rounds?|rds?|rodadas?|x)\b/);
  const limite = n(/(?:limite|cap|time cap|tc)\s*(?:de\s*)?(\d+)/);
  const ehAquec = /aquecimento|warm/.test(baixo);

  if (emom != null) return { nome, bloco: { formato: 'emom', rodadas: emom, cadaS: 60 } };
  if (cadaS != null && voltas != null) return { nome, bloco: { formato: 'emom', rodadas: voltas, cadaS } };
  if (cadaMin != null && voltas != null) return { nome, bloco: { formato: 'emom', rodadas: voltas, cadaS: cadaMin * 60 } };
  if (amrap != null) return { nome, bloco: { formato: 'amrap', minutos: amrap } };
  if (tabata) return { nome: nome || 'Tabata', bloco: { formato: 'intervalo', trabalhoS: 20, descansoS: 10, voltas: 8 } };
  if (intervalo)
    return { nome, bloco: { formato: 'intervalo', trabalhoS: Number(intervalo[1]), descansoS: Number(intervalo[2]), voltas: Number(intervalo[3]) } };
  if (porTempo || (voltas != null && !ehAquec && /^\s*\d+\s*(voltas?|rounds?|rds?|rodadas?|x)\b/.test(baixo)))
    return { nome, bloco: { formato: 'tempo', voltas: voltas ?? 1, limiteMin: limite ?? 0 } };
  if (nome) return { nome, bloco: { formato: ehAquec ? 'livre' : 'tempo', voltas: voltas ?? 1, limiteMin: limite ?? 0 } };
  // linha terminando em ":" sem número no começo = título de bloco
  if (/:\s*$/.test(t) && !/^\d/.test(t)) return { nome: t.replace(/:\s*$/, ''), bloco: { formato: 'tempo' } };
  return null;
}

/** Monta os blocos a partir do texto colado. Linhas soltas antes de qualquer título viram um bloco. */
export function lerTexto(texto: string): Bloco[] {
  const blocos: Bloco[] = [];
  let atual: Bloco | null = null;
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.trim();
    if (!linha) continue;
    const cab = lerCabecalho(linha);
    if (cab) {
      atual = novoBloco(cab.bloco.formato, { ...cab.bloco, nome: limparNome(cab.nome) });
      blocos.push(atual);
      continue;
    }
    if (!atual) {
      atual = novoBloco('tempo');
      blocos.push(atual);
    }
    // "10 air squat, 10 push up" numa linha só = vários movimentos
    const pedacos = linha.split(/\s*[,;]\s*(?=\d)/);
    for (const p of pedacos) {
      const m = lerMovimento(p);
      if (m) atual.movimentos.push(m);
    }
  }
  return blocos;
}

/** Treino antigo de estações (antes / bloco × voltas / depois, ou janela) vira blocos. */
export function deEstacoes(t: {
  modo?: string;
  estacoes?: { nome: string; alvo?: string }[];
  voltas?: number;
  janelaS?: number;
  antes?: { nome: string; alvo?: string }[];
  depois?: { nome: string; alvo?: string }[];
  limiteMin?: number;
}): Bloco[] {
  const mov = (e: { nome: string; alvo?: string }) => lerMovimento(`${e.nome}${e.alvo ? ` ${e.alvo}` : ''}`)!;
  const out: Bloco[] = [];
  if (t.antes?.length) out.push(novoBloco('tempo', { nome: 'Antes', movimentos: t.antes.map(mov) }));
  if (t.estacoes?.length) {
    if (t.modo === 'janela')
      out.push(
        novoBloco('emom', {
          nome: 'Estações',
          cadaS: t.janelaS || 60,
          rodadas: t.estacoes.length * Math.max(1, t.voltas || 1),
          movimentos: t.estacoes.map(mov),
        }),
      );
    else
      out.push(
        novoBloco('tempo', {
          nome: 'Estações',
          voltas: Math.max(1, t.voltas || 1),
          limiteMin: t.limiteMin || 0,
          movimentos: t.estacoes.map(mov),
        }),
      );
  }
  if (t.depois?.length) out.push(novoBloco('tempo', { nome: 'Depois', movimentos: t.depois.map(mov) }));
  return out;
}

/** Texto do treino (para mostrar, copiar e mandar no WhatsApp). */
export function blocosParaTexto(bs: Bloco[]): string {
  return bs
    .map((b, i) => {
      const linhas = [`${nomeBloco(b, i).toUpperCase()} · ${tituloFormato(b)}`];
      b.movimentos.forEach((m) => linhas.push(`  ${textoMovimento(m)}`));
      if (b.texto) linhas.push(`  ${b.texto}`);
      return linhas.join('\n');
    })
    .join('\n');
}

// ---------------------------------------------------------------------------------------------
// Resultado de cada bloco (o que o aluno fez)

export type ResultadoBloco = {
  blocoId: string;
  nome: string;
  formato: FormatoBloco;
  tempoS: number; // quanto durou
  voltas?: number; // AMRAP: voltas completas
  reps?: number; // AMRAP: reps da volta incompleta
  parciais?: number[]; // por tempo: duração de cada volta
  estourou?: boolean; // por tempo: passou do limite
  pulado?: boolean;
};

export function textoResultado(r: ResultadoBloco): string {
  if (r.pulado) return 'pulado';
  if (r.formato === 'amrap') return `${r.voltas ?? 0} voltas${r.reps ? ` + ${r.reps}` : ''}`;
  if (r.formato === 'tempo' && r.estourou) return `limite (${r.voltas ?? 0} voltas)`;
  return mmss(r.tempoS);
}

/**
 * Resumo para o campo "o que você fez" da sessão. Formato que o compartilhar entende:
 * linha 1 = título; linha 2 = itens "Nome resultado" separados por " · "; depois o detalhe.
 */
export function resumoBlocos(bs: Bloco[], rs: ResultadoBloco[], totalS: number): string {
  const feitos = rs.filter((r) => !r.pulado);
  const l1 = `Hybrid em blocos · ${mmss(totalS)} (${feitos.length} ${feitos.length === 1 ? 'bloco' : 'blocos'})`;
  const l2 = rs.map((r) => `${r.nome} ${r.formato === 'amrap' || r.pulado || r.estourou ? '' : textoResultado(r)}`.trim()).join(' · ');
  const detalhe = bs.map((b, i) => {
    const r = rs.find((x) => x.blocoId === b.id);
    const res = r ? ` → ${textoResultado(r)}` : '';
    return `${nomeBloco(b, i)} (${tituloFormato(b)})${res}: ${b.movimentos.map(textoMovimento).join(', ')}`;
  });
  return [l1, l2, ...detalhe].join('\n');
}
