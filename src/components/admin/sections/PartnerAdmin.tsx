'use client';

// ═══════════════════════════════════════════════════════════════
// PARTNERS ADMIN — le mur de partenaires « Ils nous font
// confiance » : logo, nom, site web, ordre d'affichage. La section
// de la page d'accueil se met à jour automatiquement.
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
import { ArrowDown, ArrowUp, Building2, Loader2, Pencil, Plus, Trash2, Handshake } from 'lucide-react';
import { isAuthError } from '../ui/helpers';

interface Partner {
  id: string; name: string; role: string; bio: string; photoUrl: string;
  twitter: string; linkedin: string; email: string; order: number; active: boolean;
}

const EMPTY = {
  name: '', logoUrl: '', url: '', description: '',
  order: 0, active: true,
};

export function PartnerAdmin() {
  const { toast } = useToast();
  const clearAdminSession = useMagazineStore((s) => s.clearAdminSession);

  const [partners, setPartners] = React.useState<Partner[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const [dialog, setDialog] = React.useState(false);
  const [editing, setEditing] = React.useState<Partner | null>(null);
  const [form, setForm] = React.useState({ ...EMPTY });
  const [toDelete, setToDelete] = React.useState<Partner | null>(null);
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);

  const handleErr = (e: unknown, fallback: string) => {
    if (isAuthError(e)) { clearAdminSession(); navigate('/'); return; }
    toast({ variant: 'destructive', title: 'Erreur', description: e instanceof Error ? e.message : fallback });
  };

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const r = await adminApi.partnersAdmin();
      setPartners(r.partners);
    } catch (e) {
      handleErr(e, 'Chargement impossible.');
    } finally {
      setLoading(false);
    }
  }, []);
  React.useEffect(() => { load(); }, [load]);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, order: (partners?.length ?? 0) + 1 }); setDialog(true); };
  const openEdit = (m: Partner) => {
    setEditing(m);
    setForm({ name: m.name, logoUrl: m.logoUrl, url: m.url, description: m.description, order: m.order, active: m.active });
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
      if (editing) await adminApi.updatePartner(editing.id, payload);
      else await adminApi.createPartner(payload);
      toast({ title: editing ? 'Partenaire modifié' : 'Partenaire ajouté', description: form.name });
      setDialog(false);
      load();
    } catch (e) {
      handleErr(e, 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  };

  const move = async (m: Partner, dir: -1 | 1) => {
    if (!partners) return;
    const idx = partners.findIndex((x) => x.id === m.id);
    const other = partners[idx + dir];
    if (!other) return;
    try {
      await Promise.all([
        adminApi.updatePartner(m.id, { order: other.order }),
        adminApi.updatePartner(other.id, { order: m.order }),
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
            <Handshake className="size-5 text-primary" /> Nos partenaires
          </h2>
          <p className="text-xs text-muted-foreground">
            Le mur « Ils nous font confiance » de la page d’accueil se met à jour automatiquement. Logos PNG transparents recommandés.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { window.open('#/', '_blank'); }}>
            Voir l’accueil
          </Button>
          <Button size="sm" onClick={openCreate}><Plus className="size-4" /> Ajouter un partenaire</Button>
        </div>
      </div>

      {loading || partners === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : partners.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <Handshake className="mx-auto size-8 text-muted-foreground/40" />
          <p className="mt-2 font-editorial text-lg font-bold">Aucun partenaire pour l’instant</p>
          <p className="mt-1 text-sm text-muted-foreground">Ajoutez les logos de vos partenaires : ils défileront en blanc sur fond noir, couleur au survol.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {partners.map((m) => (
            <div key={m.id} className={'flex gap-3 rounded-xl border p-3 ' + (m.active ? 'bg-card' : 'border-dashed opacity-60')}>
              {m.logoUrl ? (
                <img src={m.logoUrl} alt="" className="size-16 shrink-0 rounded-lg border bg-secondary object-contain p-1" />
              ) : (
                <div className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="size-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-editorial text-sm font-bold">{m.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{m.url || m.description || '—'}</p>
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
            <DialogTitle className="font-editorial">{editing ? 'Modifier le partenaire' : 'Nouveau partenaire'}</DialogTitle>
            <DialogDescription>Logo carré ou transparent (PNG), affiché en grand sur le mur de l’accueil.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Nom du partenaire" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex : Orange Guinée" />
            </Field>
            <Field label="Logo" hint="PNG transparent ou fond clair, carré de préférence — affiché en blanc/noir et blanc puis en couleur au survol.">
              <div className="flex items-center gap-3">
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt="" className="size-16 rounded-lg border bg-secondary object-contain p-1" />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-lg border border-dashed text-muted-foreground"><Building2 className="size-5" /></div>
                )}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !file.type.startsWith('image/')) return;
                    setUploadingPhoto(true);
                    adminApi.uploadMedia(file, { alt: `Partenaire — ${form.name}` })
                      .then(({ media }) => { setForm((f) => ({ ...f, logoUrl: media.url })); toast({ title: 'Logo importé' }); })
                      .catch((err) => handleErr(err, 'Import impossible.'))
                      .finally(() => setUploadingPhoto(false));
                  }}
                />
                <Button type="button" variant="outline" size="sm" disabled={uploadingPhoto} onClick={() => logoInputRef.current?.click()}>
                  {uploadingPhoto ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                  {form.logoUrl ? 'Remplacer' : 'Importer depuis mon ordinateur'}
                </Button>
              </div>
            </Field>
            <Field label="Site web du partenaire">
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://… (clic sur le logo)" />
            </Field>
            <Field label="Description (optionnel)" hint="Affichée au survol du logo (info-bulle).">
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="min-h-16 text-sm" placeholder="Ex : Opérateur télécom officiel" />
            </Field>
            <div className="grid items-end gap-3 sm:grid-cols-2">
              <Field label="Ordre" hint="Position dans le défilement (flèches aussi disponibles).">
                <Input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) || 0 })} />
              </Field>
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
        title="Supprimer ce partenaire ?"
        description={toDelete ? `« ${toDelete.name} » disparaîtra du mur de l’accueil.` : ''}
        confirmLabel="Supprimer"
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await adminApi.deletePartner(toDelete.id);
            toast({ title: 'Partenaire supprimé' });
            load();
          } catch (e) {
            handleErr(e, 'Suppression impossible.');
          } finally {
            setToDelete(null);
          }
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
