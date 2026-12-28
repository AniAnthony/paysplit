'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Icon } from './icons';
import { Sheet } from './kit';
import { retryTransfer, refreshTransfers } from './actions';
import type { Txn } from '@/lib/view';
import { naira } from '@/lib/money';

const fmt = (d: string, time = true) => new Date(d).toLocaleString('en-US', { timeZone: 'Africa/Lagos', month: 'short', day: 'numeric', year: 'numeric', ...(time && { hour: '2-digit', minute: '2-digit' }) });
const amount = (t: Txn) => (t.type === 'salary' || t.moved ? '+' : '-') + naira(t.amount).replace('.00', '');
const TABS = {
  all: [['All', () => true], ['Wallet', (t: Txn) => t.type === 'wallet'], ['Beneficiary', (t: Txn) => t.type === 'beneficiary']],
  wallets: [['All', () => true], ['Money in', (t: Txn) => !t.moved], ['Money out', (t: Txn) => t.moved]],
  wallet: [['All', () => true], ['Allocated', (t: Txn) => !t.moved], ['Moved', (t: Txn) => t.moved]],
  none: [['All', () => true]],
} as const;

export function Ledger({ rows, title, compact, mode = 'all' }: { rows: Txn[]; title: string; compact?: boolean; mode?: keyof typeof TABS }) {
  const tabs = TABS[mode];
  const [text, setText] = useState(''), [tab, setTab] = useState('All'), [page, setPage] = useState(0), [open, setOpen] = useState<Txn | null>(null);
  const found = rows.filter((r) => (tabs.find(([l]) => l === tab) ?? tabs[0])[1](r) && `${r.ref} ${r.to} ${r.category} ${r.status}`.toLowerCase().includes(text.toLowerCase()));
  const size = compact ? 5 : 10, pages = Math.max(1, Math.ceil(found.length / size)), at = Math.min(page, pages - 1);
  const shown = found.slice(at * size, at * size + size);
  return <section className="panel">
    <div className="panel-head"><h2>{title}</h2><div className="filters">
      <label className="search"><Icon n="search" size={16} /><input aria-label="Search" placeholder="Search" value={text} onChange={(e) => { setText(e.target.value); setPage(0); }} /></label>
      {tabs.length > 1 && <div className="seg">{tabs.map(([l]) => <button key={l} type="button" aria-pressed={tab === l} onClick={() => { setTab(l); setPage(0); }}>{l}</button>)}</div>}</div></div>
    <div className="table-card"><table><thead><tr>{!compact && <th>Reference</th>}<th>{compact ? 'Destination / Rule' : 'Destination'}</th><th>Category</th><th>Date</th><th>Status</th><th>Amount</th><th /></tr></thead>
      <tbody>{shown.map((t) => <tr key={t.id}>{!compact && <td>{t.ref}</td>}
        <td><span className={'dot ' + t.type}>₦</span>{t.to}</td><td><span className="cat">{t.category}</span></td><td>{fmt(t.at, !compact)}</td>
        <td><span className={'tag ' + t.status}>{t.status}</span></td><td className={'amt ' + t.type}>{amount(t)}</td>
        <td><button type="button" className="ghost-icon" aria-label={'Details for ' + t.ref} onClick={() => setOpen(t)}><Icon n="chevron" /></button></td></tr>)}</tbody></table>
      {!shown.length && <div className="empty"><b>No activity yet</b><span>Activities will be displayed here.</span></div>}</div>
    <div className="panel-foot"><span>Showing {shown.length} of {found.length} activity entries</span>
      {rows.some((r) => r.status === 'processing' || r.status === 'queued') && <form action={refreshTransfers}><button className="link">Refresh pending</button></form>}
      {compact ? <Link href="/history">View Full Ledger ›</Link> : <div className="pager">
        <button type="button" disabled={!at} onClick={() => setPage(at - 1)} aria-label="Previous page">‹</button>
        <span>{at + 1} / {pages}</span>
        <button type="button" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label="Next page">›</button></div>}</div>
    {open && <Sheet label="Transaction details" side="right" onClose={() => setOpen(null)}>
      <div className="sheet-head"><b>Transaction Details</b><button className="ghost-icon" aria-label="Close" onClick={() => setOpen(null)}><Icon n="close" /></button></div>
      <div className="receipt"><div className="receipt-top"><small>{open.type === 'salary' ? 'Total Received Amount' : 'Total Disbursed Amount'}</small>
        <strong>{naira(open.amount)}</strong><span className={'tag ' + open.status}>{open.status}</span></div>
        <dl><dt>Recipient / Destination</dt><dd>{open.to.replace(/^Transfer to | Wallet$/g, '')}</dd><dt>Destination Type</dt><dd>{open.type === 'salary' ? 'Salary account' : open.type === 'wallet' ? 'Wallet' : 'Beneficiary'}</dd>
          <dt>Timestamp</dt><dd>{fmt(open.at)}</dd><dt>Settlement Reference</dt><dd>Ref: {open.ref}</dd>
          {open.reason && <><dt>Reason</dt><dd>{open.reason}</dd></>}</dl></div>
      <div className="sheet-foot end noprint">{open.status === 'failed' && <form action={retryTransfer} onSubmit={() => setTimeout(() => setOpen(null))}><input type="hidden" name="id" value={open.id} /><button>Retry</button></form>}
        <button className="ghost" onClick={() => window.print()}><Icon n="export" size={16} /> Export</button></div></Sheet>}
  </section>;
}
