// Service worker do app web da Fit One.
// - Deixa o app "instalável" e é a base das notificações (push).
// - Abre rápido: os arquivos do app (/_expo/static e /assets) têm o "código" da versão no nome,
//   então ficam guardados no celular e não são baixados de novo. Versão nova = nome novo.
// - A página (index.html) abre na hora com a cópia guardada e a versão nova é baixada por trás
//   (aparece na próxima vez que abrir). Sem cópia guardada, vai na rede.

const CACHE = 'fitone-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // banco (Supabase), mapas etc.: direto na rede

  // arquivos com versão no nome: do cache, e baixa só se não tiver
  if (url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icones/')) {
    e.respondWith(
      caches.open(CACHE).then((c) =>
        c.match(req).then(
          (achou) =>
            achou ||
            fetch(req).then((r) => {
              if (r.ok) c.put(req, r.clone());
              return r;
            }),
        ),
      ),
    );
    return;
  }

  // páginas: cópia guardada na hora + atualiza por trás
  if (req.mode === 'navigate') {
    const daRede = fetch(req, { cache: 'no-store' }).then((r) => {
      if (r.ok) {
        const copia = r.clone();
        caches.open(CACHE).then((c) => c.put('/index.html', copia));
      }
      return r;
    });
    e.waitUntil(daRede.catch(() => {}));
    e.respondWith(caches.match('/index.html').then((guardada) => guardada || daRede));
  }
});

// Notificações (push): mostra o aviso e, ao tocar, abre o app na tela certa.
self.addEventListener('push', (e) => {
  let dados = {};
  try {
    dados = e.data ? e.data.json() : {};
  } catch {
    dados = { titulo: 'Fit One', corpo: e.data ? e.data.text() : '' };
  }
  e.waitUntil(
    self.registration.showNotification(dados.titulo || 'Fit One', {
      body: dados.corpo || '',
      icon: '/icones/icone-192.png',
      badge: '/icones/icone-192.png',
      data: { url: dados.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if ('focus' in j) {
          j.navigate(url);
          return j.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
