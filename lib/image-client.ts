// Client-side: HEIC -> JPEG conversion + downscale + re-encode so the API
// always gets a reasonably-sized JPEG, regardless of what the camera produced
// (iPhone HEIC, 12MP photos, etc.)

const MAX_DIM = 2000; // longest side
const QUALITY = 0.85;

function looksLikeHeic(file: File): boolean {
  const t = (file.type || '').toLowerCase();
  if (t.includes('heic') || t.includes('heif')) return true;
  // iOS Safari sometimes reports file.type === '' for HEIC — fall back to name
  const n = file.name.toLowerCase();
  return n.endsWith('.heic') || n.endsWith('.heif');
}

async function convertHeic(file: File): Promise<File> {
  // Dynamic import: only ship the ~115KB HEIC decoder when actually needed.
  const { heicTo } = await import('heic-to');
  const jpegBlob = await heicTo({ blob: file, type: 'image/jpeg', quality: QUALITY });
  return new File([jpegBlob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

export async function prepareImageForUpload(file: File): Promise<File> {
  if (typeof window === 'undefined') return file;

  let input: File = file;
  if (looksLikeHeic(file)) {
    try {
      input = await convertHeic(file);
    } catch (e) {
      throw new Error(
        `Could not convert HEIC photo: ${e instanceof Error ? e.message : 'unknown error'}`,
      );
    }
  }

  // Read into an ImageBitmap (handles EXIF orientation correctly)
  const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' }).catch(
    () => null,
  );
  if (!bitmap) return input;

  let { width, height } = bitmap;
  if (Math.max(width, height) > MAX_DIM) {
    const scale = MAX_DIM / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return input;
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', QUALITY),
  );
  if (!blob) return input;

  return new File([blob], 'receipt.jpg', { type: 'image/jpeg', lastModified: Date.now() });
}
