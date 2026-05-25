import { requireUser } from '@/lib/auth';
import { scanReceipt } from '@/lib/scan';
import { handle, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const maxDuration = 60;

type Supported = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

function sniffMime(buf: Buffer): Supported | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  )
    return 'image/png';
  // GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  // WebP: "RIFF"...."WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  )
    return 'image/webp';
  return null;
}

export async function POST(req: Request) {
  return handle(async () => {
    await requireUser();
    const form = await req.formData();
    const file = form.get('image');
    if (!(file instanceof File)) throw new Error('image file required');
    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.byteLength < 256) throw new Error('Image is empty or too small');
    if (buf.byteLength > 9 * 1024 * 1024) throw new Error('Image too large (max 9MB)');

    const detected = sniffMime(buf);
    if (!detected) {
      // Client should already convert HEIC -> JPEG before upload, so this
      // should only fire for truly broken / unknown formats.
      throw new Error('Unsupported image format. Try a JPG or PNG.');
    }

    const scanned = await scanReceipt(buf.toString('base64'), detected);
    return ok({ scanned });
  });
}
