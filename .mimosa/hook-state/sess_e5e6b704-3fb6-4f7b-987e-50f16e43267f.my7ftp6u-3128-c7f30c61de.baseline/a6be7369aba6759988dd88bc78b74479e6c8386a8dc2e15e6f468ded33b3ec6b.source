'use client';

// ═══════════════════════════════════════════════════════════════
// DEMANDES DE SERVICE — suivi du guichet « Commander un service »
// (page Contact). Pipeline : NOUVELLE → EN ÉTUDE → DEVIS ENVOYÉ →
// EN COURS → LIVRÉE (ou ANNULÉE). Détail complet + extras
// contextuels (numéro cible, emplacement bannière + format, date
// d'événement…), notes internes, suppression.
// ═══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen, Camera, ChevronDown, Loader2, Mail, Megaphone, Mic,
  Newspaper, PenLine, Phone, Sparkles, Trash2,
} from 'lucide-react';
import { adminApi, type ServiceRequestRow } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const SERVICE_LABELS: Record<string, string> = {
  ARTICLE: 'Rédaction d’article',
  MAGAZINE_FEATURE: 'Parution magazine',
  BANNER_AD: 'Publicité bannière',
  INTERVIEW: 'Interview / Portrait',
  PRESS_RELEASE: 'Communiqué de presse',
  COVERAGE: 'Couverture d’événement',
  CUSTOM: 'Sur mesure',
};

const SERVICE_ICONS: Record<string, typeof PenLine> = {
  ARTICLE: PenLine,
  MAGAZINE_FEATURE: BookOpen,
  BANNER_AD: Megaphone,
  INTERVIEW: Mic,
  PRESS_RELEASE: Newspaper,
  COVERAGE: Camera,
  CUSTOM: Sparkles,
};

