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
    <style>html,body{background:#0A0A0A;overscroll-behavior:none;-webkit-tap-highlight-color:transparent;position:fixed;inset:0;width:100%;height:100%;overflow:hidden;margin:0}#root{position:absolute;inset:0;height:auto;box-sizing:border-box;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}html.claro #root{background:linear-gradient(to bottom,#0A0A0A 0,#0A0A0A env(safe-area-inset-top),#F3F4F1 env(safe-area-inset-top))}</style>
    <script>try{if(localStorage.getItem('fitone:tema')==='claro')document.documentElement.className='claro'}catch(e){}</script>
    <script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('/sw.js')})}</script>
  `;
if (!html.includes('rel="manifest"')) html = html.replace('</head>', `${extras}</head>`);
writeFileSync(arquivo, html);
console.log('PWA pronto em', DIST);
