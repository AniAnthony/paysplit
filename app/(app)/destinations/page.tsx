import { requireUser } from '@/lib/auth';
import { loadDestinations } from '@/lib/destinations';
import { nextPayday } from '@/lib/view';
import { Title } from '../../title';
import { Destinations } from '../../destview';
export default async function Page() {
  const u = await requireUser();
  const d = await loadDestinations(u.id);
  const nextSplit = nextPayday(u.payday).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return <><Title name="Destinations" /><div className="wrap"><Destinations wallets={d.wallets} people={d.people} rows={d.rows} nextSplit={nextSplit} /></div></>;
}
