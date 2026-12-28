'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Icon } from './icons';
import { Sheet } from './kit';
import { Form, RuleFields } from './forms';
import { saveRule } from './ops';
import { toggleRule, removeRule } from './actions';
import { naira } from '@/lib/money';

type Rule = { id: string; name: string | null; label: string; kind: string; value: number; priority: number; paused: boolean; wallet_id: string | null; beneficiary_id: string | null; planned: number; date: string };
type Props = { rules: Rule[]; wallets: { id: string; name: string; balance: number }[]; people: { id: string; name: string; account_number: string }[]; base: number; total: number; remainder: number };
const colors = ['#33a7f5', '#2ee9ec', '#0b0f14', '#0a4466', '#12308f', '#5bbcff'];
const money = (k: number) => naira(k).replace('.00', '');

export function Rules({ rules, wallets, people, base, total, remainder }: Props) {
  const [edit, setEdit] = useState<Partial<Rule> | null>(null), [drop, setDrop] = useState<Rule | null>(null);
  const [tab, setTab] = useState('All'), [text, setText] = useState('');
  const openForm = setEdit;
  const shown = rules.filter((r) => (tab === 'All' || (tab === 'Paused') === r.paused) && `${r.name} ${r.label}`.toLowerCase().includes(text.toLowerCase()));
  const percent = base ? Math.round((total / base) * 100) : 0;

  return <>
    <div className="title"><div><h1>Split Rules</h1><p><Link href="/dashboard">Dashboard</Link> / <span>Split Rules</span></p></div>
      <button type="button" onClick={() => openForm({})}><Icon n="plus" size={16} /> Add New Rule</button></div>
    <div className="wrap">
      <section className="baseline"><div className="baseline-top"><div><small>Monthly Salary Baseline</small><strong>{money(base)}</strong>{!base && <small><Link href="/settings">Set your salary</Link></small>}</div>
        <div><small>Total Allocated</small><b>{money(total)}</b></div><div><small>Spend Account Remainder</small><b className="good">{money(remainder)}</b></div></div>
        <div className="progress-label"><span>Allocation Progress: <b>{percent}% of Salary</b></span><span>{money(remainder)} unallocated</span></div>
        <div className="progress">{rules.filter((r) => r.planned).map((r, i) => <i key={r.id} style={{ width: `${(r.planned / base) * 100}%`, background: colors[i % colors.length] }} />)}</div>
        <ul className="keys">{rules.filter((r) => r.planned).map((r, i) => <li key={r.id}><i style={{ background: colors[i % colors.length] }} />{r.label}</li>)}<li><i style={{ background: '#d8dde3' }} />Spend Balance</li></ul></section>
      <section className="panel"><div className="panel-head"><h2>All Salary Rules</h2><div className="filters">
        <label className="search"><Icon n="search" size={16} /><input aria-label="Search rules" placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="seg">{['All', 'Active', 'Paused'].map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div></div></div>
        <div className="table-card"><table><thead><tr><th>Rule Name</th><th>Destination</th><th>Method</th><th>Date Created</th><th>Allocated This Month</th><th>Action</th></tr></thead>
          <tbody>{shown.map((r) => <tr key={r.id} className={r.paused ? 'off' : ''}><td>{r.name ?? r.label}</td><td>{r.label}{r.wallet_id ? ' (wallet)' : ''}</td>
            <td>{r.kind === 'percent' ? `${r.value / 100}%` : money(r.value)}</td><td>{r.date}</td><td><b>{money(r.planned)}</b></td>
            <td className="actions"><form action={toggleRule}><input type="hidden" name="id" value={r.id} /><button className="ghost-icon" aria-label={r.paused ? 'Resume rule' : 'Pause rule'}><Icon n={r.paused ? 'play' : 'pause'} size={16} /></button></form>
              <button type="button" className="ghost-icon" aria-label="Edit rule" onClick={() => openForm(r)}><Icon n="edit" size={16} /></button>
              <button type="button" className="ghost-icon danger" aria-label="Delete rule" onClick={() => setDrop(r)}><Icon n="trash" size={16} /></button></td></tr>)}</tbody></table>
          {!shown.length && <div className="empty"><b>No rules yet</b><span>Add a rule to split your salary automatically.</span></div>}</div>
        <div className="panel-foot"><span>Showing {shown.length} of {rules.length} rules</span></div></section>
    </div>

    {edit && <Sheet label={edit.id ? 'Edit split rule' : 'Create split rule'} onClose={() => setEdit(null)}>
      <div className="form-head"><h2>{edit.id ? 'Edit Split Rule' : 'Create Split Rule'}</h2><small>Configure automatic distribution of incoming funds</small></div>
      <Form action={saveRule} onDone={() => setEdit(null)}>
        <RuleFields rule={edit} wallets={wallets} people={people} />
        <button>{edit.id ? 'Save Split Rule' : 'Activate Split Rule'}</button></Form></Sheet>}

    {drop && <Sheet label="Delete rule" onClose={() => setDrop(null)}>
      <div className="sheet-body"><b>Delete “{drop.name ?? drop.label}”?</b><small>Future splits will no longer include it. Past transactions stay.</small></div>
      <div className="sheet-foot"><button className="ghost" onClick={() => setDrop(null)}>Cancel</button><form action={removeRule}><input type="hidden" name="id" value={drop.id} /><button>Delete</button></form></div></Sheet>}
  </>;
}
