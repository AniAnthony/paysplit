export const naira = (kobo: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);

/** "200,000.50" -> 20000050, parsed without floating point. */
export function toKobo(input: string): number {
  const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(input.replace(/[,\s₦]/g, ''));
  if (!m) throw new Error('Enter a valid amount, e.g. 50000 or 50000.50');
  const kobo = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  if (kobo <= 0) throw new Error('Amount must be more than zero');
  return kobo;
}

export type Rule = { id: string; kind: 'fixed' | 'percent'; value: number }; // percent in basis points

/**
 * Rules are applied in order. Percentages are of the salary (base), rounded down.
 * A rule that no longer fits in what is left is skipped, never partly paid.
 * Whatever is not allocated stays in the main balance.
 */
export function allocate(base: number, rules: Rule[], available = base) {
  let left = Math.min(base, available);
  const lines = rules.map((r) => {
    const want = r.kind === 'fixed' ? r.value : Number((BigInt(base) * BigInt(r.value)) / 10000n);
    const funded = want > 0 && want <= left;
    if (funded) left -= want;
    return { rule: r, amount: want, funded };
  });
  return { lines, remainder: left };
}
