import { isNative } from './platform';

/** Ridimensiona un'immagine (data URL) a JPEG con il lato lungo di al massimo `max` pixel */
export function resizeImage(dataUrl: string, max = 1100, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Immagine non elaborabile'));
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Immagine non valida'));
    img.src = dataUrl;
  });
}

function pickFileWeb(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

/** Scatta o sceglie la foto del veicolo; null se l'utente annulla */
export async function pickVehiclePhoto(): Promise<string | null> {
  let raw: string | null = null;
  if (isNative()) {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
    try {
      const photo = await Camera.getPhoto({
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt,
        quality: 85,
        width: 1600,
        correctOrientation: true,
        promptLabelHeader: 'Foto del veicolo',
        promptLabelPhoto: 'Scegli dalla galleria',
        promptLabelPicture: 'Scatta una foto',
        promptLabelCancel: 'Annulla',
      });
      raw = photo.dataUrl ?? null;
    } catch {
      return null;
    }
  } else {
    raw = await pickFileWeb();
  }
  // Ridotta a ~100 KB: i dati dell'app stanno nella memoria del telefono, che è limitata
  return raw ? resizeImage(raw) : null;
}
