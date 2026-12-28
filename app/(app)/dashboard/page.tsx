import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { balance, main } from '@/lib/engine';
import { naira } from '@/lib/money';
import { isSimulator } from '@/lib/providers';
import { day, plan, transactions, walletsWithBalance } from '@/lib/view';
import { simulatePayin, splitNow } from '../../actions';
import { Submit } from '../../ui';
import { Flash } from '../../flash';
import { Balance, Onboarding } from '../../kit';
import { Ledger } from '../../ledger';
import { CashFlow, Donut } from '../../charts';
import { Icon } from '../../icons';
import { NewWallet } from '../../destview';

const money = (k: number) => naira(k).replace('.00', '');

export default async function Dashboard({ searchParams }: any) {
  const u = await requireUser();
  const verified = u.kyc_status === 'verified';
  const [available, wallets, p, rows, people, [note]] = await Promise.all([balance(main(u.id)), walletsWithBalance(u.id), plan(u), transactions(u.id),
    q('select id,name,account_number from beneficiaries where user_id=$1 and active order by name', [u.id]),
    q('select message from notifications where user_id=$1 order by created_at desc limit 1', [u.id])]);
  const inWallets = wallets.reduce((a, w) => a + w.balance, 0);
  const running = p.rules.filter((r) => !r.paused).length;
  const now = new Date();
  const hour = Number(now.toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hourCycle: 'h23' }));
  const today = Number(now.toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric' }));
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + (today >= u.payday ? 1 : 0), u.payday, 12));
  const card = (href: string, title: string, value: string, left: string, right: React.ReactNode) =>
    <Link href={href} className="stat"><span>{title}<Icon n="chevron" /></span><strong>{value}</strong><small>{left}{right}</small></Link>;

  return <>
    <section className="hero-band">
      <div><h1>Good {hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening'}, {u.name.split(' ')[0]}!</h1>
        <p><b>{now.toLocaleDateString('en-US', { timeZone: 'Africa/Lagos', weekday: 'long' })},</b> {day(now)}</p></div>
      <article className="note"><header><span><Icon n="bell" size={14} /> Notification</span><Link href="/notifications">View ›</Link></header>
        <p>{note?.message ?? 'Welcome to Paysplit. Your next step is to complete onboarding.'}</p></article>
      <div className="hero-actions"><a className="btn dark" href="/api/statement">Export <Icon n="export" size={16} /></a>
        <NewWallet /></div>
    </section>
    <div className="wrap"><Flash searchParams={searchParams} />
      {(!verified || !p.rules.length) && <Onboarding verified={verified} hasRules={p.rules.length > 0}
        setup={{ employer: u.employer, salary: u.salary_amount, payday: u.payday, wallets, people: people as any }} />}
      <div className="stats">
        <div className="salary"><span>Salary Account Balance</span><Balance value={money(available)} />
          <small>{u.account_number ? `*****${u.account_number.slice(-4)} ${u.name}` : 'No account yet'} <Link href="/settings">View Account Details</Link></small></div>
        {card('/rules', 'Split Allocation', money(p.total), running ? `${running} split(s) running` : 'No set rule', <em className="good">↑ {p.base ? Math.round((p.total / p.base) * 100) : 0}% of Salary</em>)}
        {card('/destinations', 'Total in Wallets', money(inWallets), 'Active wallets', <b>{wallets.length ? `${wallets.length} wallet(s)` : 'No wallet created'}</b>)}
        {card('/rules', 'Expected Next Split Run', running ? day(next) : '-', 'Fund Status:',
          <span className={'tag ' + (p.total && available >= p.total ? 'success' : 'failed')}>{p.total && available >= p.total ? 'Available' : 'Unavailable'}</span>)}
      </div>
      <div className="cols">
        <section className="panel"><div className="panel-head"><div><h2>Salary Allocation &amp; Split Cash Flow</h2><strong className="figure">{money(p.base)}</strong></div>
          <div className="legend"><span className="blue">Wallets</span><span>Beneficiaries</span></div></div><CashFlow rows={rows} /></section>
        <section className="panel"><div className="panel-head"><h2>Salary Partition</h2><Link href="/rules">See rules ›</Link></div>
          <div className="table-card pad"><Donut base={p.base} wallets={p.toWallets} people={p.toPeople} remainder={p.remainder} />
            <div className="split-key"><div className="blue"><b>{money(p.toWallets)}</b><small>Wallets</small></div><div><b>{money(p.toPeople)}</b><small>Beneficiaries</small></div></div></div></section>
        <Ledger compact title="Recent Activity & Splits" rows={rows} />
        <section className="panel"><div className="panel-head"><h2>Wallets</h2><Link href="/destinations" aria-label="All wallets"><Icon n="chevron" /></Link></div>
          {wallets.length ? <ul className="wallets">{wallets.slice(0, 4).map((w, i) => <li key={w.id} className={'w' + (i % 3)}><span><Icon n="wallet" /></span><div><b>{w.name}</b><small>{w.category}</small></div><strong>{money(w.balance)}</strong></li>)}</ul>
            : <div className="table-card empty"><b>No wallet yet</b><span>You have no wallet to display yet.</span><NewWallet small /></div>}</section>
      </div>
      {verified && <section className="panel sandbox noprint"><h2>Sandbox tools (not in the design)</h2>
        <form action={splitNow}><input type="hidden" name="nonce" value={randomUUID()} /><Submit>Split now</Submit></form>
        {isSimulator() && <form action={simulatePayin}><input type="hidden" name="nonce" value={randomUUID()} />
          <input name="amount" aria-label="Salary amount in naira" inputMode="decimal" defaultValue="850000" required /><Submit>Simulate salary</Submit></form>}</section>}
    </div></>;
}
