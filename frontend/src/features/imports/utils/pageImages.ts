/** Long side in pixels: small print stays readable while a phone photo drops to about 1 MB. */
export const MAX_SIDE = 2200;
export const MAX_PAGES = 60;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export type Rotation = 0 | 90 | 180 | 270;

export function turnRight(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation;
}

export function isPdf(file: Pick<File, 'type'>): boolean {
  return file.type === 'application/pdf';
}

/** Why a chosen file cannot be used, or null when it can. */
export function findFileProblem(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (!isPdf(file) && !/^image\/(jpeg|png|webp)$/.test(file.type)) {
    return `${file.name}: শুধু PDF, JPG, PNG বা WEBP ফাইল দিন।`;
  }
  return file.size > MAX_FILE_BYTES ? `${file.name}: ফাইলটি ২৫ মেগাবাইটের বেশি।` : null;
}

export function pagePath(importId: string, index: number): string {
  return `imports/${importId}/page-${String(index + 1).padStart(3, '0')}.jpg`;
}

export function fitSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Shrinks and turns a photo in the browser, so the free storage and AI quota last longer. */
export async function preparePageImage(file: File, rotation: Rotation): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error(`${file.name}: ছবিটি খোলা যাচ্ছে না।`);
  });
  const { width, height } = fitSize(bitmap.width, bitmap.height);
  const sideways = rotation % 180 !== 0;

  const canvas = document.createElement('canvas');
  canvas.width = sideways ? height : width;
  canvas.height = sideways ? width : height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('ব্রাউজারে ছবি তৈরি করা যাচ্ছে না।');
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(bitmap, -width / 2, -height / 2, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('ছবি তৈরি করা যায়নি।'))),
      'image/jpeg',
      0.85
    )
  );
}
