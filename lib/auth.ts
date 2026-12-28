import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { q } from './db.ts';

const hash = (t: string) => createHash('sha256').update(t).digest('hex');

export async function startSession(userId: string, remember = false) {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + (remember ? 30 : 1) * 864e5);
  await q('insert into sessions (token_hash,user_id,expires_at) values ($1,$2,$3)', [hash(token), userId, expires]);
  (await cookies()).set('sid', token, { httpOnly: true, sameSite: 'lax', secure: process.env.APP_URL?.startsWith('https') ?? false, expires: remember ? expires : undefined, path: '/' });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get('sid')?.value;
  if (t) await q('delete from sessions where token_hash=$1', [hash(t)]);
  jar.delete('sid');
}
export async function currentUser() {
  const t = (await cookies()).get('sid')?.value;
  if (!t) return null;
  const [u] = await q('select u.* from users u join sessions s on s.user_id=u.id where s.token_hash=$1 and s.expires_at>now()', [hash(t)]);
  return u ?? null;
}
export async function requireUser() {
  return (await currentUser()) ?? redirect('/');
}
