// Keep the calendar and global summaries consistent, including legacy records.
export function summarizeRecords(records) {
  let income = 0, expense = 0;
  for (const record of records) {
    const amount = Number(record.amount);
    if (!Number.isFinite(amount)) continue;
    if (record.tag === 'Income' || amount > 0) income += Math.abs(amount);
    else expense += Math.abs(amount);
  }
  // Currency is displayed to two decimal places; avoid floating-point residue.
  income = Number(income.toFixed(2));
  expense = Number(expense.toFixed(2));
  return { income, expense, net: Number((income - expense).toFixed(2)) };
}
