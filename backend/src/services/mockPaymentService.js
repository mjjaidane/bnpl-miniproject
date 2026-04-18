// Simule un service de paiement externe

export async function disburse({ fromCustomerId, toMerchantId, amountMad, idempotencyKey }) {

  // Simule latence réseau
  await new Promise(resolve => setTimeout(resolve, 120));

  // 5% chance d’échec
  if (Math.random() < 0.05) {
    throw new Error('PAYMENT_SERVICE_UNAVAILABLE');
  }

  return {
    payment_id: `mock_pay_${idempotencyKey.slice(0, 8)}`,
    status: 'confirmed',
    processed_at: new Date().toISOString(),
  };
}