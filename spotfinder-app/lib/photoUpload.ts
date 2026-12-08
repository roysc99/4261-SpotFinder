import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';

import type { PhotoInput } from './photosApi';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_DIMENSION = 1600;

export type PreparedPhoto = PhotoInput & { uri: string };

export async function preparePlacePhoto(uri: string): Promise<PreparedPhoto> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_PHOTO_DIMENSION,
    maxHeight: MAX_PHOTO_DIMENSION,
  });
  let image: ImageRef | undefined;
  try {
    image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
    if (!result.base64) throw new Error('The photo could not be prepared. Please choose it again.');
    if (result.base64.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) {
      throw new Error('This photo is too large. Please choose a smaller photo.');
    }
    return { uri: result.uri, imageBase64: result.base64, width: result.width, height: result.height };
  } finally {
    image?.release();
    context.release();
  }
}
