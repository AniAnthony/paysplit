import { naira } from '@/lib/money';
import type { Txn } from '@/lib/view';

const key = (d: Date) => d.toLocaleDateString('en-US', { timeZone: 'Africa/Lagos', month: 'short', year: '2-digit' });

/** Last 9 months of successful splits: wallets above the line, beneficiaries below. */
export function CashFlow({ rows }: { rows: Txn[] }) {
  const now = new Date();
  const months = Array.from({ length: 9 }, (_, i) => {
    const label = key(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 8 + i, 15)));
    const sum = (type: string) => rows.filter((r) => r.type === type && r.status === 'success' && key(new Date(r.at)) === label).reduce((a, r) => a + r.amount, 0);
    return { label, up: sum('wallet'), down: sum('beneficiary') };
  });
  const max = Math.max(1, ...months.flatMap((m) => [m.up, m.down]));
  return <div className="flow" role="img" aria-label={months.map((m) => `${m.label}: ${naira(m.up)} to wallets, ${naira(m.down)} to beneficiaries`).join('. ')}>
    {months.map((m) => <div key={m.label} title={`${m.label}\nWallets +${naira(m.up)}\nBeneficiaries -${naira(m.down)}`}>
      <span className="up"><i style={{ height: `${(m.up / max) * 100}%` }} /></span>
      <span className="down"><i style={{ height: `${(m.down / max) * 100}%` }} /></span><small>{m.label}</small></div>)}</div>;
}

export function Donut({ base, wallets, people, remainder }: { base: number; wallets: number; people: number; remainder: number }) {
  const pct = (v: number) => (base ? (v / base) * 100 : 0);
  const arc = (from: number, size: number, color: string) => size > 0 &&
    <circle cx="60" cy="60" r="52" fill="none" stroke={color} strokeWidth="7" pathLength="100" strokeDasharray={`${size} ${100 - size}`} strokeDashoffset={25 - from} />;
  return <div className="donut"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="#e4e4e4" strokeWidth="7" />
    {arc(0, pct(people), '#111')}{arc(pct(people), pct(wallets), '#33a7f5')}</svg>
    <div><small>Salary Remaining</small><b>{naira(remainder).replace('.00', '')}</b><em>{Math.round(pct(remainder))}% Left</em></div></div>;
}
