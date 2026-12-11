// ═══════════════════════════════════════════════════════════════
// RICH TEXT INLINE — balisage léger type Markdown dans les blocs :
//   **gras**  *italique*  __souligné__  ==surligné==  ~~barré~~
//   [texte](https://…)
// Parsing sécurisé → React nodes (aucun HTML brut injecté).
// ═══════════════════════════════════════════════════════════════
import React from 'react';

// Ordre important : les marqueurs les plus longs d'abord.
const TOKEN_RE =
  /(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(__([^_]+)__)|(==([^=]+)==)|(~~([^~]+)~~)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+|#[^\s)]*)\))/g;

/** URL sûre pour un lien (http/https/hash uniquement). */
function safeHref(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:\/\/|#)/i.test(trimmed)) return trimmed;
  return '#';
}

/** HTML inline sûr (éditeur WYSIWYG) → marqueurs avant parsing.
 * Seules les balises autorisées sont converties ; le reste du HTML
 * éventuel est neutralisé par l'échappement du parsing marqueurs. */
function htmlInlineToMarkers(text: string): string {
  // Entités parasites (&nbsp;, &amp;nbsp;) → caractères réels
  const cleaned = text.replace(/&nbsp;/gi, ' ').replace(/&amp;nbsp;/gi, ' ');
  if (!cleaned.includes('<')) return cleaned;
  let t = cleaned;
  t = t.replace(/<a[^>]*href="(https?:\/\/[^"\s]+|#[^"\s]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, txt) => `[${txt}](${href})`);
  t = t.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => `**${txt}**`);
  t = t.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => `*${txt}*`);
  t = t.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, (_m, txt) => `__${txt}__`);
  t = t.replace(/<mark[^>]*>([\s\S]*?)<\/mark>/gi, (_m, txt) => `==${txt}==`);
  t = t.replace(/<(s|strike|del)[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, txt) => `~~${txt}~~`);
  t = t.replace(/<br\s*\/?>/gi, '\n');
  t = t.replace(/<[^>]+>/g, '');
  return t;
}

/** Convertit un texte balisé en React nodes. */
/** ANTI-SACCADÉ — fusionne les sauts de ligne au MILIEU d'une phrase
 * (artefact des copies PDF/Word où chaque ligne visuelle devenait un
 * retour dur). Un saut est conservé uniquement s'il clôt une phrase
 * (précédé de ponctuation finale . ! ? ; : … ») ou s'il ouvre un vrai
 * paragraphe (double saut). Sinon il est fusionné en espace, même si
 * une majuscule ou un nom propre suit. Exporté pour TOUS les rendus de
 * texte utilisateur : articles, pages statiques, vidéos, boutique. */
