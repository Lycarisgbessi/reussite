// Sanitize le HTML collé (Word, web, Docs, emails…) et NORMALISE la
// structure en blocs propres : fidélité maximale au document copié.

/** ANTI-SACCADÉ — fusionne les <br> au milieu d'une phrase (artefact
 * des copies PDF/Word où chaque ligne visuelle devenait un retour dur).
 * Un <br> est conservé uniquement s'il clôt une phrase (précédé de
 * ponctuation finale . ! ? ; : … ») ou s'il est doublé (paragraphe).
 * Sinon il est fusionné en espace, même si une majuscule suit.
 * Utilisé au collage ET à l'enregistrement de l'éditeur. */
export function flowHtml(html: string): string {
  if (!html) return html;
  // Normaliser d'abord les fins de ligne Windows (CRLF)
  html = html.replace(/\r\n?/g, '\n');
  if (!html.includes('<br')) return html;
  return html
    // 1) Saut SIMPLE avec phrase en cours avant lui → fusion
    .replace(/([^\s.!?:;…»])[ \t]*<[bB][rR]\s*\/?>(?![\s]*<[bB][rR])[ \t]*/g, '$1 ')
    // 2) Saut suivi d'une minuscule → fusion aussi
    //    (sans /i dans la lookahead : un saut avant une MAJUSCULE qui
    //     clôt une phrase reste un vrai retour à la ligne)
    .replace(/<[bB][rR]\s*\/?>\s*(?=[a-zà-öø-ÿ\u0100-\u024f«"“'(])/g, ' ')
    .replace(/ {2,}/g, ' ');
}

export function sanitizePastedHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  // ── 0. Jeter le préambule Word / scripts / styles / commentaires ──
  doc.querySelectorAll('style, script, meta, link, title, noscript').forEach((n) => n.remove());
  const walker = document.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  comments.forEach((c) => c.parentNode?.removeChild(c));

  const ALLOWED_INLINE = new Set(['STRONG', 'EM', 'U', 'S', 'A', 'BR', 'MARK', 'IMG']);
  const BLOCK_TAGS = new Set([
    'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE',
    'TABLE', 'HR', 'FIGURE', 'FIGCAPTION', 'DL', 'DT', 'DD', 'PRE',
  ]);

  // ── 1. Spans stylés Word → balises sémantiques (gras/italique…) ──
  doc.querySelectorAll('span[style]').forEach((n) => {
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

  // ── 2. b/i/strike/del → strong/em/s ──
  doc.querySelectorAll('b').forEach((n) => {
    const s = doc.createElement('strong'); s.innerHTML = n.innerHTML; n.replaceWith(s);
  });
  doc.querySelectorAll('i').forEach((n) => {
    const s = doc.createElement('em'); s.innerHTML = n.innerHTML; n.replaceWith(s);
  });
  doc.querySelectorAll('strike, del').forEach((n) => {
    const s = doc.createElement('s'); s.innerHTML = n.innerHTML; n.replaceWith(s);
  });

  // ── 3. Puces textuelles (• · - ) → vraies listes ──
  doc.querySelectorAll('p, div').forEach((p) => {
    if (p.querySelector('p, div')) return;
    const t = (p.textContent || '').trim();
    if (/^\s*[•·▪◦]\s+/.test(t) || /^\s*-\s+\S/.test(t)) {
      const li = doc.createElement('li');
      li.innerHTML = p.innerHTML.replace(/^\s*[•·▪◦-]\s*/, '');
      p.replaceWith(li);
    }
  });
  (function wrapConsecutiveLi() {
    let guard = 0;
    while (guard < 50) {
      guard += 1;
      const li = Array.from(doc.body.querySelectorAll('li')).find(
        (l) => l.parentElement?.tagName !== 'UL' && l.parentElement?.tagName !== 'OL',
      );
      if (!li) break;
      const ul = doc.createElement('ul');
      li.parentElement?.insertBefore(ul, li);
      let sibling: Element | null = li;
      while (sibling && sibling.tagName === 'LI') {
        const next = sibling.nextElementSibling;
        ul.appendChild(sibling);
        sibling = next;
      }
    }
  })();

  // ── 4. Purge des attributs : ne garder que href/src/alt légitimes ──
  doc.body.querySelectorAll('*').forEach((n) => {
    const tag = n.tagName;
    Array.from(n.attributes).forEach((attr) => {
      if (tag === 'A' && attr.name === 'href') {
        if (!/^(https?:\/\/|#)/i.test(attr.value)) n.replaceWith(...Array.from(n.childNodes));
        return;
      }
      if (tag === 'IMG' && (attr.name === 'src' || attr.name === 'alt')) return;
      n.removeAttribute(attr.name);
    });
    if (tag === 'A') {
      n.setAttribute('rel', 'noopener noreferrer');
      n.setAttribute('target', '_blank');
    }
  });

  // ── 5. Hiérarchie des titres : H1 → H2, H4-H6 → H3 ──
  const renameTag = (n: Element, tag: string) => {
    const rep = doc.createElement(tag);
    rep.innerHTML = n.innerHTML;
    n.replaceWith(rep);
  };
  doc.querySelectorAll('h1').forEach((n) => renameTag(n, 'h2'));
  doc.querySelectorAll('h4, h5, h6').forEach((n) => renameTag(n, 'h3'));

  // ── 6. NORMALISATION DES BLOCS — LE CŒUR DE LA FIDÉLITÉ ──
  // Les sources (web, Docs, emails) structurent les paragraphes avec
  // des <div> et des <br> : on les convertit en vrais blocs <p>/<h*>/…,
  // en respectant les sauts de ligne simples (br) et doubles (paragraphe).
  (function normalize() {
    const hasBlockInside = (el: Element): boolean =>
      Array.from(el.children).some(
        (c) => BLOCK_TAGS.has(c.tagName) || hasBlockInside(c),
      );

    // Sépare un conteneur inline sur les DOUBLES <br> (saut de paragraphe)
    const splitInlineOnDoubleBr = (source: HTMLElement): Element[] => {
      const paragraphs: Element[] = [];
      let current = doc.createElement('p');
      Array.from(source.childNodes).forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === 'BR') {
          // Est-ce un double <br> ? (br suivant immédiat, en ignorant les espaces)
          let next = node.nextSibling;
          while (next && next.nodeType === 3 && !next.textContent?.trim()) next = next.nextSibling;
          if (next && next.nodeType === Node.ELEMENT_NODE && (next as Element).tagName === 'BR') {
            next.parentNode?.removeChild(next);
            if (current.childNodes.length > 0) paragraphs.push(current);
            current = doc.createElement('p');
            return;
          }
          current.appendChild(node.cloneNode(true));
          return;
        }
        current.appendChild(node.cloneNode(true));
      });
      paragraphs.push(current);
      return paragraphs;
    };

    const emitInlineBuffer = (buffer: Node[], out: Element[]) => {
      if (buffer.length === 0) return;
      const tmp = doc.createElement('div');
      buffer.forEach((n) => tmp.appendChild(n));
      const paras = splitInlineOnDoubleBr(tmp);
      paras.forEach((p) => {
        // Anti-saccadé : fusionner les <br> au milieu d'une phrase
        p.innerHTML = flowHtml(p.innerHTML);
        // Garder le paragraphe s'il a du contenu OU s'il est un espace volontaire
        const hasContent = p.textContent?.trim() || p.querySelector('img, a');
        if (hasContent || (p.childNodes.length > 0 && p.innerHTML.includes('<br'))) {
          out.push(p);
        }
      });
    };

    const normalizeContainer = (container: Element, out: Element[]) => {
      let inlineBuf: Node[] = [];

      const flush = () => {
        if (inlineBuf.length > 0) {
          const tmp = doc.createElement('div');
          inlineBuf.forEach((n) => tmp.appendChild(n));
          emitInlineBuffer(Array.from(tmp.childNodes), out);
          inlineBuf = [];
        }
      };

      Array.from(container.childNodes).forEach((node) => {
        // Texte : inline (s'il a du contenu)
        if (node.nodeType === Node.TEXT_NODE) {
          if (node.textContent?.trim()) inlineBuf.push(node);
          return;
        }
        const el = node as Element;
        const tag = el.tagName;

        if (tag === 'BR') { inlineBuf.push(el); return; }
        if (tag === 'IMG') {
          flush();
          const fig = doc.createElement('figure');
          const img = doc.createElement('img');
          img.setAttribute('src', el.getAttribute('src') || '');
          img.setAttribute('alt', el.getAttribute('alt') || '');
          fig.appendChild(img);
          out.push(fig);
          return;
        }
        if (BLOCK_TAGS.has(tag)) { flush(); out.push(el); return; }

        // Conteneur non autorisé (div, span, section…) :
        if (hasBlockInside(el)) {
          // Il contient des blocs → déballer et traiter ses enfants
          flush();
          normalizeContainer(el, out);
          el.remove();
          return;
        }
        // Inline pur → partie d'un paragraphe
        inlineBuf.push(el);
      });

      flush();
      container.replaceChildren(...out);
    };

    // Exécuter sur le body, puis sur tout conteneur restant imbriqué
    const out: Element[] = [];
    normalizeContainer(doc.body, out);
    doc.body.replaceChildren(...out);
  })();

  return doc.body.innerHTML;
}

/** data:image URI → Blob (pour upload Cloudinary des images collées). */
export function dataUriToBlob(dataUri: string): Blob {
  const b64 = dataUri.split(',')[1] || '';
  const mime = (dataUri.match(/data:([^;]+)/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
