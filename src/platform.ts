import { Capacitor } from '@capacitor/core';

/** true quando l'app gira come APK Android (Capacitor), false nel browser */
export const isNative = () => Capacitor.isNativePlatform();

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/**
 * Salva o condivide un file. Nel browser lo scarica; nell'app Android apre il
 * menu di condivisione (Salva su Drive, File, Calendario, WhatsApp…).
 * `content` è testo semplice oppure un data URL (allegati dei documenti).
 */
export async function saveFile(fileName: string, mime: string, content: string) {
  const safeName = fileName.replace(/[\\/:*?"<>|]+/g, '-');
  if (!isNative()) {
    const a = document.createElement('a');
    a.href = content.startsWith('data:') ? content : URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = safeName;
    a.click();
    if (!content.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const data = content.startsWith('data:') ? content.slice(content.indexOf(',') + 1) : toBase64(content);
  const { uri } = await Filesystem.writeFile({ path: safeName, data, directory: Directory.Cache });
  try {
    await Share.share({ title: safeName, files: [uri] });
  } catch {
    /* condivisione annullata dall'utente */
  }
}

/** Apre un link esterno: nel browser in una nuova scheda, nell'app nel browser di sistema */
export async function openExternal(url: string) {
  if (!isNative()) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const { Browser } = await import('@capacitor/browser');
  await Browser.open({ url });
}
