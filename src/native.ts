/** Integrazioni specifiche dell'app Android */
export async function initNative() {
  const [{ App }, { LocalNotifications }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/local-notifications'),
  ]);

  // Tasto Indietro: chiude il pannello aperto, poi torna al Garage, poi esce
  await App.addListener('backButton', () => {
    if (document.querySelector('.sheet, .dialog')) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    } else if (location.hash && location.hash !== '#garage') {
      location.hash = '#garage';
    } else {
      void App.exitApp();
    }
  });

  // Tocco su una notifica: apre la scheda indicata (Garage per i richiami, Scadenze per i promemoria)
  await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const tab = (event.notification.extra as { tab?: string } | undefined)?.tab;
    location.hash = `#${tab === 'garage' ? 'garage' : 'scadenze'}`;
  });
}
