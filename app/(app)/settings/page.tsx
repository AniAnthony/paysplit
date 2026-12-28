import { requireUser } from '@/lib/auth';
import { walletsWithBalance } from '@/lib/view';
import { naira } from '@/lib/money';
import { updateProfile, changePassword } from '../../actions';
import { Submit } from '../../ui';
import { Flash } from '../../flash';
import { Title } from '../../title';
import { Copy } from '../../kit';

export default async function Settings({ searchParams }: any) {
  const u = await requireUser();
  const wallets = await walletsWithBalance(u.id);
  const [first, ...rest] = u.name.split(' ');
  return <><Title name="Profile & Setting" /><div className="wrap"><Flash searchParams={searchParams} /><div className="profile">
    <aside><section className="who"><div className="who-top"><span className="avatar big">{first[0]}</span><div><h2>{u.name}</h2><small>Tier {u.kyc_status === 'verified' ? 2 : 1}</small></div></div>
      <dl><dt>Account ID:</dt><dd>USER{u.id.slice(0, 7).toUpperCase()}</dd><dt>Member since:</dt><dd>{new Date(u.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</dd></dl>
      <button type="button" className="ghost blue-text" disabled title="Photo upload is not built yet">Change profile photo</button></section>
      <section className="panel"><h2>Account Details</h2><div className="table-card pad">{u.account_number
        ? <><small>Account Number:</small><div className="acct">{u.account_number} <Copy value={u.account_number} /></div><small>Account Name:</small><b>{u.name}</b><small>Bank Name:</small><b>{u.bank_name}</b></>
        : <p>No account yet. <a href="/kyc">Verify your identity</a></p>}</div>
        <h2>Wallets</h2><ul className="wallets">{wallets.map((w, i) => <li key={w.id} className={'w' + (i % 3)}><div><b>{w.name}</b><small>{w.category}</small></div><strong>{naira(w.balance)}</strong></li>)}</ul>
        {!wallets.length && <p className="mute">No wallet yet.</p>}
        <h2>Here to help</h2><div className="table-card pad"><small>Questions about your account? Our support team is available around the clock.</small><a href="mailto:support@talentnation.ai">Contact support →</a></div></section></aside>
    <div>
      <form action={updateProfile} className="panel">
        <h2>Personal details</h2><div className="table-card pad form"><div className="pair">
          <label>First name<input name="first" defaultValue={first} required /></label><label>Last name<input name="last" defaultValue={rest.join(' ')} /></label>
          <label>Email address<input value={u.email} readOnly /></label><label>Phone Number<input name="phone" type="tel" defaultValue={u.phone ?? ''} placeholder="+234 801 234 5678" /></label></div></div>
        <h2>Salary Income Source</h2><div className="table-card pad form"><label>Employer<input name="employer" defaultValue={u.employer ?? ''} placeholder="Talent Nation" /></label><div className="pair">
          <label>Monthly Salary Amount (NGN)<input name="salary" inputMode="decimal" defaultValue={u.salary_amount ? u.salary_amount / 100 : ''} placeholder="₦850,000" /></label>
          <label>Expected Payday Day of Month<select name="payday" defaultValue={u.payday}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label></div></div>
        <h2>Notifications</h2><div className="table-card pad"><div className="seg"><button type="button" aria-pressed="true">Email Notifications</button><button type="button" disabled title="Not connected">Push</button><button type="button" disabled title="Not connected">SMS</button></div>
          <label className="toggle">Email me about pay-ins, completed splits and failed transfers<input type="checkbox" role="switch" name="email_alerts" defaultChecked={u.email_alerts} /></label></div>
        <Submit className="save">Save changes</Submit></form>
      <section className="panel"><h2>Security</h2><details className="table-card pad"><summary><span><b>Password</b><small>Keep your account secure</small></span><span className="btn ghost blue-text small">Change password</span></summary>
        <form action={changePassword} className="form"><label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
          <label>New password<input name="next" type="password" minLength={8} autoComplete="new-password" required /></label><Submit>Update password</Submit></form></details></section>
    </div></div></div></>;
}
