'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { login, signup, forgot, verify, resend, setPassword, type Result, type Step } from './actions';
import { Modal, Password, Otp } from './parts';

const Head = ({ title, sub }: { title: string; sub: string }) =>
  <header className="flex flex-wrap justify-center items-center text-center mt-4">
  <div>
    <img src="/logo-dark.png" alt="" width="42" height="42" />
  </div>
  <h2 className="w-full">{title}</h2>
  <p className="w-full">{sub}</p>
</header>;

/** Header buttons plus one modal whose content swaps in place. */
export function Auth() {
  const router = useRouter();
  const [view, setView] = useState<Result>({});
  const [busy, setBusy] = useState(false);
  const [sends, setSends] = useState(0);
  const open = (step?: Step) => setView({ step });

  // preventDefault keeps what was typed when the server answers with an error.
  const submit = (action: (f: FormData) => Promise<Result>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const r = await action(data);
      if (r.step === 'done') { router.push('/dashboard'); return; }
      setView((v) => (r.step ? { ...v, error: undefined, info: undefined, ...r } : { ...v, error: r.error, info: r.info }));
      if (r.info) setSends((n) => n + 1);
    } catch { setView((v) => ({ ...v, error: 'Something went wrong. Try again.' })); }
    setBusy(false);
  };
  const go = (step: Step, text: React.ReactNode, strong?: boolean) =>
    <button type="button" className={'text' + (strong ? ' strong' : '')} onClick={() => { setBusy(false); open(step); }}>{text}</button>;
  const button = (text: string) => <button className="btn" disabled={busy} aria-busy={busy}>{busy ? 'Processing…' : text}</button>;
  const error = view.error && <p role="alert" className="err">{view.error}</p>;
  const step = view.step;
  const byEmail = view.who?.includes('@');

  return <>
    <div className="right"><button className="flex justify-between items-center gap-2" type="button" onClick={() => { setBusy(false); open('login'); }}>Login <img src="/arrow.png" alt="" className="w-4 h-4" /></button>
      <button type="button" className="start flex justify-between items-center gap-2" onClick={() => { setBusy(false); open('signup'); }}>Get Started <img src="/arrow.png" alt="" className="w-4 h-4" /></button></div>
    {step && step !== 'done' && <Modal label="Account" wide={step === 'welcome'} onClose={() => open()}>
      {step === 'login' && <div key="login">
        <Head title="Welcome back!" sub="Please enter your details, to log in to your account" />
        <form onSubmit={submit(login)}><div className="body">{error}
          <label>Email<input name="email" type="text" autoComplete="username" placeholder="Enter your email" required autoFocus /></label>
          <label>Password<Password /></label>
          <div className="row"><label className="check"><input type="checkbox" name="remember" /> Remember for 30 days</label>{go('forgot', 'Forgot password')}</div>
        </div><footer className="text-[13px]">{button('Confirm')}<p>Don’t have an account? {go('signup', 'Create One', true)}</p></footer></form></div>}

      {step === 'signup' && <div key="signup">
        <Head title="Create an account" sub="Enter your email to create account" />
        <form onSubmit={submit(signup)}><div className="body">{error}
          <div className="two"><label>First Name<input name="first" autoComplete="given-name" placeholder="Enter first name" required autoFocus /></label>
            <label>Last Name<input name="last" autoComplete="family-name" placeholder="Enter last name" required /></label></div>
          <label>Email or phone number<input name="contact" placeholder="Enter your email/phone number" required /></label>
        </div><footer>{button('Confirm')}<p>Already have an account? {go('login', 'Sign in', true)}</p></footer></form></div>}

      {step === 'forgot' && <div key="forgot">
        <Head title="Forgot password?" sub="We’ll send you a code to reset it" />
        <form onSubmit={submit(forgot)}><div className="body">{error}
          <label>Email<input name="email" placeholder="Enter your email" required autoFocus /></label>
        </div><footer>{button('Send code')}<p>{go('login', 'Back to sign in', true)}</p></footer></form></div>}

      {step === 'verify' && <div key="verify">
        <Head title={byEmail ? 'Please check your email' : 'Please check your phone'} sub={`We’ve sent a code to ${view.who}`} />
        <form onSubmit={submit(verify)} id="verify"><div className="body">{error}{view.info && <p role="status">{view.info}</p>}<Otp key={sends} /></div></form>
        <form onSubmit={submit(resend)} className="resend">Didn’t get a code? <button className="plain" disabled={busy}>Click to resend</button>.</form>
        <div className="body"><button form="verify" className="btn" disabled={busy}>{busy ? 'Processing…' : byEmail ? 'Verify email' : 'Verify number'}</button></div></div>}

      {step === 'password' && <div key="password">
        <Head title={view.purpose === 'signup' ? 'Create a password' : 'Set a new password'} sub="Use at least 8 characters" />
        <form onSubmit={submit(setPassword)}><div className="body">{error}<label>Password<Password isNew /></label></div>
          <footer>{button('Confirm')}</footer></form></div>}

      {step === 'welcome' && <div key="welcome">
        <div><img src="/auth-mock-2.png" width="100%" height="auto"/></div>
        <header className="!pt-0"><h2>Welcome to PaySplit, {view.first}</h2>
          <p>Your account and security credentials are confirmed. Let’s personalise your profile and set up your salary partitions in under 3 minutes.</p></header>
        <div className="steps">
          <div><em>★ Step 1</em><strong>Profile &amp; Identity Verification</strong><small>Biometric liveness</small></div>
          <div><em>★ Step 2</em><strong>Setup Checklist</strong><small>Income, vaults &amp; rules</small></div></div>
        <footer className="two"><Link className="btn ghost !text-[13px] !font-normal" href="/dashboard">Go to Dashboard</Link><Link className="btn !text-[13px] !font-normal" href="/kyc">Continue to KYC</Link></footer></div>}
    </Modal>}
  </>;
}
