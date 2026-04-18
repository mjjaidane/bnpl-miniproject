export function calculateScore(customer, amount) {
  let score = 0;

  const income = customer.monthly_income_mad;

  //  Revenu
  if (income >= 10000) score += 400;
  else if (income >= 5000) score += 250;
  else if (income >= 3000) score += 100;

  // Type d'emploi
  if (customer.employment_type === 'salaried') score += 300;
  else if (customer.employment_type === 'freelance') score += 150;

  // Ratio montant / revenu
  const ratio = amount / income;

  if (ratio < 0.3) score += 300;
  else if (ratio <= 0.6) score += 150;

  //  Bornage 
  score = Math.max(0, Math.min(score, 1000));

  // Décision
  if (score < 400) {
    return { decision: 'REFUSED', reason: 'SCORE_TOO_LOW', score };
  }

  if (score < 600) {
    return { decision: 'REFUSED', reason: 'REVIEW_REQUIRED', score };
  }

  //  APPROVED avec limite
  let limit = 0;

  if (score < 800) {
    limit = 5000;
  } else {
    limit = 10000;
  }

  // Vérifier limite
  if (amount > limit) {
    return {
      decision: 'REFUSED',
      reason: 'AMOUNT_EXCEEDS_LIMIT',
      score
    };
  }

  return {
    decision: 'APPROVED',
    limit,
    score
  };
}