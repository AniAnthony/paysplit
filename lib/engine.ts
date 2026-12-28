import { q, tx, id, type Q } from './db.ts';
import { allocate, naira, type Rule } from './money.ts';
import { payments, type Outcome } from './providers.ts';
import { notify } from './notify.ts';

export const main = (u: string) => `user:${u}:main`;
export const savings = (u: string, w: string) => `user:${u}:savings:${w}`;
const clearing = (u: string) => `user:${u}:clearing`;
const external = (u: string) => `user:${u}:external`;

export const balance = async (account: string, query: Q = q) =>
  Number((await query('select coalesce(sum(amount),0) as b from entries where account=$1', [account]))[0].b);

/** Moves money. The unique ref makes every movement happen at most once. */
async function post(t: Q, userId: string, ref: string, memo: string, from: string, to: string, amount: number) {
  const jid = id();
  const made = await t('insert into journals (id,user_id,ref,memo) values ($1,$2,$3,$4) on conflict (ref) do nothing returning id', [jid, userId, ref, memo]);
  if (!made.length) return false;
  await t('insert into entries (journal_id,account,amount) values ($1,$2,$3),($1,$4,$5)', [jid, from, -amount, to, amount]);
  return true;
}
const lock = (t: Q, userId: string) => t('select * from users where id=$1 for update', [userId]).then((r) => r[0]);

export const cycleKey = (d = new Date()) =>
  'cycle:' + new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit' }).format(d);

