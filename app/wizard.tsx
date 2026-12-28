'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sheet } from './kit';
import { Icon } from './icons';
import { Form, WalletFields, BeneficiaryFields, RuleFields, type WalletOpt, type PersonOpt } from './forms';
import { saveIncome, saveWallet, saveBeneficiary, saveRule } from './ops';

export type SetupData = { employer: string | null; salary: number | null; payday: number; wallets: WalletOpt[]; people: PersonOpt[] };
const steps = [['Income', 'Salary Info'], ['Wallets', 'Savings Pocket'], ['Recipients', 'Beneficiary'], ['Rules', 'Split Strategy']] as const;

export function Wizard({ employer, salary, payday, wallets, people, onClose }: SetupData & { onClose: () => void }) {
  const [at, setAt] = useState(0);
  const router = useRouter();
  const next = () => setAt(at + 1);
  const back = (to: number) => <button type="button" className="ghost" onClick={() => setAt(to)}>Go Back</button>;
  const finish = () => { onClose(); router.push('/dashboard'); router.refresh(); };

  return <Sheet label="Configure your salary partitions" side="wide" onClose={onClose}>
    <button type="button" className="ghost-icon corner-x" aria-label="Close" onClick={onClose}><Icon n="close" /></button>
    <div className="form-head"><h2>Configure your Salary Partitions</h2><small>Complete 4 steps to activate automated payroll distribution.</small></div>
    <ol className="stepper">{steps.map(([t, s], i) => <li key={t} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span><Icon n={(['briefcase', 'wallet', 'user', 'split'] as const)[i]} /></span><b>{t}</b><small>{s}</small></li>)}</ol>

    {at === 0 && <Form key="income" action={saveIncome} onDone={next}><b>Salary Income Source</b>
      <label>Employer<input name="employer" placeholder="Talent Nation" defaultValue={employer ?? ''} /></label>
      <div className="pair"><label>Monthly Salary Amount<input name="salary" inputMode="decimal" placeholder="₦850,000" defaultValue={salary ? salary / 100 : ''} required /></label>
        <label>Expected Payday Day of Month<select name="payday" defaultValue={payday}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label></div>
      <div className="pair"><button type="button" className="ghost" onClick={next}>Skip</button><button>Next</button></div></Form>}

    {at === 1 && <Form key="wallet" action={saveWallet} onDone={next}><b>Create First Wallet</b><WalletFields />
      <div className="pair">{back(0)}<button>Next</button></div>
      {wallets.length > 0 && <button type="button" className="link" onClick={next}>Skip, I already have a wallet</button>}</Form>}

    {at === 2 && <Form key="person" action={saveBeneficiary} onDone={next}><b>Create First Recipient/Beneficiary</b><BeneficiaryFields />
      <div className="pair">{back(1)}<button>Create Split Rule</button></div>
      <button type="button" className="link" onClick={next}>Skip this step</button></Form>}

    {at === 3 && <Form key="rule" action={saveRule} onDone={finish}><b>Create First Split Rule</b><RuleFields wallets={wallets} people={people} />
      <div className="pair">{back(2)}<button>Complete Setup &amp; Launch Dashboard</button></div></Form>}
  </Sheet>;
}
