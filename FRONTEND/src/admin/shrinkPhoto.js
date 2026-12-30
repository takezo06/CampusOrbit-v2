import { DRIVER_PHOTO_MAX_BYTES, DRIVER_PHOTO_SIZE } from '@shared/rules';

const UNREADABLE = 'This picture could not be read. Try a JPEG or PNG photo.';
const TOO_BIG = 'This picture could not be made small enough. Try another photo.';
/** Tried from the first until the file is small enough. */
const QUALITIES = [0.85, 0.75, 0.6, 0.45, 0.3, 0.15];

/** The largest square in the middle of a picture, and how many pixels wide to draw it. Small pictures stay small. */
export function cropSquare(width, height) {
  const side = Math.min(width, height);
  return {
    x: Math.floor((width - side) / 2),
    y: Math.floor((height - side) / 2),
    side,
    size: Math.min(side, DRIVER_PHOTO_SIZE),
  };
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });

/** The canvas as WebP, or as JPEG in browsers that cannot make WebP, at the best quality that is small enough. */
export async function encodePhoto(canvas) {
  let type = 'image/webp';
  for (const quality of QUALITIES) {
    let blob = await toBlob(canvas, type, quality);
    // Safari answers a type it cannot make with PNG.
    if (blob && blob.type !== type) {
      type = 'image/jpeg';
      blob = await toBlob(canvas, type, quality);
    }
    if (blob?.type !== type) throw new Error(UNREADABLE);
    if (blob.size <= DRIVER_PHOTO_MAX_BYTES) return blob;
  }
  throw new Error(TOO_BIG);
}

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The picture the right way up, although phones often save photos on their side with a note to turn them. */
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Missing or too limited in older browsers. The security policy allows data: addresses, but not blob: ones.
    const image = new Image();
    image.src = await toDataUrl(file);
    await image.decode();
    return image;
  }
}

function draw(picture) {
  const { x, y, side, size } = cropSquare(picture.naturalWidth ?? picture.width, picture.naturalHeight ?? picture.height);
  if (!size) throw new Error(UNREADABLE);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  // JPEG has no transparency and would turn it black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, size, size);
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, x, y, side, side, 0, 0, size, size);
  return canvas;
}

/**
 * Makes a chosen picture ready to send: a small square, without the place and time a camera writes into it.
 * Returns base64 for the API and a data: address for the preview, or throws an error that says what to do.
 */
export async function shrinkPhoto(file) {
  let canvas;
  try {
    const picture = await decode(file);
    try {
      canvas = draw(picture);
    } finally {
      picture.close?.();
    }
  } catch {
    throw new Error(UNREADABLE);
  }
  const preview = await toDataUrl(await encodePhoto(canvas));
  return { base64: preview.slice(preview.indexOf(',') + 1), preview };
}
