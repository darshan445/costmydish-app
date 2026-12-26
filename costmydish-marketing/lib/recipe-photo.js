'use client';

// Makes a photo small enough to keep with the recipe: 1000 pixels is plenty for a printed sheet.

const MAX_LENGTH = 300000;
const SIZES = [[1000, 0.8], [1000, 0.65], [800, 0.65], [640, 0.6], [480, 0.5]];

export class PhotoError extends Error {}

/** The picture as a JPEG data URL of at most 300 KB, upright. Throws a PhotoError with a message for the person. */
export async function smallPhoto(file) {
  if (!file.type.startsWith('image/')) throw new PhotoError('Pick a photo, like a JPG or PNG.');
  let picture;
  try {
    picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new PhotoError('This browser can’t open that photo. Save it as a JPG and try again.');
  }
  const canvas = document.createElement('canvas');
  for (const [side, quality] of SIZES) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const paint = canvas.getContext('2d');
    // See-through parts would turn black in a JPEG
    paint.fillStyle = '#fff';
    paint.fillRect(0, 0, canvas.width, canvas.height);
    paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_LENGTH) return url;
  }
  throw new PhotoError('That photo is too big. Try another one.');
}
