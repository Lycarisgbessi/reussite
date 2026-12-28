'use client';

import { SocialIcon } from '../SocialIcon';

// ═══════════════════════════════════════════════════════════════
// CONTACT PAGE — formulaire (nom, email, sujet, message) +
// informations dynamiques (settings) + réseaux sociaux +
// encart « Devenir annonceur ».
// ═══════════════════════════════════════════════════════════════
import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Facebook,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Send,
  Twitter,
  Youtube, AtSign, Music2, MessageCircle} from 'lucide-react';
import { publicApi } from '@/lib/api';
import { navigate, useMagazineStore } from '@/lib/store';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { useI18n } from '@/lib/i18n';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { contactHref, isValidEmail } from '../mag/helpers';
import { ServiceOrderForm } from './ServiceOrderForm';

const SUBJECT_KEYS = [
  'contact.subject.info',
  'contact.subject.article',
  'contact.subject.partnership',
  'contact.subject.ads',
  'contact.subject.bug',
  'contact.subject.other',
] as const;

export function ContactPage() {
  const { t } = useI18n();
  useDocumentTitle(t('contact.title'));
  const settings = useMagazineStore((s) => s.bootstrap?.settings);
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // Onglet du guichet : message libre ou commande de service précis
  const [tab, setTab] = useState<'message' | 'service'>('message');

  // Titre, accroche, sujets et carte — pilotés depuis Réglages → Contact
  const introTitle = settings?.contactIntroTitle || 'Contactez la rédaction';
  const introText = settings?.contactIntroText || '';
  const subjectList = (settings?.contactSubjects || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const contactMapUrl = settings?.contactMapUrl || '';

  const socials = [
    { key: 'facebook', url: settings?.facebook, Icon: Facebook, label: 'Facebook' },
    { key: 'twitter', url: settings?.twitter, Icon: Twitter, label: 'X (Twitter)' },
    { key: 'linkedin', url: settings?.linkedin, Icon: Linkedin, label: 'LinkedIn' },
    { key: 'youtube', url: settings?.youtube, Icon: Youtube, label: 'YouTube' },
    { key: 'instagram', url: settings?.instagram, Icon: AtSign, label: 'Instagram' },
    { key: 'tiktok', url: settings?.tiktok, Icon: Music2, label: 'TikTok' },
    { key: 'whatsapp', url: settings?.whatsapp, Icon: MessageCircle, label: 'WhatsApp' },
  ].filter((s) => s.url);

  const infoRows = [
    { Icon: Mail, value: settings?.contactEmail, label: t('footer.email'), key: 'Email' },
    { Icon: Phone, value: [settings?.contactPhone, settings?.contactPhone2, settings?.contactPhone3].filter(Boolean).join(' · '), label: t('footer.phone'), key: 'Téléphone' },
    { Icon: MapPin, value: settings?.contactAddress, label: t('footer.address'), key: 'Adresse' },
    { Icon: Clock, value: settings?.contactHours, label: t('footer.hours'), key: 'Horaires' },
  ].filter((r): r is { Icon: typeof Mail; value: string; label: string; key: string } => Boolean(r.value));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.message.trim()) {
      toast({ title: t('contact.missingFields'), description: t('contact.missingFieldsDesc'), variant: 'destructive' });
      return;
    }
    if (!isValidEmail(form.email)) {
      toast({ title: t('form.invalidEmail'), variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      await publicApi.contact({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject || t('contact.subject.info'),
        message: form.message.trim(),
      });
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
      toast({ title: t('contact.sentTitle'), description: t('contact.sentDesc') });
    } catch (err) {
      toast({
        title: t('form.error'),
        description: err instanceof Error ? err.message : t('contact.sendError'),
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <header className="mb-8">
        <p className="eyebrow text-primary">{t('contact.eyebrow')}</p>
        <h1 className="font-editorial text-3xl font-bold sm:text-4xl">{introTitle}</h1>
        {introText ? (
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{introText}</p>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Formulaire */}
        <Card className="p-6 sm:p-8 lg:col-span-3">
          {/* Onglets : message libre / commande de service */}
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-full border border-border bg-muted/40 p-1.5" role="tablist" aria-label={t('contact.eyebrow')}>
            <button
              type="button" role="tab" aria-selected={tab === 'message'}
              onClick={() => setTab('message')}
              className={`flex min-h-[40px] items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all ${
                tab === 'message' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Mail className="size-4" aria-hidden="true" />
              {t('contact.tabs.message')}
            </button>
            <button
              type="button" role="tab" aria-selected={tab === 'service'}
              onClick={() => setTab('service')}
              className={`flex min-h-[40px] items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all ${
                tab === 'service' ? 'bg-primary text-white shadow' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Megaphone className="size-4" aria-hidden="true" />
              {t('contact.tabs.service')}
            </button>
          </div>

          {tab === 'service' ? (
            <ServiceOrderForm />
          ) : sent ? (
            <div className="flex flex-col items-center gap-4 py-12 text-center">
              <CheckCircle2 className="size-14 text-primary" aria-hidden="true" />
              <p className="font-editorial text-xl font-bold">{t('contact.receivedTitle')}</p>
              <p className="max-w-sm text-sm text-muted-foreground">{t('contact.receivedDesc')}</p>
              <Button variant="outline" className="mt-2 rounded-full" onClick={() => setSent(false)}>
                {t('contact.sendAnother')}
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="contact-name">{t('contact.name')}</Label>
                <Input
                  id="contact-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t('contact.namePlaceholder')}
                  className="h-11"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="contact-email">{t('contact.email')}</Label>
                <Input
                  id="contact-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder={t('contact.emailPlaceholder')}
                  className="h-11"
                />
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="contact-subject">{t('contact.subject')}</Label>
                <Select value={form.subject} onValueChange={(v) => setForm({ ...form, subject: v })}>
                  <SelectTrigger id="contact-subject" className="h-11" aria-label={t('contact.subjectAria')}>
                    <SelectValue placeholder={t('contact.subjectPlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {subjectList.length > 0
                ? subjectList.map((subj) => (
                    <SelectItem key={subj} value={subj}>{subj}</SelectItem>
                  ))
                : SUBJECT_KEYS.map((k) => (
                    <SelectItem key={k} value={t(k)}>{t(k)}</SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="contact-message">{t('contact.message')}</Label>
                <Textarea
                  id="contact-message"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder={t('contact.messagePlaceholder')}
                  rows={6}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={busy} className="min-h-[44px] rounded-full px-8">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  {t('contact.send')}
                </Button>
              </div>
            </form>
          )}
        </Card>

        {/* Informations */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <p className="eyebrow mb-4 text-primary">{t('contact.details')}</p>
            <ul className="space-y-4 text-sm">
              {infoRows.map(({ Icon, value, label, key }) => {
                const href = contactHref(key, value);
                return (
                  <li key={key} className="flex items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-semibold">{label}</p>
                      {href ? (
                        <a
                          href={href}
                          {...(href.startsWith('http')
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className="break-words text-muted-foreground transition-colors hover:text-primary hover:underline underline-offset-2"
                        >
                          {value}
                        </a>
                      ) : (
                        <p className="text-muted-foreground">{value}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {socials.length > 0 ? (
              <>
                <p className="eyebrow mb-3 mt-6 text-primary">{t('contact.followUs')}</p>
                <div className="flex gap-2">
{socials.map(({ key, url, label }) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      title={label}
                      className="flex size-9 items-center justify-center rounded-lg border text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary hover:text-white"
                    >
                      <SocialIcon brand={key} className="size-4" />
                    </a>
                  ))}
                </div>
              </>
            ) : null}
          </Card>

          {/* Encart annonceurs */}
          <Card className="border-primary/25 bg-accent/40 p-6">
            <Megaphone className="size-7 text-primary" aria-hidden="true" />
            <p className="mt-3 font-editorial text-lg font-bold">{t('contact.becomeAnnouncer')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('contact.becomeAnnouncerDesc')}</p>
            <Button
              className="mt-4 rounded-full"
              onClick={() => navigate('/announcers')}
              aria-label={t('contact.announcersCtaAria')}
            >
              {t('nav.announcers')}
            </Button>
          </Card>
        </div>
      </div>

      {contactMapUrl ? (
        <section aria-label="Nous trouver" className="mt-10">
          <h2 className="font-editorial text-xl font-bold">Nous trouver</h2>
          <div className="mt-4 overflow-hidden rounded-xl border">
            <iframe
              src={contactMapUrl}
              title="Carte — Réussite Magazine"
              className="h-72 w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
