// ═══════════════════════════════════════════════════════════════
// POST /api/public/shop/order — création d'une commande boutique
// (achat unitaire ou abonnement) avec instructions de paiement.
// ═══════════════════════════════════════════════════════════════
import type { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import {
  clientLimitKey, handleRouteError, HttpError, isValidEmail, ok, rateLimit, readBody,
} from '@/lib/server/utils';
import { createGatewayPayment, djomyConfigured } from '@/lib/server/djomy';
import { loadSettings } from '@/lib/server/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    if (!rateLimit(clientLimitKey(req, 'shop-order'), 10)) {
      throw new HttpError(429, 'Trop de tentatives, réessayez dans une minute.');
    }
    const body = await readBody<{
      type?: string; issueId?: string; planId?: string; variant?: string;
      buyerName?: string; buyerEmail?: string; buyerPhone?: string;
      deliveryAddress?: string; deliveryCity?: string; deliveryNote?: string;
      currency?: string; paymentMethod?: string; paymentRef?: string; note?: string;
    }>(req);

    const type = body.type === 'SUBSCRIPTION' ? 'SUBSCRIPTION' : 'SINGLE';
    const buyerName = String(body.buyerName ?? '').trim();
    const buyerEmail = String(body.buyerEmail ?? '').trim().toLowerCase();
    if (!buyerName || !isValidEmail(buyerEmail)) {
      throw new HttpError(400, 'Nom et email valides requis.');
    }

    let amountCfa = 0;
    let amountEur = 0;
    let issueId: string | null = null;
    let planId: string | null = null;
    const variant = body.variant === 'PRINT' ? 'PRINT' : 'DIGITAL';
    let deliveryAddress = '';
    let deliveryCity = '';
    let deliveryNote = '';

    if (type === 'SINGLE') {
      if (!body.issueId) throw new HttpError(400, 'Numéro manquant.');
      const issue = await db.magazineIssue.findUnique({ where: { id: body.issueId } });
      if (!issue || !issue.published) throw new HttpError(404, 'Numéro introuvable.');
      issueId = issue.id;
      if (variant === 'PRINT') {
        // Version papier : prix papier + livraison à domicile (frais à la charge de l'acheteur)
        amountCfa = issue.pricePrintCfa;
        amountEur = issue.pricePrintEur;
        deliveryAddress = String(body.deliveryAddress ?? '').trim().slice(0, 300);
        deliveryCity = String(body.deliveryCity ?? '').trim().slice(0, 80);
        deliveryNote = String(body.deliveryNote ?? '').trim().slice(0, 300);
        if (!deliveryAddress || !deliveryCity) {
          throw new HttpError(400, 'Adresse et ville de livraison requises pour la version papier.');
        }
      } else {
        amountCfa = issue.priceCfa;
        amountEur = issue.priceEur;
      }
    } else {
      if (!body.planId) throw new HttpError(400, 'Formule d’abonnement manquante.');
      const plan = await db.subscriptionPlan.findUnique({ where: { id: body.planId } });
      if (!plan || !plan.active) throw new HttpError(404, 'Formule introuvable.');
      planId = plan.id;
      amountCfa = plan.priceCfa;
      amountEur = plan.priceEur;
    }

    const currency = body.currency === 'EUR' ? 'EUR' : 'XOF';
    const orderNumber = `RM-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 90 + 10)}`;

    const order = await db.order.create({
      data: {
        orderNumber,
        type,
        issueId,
        planId,
        buyerName,
        buyerEmail,
        buyerPhone: String(body.buyerPhone ?? '').slice(0, 40),
        variant,
        deliveryAddress,
        deliveryCity,
        deliveryNote,
        amountCfa,
        amountEur,
        currency,
        paymentMethod: ['MOBILE_MONEY', 'BANK_TRANSFER', 'CARD', 'DJOMY'].includes(String(body.paymentMethod))
          ? String(body.paymentMethod)
          : 'MOBILE_MONEY',
        paymentRef: String(body.paymentRef ?? '').slice(0, 120),
        note: String(body.note ?? '').slice(0, 500),
        status: 'PENDING',
      },
    });

    // ── Paiement en ligne Djomy : créer la session de paiement ──
    let paymentUrl: string | undefined;
    let paymentError: string | undefined;
    if (order.paymentMethod === 'DJOMY') {
      if (!djomyConfigured()) {
        paymentError = 'Paiement en ligne Djomy non configuré (clés API manquantes). Choisissez Mobile Money ou virement.';
      } else {
        // Téléphone au format international (ex : 00224628209866)
        const phone = order.buyerPhone.replace(/[^0-9]/g, '').replace(/^224/, '00224');
        const payerNumber = phone.startsWith('00') ? phone : `00224${phone.replace(/^0/, '')}`;
        const res = await createGatewayPayment({
          amount: order.amountCfa, // Djomy : GNF
          payerNumber,
          merchantPaymentReference: order.orderNumber,
          description: `${order.type === 'SINGLE' ? 'Numéro' : 'Abonnement'} Réussite Magazine — commande ${order.orderNumber}`,
          origin: req.nextUrl.origin,
        });
        if (res.ok && res.paymentUrl) {
          paymentUrl = res.paymentUrl;
          await db.order.update({
            where: { id: order.id },
            data: { note: `Djomy initié (${res.transactionId ?? ''})` },
          }).catch(() => {});
        } else {
          paymentError = res.error || 'Djomy indisponible.';
        }
      }
    }

    // Instructions Mobile Money depuis les RÉGLAGES du site (contacts synchronisés)
    const settings = await loadSettings();
    const phones = [settings.contactPhone, settings.contactPhone2, settings.contactPhone3]
      .map((x) => (x || '').trim()).filter(Boolean);
    const networkNames = ['Orange Money', 'MTN MoMo', 'Autre réseau'];
    const mobileMoney = phones.map((number, i) => ({ network: networkNames[i] || `Ligne ${i + 1}`, number }));

    return ok({
      order: {
        orderNumber: order.orderNumber,
        type: order.type,
        paymentUrl,
        paymentError,
        amountCfa: order.amountCfa,
        amountEur: order.amountEur,
        currency: order.currency,
        status: order.status,
      },
      // Instructions de paiement (validation par la rédaction ; prêt pour
      // brancher CinetPay/Stripe : remplacer ce bloc par un appel provider).
      instructions: {
        mobileMoney,
        bankTransfer: 'Coordonnées bancaires communiquées par email après la commande.',
        steps: [
          'Réglez le montant exact via le moyen choisi.',
          `Indiquez la référence « ${order.orderNumber} » dans le motif.`,
          'La rédaction valide votre paiement (généralement sous 2 h ouvrées).',
          'Vous recevez le numéro (PDF/lien) par email.',
        ],
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