export function flowText(text: string): string {
  if (!text) return text;
  // Normaliser d'abord les fins de ligne Windows (CRLF) : le \r masque
  // sinon le caractère précédent pour les règles de fusion.
  text = text.replace(/\r\n?/g, '\n');
  if (!text.includes('\n')) return text;
  return text
    // 1) Saut SIMPLE avec phrase en cours avant lui → fusion
    .replace(/([^\s.!?:;…»])[ \t]*\n(?!\n)[ \t]*/g, '$1 ')
    // 2) Saut suivi d'une minuscule (ou d'une mise en forme sur
    //    minuscule) → fusion aussi (ponctuation finale atypique).
    .replace(/\n(?=[*_~=«"“'(\[]*[a-zà-öø-ÿ\u0100-\u024f«"“'(])/g, ' ');
}

export function renderInline(text: string): React.ReactNode {
  if (!text) return null;
  text = htmlInlineToMarkers(text);
  text = flowText(text);
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    if (m.index > last) {
      const chunk = text.slice(last, m.index);
      const parts = chunk.split('\n');
      parts.forEach((part, pi) => {
        if (pi > 0) nodes.push(<br key={'br' + key++} />);
        if (part) nodes.push(part);
      });
    }
    const [full, , bold, , italic, , underline, , highlight, , strike, , linkText, linkUrl] = m;
    if (bold) {
      nodes.push(<strong key={key++}>{bold}</strong>);
    } else if (italic) {
      nodes.push(<em key={key++}>{italic}</em>);
    } else if (underline) {
      nodes.push(<u key={key++}>{underline}</u>);
    } else if (highlight) {
      nodes.push(
        <mark key={key++} className="rounded-sm bg-primary/20 px-0.5 text-inherit">
          {highlight}
        </mark>,
      );
    } else if (strike) {
      nodes.push(<s key={key++} className="text-muted-foreground">{strike}</s>);
    } else if (linkText && linkUrl !== undefined) {
      const href = safeHref(linkUrl);
      nodes.push(
        <a
          key={key++}
          href={href}
          {...(href.startsWith('http')
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          className="font-medium text-primary underline underline-offset-4 hover:opacity-80"
        >
          {linkText}
        </a>,
      );
    }
    // full non décomposé (ne devrait pas arriver) : ajouté tel quel.
    else nodes.push(full);
    last = m.index + full.length;
  }
  if (last < text.length) {
    const chunk = text.slice(last);
    const parts = chunk.split('\n');
    parts.forEach((part, pi) => {
      if (pi > 0) nodes.push(<br key={'br' + key++} />);
      if (part) nodes.push(part);
    });
  }
  return nodes;
}

// ═══════════════════════════════════════════════════════════════
// ÉDITEUR — manipulation de la sélection d'un <textarea>
// ═══════════════════════════════════════════════════════════════

/**
 * Entoure la sélection courante du textarea par les marqueurs donnés.
 * Déclenche l'événement input pour que React prenne la modification
 * en compte (textarea contrôlé).
 */
type EditableElement = HTMLTextAreaElement | HTMLInputElement;

export function wrapSelection(
  textarea: EditableElement,
  before: string,
  after: string,
  placeholder = 'texte',
): void {
  const s = textarea.selectionStart ?? 0;
  const e = textarea.selectionEnd ?? 0;
  const { value } = textarea;
  const selected = value.slice(s, e) || placeholder;
  const already =
    value.slice(s - before.length, s) === before && value.slice(e, e + after.length) === after;
  let nextValue: string;
  let selStart: number;
  let selEnd: number;
  if (already) {
    // Toggle off : retire les marqueurs existants.
    nextValue = value.slice(0, s - before.length) + selected + value.slice(e + after.length);
    selStart = s - before.length;
    selEnd = selStart + selected.length;
  } else {
    nextValue = value.slice(0, s) + before + selected + after + value.slice(e);
    selStart = s + before.length;
    selEnd = selStart + selected.length;
  }
  const proto = textarea instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set;
  setter?.call(textarea, nextValue);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.focus();
  textarea.setSelectionRange(selStart as number, selEnd as number);
}

/** Convertit les lignes sélectionnées en éléments de liste (ou les retire). */
export function toggleListLines(
  textarea: EditableElement,
  prefix: string,
): void {
  const s = textarea.selectionStart ?? 0;
  const e = textarea.selectionEnd ?? 0;
  const { value } = textarea;
  const lineStart = value.lastIndexOf('\n', s - 1) + 1;
  let lineEnd = value.indexOf('\n', e);
  if (lineEnd === -1) lineEnd = value.length;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');
  const allHave = lines.every((l) => l.trimStart().startsWith(prefix));
  const nextLines = lines.map((l) => {
    if (allHave) return l.replace(prefix, '');
    const indent = l.match(/^\s*/)?.[0] ?? '';
    return indent + prefix + l.trimStart();
  });
  const nextBlock = nextLines.join('\n');
  const nextValue = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);
  const proto = textarea instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set;
  setter?.call(textarea, nextValue);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.focus();
  textarea.setSelectionRange(lineStart, lineStart + nextBlock.length);
}

/** Insère un lien sur la sélection via prompt (simple et fiable). */
export function insertLink(textarea: EditableElement): void {
  const s = textarea.selectionStart ?? 0;
  const e = textarea.selectionEnd ?? 0;
  const { value } = textarea;
  const selected = value.slice(s, e);
  const label = selected || (window.prompt('Texte du lien :', '') ?? '');
  if (!label) return;
  let url = window.prompt('URL du lien (https://… ou #/article/slug) :', 'https://');
  if (!url) return;
  if (!/^(https?:\/\/|#)/i.test(url)) url = `https://${url}`;
  const insertion = `[${label}](${url})`;
  const nextValue = value.slice(0, s) + insertion + value.slice(e);
  const proto = textarea instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set;
  setter?.call(textarea, nextValue);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.focus();
  textarea.setSelectionRange((s ?? 0) + insertion.length, (s ?? 0) + insertion.length);
}
