// Read models shared by the signed-in screens.
import { q } from './db.ts';
import { balance, savings } from './engine.ts';
import { allocate } from './money.ts';

export const day = (d: string | Date) => new Date(d).toLocaleDateString('en-US', { timeZone: 'Africa/Lagos', month: 'short', day: 'numeric', year: 'numeric' });
export const stamp = (d: string | Date) => `${day(d)} | ${new Date(d).toLocaleTimeString('en-US', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' })}`;

export type Txn = { id: string; ref: string; to: string; type: 'wallet' | 'beneficiary' | 'salary'; category: string; at: string; status: string; amount: number; reason: string | null; dest: string | null; moved: boolean };

export async function transactions(userId: string): Promise<Txn[]> {
  const rows = await q(`
    select t.id, t.label, t.amount, t.status, t.reason, r.created_at, t.wallet_id, t.beneficiary_id, coalesce(w.category, b.category) as category, 'split' as src
      from transfers t join split_runs r on r.id=t.run_id
      left join wallets w on w.id=t.wallet_id left join beneficiaries b on b.id=t.beneficiary_id where t.user_id=$1
    union all select reference, 'Salary', amount, 'success', null, created_at, null, null, 'Salary', 'salary' from payins where user_id=$1
    union all select j.id, w.name, e.amount, 'success', null, j.created_at, w.id, null, w.category, 'move'
      from journals j join entries e on e.journal_id=j.id and e.amount>0 join wallets w on w.id=split_part(j.ref, ':', 2)
      where j.user_id=$1 and j.ref like 'move:%'
    order by created_at desc limit 1000`, [userId]);
  return rows.map((r) => {
    const type = r.src === 'salary' ? 'salary' : r.wallet_id ? 'wallet' : 'beneficiary';
    const at = new Date(r.created_at), moved = r.src === 'move';
    return {
      id: r.id, type, status: r.status, amount: r.amount, reason: r.reason, at: at.toISOString(), moved,
      dest: r.wallet_id ?? r.beneficiary_id,
      ref: `PAY-${at.toISOString().slice(0, 10).replaceAll('-', '')}-${r.id.slice(-4).toUpperCase()}`,
      to: moved ? `Moved back from ${r.label}` : type === 'salary' ? 'Salary received' : type === 'wallet' ? `${r.label} Wallet` : `Transfer to ${r.label}`,
      category: r.category,
    };
  });
}

export async function walletsWithBalance(userId: string) {
  const ws = await q('select * from wallets where user_id=$1 order by created_at', [userId]);
  return Promise.all(ws.map(async (w) => ({ ...w, balance: await balance(savings(userId, w.id)) })));
}

/** Rules in the order they run, with what each would take from the salary baseline. */
export async function plan(u: { id: string; salary_amount: number | null }) {
  const rules = await q(`select r.*, coalesce(w.name,b.name) as label from rules r left join wallets w on w.id=r.wallet_id
    left join beneficiaries b on b.id=r.beneficiary_id where r.user_id=$1 and r.active order by r.priority, r.position`, [u.id]);
  const [last] = await q('select amount from payins where user_id=$1 order by created_at desc limit 1', [u.id]);
  const base: number = u.salary_amount ?? last?.amount ?? 0;
  const lines = allocate(base, rules.filter((r) => !r.paused) as any).lines;
  const amounts = new Map(lines.map((l) => [(l.rule as any).id, l.funded ? l.amount : 0]));
  const list = rules.map((r) => ({ ...r, planned: amounts.get(r.id) ?? 0 }));
  const sum = (f: (r: any) => boolean) => list.filter(f).reduce((a, r) => a + r.planned, 0);
  const total = sum(() => true);
  return { rules: list, base, total, toWallets: sum((r) => r.wallet_id), toPeople: sum((r) => r.beneficiary_id), remainder: Math.max(base - total, 0) };
}

export function nextPayday(payday: number, now = new Date()) {
  const today = Number(now.toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric' }));
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + (today >= payday ? 1 : 0), payday, 12));
}
