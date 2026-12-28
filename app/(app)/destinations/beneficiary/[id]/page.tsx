import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { loadDestinations } from '@/lib/destinations';
import { Title } from '../../../../title';
import { PersonDetail } from '../../../../destview';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const d = await loadDestinations(u.id);
  const person = d.people.find((p) => p.id === id);
  if (!person) notFound();
  return <><Title name="Destinations" /><div className="wrap"><PersonDetail person={person} total={person.total} rule={d.rules.find((r) => r.beneficiary_id === id)} rows={d.rows.filter((r) => r.dest === id)} /></div></>;
}
