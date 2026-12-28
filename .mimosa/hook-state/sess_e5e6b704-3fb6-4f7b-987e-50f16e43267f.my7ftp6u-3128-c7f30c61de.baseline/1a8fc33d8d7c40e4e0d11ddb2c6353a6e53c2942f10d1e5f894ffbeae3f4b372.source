'use client';

// ═══════════════════════════════════════════════════════════════
// SERVICE ORDER FORM — guichet « Commander un service ».
// Le visiteur choisit un service précis (personnalisé selon ce que
// le site vend réellement) ; les champs contextuels s'adaptent :
//  - ARTICLE          → thème, longueur
//  - MAGAZINE_FEATURE → type de parution, numéro cible (réels)
//  - BANNER_AD        → emplacement bannière (slots réels + format),
//                       durée de diffusion
//  - INTERVIEW        → personne/entité à mettre en avant
//  - COVERAGE         → date et lieu de l'événement
//  - PRESS_RELEASE / CUSTOM → description libre
// La demande part en base avec une référence DS-AAAA-NNNN suivie
// dans le tableau de bord (section Demandes de service).
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import {
  BookOpen, Building2, Camera, CheckCircle2, Loader2, Mic, Megaphone,
  Newspaper, PenLine, Send, Sparkles,
} from 'lucide-react';
import { publicApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { isValidEmail } from '../mag/helpers';

type ServiceKey =
  | 'ARTICLE' | 'MAGAZINE_FEATURE' | 'BANNER_AD' | 'INTERVIEW'
  | 'PRESS_RELEASE' | 'COVERAGE' | 'CUSTOM';

interface ServiceDef {
  key: ServiceKey;
  Icon: typeof PenLine;
}

const SERVICES: ServiceDef[] = [
  { key: 'ARTICLE', Icon: PenLine },
  { key: 'MAGAZINE_FEATURE', Icon: BookOpen },
  { key: 'BANNER_AD', Icon: Megaphone },
  { key: 'INTERVIEW', Icon: Mic },
  { key: 'PRESS_RELEASE', Icon: Newspaper },
  { key: 'COVERAGE', Icon: Camera },
  { key: 'CUSTOM', Icon: Sparkles },
];

const BUDGET_KEYS = [
  'contact.svc.budget1', 'contact.svc.budget2',
  'contact.svc.budget3', 'contact.svc.budget4', 'contact.svc.budgetFlexible',
] as const;

interface Placement { key: string; label: string; format: string }
interface IssueOption { id: string; title: string; issueNumber: number }

export function ServiceOrderForm() {
  const { t } = useI18n();
  const { toast } = useToast();

  const [service, setService] = useState<ServiceKey | ''>('');
  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', company: '',
    budget: '', deadline: '', details: '',
  });
  // Champs contextuels du service choisi (stockés en JSON côté serveur)
  const [extras, setExtras] = useState<Record<string, string>>({});
  // Honeypot anti-robots (doit rester vide)
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [issues, setIssues] = useState<IssueOption[]>([]);

  useEffect(() => {
    publicApi.serviceOptions()
      .then((d) => { setPlacements(d.placements || []); setIssues(d.issues || []); })
      .catch(() => { /* le formulaire reste utilisable sans options */ });
  }, []);

  const pickService = (key: ServiceKey) => {
    setService(key);
    setExtras({});
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service || !form.fullName.trim() || !form.details.trim() || !isValidEmail(form.email)) {
      toast({ title: t('contact.svc.missing'), variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      const d = await publicApi.requestService({
        serviceType: service,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        company: form.company.trim(),
        budget: form.budget,
        deadline: form.deadline,
        details: form.details.trim(),
        extras: JSON.stringify(extras),
        website, // honeypot
      });
      setReference(d.reference || '—');
    } catch (err) {
      toast({
        title: t('contact.svc.error'),
        description: err instanceof Error ? err.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setReference(null);
    setService('');
    setExtras({});
    setForm({ fullName: '', email: '', phone: '', company: '', budget: '', deadline: '', details: '' });
  };

  // ── Champs contextuels du service sélectionné ──
  const contextualFields = () => {
    switch (service) {
      case 'ARTICLE':
        return (
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-topic">{t('contact.svc.topic')}</Label>
              <Input
                id="svc-topic" value={extras.topic || ''} className="h-11"
                onChange={(e) => setExtras({ ...extras, topic: e.target.value })}
                placeholder={t('contact.svc.topicPlaceholder')}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('contact.svc.length')}</Label>
              <Select value={extras.length || ''} onValueChange={(v) => setExtras({ ...extras, length: v })}>
                <SelectTrigger className="h-11"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {['short', 'medium', 'long'].map((k) => (
                    <SelectItem key={k} value={t(`contact.svc.length.${k}`)}>{t(`contact.svc.length.${k}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        );
      case 'MAGAZINE_FEATURE':
        return (
          <>
            <div className="grid gap-1.5">
              <Label>{t('contact.svc.featureType')}</Label>
              <Select value={extras.featureType || ''} onValueChange={(v) => setExtras({ ...extras, featureType: v })}>
                <SelectTrigger className="h-11"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {['sponsored', 'print', 'digital'].map((k) => (
                    <SelectItem key={k} value={t(`contact.svc.feature.${k}`)}>{t(`contact.svc.feature.${k}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('contact.svc.issue')}</Label>
              <Select value={extras.issue || ''} onValueChange={(v) => setExtras({ ...extras, issue: v })}>
                <SelectTrigger className="h-11"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={t('contact.svc.issue.next')}>{t('contact.svc.issue.next')}</SelectItem>
                  {issues.map((i) => (
                    <SelectItem key={i.id} value={`N° ${i.issueNumber} — ${i.title}`}>
                      {`N° ${i.issueNumber} — ${i.title}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        );
      case 'BANNER_AD':
        return (
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-placement">{t('contact.svc.placement')}</Label>
              {placements.length > 0 ? (
                <Select value={extras.placement || ''} onValueChange={(v) => {
                  const p = placements.find((x) => x.label === v);
                  setExtras({ ...extras, placement: v, format: p?.format || '' });
                }}>
                  <SelectTrigger id="svc-placement" className="h-11">
                    <SelectValue placeholder={t('contact.svc.placementPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {placements.map((p) => (
                      <SelectItem key={p.key} value={p.label}>{`${p.label} · ${p.format}`}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-xs text-muted-foreground">{t('contact.svc.placementNone')}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>{t('contact.svc.duration')}</Label>
              <Select value={extras.duration || ''} onValueChange={(v) => setExtras({ ...extras, duration: v })}>
                <SelectTrigger className="h-11"><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {['1w', '2w', '1m', '3m'].map((k) => (
                    <SelectItem key={k} value={t(`contact.svc.duration.${k}`)}>{t(`contact.svc.duration.${k}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        );
      case 'INTERVIEW':
        return (
          <div className="grid gap-1.5">
            <Label htmlFor="svc-person">{t('contact.svc.person')}</Label>
            <Input
              id="svc-person" value={extras.person || ''} className="h-11"
              onChange={(e) => setExtras({ ...extras, person: e.target.value })}
              placeholder={t('contact.svc.personPlaceholder')}
            />
          </div>
        );
      case 'COVERAGE':
        return (
          <>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-eventdate">{t('contact.svc.eventDate')}</Label>
              <Input
                id="svc-eventdate" type="date" value={extras.eventDate || ''} className="h-11"
                onChange={(e) => setExtras({ ...extras, eventDate: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-eventcity">{t('contact.svc.eventCity')}</Label>
              <Input
                id="svc-eventcity" value={extras.eventCity || ''} className="h-11"
                onChange={(e) => setExtras({ ...extras, eventCity: e.target.value })}
                placeholder="Conakry…"
              />
            </div>
          </>
        );
      default:
        return null;
    }
  };

  if (reference !== null) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <CheckCircle2 className="size-14 text-primary" aria-hidden="true" />
        <p className="font-editorial text-xl font-bold">{t('contact.svc.successTitle')}</p>
        <p className="rounded-full border border-primary/40 bg-primary/10 px-5 py-2 font-mono text-lg font-bold text-primary">
          {t('contact.svc.successRefLabel')} {reference}
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">{t('contact.svc.successDesc')}</p>
        <Button variant="outline" className="mt-2 rounded-full" onClick={reset}>
          {t('contact.svc.another')}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      {/* 1 · Choix du service */}
      <div className="grid gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t('contact.svc.choose')}</p>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {SERVICES.map(({ key, Icon }) => {
            const active = service === key;
            return (
              <button
                key={key} type="button" onClick={() => pickService(key)}
                aria-pressed={active}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 ${
                  active
                    ? 'border-primary bg-primary/10 shadow-sm shadow-primary/20'
                    : 'border-border hover:border-primary/50 hover:bg-accent/50'
                }`}
              >
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                  active ? 'bg-primary text-white' : 'bg-primary/10 text-primary'
                }`}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-bold">{t(`contact.svc.${key}`)}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                    {t(`contact.svc.${key}.desc`)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2 · Coordonnées */}
      <div className="grid gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t('contact.svc.yourInfo')}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="svc-name">{t('contact.name')}</Label>
            <Input
              id="svc-name" value={form.fullName} className="h-11"
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Prénom Nom"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="svc-email">{t('contact.email')}</Label>
            <Input
              id="svc-email" type="email" value={form.email} className="h-11"
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="vous@exemple.com"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="svc-phone">{t('contact.svc.phone')}</Label>
            <Input
              id="svc-phone" value={form.phone} className="h-11"
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder={t('contact.svc.phonePlaceholder')}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="svc-company">{t('contact.svc.company')}</Label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="svc-company" value={form.company} className="h-11 pl-9"
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder={t('contact.svc.companyPlaceholder')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3 · Besoin */}
      <div className="grid gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t('contact.svc.yourNeed')}</p>
        {service === '' ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
            {t('contact.svc.selectService')}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {contextualFields()}
            <div className="grid gap-1.5">
              <Label>{t('contact.svc.budget')}</Label>
              <Select value={form.budget} onValueChange={(v) => setForm({ ...form, budget: v })}>
                <SelectTrigger className="h-11"><SelectValue placeholder={t('contact.svc.budgetPlaceholder')} /></SelectTrigger>
                <SelectContent>
                  {BUDGET_KEYS.map((k) => (
                    <SelectItem key={k} value={t(k)}>{t(k)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="svc-deadline">{t('contact.svc.deadline')}</Label>
              <Input
                id="svc-deadline" type="date" value={form.deadline} className="h-11"
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="svc-details">{t('contact.svc.details')}</Label>
              <Textarea
                id="svc-details" value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                placeholder={t('contact.svc.detailsPlaceholder')}
                rows={5}
              />
            </div>
          </div>
        )}
      </div>

      {/* Honeypot anti-robots (invisible) */}
      <input
        type="text" name="website" value={website} tabIndex={-1} autoComplete="off"
        onChange={(e) => setWebsite(e.target.value)}
        className="pointer-events-none absolute size-0 opacity-0"
        aria-hidden="true"
      />

      <div>
        <Button type="submit" disabled={busy} className="min-h-[44px] rounded-full px-8">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          {t('contact.svc.submit')}
        </Button>
      </div>
    </form>
  );
}