export async function runSplit(userId: string, runKey: string, trigger: 'payin' | 'schedule' | 'manual') {
  const runId = await tx(async (t) => {
    const user = await lock(t, userId);
    if (user.kyc_status !== 'verified') return null;
    if ((await t('select 1 from split_runs where user_id=$1 and run_key=$2', [userId, runKey])).length) return null;
    const rules = await t<Rule & { wallet_id: string | null; beneficiary_id: string | null; label: string }>(
      `select r.*, coalesce(w.name, b.name) as label from rules r
       left join wallets w on w.id=r.wallet_id left join beneficiaries b on b.id=r.beneficiary_id
       where r.user_id=$1 and r.active and not r.paused and (b.id is null or b.active) order by r.priority, r.position`, [userId]);
    const available = await balance(main(userId), t);
    if (!rules.length || available <= 0) return null;
    // Percentages apply to the latest salary; manual runs use the current balance.
    const [last] = await t('select amount from payins where user_id=$1 order by created_at desc limit 1', [userId]);
    const base = trigger === 'manual' ? available : (last?.amount ?? available);
    const rid = id();
    await t('insert into split_runs (id,user_id,run_key,trigger,base_amount) values ($1,$2,$3,$4,$5)', [rid, userId, runKey, trigger, base]);
    for (const line of allocate(base, rules, available).lines) {
      const r = line.rule as (typeof rules)[number];
      const tid = id();
      const status = !line.funded ? 'skipped' : r.wallet_id ? 'success' : 'queued';
      await t(`insert into transfers (id,run_id,user_id,label,amount,wallet_id,beneficiary_id,status,reason) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [tid, rid, userId, r.label, line.amount, r.wallet_id, r.beneficiary_id, status, line.funded ? null : 'Not enough balance']);
      if (!line.funded) continue;
      // Reserve the money now, so it cannot be spent twice.
      await post(t, userId, `${tid}:reserve:1`, `${r.wallet_id ? 'Saved to' : 'Sending to'} ${r.label}`,
        main(userId), r.wallet_id ? savings(userId, r.wallet_id) : clearing(userId), line.amount);
    }
    return rid;
  });
  if (!runId) return null;
  for (const row of await q(`select id from transfers where run_id=$1 and status='queued'`, [runId])) await dispatch(row.id);
  const rows = await q('select status, amount from transfers where run_id=$1', [runId]);
  const sum = (s: string) => rows.filter((r) => r.status === s).reduce((a, r) => a + r.amount, 0);
  const skipped = rows.filter((r) => r.status === 'skipped').length;
  await notify(userId, `Split run complete: ${naira(sum('success'))} moved, ${naira(sum('processing'))} pending${skipped ? `, ${skipped} rule(s) skipped for low balance` : ''}.`);
  return runId;
}

const reference = (t: { id: string; attempt: number }) => `ps_${t.id}_${t.attempt}`;

async function payee(beneficiaryId: string) {
  const [b] = await q('select * from beneficiaries where id=$1', [beneficiaryId]);
  return { name: b.name, bankCode: b.bank_code, accountNumber: b.account_number, recipientRef: b.recipient_ref };
}

async function dispatch(transferId: string) {
  // Claim atomically: only one worker can move a transfer out of 'queued'.
  const [t] = await q(`update transfers set status='processing', updated_at=now() where id=$1 and status='queued' returning *`, [transferId]);
  if (!t) return;
  try {
    await settle(t.id, t.attempt, await payments().send(reference(t), t.amount, await payee(t.beneficiary_id)));
  } catch (e) {
    console.error('Transfer outcome unknown', t.id, (e as Error).message); // stays 'processing' until verified
  }
}

export async function settle(transferId: string, attempt: number, o: Outcome) {
  if (o.status === 'pending') return;
  const failed = await tx(async (t) => {
    const [row] = await t('select * from transfers where id=$1 for update', [transferId]);
    if (!row || row.attempt !== attempt) return null;
    const reversal = row.status === 'success' && o.status === 'failed';
    if (row.status !== 'processing' && !reversal) return null;
    await t('update transfers set status=$2, reason=$3, updated_at=now() where id=$1', [transferId, o.status, o.reason ?? null]);
    const ref = `${transferId}:${reversal ? 'reverse' : 'settle'}:${attempt}`;
    if (o.status === 'success') await post(t, row.user_id, ref, `Paid ${row.label}`, clearing(row.user_id), external(row.user_id), row.amount);
    else await post(t, row.user_id, ref, `Returned: ${row.label}`, reversal ? external(row.user_id) : clearing(row.user_id), main(row.user_id), row.amount);
    return o.status === 'failed' ? row : null;
  });
  if (failed) await notify(failed.user_id, `Transfer of ${naira(failed.amount)} to ${failed.label} failed: ${o.reason}. The money is back in your balance.`);
}

/** Resolve stuck transfers by asking the provider. Re-sends only with the SAME reference. */
export async function reconcile(userId?: string) {
  const rows = await q(`select * from transfers where status in ('processing','queued') and ($1::text is null or user_id=$1)`, [userId ?? null]);
  for (const t of rows) {
    if (t.status === 'queued') { await dispatch(t.id); continue; }
    try {
      const found = await payments().verify(reference(t));
      await settle(t.id, t.attempt, found ?? (await payments().send(reference(t), t.amount, await payee(t.beneficiary_id))));
    } catch (e) { console.error('Reconcile failed', t.id, (e as Error).message); }
  }
}

export async function retry(userId: string, transferId: string) {
  const ok = await tx(async (t) => {
    await lock(t, userId);
    const [row] = await t(`select * from transfers where id=$1 and user_id=$2 and status='failed'`, [transferId, userId]);
    if (!row) throw new Error('Only failed transfers can be retried');
    if ((await balance(main(userId), t)) < row.amount) throw new Error('Not enough balance to retry');
    const attempt = row.attempt + 1;
    await t(`update transfers set status='queued', attempt=$2, reason=null where id=$1`, [row.id, attempt]);
    return post(t, userId, `${row.id}:reserve:${attempt}`, `Retrying ${row.label}`, main(userId), clearing(userId), row.amount);
  });
  if (ok) await dispatch(transferId);
}

/** Salary received. The same provider reference is only ever credited once. */
export async function receivePayin(userId: string, ref: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid amount');
  const fresh = await tx(async (t) => {
    await lock(t, userId);
    const made = await t('insert into payins (reference,user_id,amount) values ($1,$2,$3) on conflict do nothing returning 1 as ok', [ref, userId, amount]);
    if (!made.length) return false;
    await post(t, userId, 'payin:' + ref, 'Salary received', external(userId), main(userId), amount);
    return true;
  });
  if (!fresh) return;
  await notify(userId, `${naira(amount)} received in your collection account.`);
  await runSplit(userId, cycleKey(), 'payin');
}

/** Daily cron: run the split for anyone whose payday has arrived, once per month. */
export async function runDue(now = new Date()) {
  await reconcile();
  const day = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric' }).format(now));
  let ran = 0;
  for (const u of await q(`select id from users where kyc_status='verified' and payday<=$1`, [day]))
    if (await runSplit(u.id, cycleKey(now), 'schedule')) ran++;
  return ran;
}

export async function moveBack(userId: string, walletId: string, amount: number, nonce: string) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid amount');
  await tx(async (t) => {
    await lock(t, userId);
    const [w] = await t('select * from wallets where id=$1 and user_id=$2', [walletId, userId]);
    if (!w) throw new Error('Wallet not found');
    const ref = `move:${walletId}:${nonce}`;
    if ((await t('select 1 from journals where ref=$1', [ref])).length) return; // double click
    if ((await balance(savings(userId, walletId), t)) < amount) throw new Error('Not enough money in this wallet');
    await post(t, userId, ref, `Moved back from ${w.name}`, savings(userId, walletId), main(userId), amount);
  });
}
