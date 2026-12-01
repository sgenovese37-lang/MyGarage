import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'it.mygarage.app',
  appName: 'MyGarage',
  webDir: 'dist',
  backgroundColor: '#0b0f17',
  android: {
    backgroundColor: '#0b0f17',
  },
  plugins: {
    SystemBars: {
      // Icone chiare nella barra di stato, adatte al tema scuro
      style: 'DARK',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_mygarage',
      iconColor: '#ff6a3d',
    },
  },
};

export default config;
