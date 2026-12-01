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

  // Tocco su una notifica: apre le Scadenze
  await LocalNotifications.addListener('localNotificationActionPerformed', () => {
    location.hash = '#scadenze';
  });
}
