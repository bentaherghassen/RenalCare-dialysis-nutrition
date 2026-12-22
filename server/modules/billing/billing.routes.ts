import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { sanitizeText } from '../../shared/sanitize.ts';
import { requireOwnedProfile } from '../users/profileAuthorization.ts';

interface BillingPayRequestBody {
  patientId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  amount?: number;
  remainingBalance?: number;
  methodLabel?: string;
}

export function registerBillingRoutes(app: Express) {
  app.post('/api/billing/pay', (req: Request, res: Response) => {
    const accountRow = req.authenticatedAccount!;

    const body = (req.body ?? {}) as BillingPayRequestBody;

    const patientId = sanitizeText(body.patientId, 80);
    const invoiceId = sanitizeText(body.invoiceId, 80);
    const invoiceNumber = sanitizeText(body.invoiceNumber, 40) || invoiceId;
    const methodLabel = sanitizeText(body.methodLabel, 80);

    const amount = Number(body.amount);
    const remainingBalance = Number(body.remainingBalance);

    if (!patientId || !invoiceId || !methodLabel) {
      res.status(400).json({
        error: 'Missing required patient, invoice, or payment method details.',
      });
      return;
    }

    const ownedProfile = requireOwnedProfile(req, res, patientId);
    if (!ownedProfile) return;

    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({
        error: 'Payment amount must be greater than $0.00.',
      });
      return;
    }

    if (!Number.isFinite(remainingBalance) || remainingBalance <= 0) {
      res.status(400).json({
        error: 'This invoice has no remaining balance due.',
      });
      return;
    }

    const roundedAmount = Math.round(amount * 100) / 100;
    const roundedRemaining = Math.round(remainingBalance * 100) / 100;

    if (roundedAmount > roundedRemaining + 0.001) {
      res.status(400).json({
        error: `Payment amount ($${roundedAmount.toFixed(2)}) exceeds the remaining invoice balance ($${roundedRemaining.toFixed(2)}).`,
      });
      return;
    }

    const confirmationCode = `RC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const receiptId = `rcpt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const settledAt = new Date().toISOString();
    const paidAtLabel = new Date().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    res.json({
      receipt: {
        id: receiptId,
        patientId,
        invoiceId,
        invoiceNumber,
        amount: roundedAmount,
        methodLabel,
        paidAtLabel,
        confirmationCode,
        status: 'settled' as const,
        settledAt,
      },
    });
  });
}
