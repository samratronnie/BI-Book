import type { Book } from '../types';

export const MAX_BOOK_PHOTOS = 2;
export const MAX_RAW_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_PHOTO_SRC_LENGTH = 350_000;

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export function isSafeBookPhotoSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed || trimmed.length > MAX_PHOTO_SRC_LENGTH) {
    return false;
  }
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return true;
  }
  if (/^https:\/\/[^\s]+$/i.test(trimmed)) {
    return true;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return true;
  }
  return false;
}

export function getBookPhotos(
  book: Pick<Book, 'coverImage' | 'galleryImages'>,
): string[] {
  const candidates =
    Array.isArray(book.galleryImages) && book.galleryImages.length > 0
      ? book.galleryImages
      : book.coverImage
        ? [book.coverImage]
        : [];

  const unique: string[] = [];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || !isSafeBookPhotoSrc(trimmed)) continue;
    if (!unique.includes(trimmed)) {
      unique.push(trimmed);
    }
    if (unique.length >= MAX_BOOK_PHOTOS) break;
  }
  return unique;
}

export function validatePhotoFile(file: { type: string; size: number }): {
  ok: boolean;
  error?: string;
} {
  const normalizedType = file.type.trim().toLowerCase();
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedType)) {
    return {
      ok: false,
      error: 'Only JPG, PNG, or WebP photo files are permitted.',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'Selected image file appears to be empty.',
    };
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Each photo must be smaller than 8 MB before compression.',
    };
  }
  return { ok: true };
}

export function enforcePhotoSlotLimit(
  currentCount: number,
  incomingCount: number,
): { allowed: number; rejected: number; error?: string } {
  const remaining = Math.max(0, MAX_BOOK_PHOTOS - Math.max(0, currentCount));
  if (remaining === 0) {
    return {
      allowed: 0,
      rejected: incomingCount,
      error: `Only ${MAX_BOOK_PHOTOS} photos are permitted per book. Remove an existing photo to upload a new one.`,
    };
  }
  if (incomingCount > remaining) {
    return {
      allowed: remaining,
      rejected: incomingCount - remaining,
      error: `Only ${MAX_BOOK_PHOTOS} photos are permitted per book. Added ${remaining} photo${remaining > 1 ? 's' : ''}; ${incomingCount - remaining} extra file${incomingCount - remaining > 1 ? 's were' : ' was'} skipped.`,
    };
  }
  return { allowed: incomingCount, rejected: 0 };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = src;
  });
}

/**
 * Re-encodes uploaded book photos as JPEG data URLs sized to fit cleanly
 * inside both Firestore documents (1 MB max) and localStorage.
 */
export async function compressBookPhotoToDataUrl(file: File): Promise<string> {
  const check = validatePhotoFile(file);
  if (!check.ok) {
    throw new Error(check.error || 'Unsupported photo file.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const maxWidth = 720;
  const maxHeight = 960;
  const ratio = Math.min(1, maxWidth / Math.max(1, img.width), maxHeight / Math.max(1, img.height));
  let targetWidth = Math.max(1, Math.round(img.width * ratio));
  let targetHeight = Math.max(1, Math.round(img.height * ratio));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not supported in this browser.');
  }

  const qualities = [0.82, 0.72, 0.62, 0.5];
  for (let pass = 0; pass < 2; pass += 1) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    for (const quality of qualities) {
      const encoded = canvas.toDataURL('image/jpeg', quality);
      if (encoded.length <= MAX_PHOTO_SRC_LENGTH && isSafeBookPhotoSrc(encoded)) {
        return encoded;
      }
    }

    targetWidth = Math.max(240, Math.round(targetWidth * 0.75));
    targetHeight = Math.max(320, Math.round(targetHeight * 0.75));
  }

  throw new Error('Photo is still too large after compression. Please choose a smaller image.');
}
