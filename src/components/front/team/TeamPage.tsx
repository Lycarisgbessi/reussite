'use client';

// ═══════════════════════════════════════════════════════════════
// TEAM PAGE — la rédaction de Réussite Magazine : grille élégante
// de cartes (photo, nom, rôle, bio, réseaux) alimentée par le
// dashboard (section Équipe).
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Linkedin, Mail, Twitter, Users } from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { SmartImage } from '../mag/SmartImage';
import { initials } from '../mag/helpers';

interface Member {
  id: string; name: string; role: string; bio: string;
  photoUrl: string; twitter: string; linkedin: string; email: string;
}

export function TeamPage() {
  useDocumentTitle('L’équipe — Réussite Magazine');
  const [team, setTeam] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .team()
      .then((res) => { if (!cancelled) setTeam(res.team); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Chargement impossible.'); });
    publicApi.track('PAGE_VIEW', '/equipe');
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-10 text-center">
        <p className="eyebrow text-primary">Qui sommes-nous</p>
        <h1 className="font-editorial text-3xl font-bold sm:text-4xl">La rédaction Réussite</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Des journalistes, analystes et créatifs convaincus que l’Afrique se raconte
          mieux par ceux qui la bâtissent. Rencontrez les plumes derrière le magazine.
        </p>
        <span className="mx-auto mt-4 block h-1 w-16 rounded-full bg-primary" aria-hidden="true" />
      </header>

      {error ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{error}</p>
      ) : team === null ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border bg-card">
              <div className="skeleton-shimmer aspect-[4/3]" />
              <div className="space-y-2 p-5">
                <div className="skeleton-shimmer h-5 w-2/3 rounded" />
                <div className="skeleton-shimmer h-3 w-1/3 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : team.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center">
          <Users className="mx-auto size-10 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 font-editorial text-xl font-bold">L’équipe arrive bientôt</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Les portraits des membres de la rédaction seront présentés ici.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {team.map((m, i) => (
            <motion.article
              key={m.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: (i % 3) * 80 }}
              className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                {m.photoUrl ? (
                  <SmartImage
                    src={m.photoUrl}
                    alt={m.name}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    fallbackLabel={m.name}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 to-accent font-editorial text-4xl font-bold text-primary">
                    {initials(m.name)}
                  </div>
                )}
                {m.role ? (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-2.5 pt-8 text-[11px] font-bold uppercase tracking-wider text-white">
                    {m.role}
                  </span>
                ) : null}
              </div>
              <div className="p-5">
                <h2 className="font-editorial text-lg font-bold leading-tight">{m.name}</h2>
                {m.bio ? (
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{m.bio}</p>
                ) : null}
                <div className="mt-3 flex items-center gap-1.5">
                  {m.twitter ? (
                    <a href={m.twitter} target="_blank" rel="noopener noreferrer" aria-label={`X (Twitter) de ${m.name}`}
                      className="flex size-8 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                      <Twitter className="size-3.5" />
                    </a>
                  ) : null}
                  {m.linkedin ? (
                    <a href={m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${m.name}`}
                      className="flex size-8 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                      <Linkedin className="size-3.5" />
                    </a>
                  ) : null}
                  {m.email ? (
                    <a href={`mailto:${m.email}`} aria-label={`Email de ${m.name}`}
                      className="flex size-8 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                      <Mail className="size-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}
