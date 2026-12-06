'use client';

// ═══════════════════════════════════════════════════════════════
// WYSIWYG EDITOR — éditeur d'article « comme dans Word » :
// ce que le rédacteur voit est ce que le lecteur lira.
//   • Gras / italique / souligné / surligné / barré appliqués
//     DIRECTEMENT (plus aucun astérisque à taper)
//   • Titres H2/H3, citations, listes, séparateurs
//   • Images via la médiathèque, vidéos YouTube par simple lien
//   • Stockage : ContentBlock[] du magazine (compatibilité totale
//     avec les articles existants et le rendu public)
// ═══════════════════════════════════════════════════════════════
import * as React from 'react';
import {
  Bold, Italic, Underline, Highlighter, Strikethrough, Link2, Heading2, Quote,
  List as ListIcon, ListOrdered, ImagePlus, Youtube, Minus, Sparkles, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MediaPicker } from './MediaPicker';
import { adminApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import type { ContentBlock } from '@/lib/types';
import { cn } from '@/lib/utils';

// ─── Utilitaires : marqueurs ⇄ HTML en ligne ────────────────────

/** Décode les entités HTML parasites (&nbsp;, &lt;br&gt;, &amp;…). */
function decodeEntities(t: string): string {
  return t
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;br\s*\/?&gt;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&');
}

/** Marqueurs (**, *, __, ==, ~~) → balises HTML (affichage éditeur).
 * Gère les DEUX formats : HTML inline (WYSIWYG) → décodage seulement ;
 * marqueurs (anciens articles / import Word) → échappement + balises. */
export function markersToHtml(text: string): string {
  if (/<(strong|em|u|mark|s|a|br)\b/i.test(text)) {
    return decodeEntities(text);
  }
  let t = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|#[^\s)]*)\)/g,
    '<a href="$2">$1</a>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  t = t.replace(/__([^_]+)__/g, '<u>$1</u>');
  t = t.replace(/==([^=]+)==/g, '<mark>$1</mark>');
  t = t.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  return t;
}

/** ID YouTube depuis une URL ou un ID nu. */
function ytId(raw: string): string {
  const v = raw.trim();
  const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
  return (m ? m[1] : v).replace(/[^A-Za-z0-9_-]/g, '');
}

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `blk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ─── Blocks ⇄ HTML de l'éditeur ─────────────────────────────────

/** ContentBlock[] → HTML de l'éditeur (charge d'un article existant). */
export function blocksToEditorHtml(blocks: ContentBlock[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    switch (b.type) {
      case 'heading':
        parts.push(`<h${b.level}>${markersToHtml(b.text)}</h${b.level}>`);
        break;
      case 'quote':
        parts.push(`<blockquote>${markersToHtml(b.text)}</blockquote>`);
        break;
      case 'image':
        parts.push(`<figure><img src="${b.url}" alt="${b.alt || ''}" />${b.caption ? `<figcaption>${b.caption}</figcaption>` : ''}</figure>`);
        break;
      case 'video':
        parts.push(`<figure data-video="${b.youtubeId}" contenteditable="false"><img src="https://i.ytimg.com/vi/${b.youtubeId}/hqdefault.jpg" alt="" />${b.title ? `<figcaption>${b.title}</figcaption>` : ''}</figure>`);
        break;
      case 'list':
        parts.push(`<${b.ordered ? 'ol' : 'ul'}>${b.items.filter(Boolean).map((i) => `<li>${markersToHtml(i)}</li>`).join('')}</${b.ordered ? 'ol' : 'ul'}>`);
        break;
      case 'callout':
        parts.push(`<div data-callout="1">${b.title ? `<strong>${b.title}</strong><br/>` : ''}${markersToHtml(b.text)}</div>`);
        break;
      case 'divider':
        parts.push('<hr/>');
        break;
      default:
        if (b.text && b.text.trim()) parts.push(`<p>${markersToHtml(b.text)}</p>`);
    }
  }
  return parts.join('') || '<p><br/></p>';
}

/** DOM de l'éditeur → ContentBlock[] (à chaque frappe). */
function editorDomToBlocks(root: HTMLElement): ContentBlock[] {
  const blocks: ContentBlock[] = [];

  const inlineHtml = (el: Element): string => {
    const clone = el.cloneNode(true) as HTMLElement;
    // Normalisation des balises produites par execCommand/Word
    clone.querySelectorAll('b').forEach((n) => {
      const s = document.createElement('strong');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    clone.querySelectorAll('i').forEach((n) => {
      const s = document.createElement('em');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    clone.querySelectorAll('strike,del').forEach((n) => {
      const s = document.createElement('s');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    // Spans Word/web (fonds de couleur parasites) : déballer, NE PAS
    // convertir en mark (c'était la source du faux « surligné » au collage)
    clone.querySelectorAll('span[style*="background"], span[class*="Highlight"], span[class*="highlight"]').forEach((n) => {
      n.replaceWith(...Array.from(n.childNodes));
    });
    // Nettoyage : ne garder QUE les balises inline autorisées
    const allowed = new Set(['STRONG', 'EM', 'U', 'MARK', 'S', 'A', 'BR']);
    clone.querySelectorAll('*').forEach((n) => {
      if (!allowed.has(n.tagName)) {
        n.replaceWith(...Array.from(n.childNodes));
      } else if (n.tagName === 'A') {
        const href = (n as HTMLAnchorElement).getAttribute('href') || '';
        if (!/^(https?:\/\/|#)/i.test(href)) n.replaceWith(...Array.from(n.childNodes));
        else {
          n.removeAttribute('class');
          n.removeAttribute('style');
          n.setAttribute('rel', 'noopener noreferrer');
        }
      } else {
        n.removeAttribute('class');
        n.removeAttribute('style');
      }
    });
    let html = clone.innerHTML;
    // Entités parasites du contentEditable / Word → caractères réels
    html = html
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;nbsp;/gi, ' ')
      .replace(/&amp;lt;br&amp;gt;/gi, ' ')
      .replace(/&lt;br\s*\/?&gt;/gi, ' ')
      .replace(/&amp;amp;/gi, '&');
    return html.replace(/\u00a0/g, ' ').replace(/ {2,}/g, ' ').trim();
  };

  const walk = (el: Element) => {
    const tag = el.tagName;
    if (tag === 'H2' || tag === 'H3' || tag === 'H4') {
      const html = inlineHtml(el);
      if (html) blocks.push({ id: uid(), type: 'heading', level: tag === 'H2' ? 2 : tag === 'H3' ? 3 : 4, text: html });
      return;
    }
    if (tag === 'BLOCKQUOTE') {
      const html = inlineHtml(el);
      if (html) blocks.push({ id: uid(), type: 'quote', text: html });
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.children)
        .filter((c) => c.tagName === 'LI')
        .map((li) => inlineHtml(li))
        .filter(Boolean);
      if (items.length > 0) blocks.push({ id: uid(), type: 'list', ordered: tag === 'OL', items });
      return;
    }
    if (tag === 'HR') {
      blocks.push({ id: uid(), type: 'divider' });
      return;
    }
    if (tag === 'FIGURE') {
      const vid = el.getAttribute('data-video');
      if (vid) {
        const cap = el.querySelector('figcaption')?.textContent?.trim();
        blocks.push({ id: uid(), type: 'video', youtubeId: vid, title: cap || undefined });
        return;
      }
      const img = el.querySelector('img');
      if (img?.src) {
        blocks.push({
          id: uid(), type: 'image', url: img.src,
          alt: img.alt || undefined,
          caption: el.querySelector('figcaption')?.textContent?.trim() || undefined,
        });
        return;
      }
      return;
    }
    if (tag === 'IMG' && (el as HTMLImageElement).src) {
      blocks.push({ id: uid(), type: 'image', url: (el as HTMLImageElement).src, alt: el.getAttribute('alt') || undefined });
      return;
    }
    if (tag === 'DIV' && el.getAttribute('data-callout')) {
      const strong = el.querySelector('strong');
      const title = strong?.textContent?.trim();
      if (strong) strong.remove();
      const text = inlineHtml(el);
      if (text) blocks.push({ id: uid(), type: 'callout', title: title || undefined, text });
      return;
    }
    // P / DIV génériques : SÉPARER les images embarquées du texte inline.
    // (Une figure insérée au milieu d'un paragraphe doit devenir un bloc
    //  image dédié — sinon inlineHtml la strippait et l'image disparaissait.)
    const imgChildren = Array.from(el.children).filter(
      (c) => c.tagName === 'IMG' || c.tagName === 'FIGURE',
    );
    if (imgChildren.length > 0) {
      let inlineBuf: string[] = [];
      const flushInline = () => {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = inlineBuf.map((n) => (typeof n === 'string' ? n : (n as Element).outerHTML)).join('');
        const html = inlineHtml(wrapper);
        if (html) blocks.push({ id: uid(), type: 'paragraph', text: html });
        inlineBuf = [];
      };
      const handleFigureNode = (fig: Element) => {
        const vid = fig.getAttribute('data-video');
        if (vid) {
          const cap = fig.querySelector('figcaption')?.textContent?.trim();
          blocks.push({ id: uid(), type: 'video', youtubeId: vid, title: cap || undefined });
          return;
        }
        const img = fig.tagName === 'IMG' ? (fig as HTMLImageElement) : fig.querySelector('img');
        if (img?.src) {
          blocks.push({
            id: uid(), type: 'image', url: img.src,
            alt: img.alt || undefined,
            caption: fig.querySelector('figcaption')?.textContent?.trim() || undefined,
          });
        }
      };
      Array.from(el.childNodes).forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = node.textContent?.replace(/ /g, ' ').trim();
          if (t) inlineBuf.push(`<span>${t}</span>`);
          return;
        }
        const child = node as Element;
        if (child.tagName === 'IMG') {
          flushInline();
          blocks.push({ id: uid(), type: 'image', url: (child as HTMLImageElement).src, alt: child.getAttribute('alt') || undefined });
          return;
        }
        if (child.tagName === 'FIGURE') {
          flushInline();
          handleFigureNode(child);
          return;
        }
        if (child.tagName === 'BR') {
          inlineBuf.push('<br/>');
          return;
        }
        inlineBuf.push(child.outerHTML);
      });
      flushInline();
      return;
    }
    const html = inlineHtml(el);
    if (html) blocks.push({ id: uid(), type: 'paragraph', text: html });
  };

  Array.from(root.children).forEach(walk);
  if (blocks.length === 0) blocks.push({ id: uid(), type: 'paragraph', text: '' });
  return blocks;
}

// ─── Composant ──────────────────────────────────────────────────


/** Sanitize le HTML collé (Word, web) : ne garde que la mise en forme
 * réelle (titres, gras, italique, souligné, listes, liens, images http,
 * citations) et supprime TOUT le reste (spans, styles, classes, fonds
 * de couleur, commentaires Word). Préservation fidèle du formatage. */
function sanitizePastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // Jeter le préambule Word / scripts / styles
  doc.querySelectorAll('style, script, meta, link, title, noscript').forEach((n) => n.remove());

  const ALLOWED_INLINE = new Set(['STRONG', 'EM', 'U', 'S', 'A', 'BR', 'MARK', 'IMG']);

  const clean = (root: ParentNode) => {
    // 0. Commentaires conditionnels Word
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
    const comments: Node[] = [];
    while (walker.nextNode()) comments.push(walker.currentNode);
    comments.forEach((c) => c.parentNode?.removeChild(c));

    // 0bis. Spans stylés Word (font-weight / font-style / text-decoration)
    // → convertis en balises sémantiques AVANT déballage (sinon perdu)
    root.querySelectorAll('span[style]').forEach((n) => {
      const style = (n.getAttribute('style') || '').toLowerCase();
      const fw = /font-weight\s*:\s*(bold|[6-9]\d{2})/.test(style);
      const fi = /font-style\s*:\s*italic/.test(style);
      const tu = /text-decoration[^;"]*underline/.test(style);
      const tl = /text-decoration[^;"]*line-through/.test(style);
      if (fw || fi || tu || tl) {
        let inner = n.innerHTML;
        if (fw) inner = `<strong>${inner}</strong>`;
        if (fi) inner = `<em>${inner}</em>`;
        if (tu) inner = `<u>${inner}</u>`;
        if (tl) inner = `<s>${inner}</s>`;
        const wrap = doc.createElement('span');
        wrap.innerHTML = inner;
        n.replaceWith(wrap);
      }
    });

    // 0ter. Puces textuelles (• / - / *) en paragraphes → vraies listes
    root.querySelectorAll('p').forEach((p) => {
      const t = (p.textContent || '').trim();
      if (/^\s*[•·▪◦]\s+/.test(t) || /^\s*-\s+\S/.test(t)) {
        const li = doc.createElement('li');
        li.innerHTML = p.innerHTML.replace(/^\s*[•·▪◦-]\s*/, '');
        p.replaceWith(li);
      }
    });
    // Grouper les li consécutifs en <ul>
    let guard = 0;
    while (guard < 20) {
      guard += 1;
      const li = Array.from(root.children).find(
        (c) => c.tagName === 'LI' && (!c.previousElementSibling || c.previousElementSibling.tagName !== 'LI'),
      );
      if (!li) break;
      const ul = doc.createElement('ul');
      li.parentNode?.insertBefore(ul, li);
      let sibling: Element | null = li;
      while (sibling && sibling.tagName === 'LI') {
        const next: Element | null = sibling.nextElementSibling;
        ul.appendChild(sibling);
        sibling = next;
      }
    }

    // 1. Normaliser b/i/strike → strong/em/s
    root.querySelectorAll('b').forEach((n) => {
      const s = document.createElement('strong');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    root.querySelectorAll('i').forEach((n) => {
      const s = document.createElement('em');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    root.querySelectorAll('strike, del').forEach((n) => {
      const s = document.createElement('s');
      s.innerHTML = n.innerHTML;
      n.replaceWith(s);
    });
    // 2. Déballer les conteneurs non autorisés (span, font, div inline, o:p…)
    const UNWRAP = new Set(['SPAN', 'FONT', 'O:P', 'SECTION', 'ARTICLE', 'ASIDE', 'NOBR', 'SMALL', 'BIG', 'LABEL']);
    let pass = 0;
    while (pass < 5) {
      let changed = false;
      root.querySelectorAll('*').forEach((n) => {
        const tag = n.tagName;
        const isBlockOk = ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'FIGURE', 'FIGCAPTION', 'HR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH'].includes(tag);
        const isInlineOk = ALLOWED_INLINE.has(tag);
        if (!isBlockOk && !isInlineOk) {
          if (UNWRAP.has(tag) || !isInlineOk) {
            n.replaceWith(...Array.from(n.childNodes));
            changed = true;
          }
        }
      });
      if (!changed) break;
      pass++;
    }
    // 3. Purger les attributs (styles, classes, lang…)
    root.querySelectorAll('*').forEach((n) => {
      const tag = n.tagName;
      Array.from(n.attributes).forEach((attr) => {
        if (tag === 'A' && attr.name === 'href') {
          if (!/^(https?:\/\/|#)/i.test(attr.value)) n.replaceWith(...Array.from(n.childNodes));
          return;
        }
        if (tag === 'IMG' && (attr.name === 'src' || attr.name === 'alt')) {
          // data: (images Word) conservées ici — uploadées vers Cloudinary ensuite
          return;
        }
        n.removeAttribute(attr.name);
      });
      if (tag === 'A') {
        n.setAttribute('rel', 'noopener noreferrer');
        n.setAttribute('target', '_blank');
      }
    });
  };
  clean(doc.body);

  // 4. H1 → H2, H4-H6 → H3 (tagName est read-only : on remplace)
  const renameTag = (n: Element, tag: string) => {
    const rep = doc.createElement(tag);
    rep.innerHTML = n.innerHTML;
    n.replaceWith(rep);
  };
  doc.querySelectorAll('h1').forEach((n) => renameTag(n, 'h2'));
  doc.querySelectorAll('h4, h5, h6').forEach((n) => renameTag(n, 'h3'));

  let out = doc.body.innerHTML;
  // ── Anti-saccadé : les <br> au MILIEU d'une phrase (retours à la
  // ligne durs des PDF/emails) sont fusionnés en espace ; seuls les
  // <br> en fin de phrase/paragraphe sont conservés.
  out = out.replace(/<br\s*\/?>\s*(?=[a-zà-öø-ÿÀ-ɏ«"“'(])/gi, ' ');
  // Doubles espaces introduits par la fusion
  out = out.replace(/ {2,}/g, ' ');
  return out;
}


/** data:image URI → Blob (pour upload Cloudinary des images collées). */
function dataUriToBlob(dataUri: string): Blob {
  const b64 = dataUri.split(',')[1] || '';
  const mime = (dataUri.match(/data:([^;]+)/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

interface WysiwygEditorProps {
  blocks: ContentBlock[];
  onChange: (blocks: ContentBlock[]) => void;
}

export function WysiwygEditor({ blocks, onChange }: WysiwygEditorProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const lastEmitted = React.useRef<string>('');
  const [pickerOpen, setPickerOpen] = React.useState(false);
  // Sélection sauvegardée avant l'ouverture du MediaPicker (dialog) :
  // sans ça, le curseur est perdu et l'insertion échoue (surtout Firefox).
  const savedRangeRef = React.useRef<Range | null>(null);
  const [activeMarks, setActiveMarks] = React.useState<Record<string, boolean>>({});
  const [videoBusy, setVideoBusy] = React.useState(false);
  const { toast } = useToast();

  // Charge le HTML uniquement pour les changements EXTERNES (import
  // Word, restauration) — jamais pendant la frappe (curseur préservé).
  React.useEffect(() => {
    const html = blocksToEditorHtml(blocks);
    if (html !== lastEmitted.current && ref.current) {
      ref.current.innerHTML = html;
      lastEmitted.current = html;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks]);

  const emit = () => {
    if (!ref.current) return;
    lastEmitted.current = ref.current.innerHTML;
    // Toute frappe invalide une Range sauvegardée obsolète
    savedRangeRef.current = null;
    onChange(editorDomToBlocks(ref.current));
  };

  // État des boutons (gras actif ? etc.) selon la sélection
  const refreshMarks = () => {
    try {
      setActiveMarks({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
      });
    } catch { /* ignore */ }
  };

  const exec = (command: string, value?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, value);
    emit();
    refreshMarks();
  };

  const insertHtmlAtCursor = (html: string) => {
    ref.current?.focus();
    const sel = window.getSelection();
    // Priorité 1 : restaurer la Range sauvegardée (retour du MediaPicker)
    if (savedRangeRef.current) {
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
      savedRangeRef.current = null;
    }
    if (!sel || sel.rangeCount === 0) {
      ref.current?.insertAdjacentHTML('beforeend', html);
      emit();
      return;
    }
    const range = sel.getRangeAt(0);
    const hasBlocks = /<(p|h[1-6]|ul|ol|blockquote|figure|hr|table)/i.test(html);

    // Trouver le bloc conteneur (P/H2/H3/BLOCKQUOTE) du point d'insertion
    let node: Node | null = range.startContainer;
    let blockEl: HTMLElement | null = null;
    while (node && node !== ref.current) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = (node as HTMLElement).tagName;
        if (tag === 'P' || tag === 'H2' || tag === 'H3' || tag === 'BLOCKQUOTE') {
          blockEl = node as HTMLElement;
          break;
        }
      }
      node = node.parentNode;
    }

    // ── Collage MULTI-BLOCS dans un paragraphe : scinder le P ──
    // (sinon le HTML à blocs se retrouve imbriqué dans le <p> et la
    //  conversion en blocs perdait titres, listes et citations)
    if (hasBlocks && blockEl && ['P', 'H2', 'H3', 'H4', 'BLOCKQUOTE'].includes(blockEl.tagName)) {
      // Contenu APRÈS le curseur → extrait dans un nouveau <p> final
      const afterRange = range.cloneRange();
      afterRange.selectNodeContents(blockEl);
      afterRange.setStart(range.endContainer, range.endOffset);
      const afterFrag = afterRange.extractContents();

      // Contenu AVANT le curseur : reste dans le bloc (après deleteContents)
      range.deleteContents();
      if (!blockEl.textContent?.trim() && !blockEl.querySelector('img')) {
        blockEl.innerHTML = '<br/>';
      }

      // Insérer le HTML collé comme FRÈRES du bloc (plus d'imbrication)
      const tmp = document.createElement('div');
      tmp.innerHTML = html;
      const insertRef = blockEl.nextSibling;
      Array.from(tmp.childNodes).forEach((n) => {
        blockEl.parentNode?.insertBefore(n, insertRef);
      });

      // Paragraph final avec le contenu d'après
      const newP = document.createElement('p');
      if (afterFrag.textContent?.trim()) {
        newP.appendChild(afterFrag);
      } else {
        newP.innerHTML = '<br/>';
      }
      blockEl.parentNode?.insertBefore(newP, insertRef);

      // Supprimer le bloc s'il est vide
      if (!blockEl.textContent?.trim() && !blockEl.querySelector('img')) {
        blockEl.remove();
      }

      // Curseur à la fin du paragraphe final
      sel.removeAllRanges();
      const cursorRange = document.createRange();
      cursorRange.selectNodeContents(newP);
      cursorRange.collapse(false);
      sel.addRange(cursorRange);
      emit();
      return;
    }

    // ── Collage inline (ou curseur hors paragraphe) : Range API ──
    if (sel.rangeCount > 0) {
      range.deleteContents();
      const frag = range.createContextualFragment(html);
      const last = frag.lastChild;
      range.insertNode(frag);
      if (last) {
        const after = document.createRange();
        after.setStartAfter(last);
        after.collapse(true);
        sel.removeAllRanges();
        sel.addRange(after);
      }
    } else {
      document.execCommand('insertHTML', false, html);
    }
    emit();
  };

  const addLink = () => {
    const sel = window.getSelection();
    const text = sel?.toString() || window.prompt('Texte du lien :', '') || '';
    if (!text) return;
    let url = window.prompt('URL du lien (https://… ou #/article/slug) :', 'https://');
    if (!url) return;
    if (!/^(https?:\/\/|#)/i.test(url)) url = `https://${url}`;
    insertHtmlAtCursor(`<a href="${url}">${text}</a>`);
  };

  const addVideo = () => {
    const url = window.prompt('Lien de la vidéo YouTube (ou son ID) :', 'https://www.youtube.com/watch?v=');
    if (!url) return;
    const id = ytId(url);
    if (!id) {
      window.alert('Lien YouTube non reconnu.');
      return;
    }
    setVideoBusy(true);
    // La miniature se charge ; on insère la carte vidéo
    insertHtmlAtCursor(
      `<figure data-video="${id}" contenteditable="false"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" onerror="this.src='https://i.ytimg.com/vi/${id}/mqdefault.jpg'" /></figure><p><br/></p>`,
    );
    setVideoBusy(false);
  };

  const TOOLS: { icon: React.ReactNode; label: string; action: () => void; active?: boolean }[] = [
    { icon: <Heading2 className="h-4 w-4" />, label: 'Titre de section', action: () => exec('formatBlock', '<h2>') },
    { icon: <span className="text-[11px] font-bold">H3</span>, label: 'Sous-titre', action: () => exec('formatBlock', '<h3>') },
    { icon: <span className="text-[10px] font-bold">H4</span>, label: 'Sous-sous-titre (petit)', action: () => exec('formatBlock', '<h4>') },
    { icon: <Bold className="h-4 w-4" />, label: 'Gras (Ctrl+B)', action: () => exec('bold'), active: activeMarks.bold },
    { icon: <Italic className="h-4 w-4" />, label: 'Italique (Ctrl+I)', action: () => exec('italic'), active: activeMarks.italic },
    { icon: <Underline className="h-4 w-4" />, label: 'Souligné (Ctrl+U)', action: () => exec('underline'), active: activeMarks.underline },
    { icon: <Highlighter className="h-4 w-4" />, label: 'Surligner', action: () => exec('hiliteColor', '#FDE68A') },
    { icon: <Strikethrough className="h-4 w-4" />, label: 'Barré', action: () => exec('strikeThrough'), active: activeMarks.strikeThrough },
    { icon: <Link2 className="h-4 w-4" />, label: 'Insérer un lien', action: addLink },
    { icon: <Quote className="h-4 w-4" />, label: 'Citation', action: () => exec('formatBlock', '<blockquote>') },
    { icon: <ListIcon className="h-4 w-4" />, label: 'Liste à puces', action: () => exec('insertUnorderedList') },
    { icon: <ListOrdered className="h-4 w-4" />, label: 'Liste numérotée', action: () => exec('insertOrderedList') },
    { icon: <ImagePlus className="h-4 w-4" />, label: 'Insérer une image (médiathèque)', action: () => {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && ref.current && ref.current.contains(sel.anchorNode)) {
          savedRangeRef.current = sel.getRangeAt(0).cloneRange();
        }
        setPickerOpen(true);
      } },
    { icon: <Youtube className="h-4 w-4" />, label: 'Insérer une vidéo YouTube', action: addVideo },
    { icon: <Sparkles className="h-4 w-4" />, label: 'Encadré « À retenir »', action: () => insertHtmlAtCursor('<div data-callout="1"><strong>À retenir</strong><br/>Votre message clé…</div><p><br/></p>') },
    { icon: <Minus className="h-4 w-4" />, label: 'Séparateur', action: () => insertHtmlAtCursor('<hr/><p><br/></p>') },
  ];

  const words = React.useMemo(() => {
    const text = blocks
      .map((b) => (b.type === 'paragraph' || b.type === 'heading' || b.type === 'quote' || b.type === 'callout'
        ? b.text.replace(/<[^>]+>/g, ' ')
        : b.type === 'list' ? b.items.join(' ') : ''))
      .join(' ');
    return text.split(/\s+/).filter((w) => /[a-zà-ÿ0-9]/i.test(w)).length;
  }, [blocks]);

  return (
    <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm focus-within:ring-1 focus-within:ring-primary/40">
      {/* Barre d'outils — mise en forme DIRECTE */}
      <div className="custom-scrollbar sticky top-0 z-10 flex flex-wrap items-center gap-0.5 overflow-x-auto border-b border-border/60 bg-muted/40 px-2 py-1.5 backdrop-blur">
        {TOOLS.map((tool) => (
          <button
            key={tool.label}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            onClick={tool.action}
            className={cn(
              'flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary',
              tool.active && 'bg-primary/15 text-primary',
            )}
          >
            {tool.icon}
          </button>
        ))}
        <span className="ml-auto shrink-0 pl-2 text-[10px] font-medium tabular-nums text-muted-foreground">
          {words} mot{words > 1 ? 's' : ''}
        </span>
      </div>

      {/* Zone WYSIWYG : ce que vous voyez = ce que le lecteur lira */}
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Contenu de l'article"
        className="wysiwyg-area custom-scrollbar min-h-[420px] w-full px-5 py-5 font-editorial text-[15px] leading-[1.85] outline-none sm:px-8"
        onInput={emit}
        onKeyUp={refreshMarks}
        onMouseUp={refreshMarks}
        onFocus={refreshMarks}
        onPaste={async (e) => {
          // Collage fidèle : sanitise le HTML de Word/web en gardant la
          // mise en forme RÉELLE (gras, italique, titres, listes, liens,
          // images) — fonds/surlignages parasites supprimés.
          const html = e.clipboardData.getData('text/html');
          if (!html) return; // texte simple : comportement natif
          e.preventDefault();

          // Sauvegarder la sélection AVANT tout travail asynchrone
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0 && ref.current && ref.current.contains(sel.anchorNode)) {
            savedRangeRef.current = sel.getRangeAt(0).cloneRange();
          }

          let clean = sanitizePastedHtml(html);

          // Images embarquées Word (data:) → upload Cloudinary → URL publique
          const dataImgs = Array.from(clean.matchAll(/src="(data:image\/[^;]+;base64,[^"]+)"/g));
          if (dataImgs.length > 0) {
            toast({ title: `Import de ${dataImgs.length} image(s) du presse-papiers…`, duration: 8000 } as never);
            for (const d of dataImgs) {
              try {
                const blob = dataUriToBlob(d[1]);
                const file = new File([blob], `colle-${Date.now()}.png`, { type: blob.type || 'image/png' });
                const { url } = await adminApi.uploadPdf(file);
                clean = clean.split(d[1]).join(url);
              } catch {
                // image non transférable : retirée proprement
                clean = clean.replace(/<img[^>]*src="data:[^"]*"[^>]*>/g, '');
              }
            }
          }

          insertHtmlAtCursor(clean);
        }}
      />

      <MediaPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(m) => {
          const alt = (('alt' in m && m.alt) || m.filename || '').replace(/"/g, '');
          insertHtmlAtCursor(`<figure><img src="${m.url}" alt="${alt}" /></figure><p><br/></p>`);
          setPickerOpen(false);
        }}
        title="Choisir une image pour l'article"
      />
      {videoBusy ? null : null}
    </div>
  );
}
