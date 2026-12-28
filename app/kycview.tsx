'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from './icons';
import { Sheet } from './kit';
import { Form } from './forms';
import { Wizard, type SetupData } from './wizard';
import { saveBasics, submitIdentity } from './ops';

/** Shrinks a photo to a small JPEG (base64 without the prefix). */
function jpeg(source: HTMLVideoElement, width: number, height: number) {
  const scale = Math.min(1, 640 / width);
  const c = document.createElement('canvas');
  c.width = width * scale; c.height = height * scale;
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

function Camera({ onShot }: { onShot: (photo: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false), [ready, setReady] = useState(false);
  useEffect(() => {
    let stream: MediaStream | undefined, gone = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' } }).then((s) => {
      if (gone) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      if (video.current) video.current.srcObject = s;
    }).catch(() => setBlocked(true));
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return <><div className="camera"><video ref={video} autoPlay playsInline muted onPlaying={() => setReady(true)} /><span /></div>
    <small className="centre">{blocked ? 'Camera unavailable. Allow camera access in your browser, then reload.' : 'Position your face inside the oval'}</small>
    <button type="button" disabled={!ready} onClick={() => onShot(jpeg(video.current!, video.current!.videoWidth, video.current!.videoHeight))}>Take shot</button></>;
}

const names = ['Profile Basics', 'Identity Verification', 'Biometrics Liveness'];

export function Kyc({ verified, last4, account, bank, phone, simulator, setup }: {
  verified: boolean; last4: string | null; account: string | null; bank: string | null; phone: string | null; simulator: boolean; setup: SetupData;
}) {
  const [at, setAt] = useState(0), [region, setRegion] = useState('ng'), [method, setMethod] = useState('bvn');
  const [number, setNumber] = useState(''), [doc, setDoc] = useState(''), [photo, setPhoto] = useState('');
  const [approved, setApproved] = useState(false), [wizard, setWizard] = useState(false);
  const pick = (r: string) => { setRegion(r); setMethod(r === 'ng' ? 'bvn' : 'passport'); setNumber(''); setDoc(''); };
  const ready = region === 'ng' ? /^\d{11}$/.test(number) : !!doc;

  if (verified && !approved && !wizard) return <div className="table-card pad">Verified{last4 && ` (ID ending ${last4})`}. Collection account: <b>{account}</b>, {bank}. <Link href="/dashboard">Back to dashboard</Link></div>;

  return <><div className="kyc">
    <aside><span className="idcard"><Icon n="user" size={40} /></span>
      <ol>{names.map((n, i) => <li key={n} className={i === at ? 'now' : i < at ? 'past' : ''}><i>✓</i>{n}</li>)}</ol>
      <small>We’ll use this information for verification and messages about your account.</small></aside>
    <section className="panel"><div className="panel-head">
      <button type="button" className="ghost-icon" disabled={!at} onClick={() => setAt(at - 1)}>‹ Previous</button><Link href="/dashboard">Skip step ›</Link></div>
      <div className="table-card kyc-body">
        {at === 0 && <Form action={saveBasics} onDone={() => setAt(1)}>
          <h2>Profile Basics</h2><small>Select your operating region and default currency for salary processing.</small>
          <label>Country<select name="country" defaultValue="Nigeria">{['Nigeria', 'Ghana', 'Kenya', 'United Kingdom', 'United States'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Mobile Phone Number<span className="phone"><select name="code" aria-label="Country code">{['+234', '+233', '+254', '+44', '+1'].map((c) => <option key={c}>{c}</option>)}</select>
            <input name="phone" type="tel" placeholder="803 456 7890" defaultValue={phone?.replace(/^\+\d+\s*/, '') ?? ''} required /></span></label>
          <button>Continue</button></Form>}

        {at === 1 && <div className="form"><h2>Select Verification Region</h2><small>Provide government identification credentials corresponding to your country.</small>
          <div className="pair">{[['ng', 'Nigeria Identity', 'BVN + NIN'], ['intl', 'International ID', 'Passport / Driver’s License']].map(([v, t, s]) =>
            <button key={v} type="button" className="choice" aria-pressed={region === v} onClick={() => pick(v)}><b>{t}</b><small>{s}</small></button>)}</div>
          <span className="legend-label">Select Identity Verification Method *</span>
          <div className="seg">{(region === 'ng' ? [['bvn', 'Bank Verification Number (BVN)'], ['nin', 'National ID (NIN)']] : [['passport', 'Passport'], ['license', 'Driver’s License']]).map(([v, l]) =>
            <button key={v} type="button" aria-pressed={method === v} onClick={() => { setMethod(v); setNumber(''); }}>{l}</button>)}</div>
          {region === 'ng' ? <><input aria-label={method.toUpperCase()} inputMode="numeric" maxLength={11} placeholder="e.g., 22234918239" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
            <small>{method === 'bvn' ? 'Dial *565*0# on your registered mobile number to check your BVN.' : 'Dial *346# to check your NIN.'} It is sent securely to the verification provider and never stored in full.</small>
            {simulator && <small><b>Sandbox:</b> use {method === 'bvn' ? '22222222222' : '11111111111'}</small>}</>
            : <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /image\/(png|jpeg)/.test(f.type) && f.size <= 2e6) setDoc(f.name); }}>
              <Icon n="upload" /><span><b>{doc || 'Click to upload'}</b> {!doc && 'or drag and drop'}</span><small>PNG, JPG (up to 2MB)</small>
              <input type="file" accept="image/png,image/jpeg" onChange={(e) => { const f = e.target.files?.[0]; setDoc(f && f.size <= 2e6 ? f.name : ''); }} /></label>}
          <button type="button" disabled={!ready} onClick={() => setAt(2)}>{region === 'ng' ? `Verify ${method.toUpperCase()}` : 'Submit for verification'}</button></div>}

        {at === 2 && <Form action={submitIdentity} onDone={() => setApproved(true)}>
          <h2>Biometric Liveness Verification</h2><small>Ensure you are in good lighting. Look directly into the camera frame.</small>
          <input type="hidden" name="method" value={region === 'ng' ? method : 'document'} /><input type="hidden" name="number" value={number} />
          <input type="hidden" name="selfie" value={photo} />{doc && <input type="hidden" name="hasDocument" value="1" />}
          {!photo ? <><Camera onShot={setPhoto} /><label className="inline"><input type="checkbox" required /> I consent to PaySplit verifying my identity</label></>
            : <><div className="camera"><img src={'data:image/jpeg;base64,' + photo} alt="Your photo" /><span /></div>
              <label className="inline"><input type="checkbox" required /> I consent to PaySplit verifying my identity</label>
              <div className="pair"><button type="button" className="ghost" onClick={() => setPhoto('')}>Retake</button><button>Submit photo</button></div></>}</Form>}
      </div></section></div>
    {approved && !wizard && <Sheet label="Identity approved" onClose={() => setApproved(false)}><div className="burst"><span>✓</span></div>
      <div className="form centre"><h2>Identity Approved</h2><small>Your ID and liveness check have been accepted{simulator ? ' by the sandbox' : ''}.</small>
        <button type="button" onClick={() => { setApproved(false); setWizard(true); }}>Continue to Setup Checklist</button></div></Sheet>}
    {wizard && <Wizard {...setup} onClose={() => { setWizard(false); setApproved(false); }} />}
  </>;
}
