import sharp from 'sharp';

export interface PageImage {
  base64: string;
  mimeType: string;
}

/** Clockwise quarter turns that bring the text upright. */
export type Turn = 0 | 90 | 180 | 270;

export async function turnImage(image: PageImage, turn: Turn): Promise<PageImage> {
  const turned = await sharp(Buffer.from(image.base64, 'base64'))
    .rotate(turn)
    .jpeg({ quality: 90 })
    .toBuffer();
  return { base64: turned.toString('base64'), mimeType: 'image/jpeg' };
}
