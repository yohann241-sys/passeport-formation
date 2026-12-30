/* Installation progressive : aucune donnée métier ni session n'est enregistrée ici. */
(() => {
  let deferredPrompt = null;
  let installed = false;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const active = () => installed || standalone.matches || navigator.standalone === true;
  const refresh = () => {
    for (const button of document.querySelectorAll('[data-pwa-install]')) {
      button.hidden = active();
    }
    document.querySelector('.pwa-workspace')?.classList.toggle('pwa-installed', active());
  };
  function instructions() {
    if (active()) return;
    let dialog = document.getElementById('pwa-guide');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'pwa-guide';
      dialog.setAttribute('aria-labelledby', 'pwa-guide-title');
      dialog.innerHTML = `<div class="pwa-guide-inner">
        <h2 id="pwa-guide-title">Installer le Passeport CDL</h2>
        <p id="pwa-guide-steps"></p>
        <p>Une icône Passeport CDL apparaît sur votre écran d’accueil. Ouvrez-la puis connectez-vous avec votre compte habituel. Une connexion Internet reste nécessaire pour consulter ou modifier les dossiers.</p>
        <form method="dialog"><button class="btn primary" type="submit">Compris</button></form>
      </div>`;
      document.body.append(dialog);
    }
    const steps = apple
      ? 'Ouvrez cette adresse dans Safari. Touchez Partager (carré avec flèche), puis « Sur l’écran d’accueil ». Si proposé, activez « Ouvrir comme app web », puis touchez Ajouter.'
      : android
        ? 'Dans Chrome, ouvrez le menu ⋮, choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis confirmez.'
        : 'Ouvrez le site dans Chrome ou Edge. Utilisez l’icône d’installation dans la barre d’adresse ou le menu du navigateur pour installer le site comme application.';
    dialog.querySelector('#pwa-guide-steps').textContent = steps;
    if (!dialog.open) dialog.showModal();
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    refresh();
  });
  standalone.addEventListener?.('change', refresh);
  document.addEventListener('click', async event => {
    if (!event.target.closest('[data-pwa-install]') || active()) return;
    if (!deferredPrompt) { instructions(); return; }
    const prompt = deferredPrompt;
    deferredPrompt = null;
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result?.outcome === 'accepted') { installed = true; refresh(); }
    } catch { instructions(); }
  });
  // La connexion reconstruit sa vue après les appels asynchrones.
  const observer = new MutationObserver(records => {
    if (records.some(r => [...r.addedNodes].some(n => n.nodeType === 1 &&
        (n.matches?.('[data-pwa-install]') || n.querySelector?.('[data-pwa-install]'))))) refresh();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  refresh();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js', {scope: '/', updateViaCache: 'none'}).catch(() => {
      // Un navigateur ancien peut toujours utiliser le site normalement.
    });
  }
})();
