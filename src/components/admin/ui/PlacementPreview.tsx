'use client';

// ═══════════════════════════════════════════════════════════════
// PLACEMENT PREVIEW — carte du site (wireframe) montrant EXACTE-
// MENT où se situe l'emplacement publicitaire sélectionné : la
// zone correspondante s'illumine en rouge, les autres restent en
// gris. Plus aucun doute sur « à quoi correspond cet emplacement ».
// ═══════════════════════════════════════════════════════════════
import { cn } from '@/lib/utils';

const SLOT = 'rounded-[3px] border border-dashed transition-all duration-300';
const idle = 'bg-neutral-200/70 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700';
const active = 'bg-primary/25 border-primary ring-2 ring-primary/50 animate-pulse';

interface PlacementPreviewProps {
  placementKey: string | null;
  format?: string;
}

export function PlacementPreview({ placementKey, format }: PlacementPreviewProps) {
  const is = (k: string) => placementKey === k;

  return (
    <div className="overflow-hidden rounded-xl border bg-card p-3">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        Où cet emplacement apparaît-il sur le site ?
      </p>
      {/* Wireframe du site */}
      <div className="mx-auto w-full max-w-[300px] space-y-1.5 rounded-lg border bg-secondary/40 p-2">
        {/* Topbar + header */}
        <div className="h-2 rounded-sm bg-neutral-300 dark:bg-neutral-700" />
        <div className="flex gap-1.5">
          <div className="h-5 flex-1 rounded-sm bg-neutral-300 dark:bg-neutral-700" />
          <div className="h-5 w-6 rounded-sm bg-neutral-400/60 dark:bg-neutral-600" />
        </div>

        {/* HEADER_BANNER */}
        <div
          className={cn(SLOT, 'h-4 w-[80%] mx-auto', is('HEADER_BANNER') ? active : idle)}
          title="Bannière sous le menu"
        />

        {/* Contenu : articles + sidebar */}
        <div className="flex gap-1.5">
          <div className="flex-1 space-y-1.5">
            <div className="h-10 rounded-sm bg-neutral-300/70 dark:bg-neutral-800" />
            {/* IN_ARTICLE (x2 pour figurer haut/milieu/bas) */}
            <div className={cn(SLOT, 'h-3.5', is('IN_ARTICLE') ? active : idle)} title="Dans les articles" />
            <div className="h-4 rounded-sm bg-neutral-300/70 dark:bg-neutral-800" />
            <div className={cn(SLOT, 'h-3.5', is('IN_ARTICLE') ? active : idle)} />
            <div className="h-4 rounded-sm bg-neutral-300/70 dark:bg-neutral-800" />
            <div className={cn(SLOT, 'h-3.5', is('IN_ARTICLE') ? active : idle)} />
          </div>
          {/* Sidebar */}
          <div className="w-[26%] space-y-1.5">
            <div className={cn(SLOT, 'h-8', is('SIDEBAR_TOP') ? active : idle)} title="Colonne latérale haute (accueil)" />
            <div className="h-5 rounded-sm bg-neutral-300/70 dark:bg-neutral-800" />
            <div className={cn(SLOT, 'h-12', is('SIDEBAR_STICKY') ? active : idle)} title="Colonne latérale sticky (suit le scroll, articles)" />
          </div>
        </div>

        {/* NATIVE */}
        <div className={cn(SLOT, 'h-6 w-full', is('NATIVE') ? active : idle)} title="Cartes sponsorisées / partenaires dans la grille" />

        {/* FOOTER_BANNER */}
        <div className={cn(SLOT, 'h-4 w-[80%] mx-auto', is('FOOTER_BANNER') ? active : idle)} title="Bannière du pied de page" />
        <div className="h-3 rounded-sm bg-neutral-300 dark:bg-neutral-700" />

        {/* STICKY_MOBILE : téléphone flottant */}
        {is('STICKY_MOBILE') ? (
          <div className="pointer-events-none absolute inset-0 flex items-end justify-center pb-2">
            <div className="w-3/5 animate-bounce rounded-md border-2 border-primary bg-primary/30 px-2 py-1 text-center text-[8px] font-bold text-primary">
              Bandeau bas mobile
            </div>
          </div>
        ) : null}
      </div>

      {/* Légende dynamique */}
      <div className="mt-2.5 rounded-lg border border-primary/30 bg-primary/5 p-2.5">
        <p className="text-[11px] font-bold text-primary">
          {LABELS[placementKey || ''] || 'Sélectionnez un emplacement pour le voir sur le plan'}
          {format ? ` — ${format} px` : ''}
        </p>
        <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">
          {HINTS[placementKey || ''] || 'La zone correspondante s’illumine en rouge sur le plan ci-dessus.'}
        </p>
      </div>
    </div>
  );
}

const LABELS: Record<string, string> = {
  HEADER_BANNER: 'Bannière sous le menu (toutes pages)',
  SIDEBAR_TOP: 'Colonne latérale — haut (accueil + articles)',
  SIDEBAR_STICKY: 'Colonne latérale sticky (articles, suit la lecture)',
  IN_ARTICLE: 'Dans le corps des articles (haut, milieu et bas)',
  NATIVE: 'Cartes sponsorisées / mur de partenaires (accueil)',
  FOOTER_BANNER: 'Bannière du pied de page',
  STICKY_MOBILE: 'Bandeau fixe en bas — mobile uniquement',
  INTERSTITIAL: 'Pop-up plein écran (1 fois par session)',
};

const HINTS: Record<string, string> = {
  HEADER_BANNER: 'Premier emplacement visible, juste sous le menu rouge — forte visibilité.',
  SIDEBAR_TOP: 'En tête de la colonne de droite de la page d’accueil et des articles.',
  SIDEBAR_STICKY: 'Reste visible pendant tout le scroll de lecture des articles (grands écrans).',
  IN_ARTICLE: 'Trois encarts rectangulaires insérés dans le texte de chaque article publié.',
  NATIVE: 'Format partenaire : logos défilants « Ils nous font confiance » + grille accueil.',
  FOOTER_BANNER: 'Vue par tous ceux qui atteignent le bas de page.',
  STICKY_MOBILE: 'Visible en permanence en bas de l’écran sur téléphones — fermable.',
  INTERSTITIAL: 'Plein écran à l’arrivée sur le site, une seule fois par visite.',
};
