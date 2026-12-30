/* Passeport sécurisé : pas de Cache Storage, pas de synchronisation différée,
   pas d'interception des API, d'Identity, des requêtes POST ou des pièces jointes.
   Seules les navigations vers l'accueil peuvent afficher un message hors ligne. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin || !['/', '/index.html'].includes(url.pathname)) return;
  event.respondWith(fetch(request, {cache: 'no-store'}).catch(() => new Response(
    '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Passeport CDL — hors connexion</title><h1>Passeport CDL</h1><p>Connexion Internet nécessaire. Aucun dossier n’est conservé par le mode installation.</p><p><a href="/">Réessayer</a></p></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )));
});
