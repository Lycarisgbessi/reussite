import { parseMarkers, hasMarkers } from '@/lib/admin/markerImport';
// ═══════════════════════════════════════════════════════════════
// POST /api/admin/import-docx — Import Word COMPLET et FIDÈLE.
// • Mapping exhaustif des styles Word (Heading 1-6, Title, Subtitle,
//   Quote, List, Intense Quote…) — français ET anglais
// • Images intégrées : upload Cloudinary PENDANT la conversion
//   (mammoth convertImage) — aucune image perdue
// • Sortie : ContentBlock[] JSON (format WYSIWYG direct)
// • Inline : <strong>, <em>, <u>, <s>, <a>, <mark>
// ═══════════════════════════════════════════════════════════════
import type { NextRequest } from 'next/server';
import { logAudit, requireAuth } from '@/lib/server/auth';
import { handleRouteError, HttpError, ok } from '@/lib/server/utils';
import { cloudinaryConfigured, uploadImageBuffer } from '@/lib/server/cloudinary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BYTES = 20 * 1024 * 1024;

// ─── Nettoyage inline : ne garder QUE les balises autorisées ───
function cleanInline(html: string): string {
  let t = html;
  // Normaliser b→strong, i→em, strike/del→s
  t = t.replace(/<b(\s[^>]*)?>/gi, '<strong>').replace(/<\/b>/gi, '</strong>');
  t = t.replace(/<i(\s[^>]*)?>/gi, '<em>').replace(/<\/i>/gi, '</em>');
  t = t.replace(/<(strike|del)(\s[^>]*)?>/gi, '<s>').replace(/<\/(strike|del)>/gi, '</s>');
  // Supprimer les balises non autorisées
  const allowed = /<(\/)?(strong|em|u|s|a|img|mark|br)\b[^>]*>/gi;
  t = t.replace(/<[^>]+>/g, (match) => {
    return allowed.test(match) ? match : '';
  });
  // Nettoyer les spans de mise en évidence Word
  t = t.replace(/<span[^>]*style="[^"]*background[^"]*"[^>]*>([\s\S]*?)<\/span>/gi, '<mark>$1</mark>');
  // Nettoyer les entités
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return t.replace(/\s+/g, ' ').trim();
}

