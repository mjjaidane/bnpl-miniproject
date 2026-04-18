import express from 'express';
import pool from '../models/db.js';
import { calculateScore } from '../services/scoringEngine.js';
import { disburse } from '../services/mockPaymentService.js';
import { generateSchedule } from '../services/scheduleService.js';
import { z } from 'zod';

const router = express.Router();

const transactionSchema = z.object({
  customer_id: z.string().min(1),
  merchant_id: z.string().min(1),
  amount_ttc_mad: z.coerce.number().positive(),
  installments: z.coerce.number().int().min(2).max(4)
});

router.post('/initiate', async (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'];

  if (!idempotencyKey) {
    return res.status(400).json({ error: "Missing Idempotency-Key header" });
  }

  // Vérifier idempotency AVANT tout
  const existing = await pool.query(
    "SELECT * FROM transactions WHERE idempotency_key = $1",
    [idempotencyKey]
  );

  if (existing.rows.length > 0) {
    const tx = existing.rows[0];

    const scheduleResult = await pool.query(
      "SELECT * FROM installments WHERE transaction_id = $1",
      [tx.id]
    );

    return res.status(200).json({
      transaction_id: tx.id,
      status: tx.status,
      schedule: scheduleResult.rows
    });
  }

  //  Validation Zod
  const validated = transactionSchema.safeParse(req.body);

  if (!validated.success) {
    return res.status(400).json({
      error: "Invalid request data",
      details: validated.error.format()
    });
  }

  const { customer_id, merchant_id, amount_ttc_mad, installments } = validated.data;

  try {
    const result = await pool.query(
      "SELECT * FROM customers WHERE id = $1",
      [customer_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Customer not found" });
    }

    const customer = result.rows[0];

    // HARD BLOCKS 
    if (customer.kyc_status !== 'validated') {
      return res.status(422).json({
        error: "CREDIT_DECLINED",
        reason_code: "KYC_REQUIRED"
      });
    }

    if (customer.is_blacklisted) {
      return res.status(422).json({
        error: "CREDIT_DECLINED",
        reason_code: "BLACKLISTED"
      });
    }

    if (customer.has_active_default) {
      return res.status(422).json({
        error: "CREDIT_DECLINED",
        reason_code: "ACTIVE_DEFAULT"
      });
    }

    //  SCORING
    const scoring = calculateScore(customer, amount_ttc_mad);

    if (scoring.decision !== 'APPROVED') {
      return res.status(422).json({
        error: "CREDIT_DECLINED",
        reason_code: scoring.reason
      });
    }

    //  PAYMENT
    let payment;
    try {
      payment = await disburse({
        fromCustomerId: customer_id,
        toMerchantId: merchant_id,
        amountMad: amount_ttc_mad,
        idempotencyKey
      });
    } catch (err) {
      return res.status(502).json({
        error: "PAYMENT_FAILED",
        message: "Le service de paiement est indisponible. Réessayez."
      });
    }

    // CREATE TRANSACTION
    const transactionResult = await pool.query(
      `INSERT INTO transactions 
      (customer_id, amount_ttc_mad, installments, status, mock_payment_id, idempotency_key)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [customer_id, amount_ttc_mad, installments, 'processing', payment.payment_id, idempotencyKey]
    );

    const transaction = transactionResult.rows[0];

    // SCHEDULE
    const schedule = generateSchedule(amount_ttc_mad, installments);

    for (const item of schedule) {
      await pool.query(
        `INSERT INTO installments 
        (transaction_id, installment_no, amount_mad, due_date)
        VALUES ($1, $2, $3, $4)`,
        [transaction.id, item.installment_no, item.amount_mad, item.due_date]
      );
    }

    return res.status(201).json({
      transaction_id: transaction.id,
      status: transaction.status,
      score: scoring.score,
      schedule
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;