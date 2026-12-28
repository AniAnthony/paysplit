import { randomUUID } from 'node:crypto';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { day, plan, walletsWithBalance } from '@/lib/view';
import { Flash } from '../../flash';
import { Rules } from '../../rulesview';
export default async function Page({ searchParams }: any) {
  const u = await requireUser();
  const p = await plan(u);
  const people = await q('select id,name,account_number from beneficiaries where user_id=$1 and active order by name', [u.id]);
  // A new key after every action closes any open dialog.
  return <><Flash searchParams={searchParams} />
    <Rules key={randomUUID()} {...p} people={people as any} wallets={await walletsWithBalance(u.id)} rules={p.rules.map((r: any) => ({ ...r, date: day(r.created_at) }))} /></>;
}
