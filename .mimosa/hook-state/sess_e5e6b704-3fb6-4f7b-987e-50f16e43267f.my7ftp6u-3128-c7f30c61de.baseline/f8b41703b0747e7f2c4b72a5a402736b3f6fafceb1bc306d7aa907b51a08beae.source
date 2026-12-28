// ═══════════════════════════════════════════════════════════════
// DRIVE — conversion d'un lien de partage en URL de téléchargement
// direct (mutualisé entre preview, download et génération d'aperçu).
// ═══════════════════════════════════════════════════════════════

/** Convertit un lien de partage Drive (ou autre) en URL de téléchargement direct. */
export function directFileUrl(url: string): string {
  try {
    // https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    const fileMatch = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
    if (fileMatch) return `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
    // https://drive.google.com/open?id=FILE_ID
    const openMatch = url.match(/drive\.google\.com\/open\?id=([^&#]+)/);
    if (openMatch) return `https://drive.google.com/uc?export=download&id=${openMatch[1]}`;
    return url;
  } catch {
    return url;
  }
}

/** Récupère les octets d'un fichier (Drive → direct, redirections suivies).
 * Stratégie : 3 URLs de repli pour contourner la page de confirmation
 * anti-virus de Google Drive sur les fichiers volumineux (> 25 Mo). */
export async function fetchFileBytes(url: string): Promise<{ buffer: Buffer; bytes: number }> {
  const fileId = extractDriveId(url);
  const urls: string[] = [];

  if (fileId) {
    // URLs Drive par ordre de fiabilité (contournement de l'interstitiel)
    urls.push(`https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`);
    urls.push(`https://drive.google.com/uc?export=download&id=${fileId}&confirm=t`);
    urls.push(`https://drive.google.com/uc?export=download&id=${fileId}`);
  }
  urls.push(directFileUrl(url)); // URL telle quelle (Cloudinary, etc.)

  let lastError = '';
  for (const tryUrl of urls) {
    try {
      const upstream = await fetch(tryUrl, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/pdf,*/*',
        },
      });
      if (!upstream.ok) {
        lastError = `HTTP ${upstream.status}`;
        continue;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      // Vérifier que c'est bien un fichier binaire (pas une page HTML)
      const isHtml = buffer.length > 50
        && (buffer[0] === 0x3c /* '<' */
          || buffer.subarray(0, 300).toString('utf8').toLowerCase().includes('<!doctype html')
          || buffer.subarray(0, 300).toString('utf8').toLowerCase().includes('<html'));
      if (isHtml) {
        lastError = 'Page de confirmation Drive (HTML)';
        continue;
      }
      if (buffer.length < 100) {
        lastError = `Fichier trop petit (${buffer.length} octets)`;
        continue;
      }
      return { buffer, bytes: buffer.length };
    } catch (e) {
      lastError = e instanceof Error ? e.message : 'Erreur réseau';
    }
  }
  // Diagnostic précis
  const isDriveRestricted = url.includes('usp=drive') || url.includes('drive.google.com');
  if (isDriveRestricted) {
    throw new Error(
      "PDF Google Drive inaccessible (partage restreint). OUVREZ le fichier dans Drive → bouton « Partager » → changez « Restreint » en « Toute personne disposant du lien » → copiez le NOUVEAU lien (qui contient 'usp=sharing') et collez-le ici."
    );
  }
  throw new Error(`Téléchargement impossible (${lastError}).`);
}

/** Extrait l'ID d'un fichier Google Drive depuis son URL. */
function extractDriveId(url: string): string | null {
  const m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/)
    || url.match(/[?&]id=([^&#]+)/)
    || url.match(/drive\.google\.com\/open\?id=([^&#]+)/);
  return m ? m[1] : null;
}
