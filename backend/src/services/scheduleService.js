export function generateSchedule(amount, installments) {
  const schedule = [];

  // Montant de base 
  const baseAmount = Math.floor((amount / installments) * 100) / 100;

  let totalAllocated = 0;

  for (let i = 1; i <= installments; i++) {
    let installmentAmount = baseAmount;

    if (i === installments) {
      installmentAmount = parseFloat((amount - totalAllocated).toFixed(2));
    }

    totalAllocated += installmentAmount;

    //  Date
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (30 * i));

    schedule.push({
      installment_no: i,
      amount_mad: installmentAmount,
      due_date: dueDate.toISOString().split('T')[0]
    });
  }

  return schedule;
}