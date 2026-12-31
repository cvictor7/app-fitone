// Depois do "expo export -p web": transforma o site em app instalável (PWA).
// - coloca no index.html: manifest, ícone do iPhone, tela cheia, cor da barra e o service worker
// - garante que os arquivos de public/ (ícones, manifest, sw.js, _redirects, _headers) estão em dist/
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const DIST = process.argv[2] || 'dist';
const arquivo = `${DIST}/index.html`;
if (!existsSync(arquivo)) {
  console.error(`Não achei ${arquivo}. Rode antes: npx expo export -p web`);
  process.exit(1);
}

cpSync('public', DIST, { recursive: true });

let html = readFileSync(arquivo, 'utf8');
html = html.replace(
  /<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />',
);
const extras = `
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Fit One" />
    <meta name="description" content="Treinos, Hybrid, comunidade e personal da Fit One Manaus." />
    <style>html,body{background:#0A0B0A;overscroll-behavior:none;-webkit-tap-highlight-color:transparent;position:fixed;inset:0;width:100%;height:100%;overflow:visible;margin:0}body{inset:auto;top:0;left:0;right:0;height:calc(100% + var(--falta,0px))}#root{position:absolute;inset:0;height:auto;overflow:hidden}#abertura{position:fixed;inset:0;z-index:-1;display:flex;align-items:center;justify-content:center}#abertura img{width:96px;height:96px;border-radius:22px}html.claro,html.claro body{background:#F3F4F1}</style>
    <script>try{if(localStorage.getItem('fitone:tema')==='claro')document.documentElement.className='claro'}catch(e){}</script>
    <script>(function(){function m(){try{var i=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;var f=0;if(i&&innerHeight>innerWidth){f=screen.height-innerHeight;if(f<0||f>80)f=0}document.documentElement.style.setProperty('--falta',f+'px')}catch(e){}}m();addEventListener('resize',m);addEventListener('orientationchange',function(){setTimeout(m,300)})})()</script>
    <script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('/sw.js')})}</script>
  `;
if (!html.includes('rel="manifest"')) html = html.replace('</head>', `${extras}</head>`);
// versão (data do build) para conferir se o celular já pegou a atualização
html = html.replace('</head>', `<script>window.__VERSAO='${new Date().toLocaleString('pt-BR', { timeZone: 'America/Manaus', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}'</script></head>`);
if (!html.includes('id="abertura"'))
  html = html.replace('<body>', '<body>\n    <div id="abertura"><img src="/icones/icone-192.png" alt="" /></div>');
writeFileSync(arquivo, html);
console.log('PWA pronto em', DIST);
