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

const LOGO_LENGTH = 200000;
const LOGO_SIDES = [600, 440, 320, 220];

/** An SVG has to go through an image element, which every browser can draw. */
async function openPicture(file) {
  if (file.type !== 'image/svg+xml') return createImageBitmap(file, { imageOrientation: 'from-image' });
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // Without a size of its own it can be drawn at any size
    if (!image.width || !image.height) { image.width = 600; image.height = 600; }
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Her logo as a data URL of at most 200 KB: a PNG, so what is see-through stays that way, or a JPEG when that is too big, like a photo. */
export async function smallLogo(file) {
  if (!file.type.startsWith('image/')) throw new PhotoError('Pick a picture, like a PNG or JPG.');
  let picture;
  try {
    picture = await openPicture(file);
  } catch {
    throw new PhotoError('This browser can’t open that picture. Save it as a PNG and try again.');
  }
  const canvas = document.createElement('canvas');
  const draw = (side, white) => {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(picture.height * scale));
    const paint = canvas.getContext('2d');
    if (white) { paint.fillStyle = '#fff'; paint.fillRect(0, 0, canvas.width, canvas.height); }
    paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
  };
  for (const side of LOGO_SIDES.slice(0, 2)) {
    draw(side, false);
    const url = canvas.toDataURL('image/png');
    if (url.length <= LOGO_LENGTH) return url;
  }
  for (const side of LOGO_SIDES) {
    draw(side, true);
    const url = canvas.toDataURL('image/jpeg', 0.85);
    if (url.length <= LOGO_LENGTH) return url;
  }
  throw new PhotoError('That picture is too big. Try another one.');
}