const STATUS_FLOW: { key: string; label: string; cls: string }[] = [
  { key: 'NEW', label: 'Nouvelle', cls: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' },
  { key: 'IN_REVIEW', label: 'En étude', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  { key: 'QUOTED', label: 'Devis envoyé', cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-400' },
  { key: 'IN_PROGRESS', label: 'En cours', cls: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' },
  { key: 'DELIVERED', label: 'Livrée', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  { key: 'CANCELLED', label: 'Annulée', cls: 'bg-red-500/15 text-red-600 dark:text-red-400' },
];

const statusLabel = (key: string) => STATUS_FLOW.find((s) => s.key === key)?.label ?? key;
const statusCls = (key: string) => STATUS_FLOW.find((s) => s.key === key)?.cls ?? 'bg-muted text-muted-foreground';

/** Extras JSON → lignes lisibles (filtre les valeurs vides). */
function extrasRows(extras: string): { label: string; value: string }[] {
  let obj: Record<string, unknown> = {};
  try { obj = JSON.parse(extras || '{}'); } catch { /* ignore */ }
  return Object.entries(obj)
    .filter(([, v]) => String(v ?? '').trim())
    .map(([k, v]) => ({ label: k, value: String(v) }));
}

export function ServiceRequestsAdmin() {
  const { toast } = useToast();
  const [rows, setRows] = useState<ServiceRequestRow[]>([]);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async (status: string) => {
    setLoading(true);
    try {
      const d = await adminApi.serviceRequests(status ? { status } : {});
      setRows(d.requests || []);
    } catch {
      toast({ title: 'Chargement impossible', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { void load(filter); }, [load, filter]);

  const changeStatus = async (r: ServiceRequestRow, status: string) => {
    setBusy(true);
    try {
      await adminApi.serviceRequestUpdate(r.id, { status });
      setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
      toast({ title: `${r.reference} → ${statusLabel(status)}` });
    } catch {
      toast({ title: 'Mise à jour impossible', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const saveNotes = async (r: ServiceRequestRow) => {
    setBusy(true);
    try {
      await adminApi.serviceRequestUpdate(r.id, { adminNotes: notes[r.id] ?? r.adminNotes });
      setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, adminNotes: notes[r.id] ?? x.adminNotes } : x)));
      toast({ title: 'Notes enregistrées' });
    } catch {
      toast({ title: 'Enregistrement impossible', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (r: ServiceRequestRow) => {
    if (!window.confirm(`Supprimer définitivement la demande ${r.reference} ?`)) return;
    setBusy(true);
    try {
      await adminApi.serviceRequestDelete(r.id);
      setRows((prev) => prev.filter((x) => x.id !== r.id));
      toast({ title: `Demande ${r.reference} supprimée` });
    } catch {
      toast({ title: 'Suppression impossible', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const newCount = rows.filter((r) => r.status === 'NEW').length;

  return (
    <div className="space-y-4">
      {/* Filtres par statut */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button" onClick={() => setFilter('')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            filter === '' ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
          }`}
        >
          Toutes ({rows.length})
        </button>
        {STATUS_FLOW.map((s) => (
          <button
            key={s.key} type="button" onClick={() => setFilter(s.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === s.key ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {s.label}
          </button>
        ))}
        {newCount > 0 && filter === '' ? (
          <span className="ml-auto rounded-full bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
            {newCount} nouvelle{newCount > 1 ? 's' : ''}
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : rows.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          Aucune demande de service{filter ? ` au statut « ${statusLabel(filter)} »` : ''}.
        </Card>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => {
            const Icon = SERVICE_ICONS[r.serviceType] ?? Sparkles;
            const open = openId === r.id;
            const extras = extrasRows(r.extras);
            return (
              <Card key={r.id} className="overflow-hidden">
                {/* Ligne résumée */}
                <div className="flex flex-wrap items-center gap-3 p-4">
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                    r.status === 'NEW' ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                  }`}>
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{r.reference}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls(r.status)}`}>
                        {statusLabel(r.status)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold">
                      {SERVICE_LABELS[r.serviceType] ?? r.serviceType}
                      {r.company ? <span className="font-normal text-muted-foreground"> · {r.company}</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {r.fullName} · {new Date(r.createdAt).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={r.status} onValueChange={(v) => void changeStatus(r, v)} disabled={busy}>
                      <SelectTrigger className="h-9 w-[140px] text-xs" aria-label={`Statut de ${r.reference}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_FLOW.map((s) => (
                          <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="outline" size="icon" className="size-9 rounded-full"
                      onClick={() => { setOpenId(open ? null : r.id); setNotes((n) => ({ ...n, [r.id]: r.adminNotes })); }}
                      aria-expanded={open} aria-label={open ? 'Replier' : 'Détails'}
                    >
                      <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </Button>
                    <Button
                      variant="outline" size="icon"
                      className="size-9 rounded-full text-red-500 hover:bg-red-500/10"
                      onClick={() => void remove(r)} disabled={busy}
                      aria-label={`Supprimer ${r.reference}`}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {/* Détail déplié */}
                {open ? (
                  <div className="grid gap-5 border-t border-border bg-muted/30 p-5 sm:grid-cols-2">
                    <div className="space-y-2 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Client</p>
                      <p className="font-semibold">{r.fullName}</p>
                      {r.company ? <p className="text-muted-foreground">{r.company}</p> : null}
                      <p className="flex items-center gap-2">
                        <Mail className="size-3.5 text-muted-foreground" />
                        <a href={`mailto:${r.email}`} className="break-all text-primary hover:underline">{r.email}</a>
                      </p>
                      {r.phone ? (
                        <p className="flex items-center gap-2">
                          <Phone className="size-3.5 text-muted-foreground" />
                          <a href={`tel:${r.phone}`} className="text-primary hover:underline">{r.phone}</a>
                          {/^[\d+\s]/.test(r.phone.replace(/\s/g, '')) ? (
                            <a
                              href={`https://wa.me/${r.phone.replace(/[^\d]/g, '')}`} target="_blank"
                              rel="noopener noreferrer" className="text-xs text-emerald-500 hover:underline"
                            >
                              WhatsApp
                            </a>
                          ) : null}
                        </p>
                      ) : null}
                      {r.budget ? (
                        <p><span className="text-muted-foreground">Budget : </span><span className="font-semibold">{r.budget}</span></p>
                      ) : null}
                      {r.deadline ? (
                        <p><span className="text-muted-foreground">Échéance : </span><span className="font-semibold">{r.deadline}</span></p>
                      ) : null}
                    </div>

                    <div className="space-y-2 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Besoin</p>
                      <p className="whitespace-pre-line leading-relaxed">{r.details}</p>
                      {extras.length > 0 ? (
                        <div className="mt-3 space-y-1 rounded-lg border border-border bg-background p-3">
                          {extras.map((e) => (
                            <p key={e.label} className="text-xs">
                              <span className="text-muted-foreground">{e.label} : </span>
                              <span className="font-semibold">{e.value}</span>
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Notes internes */}
                    <div className="grid gap-2 sm:col-span-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Notes internes</p>
                      <Textarea
                        value={notes[r.id] ?? r.adminNotes}
                        onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                        placeholder="Suivi commercial, devis envoyé le…, échanges…"
                        rows={2}
                      />
                      <div>
                        <Button
                          size="sm" variant="outline" className="rounded-full"
                          disabled={busy} onClick={() => void saveNotes(r)}
                        >
                          Enregistrer les notes
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
