// ═══════════════════════════════════════════════════════════════
// MIGRATION ANTI-SACCADÉ « EN PROFONDEUR » — normalise une fois pour
// toutes les sauts de ligne durs stockés EN BASE (artefacts de copies
// PDF/Word) dans tous les champs de texte long :
//   Article.content / Article.excerpt, StaticPage.content, Page.content,
//   Video.description, Podcast.description, MagazineIssue.description,
//   TeamMember.bio, Partner.description
// Règle identique au rendu (flowText/flowHtml) : un saut est conservé
// s'il clôt une phrase (précédé de . ! ? ; : … ») ou s'il est doublé
// (paragraphe) ; sinon fusionné en espace, même devant une majuscule.
// Usage :
//   bun scripts/normalize_hard_breaks.ts          → simulation (aucune écriture)
//   bun scripts/normalize_hard_breaks.ts --apply  → écriture (backup auto)
// ═══════════════════════════════════════════════════════════════
import { PrismaClient } from '@prisma/client';
import { writeFileSync } from 'node:fs';

const APPLY = process.argv.includes('--apply');
const db = new PrismaClient();

// ── Miroir exact de flowText (richText.tsx) ──
function flowText(text: string): string {
  if (!text) return text;
  // Normaliser d'abord les fins de ligne Windows (CRLF) : le \r masque
  // sinon le caractère précédent pour les règles de fusion.
  text = text.replace(/\r\n?/g, '\n');
  if (!text.includes('\n')) return text;
  return text
    .replace(/([^\s.!?:;…»])[ \t]*\n(?!\n)[ \t]*/g, '$1 ')
    .replace(/\n(?=[*_~=«"“'(\[]*[a-zà-öø-ÿ\u0100-\u024f«"“'(])/g, ' ');
}
// ── Miroir exact de flowHtml (pasteSanitizer.ts) ──
function flowHtml(html: string): string {
  if (!html) return html;
  // Normaliser d'abord les fins de ligne Windows (CRLF)
  html = html.replace(/\r\n?/g, '\n');
  if (!html.includes('<br')) return html;
  return html
    .replace(/([^\s.!?:;…»])[ \t]*<[bB][rR]\s*\/?>(?![\s]*<[bB][rR])[ \t]*/g, '$1 ')
    .replace(/<[bB][rR]\s*\/?>\s*(?=[a-zà-öø-ÿ\u0100-\u024f«"“'(])/g, ' ')
    .replace(/ {2,}/g, ' ');
}
const clean = (t: string) => flowText(flowHtml(t));

// Normalise un contenu JSON de blocs (text / author / items)
function cleanBlocks(raw: string): { out: string; changed: boolean; n: number } {
  let blocks: any[];
  try { blocks = JSON.parse(raw); } catch { return { out: raw, changed: false, n: 0 }; }
  if (!Array.isArray(blocks)) return { out: raw, changed: false, n: 0 };
  let n = 0;
  for (const b of blocks) {
    if (typeof b.text === 'string') { const c = clean(b.text); if (c !== b.text) { b.text = c; n++; } }
    if (typeof b.author === 'string') { const c = clean(b.author); if (c !== b.author) { b.author = c; n++; } }
    if (Array.isArray(b.items)) {
      b.items = b.items.map((it: any) => {
        if (typeof it !== 'string') return it;
        const c = clean(it); if (c !== it) { n++; return c; }
        return it;
      });
    }
  }
  return { out: JSON.stringify(blocks), changed: n > 0, n };
}

const backup: Record<string, any[]> = {};

async function run() {
  const report: string[] = [];

  // ── Articles ──
  const articles = await db.article.findMany({ select: { id: true, title: true, content: true, excerpt: true } });
  const artTouch: any[] = [];
  for (const a of articles) {
    const blk = cleanBlocks(a.content);
    const exc = clean(a.excerpt || '');
    if (blk.changed || exc !== (a.excerpt || '')) {
      artTouch.push({ id: a.id, title: a.title, blocks: blk.n, excerpt: exc !== a.excerpt, content: blk.out, excerptOut: exc });
    }
  }
  backup['article'] = artTouch.map(({ id, title }) => ({ id, title }));
  report.push(`Article        : ${artTouch.length}/${articles.length} à normaliser`);

  // ── StaticPage + Page ──
  for (const [model, label] of [['staticPage', 'StaticPage'], ['page', 'Page']] as const) {
    const rows = await (db as any)[model].findMany({ select: { id: true, title: true, content: true } });
    const touch: any[] = [];
    for (const r of rows) {
      const blk = cleanBlocks(r.content);
      if (blk.changed) touch.push({ id: r.id, title: r.title, n: blk.n, content: blk.out });
    }
    backup[model] = touch.map(({ id, title }) => ({ id, title }));
    report.push(`${label.padEnd(15)}: ${touch.length}/${rows.length} à normaliser`);
  }

  // ── Descriptions simples ──
  for (const [model, field, label] of [
    ['video', 'description', 'Video'],
    ['podcast', 'description', 'Podcast'],
    ['magazineIssue', 'description', 'MagazineIssue'],
    ['teamMember', 'bio', 'TeamMember'],
    ['partner', 'description', 'Partner'],
  ] as const) {
    const rows = await (db as any)[model].findMany({ select: { id: true, [field]: true } });
    const touch: any[] = [];
    for (const r of rows) {
      const c = clean((r as any)[field] || '');
      if (c !== ((r as any)[field] || '')) touch.push({ id: r.id, out: c });
    }
    backup[model] = touch.map((t) => ({ id: t.id }));
    report.push(`${label.padEnd(15)}: ${touch.length}/${rows.length} à normaliser`);
  }

  console.log(report.join('\n'));

  if (!APPLY) {
    console.log('\n— SIMULATION uniquement (relancez avec --apply pour écrire) —');
    await db.$disconnect();
    return;
  }

  // ── Backup local AVANT écriture ──
  writeFileSync(`backups/normalize-breaks-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`, JSON.stringify(backup, null, 2));

  for (const a of artTouch) {
    await db.article.update({ where: { id: a.id }, data: { content: a.content, excerpt: a.excerptOut } });
  }
  console.log(`articles écrits: ${artTouch.length}`);

  for (const [model, field] of [
    ['staticPage', 'content'], ['page', 'content'],
    ['video', 'description'], ['podcast', 'description'],
    ['magazineIssue', 'description'], ['teamMember', 'bio'], ['partner', 'description'],
  ] as const) {
    const touch: any[] = backup[model] || [];
    for (const t of touch) {
      const row = await (db as any)[model].findUnique({ where: { id: t.id }, select: { [field]: true } });
      const c = clean((row as any)[field] || '');
      if (c !== ((row as any)[field] || '')) {
        await (db as any)[model].update({ where: { id: t.id }, data: { [field]: c } });
      }
    }
    if (touch.length) console.log(`${model}: ${touch.length} écrits`);
  }

  console.log('✓ NORMALISATION APPLIQUÉE');
  await db.$disconnect();
}
run();
