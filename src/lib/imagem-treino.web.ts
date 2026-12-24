// Imagem do treino no navegador (app web / instalado na tela de início):
// - junta foto + selo num <canvas> (sem Skia);
// - compartilhar e salvar usam o menu de compartilhar do celular (navigator.share com arquivo):
//   no iPhone ele tem "Salvar imagem" e o Instagram. Sem esse menu (computador), baixa o arquivo.

export type Composicao = {
  fotoUri: string;
  fotoW: number;
  fotoH: number;
  seloUri: string;
  cx: number;
  cy: number;
  sw: number;
  sh: number;
};

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error('Não deu para abrir a imagem.'));
    img.src = src;
  });
}

export async function comporFotoComSelo(c: Composicao): Promise<string> {
  const [foto, selo] = await Promise.all([carregar(c.fotoUri), carregar(c.seloUri)]);
  // limite de tamanho do canvas no iPhone (~16 milhões de pixels): reduz se passar
  const escala = Math.min(1, Math.sqrt(16_000_000 / (c.fotoW * c.fotoH)));
  const w = Math.round(c.fotoW * escala);
  const h = Math.round(c.fotoH * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador não consegue montar a imagem.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(foto, 0, 0, w, h);
  ctx.drawImage(selo, (c.cx - c.sw / 2) * escala, (c.cy - c.sh / 2) * escala, c.sw * escala, c.sh * escala);
  const blob: Blob = await new Promise((ok, erro) =>
    canvas.toBlob((b) => (b ? ok(b) : erro(new Error('Não deu para gerar a imagem.'))), 'image/jpeg', 0.95),
  );
  return URL.createObjectURL(blob);
}

async function paraArquivo(uri: string, jpg: boolean): Promise<File> {
  const blob = await (await fetch(uri)).blob();
  return new File([blob], `fitone-treino-${Date.now()}.${jpg ? 'jpg' : 'png'}`, { type: jpg ? 'image/jpeg' : 'image/png' });
}

function baixar(arquivo: File) {
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function abrirMenu(arquivo: File): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.share && nav.canShare?.({ files: [arquivo] })) {
    try {
      await nav.share({ files: [arquivo] });
    } catch (e: any) {
      if (e?.name !== 'AbortError') throw e; // fechou o menu: tudo bem
    }
    return true;
  }
  return false;
}

export async function compartilharImagem(uri: string, jpg: boolean) {
  const arquivo = await paraArquivo(uri, jpg);
  if (!(await abrirMenu(arquivo))) baixar(arquivo);
}

/** No navegador não dá para gravar direto nas Fotos: abre o menu (tem "Salvar imagem") ou baixa. */
export async function salvarImagem(uri: string): Promise<'salvo' | 'sem-permissao' | 'menu'> {
  const jpg = !uri.startsWith('data:image/png');
  const arquivo = await paraArquivo(uri, jpg);
  if (await abrirMenu(arquivo)) return 'menu';
  baixar(arquivo);
  return 'salvo';
}
