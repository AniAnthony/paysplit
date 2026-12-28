'use client';
import { useFormStatus } from 'react-dom';
export function Submit({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} aria-busy={pending}>{pending ? 'Processing…' : children}</button>;
}
