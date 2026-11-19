'use client';

// ═══════════════════════════════════════════════════════════════
// TEAM PAGE — SANS framer-motion. HTML/CSS pur pour compatibilité
// maximale. La grille affiche TOUS les membres immédiatement.
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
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
      <header className="mb-10">
        <div className="text-center">
          <p className="eyebrow text-primary">Qui sommes-nous</p>
          <h1 className="font-editorial text-3xl font-bold sm:text-4xl">La rédaction Réussite</h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Des journalistes, analystes et créatifs convaincus que l’Afrique se raconte
            mieux par ceux qui la bâtissent.
          </p>
          <span className="mx-auto mt-4 block h-1 w-16 rounded-full bg-primary" aria-hidden="true" />
        </div>
        {team && team.length > 0 ? (
          <p className="mt-4 text-center text-xs font-medium text-muted-foreground">
            {team.length} membre{team.length > 1 ? 's' : ''} de l’équipe
          </p>
        ) : null}
      </header>

      {error ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{error}</p>
      ) : team === null ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'center' }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer" style={{ width: '260px', height: '320px', borderRadius: '16px' }} />
          ))}
        </div>
      ) : team.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center">
          <Users className="mx-auto size-10 text-muted-foreground/40" aria-hidden="true" />
          <p className="mt-3 font-editorial text-xl font-bold">L’équipe arrive bientôt</p>
        </div>
      ) : (
        /* ── GRILLE : CSS pur, pas de librairie d'animation ── */
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: '20px',
          }}
        >
          {team.map((m) => (
            <article
              key={m.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                borderRadius: '16px',
                border: '1px solid var(--border)',
                background: 'var(--card)',
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 8px 25px rgba(164,22,26,0.15)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)';
              }}
            >
              {/* Photo */}
              <div style={{ position: 'relative', aspectRatio: '4/5', overflow: 'hidden', background: 'var(--secondary)' }}>
                {m.photoUrl ? (
                  <img
                    src={m.photoUrl}
                    alt={m.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    loading="lazy"
                  />
                ) : (
                  <div style={{
                    width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'linear-gradient(135deg, rgba(164,22,26,0.15), rgba(230,230,230,0.3))',
                    fontSize: '2rem', fontWeight: 'bold', color: '#A4161A',
                  }}>
                    {initials(m.name)}
                  </div>
                )}
                {m.role ? (
                  <span style={{
                    position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)',
                    maxWidth: '92%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    padding: '4px 12px', borderRadius: '9999px',
                    background: 'rgba(164,22,26,0.95)', color: 'white',
                    fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                  }}>
                    {m.role}
                  </span>
                ) : null}
              </div>

              {/* Infos */}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '16px', textAlign: 'center' }}>
                <h2 style={{ fontSize: '1rem', fontWeight: 'bold', lineHeight: 1.3, margin: 0 }}>
                  {m.name}
                </h2>
                <span style={{ display: 'block', width: '32px', height: '2px', margin: '6px auto', borderRadius: '2px', background: 'rgba(164,22,26,0.5)' }} />
                {m.bio ? (
                  <p style={{ margin: '8px 0 0', fontSize: '0.8rem', lineHeight: 1.5, color: 'var(--muted-foreground)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
                    {m.bio}
                  </p>
                ) : null}

                {/* Réseaux */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', paddingTop: '12px', marginTop: 'auto' }}>
                  {m.twitter ? (
                    <a href={m.twitter} target="_blank" rel="noopener noreferrer" aria-label={`X de ${m.name}`}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', border: '1px solid var(--border)', color: 'var(--muted-foreground)' }}>
                      <Twitter className="size-3.5" />
                    </a>
                  ) : null}
                  {m.linkedin ? (
                    <a href={m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${m.name}`}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', border: '1px solid var(--border)', color: 'var(--muted-foreground)' }}>
                      <Linkedin className="size-3.5" />
                    </a>
                  ) : null}
                  {m.email ? (
                    <a href={`mailto:${m.email}`} aria-label={`Email de ${m.name}`}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', border: '1px solid var(--border)', color: 'var(--muted-foreground)' }}>
                      <Mail className="size-3.5" />
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
