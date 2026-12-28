'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from './icons';
import { Sheet, Copy } from './kit';
import { Ledger } from './ledger';
import { Form, WalletFields, BeneficiaryFields, RuleFields, type WalletOpt, type PersonOpt } from './forms';
import { saveWallet, saveBeneficiary, saveRule, removeBeneficiary, moveMoney } from './ops';
import { bankName } from './banks';
import { naira } from '@/lib/money';
import type { Txn } from '@/lib/view';

export type Wallet = WalletOpt & { category: string; color: string; target: number | null; created: string; allocated: number; movedBack: number };
export type Person = PersonOpt & { bank_code: string; category: string; narration: string | null; state: 'Active' | 'Paused' | 'No rule' };
type Rule = { id: string; name: string | null; priority: number; kind: string; value: number; wallet_id: string | null; beneficiary_id: string | null; date: string };

const money = (k: number) => naira(k).replace('.00', '');
const catIcon = (c: string) => (c === 'Vacation' ? 'plane' : c === 'Emergency' ? 'pulse' : 'wallet');
const progress = (w: Wallet) => (w.target ? Math.min(100, Math.round((w.balance / w.target) * 100)) : 0);

const Goal = ({ w }: { w: Wallet }) => w.target
  ? <div className="goal"><div><span>Target: {money(w.target)}</span><b>{progress(w)}%</b></div><div className="track"><i style={{ width: progress(w) + '%' }} /></div></div>
  : <div className="goal"><div><span>No target set</span></div><div className="track" /></div>;

