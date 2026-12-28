'use client';

// ═══════════════════════════════════════════════════════════════
// TEAM ADMIN — l'équipe du magazine : ajouter/modifier/supprimer
// les membres (photo, nom, rôle, bio, réseaux, ordre d'affichage).
// La page publique « #/equipe » se met à jour automatiquement.
// ═══════════════════════════════════════════════════════════════
import * as React from 'react';
import { useMagazineStore, navigate } from '@/lib/store';
import { adminApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Field } from '../ui/Field';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2, UserRound, Users } from 'lucide-react';
import { isAuthError } from '../ui/helpers';

interface Member {
  id: string; name: string; role: string; bio: string; photoUrl: string;
  twitter: string; linkedin: string; email: string; order: number; active: boolean;
}

const EMPTY = {
  name: '', role: '', bio: '', photoUrl: '', twitter: '', linkedin: '', email: '',
  order: 0, active: true,
};

export function TeamAdmin() {
  const { toast } = useToast();
  const clearAdminSession = useMagazineStore((s) => s.clearAdminSession);

  const [team, setTeam] = React.useState<Member[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const [dialog, setDialog] = React.useState(false);
  const [editing, setEditing] = React.useState<Member | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY });
  const [toDelete, setToDelete] = React.useState<Member | null>(null);
  const photoInputRef = React.useRef<HTMLInputElement>(null);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);

  const handleErr = (e: unknown, fallback: string) => {
    if (isAuthError(e)) { clearAdminSession(); navigate('/'); return; }
    toast({ variant: 'destructive', title: 'Erreur', description: e instanceof Error ? e.message : fallback });
  };

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const r = await adminApi.team();
      setTeam(r.team);
    } catch (e) {
      handleErr(e, 'Chargement impossible.');
    } finally {
      setLoading(false);
    }
  }, []);
  React.useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, order: (team?.length ?? 0) + 1 }); setDialog(true); };
  const openEdit = (m: Member) => {
    setEditing(m);
    setForm({ name: m.name, role: m.role, bio: m.bio, photoUrl: m.photoUrl, twitter: m.twitter, linkedin: m.linkedin, email: m.email, order: m.order, active: m.active });
    setDialog(true);
  };

  const submit = async () => {
    if (!form.name.trim()) {
      toast({ variant: 'destructive', title: 'Nom requis' });
      return;
    }
    setBusy(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      if (editing) await adminApi.updateTeamMember(editing.id, payload);
      else await adminApi.createTeamMember(payload);
      toast({ title: editing ? 'Membre modifié' : 'Membre ajouté', description: form.name });
      setDialog(false);
      load();
    } catch (e) {
      handleErr(e, 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };

  const move = async (m: Member, dir: -1 | 1) => {
    if (!team) return;
    const idx = team.findIndex((x) => x.id === m.id);
    const other = team[idx + dir];
    if (!other) return;
    try {
      await Promise.all([
        adminApi.updateTeamMember(m.id, { order: other.order }),
        adminApi.updateTeamMember(other.id, { order: m.order }),
      ]);
      load();
    } catch (e) {
      handleErr(e, 'Réordonnancement impossible.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-editorial text-lg font-bold flex items-center gap-2">
            <Users className="size-5 text-primary" /> L’équipe du magazine
          </h2>
          <p className="text-xs text-muted-foreground">
            Chaque membre apparaît sur la page publique « Équipe » du site.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { window.open('#/equipe', '_blank'); }}>
            Voir la page
          </Button>
          <Button size="sm" onClick={openCreate}><Plus className="size-4" /> Ajouter un membre</Button>
        </div>
      </div>

      {loading || team === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : team.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <UserRound className="mx-auto size-8 text-muted-foreground/40" />
          <p className="mt-2 font-editorial text-lg font-bold">Aucun membre pour l’instant</p>
          <p className="mt-1 text-sm text-muted-foreground">Ajoutez les visages de la rédaction : photo, rôle, bio.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {team.map((m) => (
            <div key={m.id} className={'flex gap-3 rounded-xl border p-3 ' + (m.active ? 'bg-card' : 'border-dashed opacity-60')}>
              {m.photoUrl ? (
                <img src={m.photoUrl} alt="" className="size-16 shrink-0 rounded-lg border object-cover" />
              ) : (
                <div className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <UserRound className="size-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-editorial text-sm font-bold">{m.name}</p>
                <p className="truncate text-xs font-medium text-primary">{m.role || '—'}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{m.bio || 'Pas de bio.'}</p>
              </div>
              <div className="flex flex-col gap-0.5">
                <Button variant="ghost" size="icon" className="size-6" onClick={() => move(m, -1)} aria-label="Monter"><ArrowUp className="size-3" /></Button>
                <Button variant="ghost" size="icon" className="size-6" onClick={() => move(m, 1)} aria-label="Descendre"><ArrowDown className="size-3" /></Button>
                <Button variant="ghost" size="icon" className="size-6" onClick={() => openEdit(m)} aria-label="Modifier"><Pencil className="size-3" /></Button>
                <Button variant="ghost" size="icon" className="size-6 text-destructive" onClick={() => setToDelete(m)} aria-label="Supprimer"><Trash2 className="size-3" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog membre */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-editorial">{editing ? 'Modifier le membre' : 'Nouveau membre'}</DialogTitle>
            <DialogDescription>Photo, rôle et présentation affichés sur la page Équipe.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Nom complet" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex : Aïssatou Diallo" />
            </Field>
            <Field label="Rôle / fonction">
              <Input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Ex : Rédactrice en chef" />
            </Field>
            <Field label="Photo">
              <div className="flex items-center gap-3">
                {form.photoUrl ? (
                  <img src={form.photoUrl} alt="" className="size-16 rounded-lg border object-cover" />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-lg border border-dashed text-muted-foreground"><UserRound className="size-5" /></div>
                )}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !file.type.startsWith('image/')) return;
                    setUploadingPhoto(true);
                    adminApi.uploadMedia(file, { alt: `Équipe — ${form.name}` })
                      .then(({ media }) => { setForm((f) => ({ ...f, photoUrl: media.url })); toast({ title: 'Photo importée' }); })
                      .catch((err) => handleErr(err, 'Import impossible.'))
                      .finally(() => setUploadingPhoto(false));
                  }}
                />
                <Button type="button" variant="outline" size="sm" disabled={uploadingPhoto} onClick={() => photoInputRef.current?.click()}>
                  {uploadingPhoto ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  {form.photoUrl ? 'Remplacer' : 'Importer depuis mon ordinateur'}
                </Button>
              </div>
            </Field>
            <Field label="Bio / description" hint="2-3 phrases : parcours, spécialité, signature.">
              <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="min-h-24 text-sm" placeholder="Quelques lignes sur ce membre…" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="X (Twitter)"><Input value={form.twitter} onChange={(e) => setForm({ ...form, twitter: e.target.value })} placeholder="https://x.com/…" /></Field>
              <Field label="LinkedIn"><Input value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} placeholder="https://linkedin.com/in/…" /></Field>
            </div>
            <div className="grid items-end gap-3 sm:grid-cols-2">
              <Field label="Email (public)"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nom@reussitemagazine.com" /></Field>
              <label className="flex items-center gap-2 pb-1 text-sm">
                <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} aria-label="Visible sur le site" />
                Visible sur le site
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Annuler</Button>
            <Button onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {editing ? 'Enregistrer' : 'Ajouter'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce membre ?"
        description={toDelete ? `« ${toDelete.name} » disparaîtra de la page Équipe.` : ''}
        confirmLabel="Supprimer"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await adminApi.deleteTeamMember(toDelete.id);
            toast({ title: 'Membre supprimé' });
            load();
          } catch (e) {
            handleErr(e, 'Suppression impossible.');
          } finally {
            setToDelete(null);
          }
        }}
        onOpenChange={(o) => { if (!o) setToDelete(null); }}
      />
    </div>
  );
}
