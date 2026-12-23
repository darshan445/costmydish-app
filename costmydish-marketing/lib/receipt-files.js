'use client';

// Gets a photo or PDF of a receipt ready to send. Photos are redrawn smaller and the right way up, which also leaves out
// the place and time a phone stores in them. Nothing is kept: the files live in this tab until the receipt is read.

export const MAX_PHOTOS = 3;
const MAX_BASE64_LENGTH = 8_000_000;
const LONG_SIDE = 2000;
const PDF = 'application/pdf';
export const FORMATS_TEXT = 'JPG, PNG, WebP or PDF';

// crypto.randomUUID is missing on a plain http address
let lastId = 0;

export class ReceiptFileError extends Error {}

const isPdf = (file) => file.type === PDF || /\.pdf$/i.test(file.name ?? '');

async function base64(blob) {
  const url = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new ReceiptFileError('That file couldn’t be opened. Try again or pick another one.'));
    reader.readAsDataURL(blob);
  });
  return url.slice(url.indexOf(',') + 1);
}

async function photo(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      // Browsers turn the picture the way the camera says. Safari also opens HEIC here, others don't
      await image.decode();
    } catch {
      throw new ReceiptFileError(/hei[cf]/i.test(`${file.type} ${file.name}`)
        ? `This browser can’t open HEIC photos. Take the photo here, or use ${FORMATS_TEXT}.`
        : `That file couldn’t be opened. Use ${FORMATS_TEXT}.`);
    }
    const scale = Math.min(1, LONG_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) throw new ReceiptFileError('That photo couldn’t be prepared. Try a smaller one.');
    return { type: 'image/jpeg', data: await base64(blob), preview: URL.createObjectURL(blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Adds the picked files to the ones already there: up to 3 photos of one receipt, or one PDF. Throws ReceiptFileError. */
export async function addReceiptFiles(current, picked) {
  const files = [...picked];
  if (files.length === 0) return current;
  const pdf = files.find(isPdf);
  if (pdf && (files.length > 1 || current.length)) throw new ReceiptFileError('Add one PDF, or up to 3 photos. Not both.');
  if (!pdf && current.some((file) => file.type === PDF)) throw new ReceiptFileError('Remove the PDF first to use photos.');
  if (current.length + files.length > MAX_PHOTOS) throw new ReceiptFileError(`Add up to ${MAX_PHOTOS} photos of one receipt.`);
  const added = [];
  for (const file of files) {
    if (isPdf(file)) {
      if (file.size > MAX_BASE64_LENGTH * 0.75) throw new ReceiptFileError('That PDF is too big. Use one under 6 MB.');
      added.push({ type: PDF, data: await base64(file), preview: null });
    } else added.push(await photo(file));
  }
  const next = [...current, ...added.map((file) => ({ ...file, id: `file-${(lastId += 1)}` }))];
  if (next.reduce((sum, file) => sum + file.data.length, 0) > MAX_BASE64_LENGTH) throw new ReceiptFileError('These files are too big together. Use fewer photos.');
  return next;
}
