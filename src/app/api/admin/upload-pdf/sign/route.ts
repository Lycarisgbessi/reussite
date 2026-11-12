// ═══════════════════════════════════════════════════════════════
// GET /api/admin/upload-pdf/sign — signature d'upload DIRECT vers
// Cloudinary. Le navigateur envoie ensuite le PDF directement à
// Cloudinary (aucune limite de taille côté Vercel, qui plafonne les
// requêtes à ~4,5 Mo — les vrais magazines de 10-50 Mo ne passaient
// donc JAMAIS par l'ancienne route).
// ═══════════════════════════════════════════════════════════════
import type { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, ok } from '@/lib/server/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new HttpError(503, 'Cloudinary non configuré (clés manquantes).');
    }
    const folder = 'reussite-magazine';
    const timestamp = Math.floor(Date.now() / 1000);
    // Signature : params triés alphabétiquement + api_secret (SHA-1)
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');
    return ok({ cloudName, apiKey, timestamp, signature, folder });
  } catch (err) {
    return handleRouteError(err);
  }
}
