'use client';
import { Eye } from 'iconsax-react';
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react';

export function Modal({ children, wide, label, onClose }: { children: React.ReactNode; wide?: boolean; label: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  const close = () => { if (!wide) onClose(); };
  return <dialog ref={ref} className={'modal' + (wide ? ' wide' : '')} aria-label={label} onCancel={(e) => { e.preventDefault(); close(); }}>
    {!wide && <button type="button" className="close" aria-label="Close" onClick={close}><X size={20} color="currentColor" /></button>}
    {children}
  </dialog>;
}

export function Password({ name = 'password', isNew }: { name?: string; isNew?: boolean }) {
  const [show, setShow] = useState(false);
  return <span className="pw">
    <input name={name} type={show ? 'text' : 'password'} placeholder="******" required minLength={isNew ? 8 : undefined} autoComplete={isNew ? 'new-password' : 'current-password'} />
    <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(!show)}>
      <Eye size={18} color="currentColor" />
    </button></span>;
}

export function Otp() {
  const [d, setD] = useState<string[]>(Array(6).fill(''));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const fill = (from: number, text: string) => {
    const typed = text.replace(/\D/g, '');
    const next = [...d];
    if (!typed) next[from] = '';
    typed.slice(0, 6 - from).split('').forEach((c, i) => (next[from + i] = c));
    setD(next);
    if (typed) boxes.current[Math.min(from + typed.length, 5)]?.focus();
  };
  return <div className="otp"><input type="hidden" name="code" value={d.join('')} />
    {d.map((v, i) => <input key={i} ref={(el) => { boxes.current[i] = el; }} value={v} inputMode="numeric" autoFocus={i === 0}
      autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${i + 1}`}
      onFocus={(e) => e.target.select()}
      onChange={(e) => fill(i, v && e.target.value.length === 2 ? e.target.value.replace(v, '') : e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Backspace' && !d[i] && i) boxes.current[i - 1]?.focus(); }} />)}
  </div>;
}
