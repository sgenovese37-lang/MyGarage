import { isNative } from '../platform';

/** Spiegazione quando l'utente nega il permesso per le notifiche */
export const notificationPermissionLabel = () =>
  isNative()
    ? 'Notifiche non attive. Puoi attivarle più tardi da Scadenze → 🔔 o da Impostazioni → App → MyGarage → Notifiche.'
    : 'Notifiche non attive. Puoi attivarle più tardi da Scadenze → 🔔.';
