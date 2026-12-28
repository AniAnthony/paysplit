import { requireUser } from '@/lib/auth';
import { transactions } from '@/lib/view';
import { Title } from '../../title';
import { Flash } from '../../flash';
import { Ledger } from '../../ledger';
import { Icon } from '../../icons';
export default async function Transactions({ searchParams }: any) {
  const u = await requireUser();
  return <><Title name="Transactions"><a className="btn" href="/api/statement"><Icon n="export" /> Export Statement CSV</a></Title>
    <div className="wrap"><Flash searchParams={searchParams} /><Ledger title="Transaction & Splits History" rows={await transactions(u.id)} /></div></>;
}
