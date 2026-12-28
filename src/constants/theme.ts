// Identidade da Fit One Manaus (igual ao site fitonemanaus.com.br).
// Tema escuro é o padrão. O tema claro é escolhido no Perfil (por enquanto só na versão web/PWA):
// a escolha fica guardada no navegador e o app recarrega para trocar as cores.

export type Tema = 'escuro' | 'claro';
const CHAVE_TEMA = 'fitone:tema';

function lerTema(): Tema {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(CHAVE_TEMA) === 'claro') return 'claro';
  } catch {
    // navegador sem armazenamento: fica no escuro
  }
  return 'escuro';
}

export const TemaAtual: Tema = lerTema();
export const PodeTrocarTema = typeof localStorage !== 'undefined' && typeof window !== 'undefined';

export function trocarTema(t: Tema) {
  try {
    localStorage.setItem(CHAVE_TEMA, t);
    window.location.reload();
  } catch {
    // sem armazenamento: não troca
  }
}

const marca = {
  verde: '#70E000',
  verdeEscuro: '#4F9E00',
  // texto que vai em cima do verde (botões, chips ativos): sempre preto
  preto: '#0A0A0A',
  branco: '#FFFFFF',
  cinza: '#A9AEA9',
  amarelo: '#FFC83D',
};

const escuro = {
  ...marca,
  // Superfícies (do mais fundo para o mais alto)
  fundo: '#0A0A0A',
  superficie: '#141614',
  superficieAlta: '#1D201D',
  borda: '#2A2E2A',
  texto: '#FFFFFF',
  textoSecundario: '#A9AEA9',
  textoApagado: '#6B706B',
  // verde usado como cor de texto/ícone em cima do fundo
  verdeTexto: '#70E000',
  verdeSuave: '#1D2B10',
  verdeSuaveBorda: '#2C4A12',
  barraAbas: '#141614',
  perigo: '#FF5E7A',
};

const claro: typeof escuro = {
  ...marca,
  fundo: '#F3F4F1',
  superficie: '#FFFFFF',
  superficieAlta: '#ECEEEA',
  borda: '#E1E4DE',
  texto: '#0A0A0A',
  textoSecundario: '#5E635E',
  textoApagado: '#8A8F8A',
  verdeTexto: '#2F7A00',
  verdeSuave: '#E6F7D6',
  verdeSuaveBorda: '#B9E88A',
  barraAbas: '#0A0A0A',
  perigo: '#D92D4F',
  amarelo: '#C98A00',
};

export const Cores = TemaAtual === 'claro' ? claro : escuro;

export type Modalidade =
  | 'musculacao'
  | 'hybrid'
  | 'cross'
  | 'corrida'
  | 'caminhada'
  | 'bike'
  | 'livre';

// Cada modalidade tem sua cor. A ordem aqui é a ordem em que aparecem no app.
// No tema claro as cores ficam um pouco mais fortes para dar leitura no fundo branco.
const C = TemaAtual === 'claro';
export const Modalidades: Record<Modalidade, { nome: string; cor: string }> = {
  musculacao: { nome: 'Musculação', cor: C ? '#3E8C00' : '#70E000' },
  hybrid: { nome: 'Hybrid', cor: C ? '#7A5CFF' : '#B7A6FF' },
  cross: { nome: 'Cross', cor: C ? '#E8365A' : '#FF5E7A' },
  corrida: { nome: 'Corrida', cor: C ? '#E86A1C' : '#FF8A3D' },
  caminhada: { nome: 'Caminhada', cor: C ? '#2E8FD9' : '#5AB8FF' },
  bike: { nome: 'Bike', cor: C ? '#1FA898' : '#3DD6C4' },
  livre: { nome: 'Livre', cor: C ? '#6B706B' : '#A9AEA9' },
};

export const ListaModalidades = Object.keys(Modalidades) as Modalidade[];

// Busca segura: modalidade que não existe mais (ex.: sessões antigas) vira "Livre"
export function infoModalidade(m: string | null | undefined) {
  return (m && (Modalidades as Record<string, { nome: string; cor: string }>)[m]) || Modalidades.livre;
}

// Nomes das fontes (iguais às chaves carregadas em src/app/_layout.tsx)
export const Fontes = {
  display: 'BigShouldersDisplay_900Black',
  titulo: 'BigShouldersDisplay_800ExtraBold',
  texto: 'Archivo_400Regular',
  textoMedio: 'Archivo_500Medium',
  textoSemi: 'Archivo_600SemiBold',
  textoNegrito: 'Archivo_700Bold',
} as const;

export const ArquivosDeFonte = {
  BigShouldersDisplay_900Black: require('../../assets/fonts/BigShouldersDisplay_900Black.ttf'),
  BigShouldersDisplay_800ExtraBold: require('../../assets/fonts/BigShouldersDisplay_800ExtraBold.ttf'),
  Archivo_400Regular: require('../../assets/fonts/Archivo_400Regular.ttf'),
  Archivo_500Medium: require('../../assets/fonts/Archivo_500Medium.ttf'),
  Archivo_600SemiBold: require('../../assets/fonts/Archivo_600SemiBold.ttf'),
  Archivo_700Bold: require('../../assets/fonts/Archivo_700Bold.ttf'),
};

export const Espaco = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const Raio = {
  sm: 10,
  md: 16,
  lg: 20,
  pilula: 999,
} as const;

// Área mínima de toque: grande para usar com a mão suada, entre uma série e outra
export const ToqueMinimo = 48;

// Cor de fundo dos blocos grandes coloridos (topo da Hoje, chips ativos): sempre a versão viva,
// com texto preto por cima, nos dois temas.
export const FundoModalidade: Record<Modalidade, string> = {
  musculacao: '#70E000',
  hybrid: '#B7A6FF',
  cross: '#FF7A92',
  corrida: '#FF9A55',
  caminhada: '#6EC1FF',
  bike: '#3DD6C4',
  livre: '#C9CDC9',
};

export function fundoModalidade(m: string | null | undefined) {
  return (m && (FundoModalidade as Record<string, string>)[m]) || FundoModalidade.livre;
}
