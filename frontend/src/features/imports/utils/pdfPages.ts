import { fitSize, MAX_SIDE } from './pageImages';

/** Turns a PDF into one JPEG per page, right in the browser, so it follows the photo route. */
export async function pdfToImages(
  file: File,
  maxPages: number,
  onPage: (done: number, total: number) => void
): Promise<{ images: File[]; totalPages: number }> {
  // Loaded only when someone picks a PDF; it is too heavy for every visit.
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const loading = pdfjs.getDocument({ data: await file.arrayBuffer(), wasmUrl: '/pdfjs/' });
  try {
    const pdf = await loading.promise.catch((error: unknown) => {
      const locked = error instanceof Error && error.name === 'PasswordException';
      throw new Error(
        locked
          ? `${file.name}: পিডিএফটি পাসওয়ার্ড দেওয়া। পাসওয়ার্ড ছাড়া ফাইল দিন।`
          : `${file.name}: পিডিএফটি খোলা যাচ্ছে না।`
      );
    });
    const count = Math.min(pdf.numPages, maxPages);
    const images: File[] = [];
    for (let number = 1; number <= count; number += 1) {
      const page = await pdf.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      // PDF pages are small in points, so they are drawn at the size photos are kept at.
      const scale = MAX_SIDE / Math.max(natural.width, natural.height);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      Object.assign(canvas, fitSize(viewport.width, viewport.height));
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92)
      );
      page.cleanup();
      if (!blob) throw new Error(`${file.name}: পাতা থেকে ছবি তৈরি করা যায়নি।`);
      const name = file.name.replace(/\.pdf$/i, '');
      images.push(new File([blob], `${name}-${number}.jpg`, { type: 'image/jpeg' }));
      onPage(number, count);
    }
    return { images, totalPages: pdf.numPages };
  } finally {
    await loading.destroy();
  }
}
