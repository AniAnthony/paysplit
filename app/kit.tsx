'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './icons';
import { signOut } from './actions';
import { Wizard, type SetupData } from './wizard';

/** Native dialog: traps focus and closes on Escape. */
export function Sheet({ children, onClose, label, side }: { children: React.ReactNode; onClose: () => void; label: string; side?: 'corner' | 'right' | 'center' | 'wide' }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={'sheet ' + (side ?? 'center')} aria-label={label}
    onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>{children}</dialog>;
}

export function Nav({ unread }: { unread: number }) {
  const path = usePathname();
  const items = [['/dashboard', 'Dashboard'], ['/history', 'Transactions'], ['/destinations', 'Destination'], ['/rules', 'Split Rules']];
  return <nav aria-label="Main" className="links">{items.map(([h, t]) =>
    <Link key={h} href={h} aria-current={path.startsWith(h) ? 'page' : undefined}>{t}</Link>)}
    <span className="tools"><Link className="iconbtn" href="/history" aria-label="Search transactions"><Icon n="search" /></Link>
      <Link className="iconbtn" href="/notifications" aria-label={`Notifications, ${unread} unread`}><Icon n="bell" />{unread > 0 && <i />}</Link></span></nav>;
}

export function Copy({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="ghost-icon" aria-label="Copy account number"
    onClick={async () => { await navigator.clipboard.writeText(value); setDone(true); }}>{done ? '✓' : <Icon n="copy" />}</button>;
}

export function Account({ name, first, account, bank, tier }: { name: string; first: string; account: string | null; bank: string | null; tier: number }) {
  const [view, setView] = useState<'none' | 'card' | 'confirm'>('none');
  const close = () => setView('none');
  return <><button type="button" className="chip" onClick={() => setView('card')}><span className="avatar">{first[0]}</span>{first}</button>
    {view === 'card' && <Sheet label="Account" side="corner" onClose={close}>
      <div className="sheet-head"><span className="avatar">{first[0]}</span><div><b>{name}</b><small>Tier {tier}</small></div><button className="ghost-icon" aria-label="Close" onClick={close}><Icon n="close" /></button></div>
      <div className="sheet-body">{account ? <><small>Account Number:</small><div className="acct">{account} <Copy value={account} /></div>
        <small>Account Name:</small><b>{name}</b><small>Bank Name:</small><b>{bank}</b></> : <p>Verify your identity to get an account number.</p>}</div>
      <div className="sheet-foot"><button className="ghost" onClick={() => setView('confirm')}>Log Out</button><Link className="btn" href="/settings" onClick={close}>View Profile</Link></div></Sheet>}
    {view === 'confirm' && <Sheet label="Sign out" side="corner" onClose={close}>
      <div className="sheet-body"><b>Sign out of Paysplit?</b><small>If you sign out you’ll need to sign in again to access your account.</small></div>
      <div className="sheet-foot"><button className="ghost" onClick={close}>Cancel</button><form action={signOut}><button>Sign out</button></form></div></Sheet>}
  </>;
}

export function Balance({ value }: { value: string }) {
  const [hidden, setHidden] = useState(false);
  return <div className="balance">{hidden ? '₦ ••••••' : value}
    <button type="button" className="ghost-icon" aria-label={hidden ? 'Show balance' : 'Hide balance'} onClick={() => setHidden(!hidden)}><Icon n="eye" size={22} /></button></div>;
}

export function Onboarding({ verified, hasRules, setup }: { verified: boolean; hasRules: boolean; setup: SetupData }) {
  const [wizard, setWizard] = useState(false);
  const [open, setOpen] = useState(false);
  const percent = 34 + (verified ? 33 : 0) + (hasRules ? 33 : 0);
  const step = (title: string, text: string, done: boolean, href: string) =>
    <div className="todo"><div><b>{title}</b><small>{text}</small></div>{done ? <span className="tag success">Done</span> : href ? <Link className="btn small" href={href}>Start</Link>
      : <button type="button" className="small" onClick={() => { setOpen(false); setWizard(true); }}>Start</button>}</div>;
  return <><section className="onboard"><span className="badge-icon"><Icon n="user" size={22} /></span>
    <div><b>Complete Onboarding</b><small>{verified ? 'Set your first rule to start splitting your salary' : 'Verify your account to unlock splitting and get a dedicated account number'}</small></div>
    <button type="button" onClick={() => setOpen(true)}>Complete Onboarding →</button></section>
    {open && <Sheet label="Complete onboarding" side="corner" onClose={() => setOpen(false)}>
      <div className="sheet-body"><small>Complete Onboarding</small>
        <div className="ring-row"><div><h2>Complete your account setup</h2><small>Verify your account, unlock splitting and get a dedicated account number.</small></div>
          <span className="pct" style={{ background: `conic-gradient(var(--blue) ${percent}%, #e6f4fe 0)` }}><b>{percent}%</b></span></div>
        {step('Signup Account', 'Create your Paysplit account', true, '')}
        {step('Complete KYC', 'Verify using a government-issued ID', verified, '/kyc')}
        {step('Setup Checklist', 'Add salary source and set your first rule.', hasRules, '')}</div></Sheet>}
    {wizard && <Wizard {...setup} onClose={() => setWizard(false)} />}
  </>;
}
