// ═══════════════════════════════════════════════════════════════
// IMPORT MARQUEURS — le rédacteur BALISE son document avec des
// marqueurs simples, et l'import est 100 % FIDÈLE (aucune devinette).
//
// Marqueurs supportés (au début d'une ligne) :
//   [TITRE]       → Titre de l'article
//   [SOUS-TITRE]  → Sous-titre
//   [CHAPEAU]     → Chapeau / résumé (2-3 phrases)
//   [SECTION]     → Titre de section (grand, H2)
//   [SOUS-SECTION]→ Sous-titre (H3)
//   [CITATION]    → Citation / témoignage
//   [AUTEUR]      → Auteur de la citation précédente
//   [IMAGE]       → URL de l'image OU description (à remplacer ensuite)
//   [LEGENDE]     → Légende de l'image précédente
//   [LISTE]       → Début d'une liste
//   [/LISTE]      → Fin d'une liste
//   [ENCADRE]     → Encadré « À retenir »
//   [VIDEO]       → URL YouTube à intégrer
//
// Texte sans marqueur = paragraphe normal.
// Formatage inline : **gras**, *italique*, __souligné__, ==surligné==
// ═══════════════════════════════════════════════════════════════

export interface MarkerResult {
  title: string;
  subtitle: string;
  excerpt: string;
  blocks: {
    id: string; type: string; text?: string; level?: number;
    items?: string[]; url?: string; alt?: string; caption?: string;
    author?: string; ordered?: boolean; youtubeId?: string; title?: string;
  }[];
  hasMarkers: boolean;
  imageCount: number;
}

/** Détecte si le texte contient des marqueurs. */
export function hasMarkers(text: string): boolean {
  return /\[(TITRE|SOUS-TITRE|CHAPEAU|SECTION|SOUS-SECTION|CITATION|AUTEUR|IMAGE|LEGENDE|LISTE|ENCADRE|VIDEO)/i.test(text);
}

/** Convertit les marqueurs inline (**gras**, *italique*…) en HTML. */
function inlineToHtml(text: string): string {
  let t = text;
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  t = t.replace(/__([^_]+)__/g, '<u>$1</u>');
  t = t.replace(/==([^=]+)==/g, '<mark>$1</mark>');
  t = t.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  return t;
}

/** Parse un texte balisé avec marqueurs → MarkerResult. */
export function parseMarkers(rawText: string): MarkerResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  let uid = 0;
  const nid = () => `mrk-${Date.now()}-${++uid}`;
  const blocks: MarkerResult['blocks'] = [];
  let title = '';
  let subtitle = '';
  let excerpt = '';
  let imageCount = 0;

  let inList = false;
  let listItems: string[] = [];
  let listOrdered = false;
  let lastImageIndex = -1;
  let currentParagraph: string[] = [];

  const flushParagraph = () => {
    if (currentParagraph.length === 0) return;
    const text = inlineToHtml(currentParagraph.join(' ').replace(/\s+/g, ' ').trim());
    if (text.replace(/<[^>]+>/g, '').trim().length > 0) {
      blocks.push({ id: nid(), type: 'paragraph', text });
    }
    currentParagraph = [];
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ id: nid(), type: 'list', ordered: listOrdered, items: listItems.map(inlineToHtml) });
    }
    inList = false;
    listItems = [];
    listOrdered = false;
  };

  for (const line of lines) {
    if (!line) {
      // Ligne vide : séparer les paragraphes
      if (inList) continue; // dans une liste, ignorer les lignes vides
      flushParagraph();
      continue;
    }

    // ── Détection des marqueurs ──
    const markerMatch = line.match(/^\[([A-Z\/-]+)\]\s*(.*)$/i);
    if (markerMatch) {
      const marker = markerMatch[1].toUpperCase();
      const content = markerMatch[2].trim();

      switch (marker) {
        case 'TITRE':
        case 'TITLE':
          flushParagraph(); flushList();
          if (!title) title = content;
          continue;

        case 'SOUS-TITRE':
        case 'SUBTITLE':
          flushParagraph(); flushList();
          if (!subtitle) subtitle = content;
          continue;

        case 'CHAPEAU':
        case 'INTRO':
          flushParagraph(); flushList();
          if (!excerpt) excerpt = content;
          continue;

        case 'SECTION':
          flushParagraph(); flushList();
          if (content) blocks.push({ id: nid(), type: 'heading', level: 2, text: content });
          continue;

        case 'SOUS-SECTION':
          flushParagraph(); flushList();
          if (content) blocks.push({ id: nid(), type: 'heading', level: 3, text: content });
          continue;

        case 'CITATION':
        case 'QUOTE':
          flushParagraph(); flushList();
          if (content) blocks.push({ id: nid(), type: 'quote', text: content });
          continue;

        case 'AUTEUR':
        case 'AUTHOR': {
          // Attacher au dernier bloc quote
          const lastQuote = [...blocks].reverse().find((b) => b.type === 'quote');
          if (lastQuote && content) lastQuote.author = content;
          continue;
        }

        case 'IMAGE':
        case 'IMG': {
          flushParagraph(); flushList();
          imageCount++;
          if (content.startsWith('http')) {
            blocks.push({ id: nid(), type: 'image', url: content, alt: 'Image' });
          } else {
            // Placeholder : description de l'image à remplacer manuellement
            blocks.push({ id: nid(), type: 'paragraph', text: `<em>🖼️ Image à insérer : ${content}</em>` });
          }
          lastImageIndex = blocks.length - 1;
          continue;
        }

        case 'LEGENDE':
        case 'CAPTION': {
          if (lastImageIndex >= 0 && blocks[lastImageIndex]?.type === 'image') {
            blocks[lastImageIndex].caption = content;
          }
          continue;
        }

        case 'LISTE':
        case 'LIST':
          flushParagraph();
          if (inList) flushList();
          inList = true;
          listItems = [];
          listOrdered = false;
          continue;

        case '/LISTE':
        case '/LIST':
          flushList();
          continue;

        case 'ENCADRE':
        case 'CALLOUT':
          flushParagraph(); flushList();
          if (content) {
            // Le format est : [ENCADRE] Titre :: Texte
            const [calloutTitle, ...rest] = content.split('::');
            blocks.push({
              id: nid(), type: 'callout',
              title: calloutTitle.trim() || undefined,
              text: rest.join('::').trim() || content,
            });
          }
          continue;

        case 'VIDEO': {
          flushParagraph(); flushList();
          const ytMatch = content.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
          const ytId = ytMatch ? ytMatch[1] : content.replace(/[^A-Za-z0-9_-]/g, '');
          if (ytId) blocks.push({ id: nid(), type: 'video', youtubeId: ytId });
          continue;
        }

        default:
          // Marqueur inconnu : traiter comme du texte
          break;
      }
    }

    // ── Dans une liste ──
    if (inList) {
      const bulletMatch = line.match(/^[•·▪◦\-*]\s+(.+)/) || line.match(/^\d+[.)]\s+(.+)/);
      if (bulletMatch) {
        listItems.push(bulletMatch[1]);
        if (/^\d+[.)]/.test(line)) listOrdered = true;
        continue;
      }
      // Ligne sans puce dans une liste : fin de liste implicite
      flushList();
    }

    // ── Paragraphe normal : accumuler ──
    currentParagraph.push(line);
  }

  flushParagraph();
  flushList();

  return { title, subtitle, excerpt, blocks, hasMarkers: true, imageCount };
}
