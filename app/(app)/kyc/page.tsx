import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { isSimulator } from '@/lib/providers';
import { walletsWithBalance } from '@/lib/view';
import { Title } from '../../title';
import { Kyc } from '../../kycview';
export default async function Page() {
  const u = await requireUser();
  const people = await q('select id,name,account_number from beneficiaries where user_id=$1 and active order by name', [u.id]);
  return <><Title name="Complete KYC" /><div className="wrap">
    <Kyc verified={u.kyc_status === 'verified'} last4={u.kyc_last4} account={u.account_number} bank={u.bank_name} phone={u.phone} simulator={isSimulator() && process.env.KYC_PROVIDER !== 'dojah'}
      setup={{ employer: u.employer, salary: u.salary_amount, payday: u.payday, wallets: await walletsWithBalance(u.id), people: people as any }} /></div></>;
}
