import { jest } from '@jest/globals';
import request from 'supertest';
import pool from '../src/models/db.js';


jest.unstable_mockModule('../src/services/mockPaymentService.js', () => ({
  disburse: jest.fn()
}));

const { disburse } = await import('../src/services/mockPaymentService.js');
const app = (await import('../src/app.js')).default;



function uniqueKey() {
  return `test-key-${Date.now()}-${Math.random()}`;
}

afterAll(async () => {
  await pool.end();
});

beforeEach(() => {
  disburse.mockReset();
  disburse.mockResolvedValue({
    payment_id: 'mock_pay_12345678',
    status: 'confirmed',
    processed_at: new Date().toISOString()
  });
});



const validPayload = {
  customer_id: 'a1b2c3d4-0000-0000-0000-000000000001',
  merchant_id: 'merchant-test',
  amount_ttc_mad: 1500,
  installments: 3
};


describe('POST /transactions/initiate', () => {

  it('APPROVAL', async () => {
    const res = await request(app)
      .post('/transactions/initiate')
      .set('Content-Type', 'application/json')
      .set('Idempotency-Key', uniqueKey())
      .send(validPayload);

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('transaction_id');
    expect(res.body.schedule).toHaveLength(3);
  });

  it('KYC REFUSAL', async () => {
    const res = await request(app)
      .post('/transactions/initiate')
      .set('Idempotency-Key', uniqueKey())
      .send({
        ...validPayload,
        customer_id: 'a1b2c3d4-0000-0000-0000-000000000002'
      });

    expect(res.statusCode).toBe(422);
    expect(res.body.error).toBe('CREDIT_DECLINED');
  });

  it('AMOUNT EXCEEDS LIMIT', async () => {
    const res = await request(app)
      .post('/transactions/initiate')
      .set('Idempotency-Key', uniqueKey())
      .send({
        ...validPayload,
        amount_ttc_mad: 8000
      });

    expect(res.statusCode).toBe(422);
  });

  it(' PAYMENT ERROR', async () => {

    disburse.mockRejectedValue(new Error('PAYMENT_SERVICE_UNAVAILABLE'));

    const res = await request(app)
      .post('/transactions/initiate')
      .set('Idempotency-Key', uniqueKey())
      .send(validPayload);

    expect(res.statusCode).toBe(502);
    expect(res.body.error).toBe('PAYMENT_FAILED');
  });

});