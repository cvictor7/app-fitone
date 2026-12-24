// Service worker do app web da Fit One.
// - Deixa o app "instalável" (Android pede isso) e é a base das notificações (push) depois.
// - Não guarda o app em cache de propósito: cada abertura pega a versão mais nova do servidor,
//   então ninguém fica preso numa versão velha. (O treino sem internet já é tratado pelo app.)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {
  // deixa o navegador buscar normalmente na rede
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