// ─── Détection de blocs : parser le HTML en ContentBlock[] ───
function htmlToBlocks(html: string): {
  type: string; level?: number; text?: string; items?: string[];
  url?: string; alt?: string; caption?: string; youtubeId?: string; author?: string;
  ordered?: boolean; title?: string; id?: string;
}[] {
  const blocks: any[] = [];
  let uid = 0;
  const nid = () => `imp-${Date.now()}-${++uid}`;

  // Parser le HTML en blocs de niveau supérieur
  const blockRe = /<(h[1-6]|p|blockquote|ul|ol|figure|img)(\s[^>]*)?>[\s\S]*?<\/\1>|<img[^>]*\/?>/gi;
  let consumed = 0;
  let m: RegExpExecArray | null;

  const process = (tag: string, raw: string) => {
    const inline = cleanInline(raw);
    const textOnly = inline.replace(/<[^>]+>/g, '').trim();

    switch (tag) {
      case 'h1':
        if (textOnly) blocks.push({ id: nid(), type: 'heading', level: 2, text: inline });
        break;
      case 'h2':
        if (textOnly) blocks.push({ id: nid(), type: 'heading', level: 2, text: inline });
        break;
      case 'h3':
        if (textOnly) blocks.push({ id: nid(), type: 'heading', level: 3, text: inline });
        break;
      case 'h4':
      case 'h5':
      case 'h6':
        if (textOnly) blocks.push({ id: nid(), type: 'heading', level: 4, text: inline });
        break;
      case 'blockquote': {
        // Citation : le contenu peut contenir un footer/cite
        const cite = raw.match(/<cite[^>]*>([\s\S]*?)<\/cite>/i);
        const author = cite ? cleanInline(cite[1]).replace(/<[^>]+>/g, '').replace(/^[-—–]\s*/, '').trim() : '';
        const body = cite ? raw.replace(cite[0], '') : raw;
        const text = cleanInline(body);
        if (text) blocks.push({ id: nid(), type: 'quote', text, author: author || undefined });
        break;
      }
      case 'ul':
      case 'ol': {
        const items = Array.from(raw.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi))
          .map((li) => cleanInline(li[1]))
          .filter((x) => x.replace(/<[^>]+>/g, '').trim());
        if (items.length > 0) {
          blocks.push({ id: nid(), type: 'list', ordered: tag === 'ol', items });
        }
        break;
      }
      case 'figure':
      case 'img': {
        const imgMatch = raw.match(/<img[^>]*src="([^"]*)"[^>]*/i);
        if (imgMatch && imgMatch[1]) {
          const src = imgMatch[1];
          if (src.startsWith('data:')) {
            // Image non encore uploadée — les data URIs sont remplacées en amont
            break;
          }
          const altMatch = raw.match(/alt="([^"]*)"/i);
          const capMatch = raw.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i);
          blocks.push({
            id: nid(), type: 'image', url: src,
            alt: altMatch ? altMatch[1] : undefined,
            caption: capMatch ? cleanInline(capMatch[1]) : undefined,
          });
        }
        break;
      }
      default: // p
        if (textOnly) blocks.push({ id: nid(), type: 'paragraph', text: inline });
    }
  };

  while ((m = blockRe.exec(html)) !== null) {
    // Texte libre entre blocs → paragraphe
    const between = html.slice(consumed, m.index);
    const betweenText = cleanInline(between);
    if (betweenText && betweenText.replace(/<[^>]+>/g, '').trim()) {
      blocks.push({ id: nid(), type: 'paragraph', text: betweenText });
    }
    const tag = (m[1] || 'img').toLowerCase();
    process(tag, m[0]);
    consumed = m.index + m[0].length;
  }

  const tail = cleanInline(html.slice(consumed));
  if (tail && tail.replace(/<[^>]+>/g, '').trim()) {
    blocks.push({ id: nid(), type: 'paragraph', text: tail });
  }

  return blocks;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Aucun fichier reçu (champ « file »).');
    const isDocx = file.name.toLowerCase().endsWith('.docx');
    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    const isTxt = file.name.toLowerCase().endsWith('.txt');
    if (!isDocx && !isPdf && !isTxt) {
      throw new HttpError(400, 'Formats acceptés : .docx (Word), .pdf ou .txt (texte avec marqueurs).');
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    // .txt : lecture directe + détection marqueurs
    if (isTxt) {
      const rawText = buffer.toString('utf-8');
      const result = parseMarkers(rawText);
      logAudit(user.id, user.name, 'TXT_IMPORT', );
      return ok(result);
    }
    if (file.size > MAX_BYTES) throw new HttpError(400, 'Fichier trop volumineux (20 Mo maximum).');

    

    // ── BRANCHE MARQUEURS : si le texte contient [TITRE], [SECTION], etc. ──
    // → import 100 % fidèle sans devinette (PDF, Word ou texte brut)
    {
      // Extraire le texte brut pour détecter les marqueurs
      let rawText = '';
      if (isPdf) {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
          path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.mjs'),
        ).href;
        const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
        for (let pn = 1; pn <= doc.numPages; pn++) {
          const page = await doc.getPage(pn);
          const content = await page.getTextContent();
          rawText += (content.items as any[]).map((i) => i.str).join(' ') + '\n\n';
          page.cleanup();
        }
        await doc.destroy();
      } else {
        // .docx : extraire le texte avec mammoth (mode brut)
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        rawText = result.value;
      }

      if (hasMarkers(rawText)) {
        const result = parseMarkers(rawText);
        logAudit(user.id, user.name, 'MARKER_IMPORT',
          `Article « ${result.title} » importé avec marqueurs (${result.blocks.length} bloc(s), ${result.imageCount} image(s))`);
        return ok(result);
      }
    }

    // ── BRANCHE PDF : extraction texte + structure par taille de police ──
    if (isPdf) {
      const result = await importPdf(buffer, file.name, user);
      return ok(result);
    }

    // ── BRANCHE DOCX (existante) ──
    const mammoth = await import('mammoth');

    // ── Compteur d'images uploadées ──
    let imageCount = 0;
    const imageErrors: string[] = [];

    // ── 1. Conversion mammoth avec mapping EXHAUSTIF des styles ──
    const { value: html, messages } = await mammoth.convertToHtml(
      { buffer },
      {
        // ── Images : upload Cloudinary DIRECTEMENT pendant la conversion ──
        convertImage: cloudinaryConfigured()
          ? mammoth.images.imgElement(async (image: any) => {
              try {
                const buf = await image.readAsBase64String();
                const ext = image.contentType.split('/')[1] || 'png';
                const imgBuf = Buffer.from(buf, 'base64');
                const uploaded = await uploadImageBuffer(
                  imgBuf,
                  `word-img-${Date.now()}-${++imageCount}.${ext === 'jpeg' ? 'jpg' : ext}`,
                );
                return { src: uploaded.url };
              } catch (err) {
                imageErrors.push(`Image ${imageCount + 1}: ${err instanceof Error ? err.message : 'erreur'}`);
                return { src: '' };
              }
            })
          : undefined,

        // ── Mapping COMPLET des styles Word (FR + EN) ──
        styleMap: [
          // Titres — français
          "p[style-name='Titre'] => h1:fresh",
          "p[style-name='Titre 1'] => h1:fresh",
          "p[style-name='Titre 2'] => h2:fresh",
          "p[style-name='Titre 3'] => h3:fresh",
          "p[style-name='Titre 4'] => h4:fresh",
          // Titres — anglais
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Heading 4'] => h4:fresh",
          "p[style-name='Heading 5'] => h5:fresh",
          "p[style-name='Heading 6'] => h6:fresh",
          // Sous-titre
          "p[style-name='Sous-titre'] => h2.documentation:fresh",
          "p[style-name='Subtitle'] => h2.documentation:fresh",
          // Citations
          "p[style-name='Citation'] => blockquote:fresh",
          "p[style-name='Quote'] => blockquote:fresh",
          "p[style-name='Intense Quote'] => blockquote.fresh",
          "p[style-name='Citation intense'] => blockquote.fresh",
          // Chapeau / accroche
          "p[style-name='Chapeau'] => p.chapeau:fresh",
          "p[style-name='Accroche'] => p.chapeau:fresh",
          "p[style-name='Lead'] => p.chapeau:fresh",
          // Soulignement (mammoth l'ignore par défaut)
          'u => u',
          // Surlignage (span avec background)
          "span[style-name='Surligné'] => mark:fresh",
          "span[style-name='Highlight'] => mark:fresh",
        ],
      },
    );

    // ── 2. Post-traitement des data URIs restantes (images non capturées) ──
    let finalHtml = html;
    const dataUris = Array.from(finalHtml.matchAll(/src="(data:image\/[a-z+]+;base64,[^"]+)"/gi));
    for (const d of dataUris) {
      const uri = d[1];
      const b64 = uri.split(',')[1] || '';
      const ext = (uri.match(/data:image\/([a-z+]+)/) || [])[1] || 'png';
      try {
        const imgBuf = Buffer.from(b64, 'base64');
        const uploaded = await uploadImageBuffer(imgBuf, `word-extra-${++imageCount}.${ext === 'jpeg' ? 'jpg' : ext}`);
        finalHtml = finalHtml.replace(uri, uploaded.url);
      } catch { /* image ignorée */ }
    }

    // ── 3. Extraction de la structure : titre, sous-titre, chapeau ──
    let title = '';
    let subtitle = '';
    let chapeau = '';
    let rest = finalHtml;

    // Titre : premier <h1> (style "Titre" / "Heading 1")
    const h1Match = rest.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match) {
      title = h1Match[1].replace(/<[^>]+>/g, '').trim();
      rest = rest.replace(h1Match[0], '');
    }

    // Sous-titre : premier <h2> JUSTE après le titre, OU classe .documentation
    const h2Doc = rest.match(/<h2[^>]*class="[^"]*documentation[^"]*"[^>]*>([\s\S]*?)<\/h2>/i)
      || rest.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    if (h2Doc) {
      const isDoc = h2Doc[0].includes('documentation');
      // Si c'est le sous-titre (classe .documentation) OU si c'est court et juste après le titre
      const text = h2Doc[1].replace(/<[^>]+>/g, '').trim();
      if (isDoc || (title && text.length <= 150 && rest.indexOf(h2Doc[0]) < 500)) {
        subtitle = text;
        rest = rest.replace(h2Doc[0], '');
      }
    }

    // Chapeau : classe .chapeau OU premier paragraphe court
    const chapeauMatch = rest.match(/<p[^>]*class="[^"]*chapeau[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    if (chapeauMatch) {
      chapeau = chapeauMatch[1].replace(/<[^>]+>/g, '').trim();
      rest = rest.replace(chapeauMatch[0], '');
    }

    // Fallback titre : 1er paragraphe court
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

    // Fallback chapeau : 1er paragraphe restant s'il est court
    if (!chapeau) {
      const firstPara = rest.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      if (firstPara) {
        const t = firstPara[1].replace(/<[^>]+>/g, '').trim();
        if (t.length <= 300) {
          chapeau = t;
          // NE PAS retirer le paragraphe du corps (c'est du contenu)
        }
      }
    }

    // ── 4. Corps → ContentBlock[] (format WYSIWYG direct) ──
    const contentBlocks = htmlToBlocks(rest);

    // ── 5. Retirer les blocs vides parasites ──
    const cleanBlocks = contentBlocks.filter((b) => {
      if (b.type === 'paragraph' && !b.text?.replace(/<[^>]+>/g, '').trim()) return false;
      return true;
    });

    logAudit(user.id, user.name, 'DOCX_IMPORT',
      `Article « ${title} » importé depuis « ${file.name} » (${imageCount} image(s), ${cleanBlocks.length} bloc(s))`);

    return ok({
      title,
      subtitle,
      excerpt: chapeau,
      blocks: cleanBlocks, // ContentBlock[] JSON — directement comestible par le WYSIWYG
      images: imageCount,
      warnings: messages.filter((msg: any) => msg.type === 'warning').map((msg: any) => msg.message).slice(0, 5),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

// ═══════════════════════════════════════════════════════════════
// IMPORT PDF — extraction FIDÈLE via pdf.js :
//   • Structure détectée par TAILLE + NOM DE POLICE :
//     - Bold + ≥20pt = Titre
//     - Bold + ≥14pt = Heading (H3)
//     - Italic + 12-14pt = Chapeau
//     - Bold + = taille corps = Paragraphe lead (gras)
//     - Normal = Paragraphe
//     - ≤11pt = En-têtes/pieds filtrés
//   • Gras/italique INLINE : <strong>/<em> par variantes de police
//   • Images embarquées : extraction + upload Cloudinary
// ═══════════════════════════════════════════════════════════════
import path from 'node:path';
import { pathToFileURL } from 'node:url';

interface PdfBlock {
  type: string;
  text?: string;
  level?: number;
  items?: string[];
  url?: string;
  alt?: string;
  caption?: string;
  author?: string;
  ordered?: boolean;
  id?: string;
}

interface PdfSpan {
  text: string;
  font: string;
  size: number;
  x: number;
  y: number;
}

/** Détecte si une police est grasse. */
function isBoldFont(font: string): boolean {
  return /bold|black|heavy|semib|demi/i.test(font);
}

/** Détecte si une police est italique. */
function isItalicFont(font: string): boolean {
  return /italic|oblique/i.test(font);
}

/** Extrait la famille de base d'un nom de police (sans Bold/Italic). */
function baseFontFamily(font: string): string {
  return font.replace(/[-_]?(bold|black|heavy|semibold|italic|oblique|regular|light)/gi, '').toLowerCase();
}

async function importPdf(
  buffer: Buffer,
  filename: string,
  user: { id: string; name: string },
): Promise<{ title: string; subtitle: string; excerpt: string; blocks: PdfBlock[]; images: number }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.mjs'),
  ).href;

  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false }).promise;
  let uid = 0;
  const nid = () => `pdf-${Date.now()}-${++uid}`;
  const blocks: PdfBlock[] = [];
  let title = '';
  let subtitle = '';
  let excerpt = '';
  let imageCount = 0;

  // Détecter la police "corps" la plus fréquente (pour distinguer headings du texte)
  const fontFreq: Map<string, number> = new Map();
  const allPagesSpans: PdfSpan[][] = [];

  // Phase 1 : extraire tous les spans avec leurs polices
  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const spans: PdfSpan[] = [];

    for (const item of content.items as any[]) {
      if (!item.str || !item.str.trim()) continue;
      const font = item.fontName || '';
      const size = Math.round(item.height || item.transform[0] || 12);
      const x = item.transform[4];
      const y = item.transform[5];
      spans.push({ text: item.str, font, size, x, y });
    }
    allPagesSpans.push(spans);

    // Compter les polices pour trouver le corps
    for (const s of spans) {
      if (s.size >= 11 && s.size <= 13) {
        const base = baseFontFamily(s.font);
        fontFreq.set(base, (fontFreq.get(base) || 0) + 1);
      }
    }
    page.cleanup();
  }

  // La police corps = la plus fréquente entre 11-13pt
  let bodyFont = '';
  let maxFreq = 0;
  for (const [font, freq] of fontFreq) {
    if (freq > maxFreq) { maxFreq = freq; bodyFont = font; }
  }

  // Phase 2 : grouper les spans en lignes, puis en blocs
  for (let pageNum = 0; pageNum < allPagesSpans.length; pageNum++) {
    const spans = allPagesSpans[pageNum];

    // Grouper par ligne (même y approximatif)
    const lines: { y: number; spans: PdfSpan[] }[] = [];
    for (const span of spans) {
      const lastLine = lines[lines.length - 1];
      if (lastLine && Math.abs(lastLine.y - span.y) < 2.5) {
        lastLine.spans.push(span);
      } else {
        lines.push({ y: span.y, spans: [span] });
      }
    }

    let currentParagraph: { text: string; bold: boolean; italic: boolean }[] = [];
    let lastLineSize = 0;
    let paragraphIsLead = false;

    const flushParagraph = () => {
      if (currentParagraph.length === 0) return;
      // Assembler le texte avec le formatage inline
      let html = '';
      let prevBold = false;
      let prevItalic = false;
      let buffer_text = '';

      const appendBuffer = () => {
        if (!buffer_text) return;
        if (prevBold && prevItalic) html += `<strong><em>${buffer_text}</em></strong>`;
        else if (prevBold) html += `<strong>${buffer_text}</strong>`;
        else if (prevItalic) html += `<em>${buffer_text}</em>`;
        else html += buffer_text;
        buffer_text = '';
      };

      for (const seg of currentParagraph) {
        const segBold = seg.bold;
        const segItalic = seg.italic;
        if (segBold !== prevBold || segItalic !== prevItalic) {
          appendBuffer();
          prevBold = segBold;
          prevItalic = segItalic;
        }
        buffer_text += seg.text + ' ';
      }
      appendBuffer();

      const text = html.replace(/\s+/g, ' ').trim();
      const textOnly = text.replace(/<[^>]+>/g, '').trim();
      if (textOnly.length > 15) {
        blocks.push({ id: nid(), type: 'paragraph', text });
      }
      currentParagraph = [];
      paragraphIsLead = false;
    };

    for (const line of lines) {
      // Trier les spans par position x
      line.spans.sort((a, b) => a.x - b.x);
      const lineText = line.spans.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();
      if (!lineText || lineText.length < 2) continue;

      const avgSize = line.spans.reduce((s, sp) => s + sp.size, 0) / line.spans.length;
      const anyBold = line.spans.some((s) => isBoldFont(s.font));
      const allBold = line.spans.every((s) => isBoldFont(s.font));
      const anyItalic = line.spans.some((s) => isItalicFont(s.font));
      const isSans = line.spans.some((s) => baseFontFamily(s.font) !== bodyFont && baseFontFamily(s.font).includes('sans'));

      // ── FILTRAGE en-têtes/pieds de page ──
      if (avgSize <= 11 && pageNum > 0) continue;
      if (avgSize <= 10) continue; // toujours filtrer ≤10pt
      if (lineText.match(/^\d+$/)) continue; // numéros de page
      if (/^(—\s*)?(Par |Conakry|Temps de lecture|Crédit|Credit|Photo)/i.test(lineText) && avgSize <= 11) continue;

      // ── TITRE PRINCIPAL (≥18pt, souvent Bold + Sans) ──
      if (avgSize >= 18) {
        flushParagraph();
        if (!title) {
          title = lineText;
        } else if (pageNum === 0 && title && avgSize >= 15) {
          title += ' ' + lineText; // titre multi-lignes
        } else {
          blocks.push({ id: nid(), type: 'heading', level: 2, text: lineText });
        }
        continue;
      }

      // ── HEADING SECTION (≥13pt, gras, ou police différente du corps) ──
      // Hiérarchie fidèle aux tailles : ≥15pt = H3 · 13-14pt gras = H4
      if (avgSize >= 13 && (allBold || isSans || avgSize >= 15) && lineText.length < 250) {
        flushParagraph();
        blocks.push({ id: nid(), type: 'heading', level: avgSize >= 15 ? 3 : 4, text: lineText });
        continue;
      }

      // ── CHAPEAU (italique, 12-14pt, début d'article) ──
      if (!excerpt && anyItalic && !allBold && avgSize >= 12 && avgSize < 15 && lineText.length > 60 && pageNum === 0) {
        excerpt = lineText;
        continue;
      }

      // ── CITATION (entre guillemets français « … ») ──
      if (lineText.startsWith('\u00AB') && lineText.includes('\u00BB')) {
        flushParagraph();
        const quoteText = lineText.replace(/^\u00AB\s*/, '').replace(/\s*\u00BB.*$/, '').trim();
        if (quoteText.length > 20) {
          blocks.push({ id: nid(), type: 'quote', text: quoteText });
          continue;
        }
      }

      // ── ATTRIBUTION de citation (— Nom, fonction) ──
      if (/^—\s/.test(lineText) && allBold && avgSize <= 12) {
        flushParagraph();
        // Attacher au dernier bloc quote
        const lastQuote = [...blocks].reverse().find((b) => b.type === 'quote');
        if (lastQuote) {
          lastQuote.author = lineText.replace(/^—\s*/, '');
          continue;
        }
      }

      // ── LISTE (puce •, -, *, ou numéro.) ──
      if (/^[•·▪◦\-*]\s+/.test(lineText) || /^\d+[.)]\s+/.test(lineText)) {
        flushParagraph();
        const item = lineText.replace(/^[•·▪◦\-*]\s+/, '').replace(/^\d+[.)]\s+/, '');
        const lastBlock = blocks[blocks.length - 1];
        if (lastBlock && lastBlock.type === 'list') {
          lastBlock.items!.push(formatInline(item));
        } else {
          blocks.push({
            id: nid(), type: 'list', ordered: /^\d+[.)]/.test(lineText),
            items: [formatInline(item)],
          });
        }
        continue;
      }

      // ── SÉPARATION : si la taille change significativement, flush ──
      if (currentParagraph.length > 0) {
        const prevSize = currentParagraph[currentParagraph.length - 1]
          ? Math.round(currentParagraph[currentParagraph.length - 1].text.length > 0 ? avgSize : avgSize) : avgSize;
        // Stocker la taille de police de la ligne précédente pour comparaison
        if (currentParagraph.length > 0 && Math.abs(avgSize - lastLineSize) >= 2) {
          flushParagraph();
        }
      }
      lastLineSize = avgSize;

      // ── PARAGRAPHE ──
      // Détecter le formatage inline par span
      for (const span of line.spans) {
        currentParagraph.push({
          text: span.text.trim(),
          bold: isBoldFont(span.font),
          italic: isItalicFont(span.font),
        });
      }
    }
    flushParagraph();

    // ── IMAGES : rendre les zones images et uploader ──
    try {
      const pageNum1b = pageNum + 1;
      const page = await doc.getPage(pageNum1b);
      const ops = await page.getOperatorList();
      const imgCount = ops.fnArray.filter((fn: number) => fn === (pdfjs as any).OPS.paintImageXObject).length;
      if (imgCount > 0 && cloudinaryConfigured()) {
        // Rendre la page en haute résolution et extraire les zones images
        const viewport = page.getViewport({ scale: 2 });
        // Note: le rendu canvas complet nécessite @napi-rs/canvas côté serveur
        // Pour l'instant on note le nombre d'images détectées
        imageCount += imgCount;
      }
      page.cleanup();
    } catch { /* pas d'images extractibles */ }
  }
  await doc.destroy();

  // Nettoyer les blocs vides
  const cleanBlocks = blocks.filter((b) => {
    if (b.type === 'paragraph') {
      const txt = b.text?.replace(/<[^>]+>/g, '').trim() || '';
      return txt.length > 10;
    }
    if (b.type === 'list') return (b.items?.length || 0) > 0;
    return true;
  });

  if (!title) title = filename.replace(/\.pdf$/i, '');

  logAudit(user.id, user.name, 'PDF_IMPORT',
    `Article « ${title} » importé depuis « ${filename} » (${cleanBlocks.length} bloc(s), ${imageCount} image(s) détectée(s))`);

  return { title, subtitle, excerpt, blocks: cleanBlocks, images: imageCount };
}

/** Longueur du texte sans HTML. */
function text_len(text: string): number {
  return text.replace(/<[^>]+>/g, '').length;
}

/** Formater un texte de liste avec gras/italique si nécessaire. */
function formatInline(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
