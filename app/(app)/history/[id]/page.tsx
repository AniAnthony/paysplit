import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { naira } from '@/lib/money';
import { Print } from './print';
export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const [t] = await q(`select t.*, r.trigger, r.created_at, b.account_number from transfers t join split_runs r on r.id=t.run_id
    left join beneficiaries b on b.id=t.beneficiary_id where t.id=$1 and t.user_id=$2`, [id, u.id]);
  if (!t) notFound();
  const log = await q(`select memo, created_at from journals where user_id=$1 and ref like $2 order by created_at`, [u.id, t.id + ':%']);
  const when = (d: string) => new Date(d).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' });
  return <><h1>Receipt</h1><section className="card">
    <div className="big">{naira(t.amount)}</div>
    <p>To: <b>{t.label}</b>{t.account_number && ` · ${t.account_number}`}</p>
    <p>Status: <span className={'tag ' + t.status}>{t.status}</span> {t.reason}</p>
    <p>Date: {when(t.created_at)} · Trigger: {t.trigger}</p>
    <p className="mute">Reference: ps_{t.id}_{t.attempt}</p>
    <h2>Movements</h2>{log.map((l, i) => <p key={i}>{when(l.created_at)}: {l.memo}</p>)}
    <Print /></section></>;
}
