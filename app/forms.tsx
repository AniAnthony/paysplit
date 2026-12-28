'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { lookupAccount, type Done } from './ops';
import { banks } from './banks';
import { naira } from '@/lib/money';

export type WalletOpt = { id: string; name: string; balance: number };
export type PersonOpt = { id: string; name: string; account_number: string };

/** Submits to a server action and stays put: errors show inside the pop-up, typed values are kept. */
export function Form({ action, onDone, children, className = 'form' }: {
  action: (f: FormData) => Promise<Done>; onDone: (r: Done, button: string) => void; children: React.ReactNode; className?: string;
}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <form className={className} onSubmit={async (e) => {
    e.preventDefault();
    if (busy) return;
    const button = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? '';
    const data = new FormData(e.currentTarget);
    setBusy(true); setError('');
    const r = await action(data).catch(() => ({ error: 'Something went wrong. Try again.' }) as Done);
    setBusy(false);
    if (r.error) setError(r.error); else onDone(r, button);
  }}>{error && <p role="alert" className="alert">{error}</p>}<fieldset disabled={busy}>{children}</fieldset></form>;
}

type W = { id?: string; name?: string; category?: string; color?: string; target?: number | null };
export function WalletFields({ wallet = {} }: { wallet?: W }) {
  const [none, setNone] = useState(!!wallet.id && !wallet.target);
  const [color, setColor] = useState(wallet.color ?? 'green');
  return <><input type="hidden" name="id" value={wallet.id ?? ''} />
    <div className="pair"><label>Wallet Name *<input name="name" maxLength={40} placeholder="e.g Children school fees" defaultValue={wallet.name} required /></label>
      <label>Select Category<select name="category" defaultValue={wallet.category ?? 'Emergency'}>{['Emergency', 'Vacation', 'Investment', 'Savings', 'Housing'].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Budget Target Amount (₦)<input name="target" inputMode="decimal" placeholder="e.g ₦1,500,000" disabled={none} defaultValue={wallet.target ? wallet.target / 100 : ''} /></label>
      <label>Accent Color<span className="color"><i className={'swatch ' + color} /><select name="color" value={color} onChange={(e) => setColor(e.target.value)}>{['green', 'orange', 'purple', 'blue'].map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></span></label></div>
    <label className="inline"><input type="checkbox" name="noTarget" checked={none} onChange={(e) => setNone(e.target.checked)} /> No Targeted Amount</label></>;
}

type B = { id?: string; category?: string; narration?: string | null; name?: string; account_number?: string };
export function BeneficiaryFields({ person = {} }: { person?: B }) {
  const [bank, setBank] = useState(''), [account, setAccount] = useState('');
  const [found, setFound] = useState<{ name?: string; error?: string }>({});
  useEffect(() => {
    setFound({});
    if (!bank || account.length !== 10) return;
    let stale = false;
    lookupAccount(bank, account).then((r) => { if (!stale) setFound(r); });
    return () => { stale = true; };
  }, [bank, account]);
  return <><input type="hidden" name="id" value={person.id ?? ''} />
    {person.id ? <p><b>{person.name}</b> · {person.account_number}</p> : <label>Bank Name *<select name="bank" value={bank} onChange={(e) => setBank(e.target.value)} required>
      <option value="" disabled>e.g Access bank</option>{banks.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>}
    <div className="pair">{!person.id && <label>Account Number (10 Digits)<input name="account" inputMode="numeric" pattern="\d{10}" maxLength={10} placeholder="e.g 1234567898" value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))} required />
      <span aria-live="polite" className={found.error ? 'bad-text' : 'good'}>{found.name ? `${found.name} ✓` : found.error}</span></label>}
      <label>Select Category<select name="category" defaultValue={person.category ?? 'Family Support'}>{['Family Support', 'Food & Drinks', 'Emergency', 'Bills', 'Rent', 'Other'].map((c) => <option key={c}>{c}</option>)}</select></label></div>
    <label>Payment Narration / Reference Note (optional)<input name="narration" maxLength={100} placeholder="e.g., payment for rent" defaultValue={person.narration ?? ''} /></label></>;
}

type R = { id?: string; name?: string | null; priority?: number; kind?: string; value?: number; wallet_id?: string | null; beneficiary_id?: string | null };
export function RuleFields({ rule = {}, wallets, people }: { rule?: R; wallets: WalletOpt[]; people: PersonOpt[] }) {
  const [type, setType] = useState(rule.beneficiary_id || (!wallets.length && people.length) ? 'beneficiary' : 'wallet');
  const [kind, setKind] = useState(rule.kind ?? 'fixed');
  const none = type === 'wallet' ? !wallets.length : !people.length;
  return <><input type="hidden" name="id" value={rule.id ?? ''} /><input type="hidden" name="type" value={type} /><input type="hidden" name="kind" value={kind} />
    <div className="pair"><label>Rule Name *<input name="name" placeholder="e.g Payment for gbese" defaultValue={rule.name ?? ''} required maxLength={60} /></label>
      <label>Priority<select name="priority" defaultValue={rule.priority ?? 5}>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}{i === 0 ? ' (first)' : ''}</option>)}</select></label></div>
    <span className="legend-label">Destination Type *</span>
    <div className="pair">{[['wallet', 'Move to Wallet', 'Internal budget, savings'], ['beneficiary', 'Send to Beneficiary', 'External bank payout']].map(([v, t, s]) =>
      <button key={v} type="button" className="choice" aria-pressed={type === v} onClick={() => setType(v)}><b>{t}</b><small>{s}</small></button>)}</div>
    {type === 'wallet'
      ? <label>Select Wallet *<select name="wallet" defaultValue={rule.wallet_id ?? undefined}>{wallets.map((w) => <option key={w.id} value={w.id}>{w.name} (current bal: {naira(w.balance)})</option>)}</select></label>
      : <label>Select Beneficiary *<select name="beneficiary" defaultValue={rule.beneficiary_id ?? undefined}>{people.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.account_number}</option>)}</select></label>}
    {none && <small><Link href="/destinations">Add a {type} first ›</Link></small>}
    <span className="legend-label">Allocation Method &amp; Value *</span>
    <div className="seg">{[['fixed', 'Fix Amount (₦)'], ['percent', 'Percentage (%)']].map(([v, l]) => <button key={v} type="button" aria-pressed={kind === v} onClick={() => setKind(v)}>{l}</button>)}</div>
    <input name="value" aria-label="Value" inputMode="decimal" required placeholder={kind === 'fixed' ? 'e.g ₦30,000' : 'e.g 10'} defaultValue={rule.value ? String(rule.value / 100) : ''} /></>;
}
