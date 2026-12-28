import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { Nav, Account } from '../kit';
import '../app.css';
export const dynamic = 'force-dynamic';
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [{ n }] = await q('select count(*)::int as n from notifications where user_id=$1 and not read', [u.id]);
  return <div className="shell">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" />
    <header className="bar"><Link href="/dashboard" className="brand"><img src="/logo.svg" alt="" width="26" height="26" />Paysplit</Link>
      <Nav unread={n} /><Account name={u.name} first={u.name.split(' ')[0]} account={u.account_number} bank={u.bank_name} tier={u.kyc_status === 'verified' ? 2 : 1} /></header>
    <main>{children}</main></div>;
}
