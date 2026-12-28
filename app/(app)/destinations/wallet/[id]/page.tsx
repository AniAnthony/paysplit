import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { loadDestinations } from '@/lib/destinations';
import { Title } from '../../../../title';
import { WalletDetail } from '../../../../destview';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const { id } = await params;
  const d = await loadDestinations(u.id);
  const wallet = d.wallets.find((w) => w.id === id);
  if (!wallet) notFound();
  return <><Title name="Destinations" /><div className="wrap"><WalletDetail wallet={wallet} rule={d.rules.find((r) => r.wallet_id === id)} rows={d.rows.filter((r) => r.dest === id)} /></div></>;
}
