import { q } from './db.ts';
import { day, transactions, walletsWithBalance } from './view.ts';

export async function loadDestinations(userId: string) {
  const rows = await transactions(userId);
  const rules = (await q('select * from rules where user_id=$1 and active order by priority, position', [userId])).map((r) => ({ ...r, date: day(r.created_at) }));
  const sum = (dest: string, moved: boolean) => rows.filter((r) => r.dest === dest && r.moved === moved && r.status === 'success').reduce((a, r) => a + r.amount, 0);
  const wallets = (await walletsWithBalance(userId)).map((w) => ({ ...w, created: day(w.created_at), allocated: sum(w.id, false), movedBack: sum(w.id, true) }));
  const people = (await q('select * from beneficiaries where user_id=$1 and active order by created_at', [userId])).map((p) => {
    const mine = rules.filter((r) => r.beneficiary_id === p.id);
    return { ...p, state: !mine.length ? 'No rule' : mine.some((r) => !r.paused) ? 'Active' : 'Paused', total: sum(p.id, false) };
  });
  return { rows, rules: rules as any[], wallets: wallets as any[], people: people as any[] };
}
