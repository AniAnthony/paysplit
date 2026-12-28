import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
export default async function Alerts() {
  const u = await requireUser();
  const rows = await q('select * from notifications where user_id=$1 order by created_at desc limit 50', [u.id]);
  await q('update notifications set read=true where user_id=$1', [u.id]);
  return <><h1>Alerts</h1><section className="card">{!rows.length ? <p className="mute">Nothing yet.</p> :
    rows.map((n) => <p key={n.id}>{n.read ? '' : '● '}{n.message}<br /><span className="mute">{new Date(n.created_at).toLocaleString('en-NG', { timeZone: 'Africa/Lagos' })}</span></p>)}</section></>;
}