const Head = ({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) =>
  <div className="form-head"><button type="button" className="ghost-icon corner-x" aria-label="Close" onClick={onClose}><Icon n="close" /></button><h2>{title}</h2>{sub && <small>{sub}</small>}</div>;

/** Create or edit a wallet; "Create Rule" continues straight into a rule for it. */
function WalletSheet({ wallet, onClose }: { wallet?: Wallet; onClose: () => void }) {
  const [made, setMade] = useState('');
  return <Sheet label="Wallet" onClose={onClose}>
    <Head title={made ? 'Create Split Rule' : wallet ? 'Edit Wallet' : 'Create New Wallet'} onClose={onClose} />
    {made ? <Form key="rule" action={saveRule} onDone={onClose}><RuleFields rule={{ wallet_id: made }} wallets={[{ id: made, name: 'New wallet', balance: 0 }]} people={[]} /><button>Activate Split Rule</button></Form>
      : <Form key="wallet" action={saveWallet} onDone={(r, button) => (button === 'rule' && r.id ? setMade(r.id) : onClose())}><WalletFields wallet={wallet} />
        <div className="pair"><button className={wallet ? '' : 'ghost'} value="save">Save</button>{!wallet && <button value="rule">Create Rule</button>}</div></Form>}
  </Sheet>;
}

export function NewWallet({ small }: { small?: boolean }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={small ? 'small' : ''} onClick={() => setOpen(true)}>{!small && <Icon n="plus" size={16} />} Create Wallet</button>
    {open && <WalletSheet onClose={() => setOpen(false)} />}</>;
}

function PersonSheet({ person, onClose }: { person?: Person; onClose: () => void }) {
  const [made, setMade] = useState('');
  return <Sheet label="Beneficiary" onClose={onClose}>
    <Head title={made ? 'Create Split Rule' : person ? 'Edit Beneficiary' : 'Add Recipient/Beneficiary'} onClose={onClose} />
    {made ? <Form key="rule" action={saveRule} onDone={onClose}><RuleFields rule={{ beneficiary_id: made }} wallets={[]} people={[{ id: made, name: 'New beneficiary', account_number: '' }]} /><button>Activate Split Rule</button></Form>
      : <Form key="person" action={saveBeneficiary} onDone={(r, button) => (button === 'rule' && r.id ? setMade(r.id) : onClose())}><BeneficiaryFields person={person} />
        <div className="pair"><button className={person ? '' : 'ghost'} value="save">Save</button>{!person && <button value="rule">Create Rule</button>}</div></Form>}
  </Sheet>;
}

export function Destinations({ wallets, people, rows, nextSplit }: { wallets: Wallet[]; people: Person[]; rows: Txn[]; nextSplit: string }) {
  const [tab, setTab] = useState<'Wallets' | 'Beneficiary'>('Wallets');
  const [filter, setFilter] = useState('All'), [text, setText] = useState('');
  const [wallet, setWallet] = useState(false), [person, setPerson] = useState<Person | 'new' | null>(null), [drop, setDrop] = useState<Person | null>(null);
  const shown = people.filter((p) => (filter === 'All' || p.state === filter) && `${p.name} ${p.category} ${p.account_number}`.toLowerCase().includes(text.toLowerCase()));
  return <><section className="panel">
    <div className="panel-head"><div className="seg">{(['Wallets', 'Beneficiary'] as const).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      <button type="button" onClick={() => (tab === 'Wallets' ? setWallet(true) : setPerson('new'))}><Icon n="plus" size={16} /> {tab === 'Wallets' ? 'Create Wallet' : 'Add Beneficiary'}</button></div>

    {tab === 'Wallets' ? <>
      {!wallets.length ? <div className="table-card empty"><b>No wallet yet</b><span>Create a wallet to start saving.</span></div> :
        <div className="cards">{wallets.map((w) => <article key={w.id} className={'wcard ' + w.color}>
          <header><span className="tile"><Icon n={catIcon(w.category)} /></span><div><b>{w.name}</b><small>{w.category}</small></div><strong>{money(w.balance)}</strong></header>
          <Goal w={w} /><footer><small>Created: {w.created}</small><Link href={'/destinations/wallet/' + w.id}>View wallet →</Link></footer></article>)}</div>}
      <Ledger mode="wallets" title="All Wallet Activity" rows={rows.filter((r) => r.type === 'wallet')} /></>
    : <section className="panel flat"><div className="panel-head"><h2>All Beneficiary</h2><div className="filters">
        <label className="search"><Icon n="search" size={16} /><input aria-label="Search beneficiaries" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="seg">{['All', 'Active', 'Paused'].map((f) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f}</button>)}</div></div></div>
      <div className="table-card"><table><thead><tr><th>Recipient / Entity</th><th>Bank Name</th><th>Account Number</th><th>Category</th><th>Next split</th><th>Action</th></tr></thead>
        <tbody>{shown.map((p) => <tr key={p.id}><td>{p.name}</td><td>{bankName(p.bank_code)}</td><td>*****{p.account_number.slice(-4)}</td><td><span className="cat">{p.category}</span></td>
          <td><b>{p.state === 'Active' ? nextSplit : p.state}</b></td>
          <td className="actions"><Link className="ghost-icon" aria-label={'View ' + p.name} href={'/destinations/beneficiary/' + p.id}><Icon n="eye" size={16} /></Link>
            <button type="button" className="ghost-icon" aria-label={'Edit ' + p.name} onClick={() => setPerson(p)}><Icon n="edit" size={16} /></button>
            <button type="button" className="ghost-icon danger" aria-label={'Delete ' + p.name} onClick={() => setDrop(p)}><Icon n="trash" size={16} /></button></td></tr>)}</tbody></table>
        {!shown.length && <div className="empty"><b>No beneficiary yet</b><span>Add someone to send money to.</span></div>}</div>
      <div className="panel-foot"><span>Showing {shown.length} of {people.length}</span></div></section>}
  </section>
    {wallet && <WalletSheet onClose={() => setWallet(false)} />}
    {person && <PersonSheet person={person === 'new' ? undefined : person} onClose={() => setPerson(null)} />}
    {drop && <Sheet label="Delete beneficiary" onClose={() => setDrop(null)}><Form action={removeBeneficiary} onDone={() => setDrop(null)}>
      <input type="hidden" name="id" value={drop.id} /><b>Delete {drop.name}?</b><small>Their split rules are removed too. Past transfers stay.</small>
      <div className="pair"><button type="button" className="ghost" onClick={() => setDrop(null)}>Cancel</button><button>Delete</button></div></Form></Sheet>}
  </>;
}

const LinkedRule = ({ rule, onEdit }: { rule?: Rule; onEdit: () => void }) => <div className="table-card pad linked">
  <div><small>Allocation Method/Value</small><b>{rule ? (rule.kind === 'percent' ? `${rule.value / 100}%` : money(rule.value)) : 'No rule yet'}</b></div>
  <div>{rule && <small>Created: {rule.date}</small>}<button type="button" className="ghost blue-text small" onClick={onEdit}>{rule ? 'Reconfigure Rule' : 'Add Rule'}</button></div></div>;

const RuleSheet = ({ rule, wallets, people, onClose }: { rule: Partial<Rule>; wallets: WalletOpt[]; people: PersonOpt[]; onClose: () => void }) =>
  <Sheet label="Split rule" onClose={onClose}><Head title={rule.id ? 'Edit Split Rule' : 'Create Split Rule'} onClose={onClose} />
    <Form action={saveRule} onDone={onClose}><RuleFields rule={rule} wallets={wallets} people={people} /><button>{rule.id ? 'Save Split Rule' : 'Activate Split Rule'}</button></Form></Sheet>;

export function WalletDetail({ wallet: w, rule, rows }: { wallet: Wallet; rule?: Rule; rows: Txn[] }) {
  const [sheet, setSheet] = useState<'edit' | 'move' | 'rule' | null>(null), [nonce, setNonce] = useState('');
  const router = useRouter();
  const close = () => { setSheet(null); router.refresh(); };
  const stat = (t: string, v: string, s: string) => <div className="stat"><span>{t}</span><strong>{v}</strong><small>{s}</small></div>;
  return <><section className="panel">
    <div className="panel-head"><h2><Link href="/destinations" aria-label="Back">←</Link> {w.name}</h2><div className="filters">
      <button type="button" className="ghost" onClick={() => setSheet('edit')}><Icon n="edit" size={16} /> Edit Wallet</button>
      <button type="button" disabled={!w.balance} onClick={() => { setNonce(crypto.randomUUID()); setSheet('move'); }}>Move</button></div></div>
    <div className="stats four">{stat('Available Balance', money(w.balance), 'Available in wallet')}{stat('Total Allocated', money(w.allocated), 'Cumulative salary split')}
      {stat('Total Moved back', money(w.movedBack), 'Transferred to main salary')}<div className="stat"><span>Goal Progress Target</span><Goal w={w} /></div></div>
    <h2>Linked Rule</h2><LinkedRule rule={rule} onEdit={() => setSheet('rule')} />
    <Ledger mode="wallet" title="Wallet Transaction History" rows={rows} /></section>
    {sheet === 'edit' && <WalletSheet wallet={w} onClose={close} />}
    {sheet === 'rule' && <RuleSheet rule={rule ?? { wallet_id: w.id }} wallets={[w]} people={[]} onClose={close} />}
    {sheet === 'move' && <Sheet label="Move money" onClose={close}><Head title="Move to salary balance" sub={`${money(w.balance)} available in ${w.name}`} onClose={close} />
      <Form action={moveMoney} onDone={close}><input type="hidden" name="id" value={w.id} /><input type="hidden" name="nonce" value={nonce} />
        <label>Amount (₦)<input name="amount" inputMode="decimal" required autoFocus /></label><button>Move money</button></Form></Sheet>}
  </>;
}

export function PersonDetail({ person: p, rule, rows, total }: { person: Person; rule?: Rule; rows: Txn[]; total: number }) {
  const [open, setOpen] = useState(false);
  return <><section className="panel"><h2><Link href="/destinations" aria-label="Back">←</Link> {p.name}</h2>
    <div className="profile"><aside><div className="stat"><span>Total Allocated</span><strong>{money(total)}</strong><small>Cumulative salary split</small></div>
      <b>Linked Rule</b><LinkedRule rule={rule} onEdit={() => setOpen(true)} />
      <div className="table-card pad"><small>Account Number:</small><div className="acct">{p.account_number} <Copy value={p.account_number} /></div>
        <small>Account Name:</small><b>{p.name}</b><small>Bank Name:</small><b>{bankName(p.bank_code)}</b><small>Category:</small><b>{p.category}</b><small>Narration:</small><b>{p.narration ?? '-'}</b></div></aside>
      <div><Ledger mode="none" title="Transfer History" rows={rows} /></div></div></section>
    {open && <RuleSheet rule={rule ?? { beneficiary_id: p.id }} wallets={[]} people={[p]} onClose={() => setOpen(false)} />}
  </>;
}
