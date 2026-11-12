// ═══════════════════════════════════════════════════════════════
// POST /api/admin/import-docx — import d'un article rédigé dans
// Word (.docx). Le document est ANALYSÉ (mammoth) :
//   • Titre (1er « Titre » / Heading 1 — sinon 1re ligne courte)
//   • Sous-titre (1er « Sous-titre » / Heading 2 après le titre)
//   • Chapeau / résumé (1er paragraphe court)
//   • Corps : titres H2/H3, paragraphes, listes, citations,
//     gras/italique/souligné, liens — convertis en marqueurs fluides
//   • Images du document : uploadées vers Cloudinary puis insérées
// Renvoie { title, subtitle, excerpt, content, images }.
// ═══════════════════════════════════════════════════════════════
import type { NextRequest } from 'next/server';
import { logAudit, requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, ok } from '@/lib/server/utils';
import { cloudinaryConfigured, uploadImageBuffer } from '@/lib/server/cloudinary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BYTES = 20 * 1024 * 1024; // 20 Mo

/** Fragment HTML → texte avec marqueurs en ligne (gras, liens…). */
function inlineHtml(fragment: string): string {
  let t = fragment;
  t = t.replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*>/gi, (_m, src, alt) => `![${alt}](${src})`);
  t = t.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, txt) => `[${txt}](${href})`);
  t = t.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => (txt.trim() ? `**${txt}**` : txt));
  t = t.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => (txt.trim() ? `*${txt}*` : txt));
  t = t.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, (_m, txt) => (txt.trim() ? `__${txt}__` : txt));
  t = t.replace(/<(strike|s|del)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => (txt.trim() ? `~~${txt}~~` : txt));
  t = t.replace(/<br\s*\/?>/gi, '\n');
  t = t.replace(/<[^>]+>/g, '');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return t.replace(/[ \t]+/g, ' ').trim();
}

/** HTML complet de mammoth → texte fluide de l'éditeur. */
function htmlToFluent(html: string): string {
  const out: string[] = [];
  // Blocs de niveau supérieur : h1-h4, p, blockquote, ul, ol, img
  const blockRe = /<(h1|h2|h3|h4|p|blockquote|ul|ol)(\s[^>]*)?>[\s\S]*?<\/\1>|<img[^>]*>/gi;
  let consumed = 0;
  let m: RegExpExecArray | null;

  const pushBlock = (tag: string, raw: string) => {
    const txt = inlineHtml(raw);
    switch (tag) {
      case 'h1':
      case 'h2':
        if (txt) out.push('## ' + txt);
        break;
      case 'h3':
      case 'h4':
        if (txt) out.push('### ' + txt);
        break;
      case 'blockquote':
        if (txt) out.push('> ' + txt);
        break;
      case 'ul':
      case 'ol': {
        const items = Array.from(raw.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi))
          .map((li) => inlineHtml(li[1]))
          .filter(Boolean);
        items.forEach((it, n) => out.push(tag === 'ol' ? `${n + 1}. ${it}` : `- ${it}`));
        break;
      }
      default:
        if (txt) out.push(txt);
    }
  };

  while ((m = blockRe.exec(html)) !== null) {
    const between = inlineHtml(html.slice(consumed, m.index));
    if (between) out.push(between);
    const tag = (m[1] || 'img').toLowerCase();
    pushBlock(tag, m[0]);
    consumed = m.index + m[0].length;
  }
  const tail = inlineHtml(html.slice(consumed));
  if (tail) out.push(tail);

  return out.join('\n\n');
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Aucun fichier reçu (champ « file »).');
    if (!file.name.toLowerCase().endsWith('.docx')) {
      throw new HttpError(400, 'Seuls les documents Word .docx sont acceptés (réenregistrez votre .doc en .docx).');
    }
    if (file.size > MAX_BYTES) throw new HttpError(400, 'Fichier trop volumineux (20 Mo maximum).');

    const buffer = Buffer.from(await file.arrayBuffer());
    const mammoth = await import('mammoth');

    // 1. HTML sémantique (styles Word mappés : Titre, Sous-titre, Chapeau…)
    const { value: html } = await mammoth.convertToHtml(
      { buffer },
      {
        styleMap: [
          "p[style-name='Titre'] => h1:fresh",
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Sous-titre'] => h2:fresh",
          "p[style-name='Subtitle'] => h2:fresh",
          "p[style-name='Chapeau'] => blockquote:fresh",
          "p[style-name='Quote'] => blockquote:fresh",
          "p[style-name='Citation'] => blockquote:fresh",
          'u => u',
        ],
      },
    );

    // 2. Images du document : data URI → Cloudinary
    let finalHtml = html;
    const dataUris = Array.from(html.matchAll(/src="(data:image\/[a-z+]+;base64,[^"]+)"/gi));
    if (dataUris.length > 0) {
      if (!cloudinaryConfigured()) {
        throw new HttpError(503, "Cloudinary non configuré : impossible d'importer les images du document.");
      }
      for (const d of dataUris) {
        const uri = d[1];
        const b64 = uri.split(',')[1] || '';
        const ext = (uri.match(/data:image\/([a-z+]+)/) || [])[1] || 'png';
        try {
          const imgBuf = Buffer.from(b64, 'base64');
          const uploaded = await uploadImageBuffer(imgBuf, `word-import.${ext === 'jpeg' ? 'jpg' : ext}`);
          finalHtml = finalHtml.replace(uri, uploaded.url);
        } catch {
          // image ignorée proprement
        }
      }
    }

    // 3. Structure : titre / sous-titre / chapeau / corps
    const titleMatch = finalHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    let title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';
    let rest = titleMatch ? finalHtml.replace(titleMatch[0], '') : finalHtml;

    const subMatch = rest.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    let subtitle = subMatch ? subMatch[1].replace(/<[^>]+>/g, '').trim() : '';
    if (subMatch) rest = rest.replace(subMatch[0], '');

    if (!title) {
      const firstP = rest.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const t = firstP ? firstP[1].replace(/<[^>]+>/g, '').trim() : '';
      if (t && t.length <= 120) {
        title = t;
        rest = rest.replace(firstP![0], '');
      } else {
        title = file.name.replace(/\.docx$/i, '');
      }
    }

    let excerpt = '';
    const firstPara = rest.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    if (firstPara) {
      const t = firstPara[1].replace(/<[^>]+>/g, '').trim();
      if (t.length <= 300) {
        excerpt = t;
        rest = rest.replace(firstPara[0], '');
      }
    }

    // 4. Corps en marqueurs fluides
    const content = htmlToFluent(rest);

    logAudit(user.id, user.name, 'DOCX_IMPORT', `Article importé depuis « ${file.name} » (${dataUris.length} image(s))`);

    return ok({ title, subtitle, excerpt, content, images: dataUris.length });
  } catch (err) {
    return handleRouteError(err);
  }
}
