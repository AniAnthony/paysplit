'use server';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { q, id } from '@/lib/db';
import { startSession } from '@/lib/auth';
import { identifier, issueCode, checkCode, findCode } from '@/lib/codes';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
export type Step = 'login' | 'signup' | 'forgot' | 'verify' | 'password' | 'welcome' | 'done';
export type Result = { step?: Step; error?: string; info?: string; who?: string; purpose?: string; first?: string };
function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }

/** Returns what the open modal should show next. No navigation. */
async function step(fn: () => Promise<Result>): Promise<Result> {
  try { return await fn(); }
  catch (e) { console.error((e as Error).message); return { error: (e as Error).message.slice(0, 160) }; }
}
const setFlow = async (token: string) =>
  (await cookies()).set('flow', token, { httpOnly: true, sameSite: 'lax', maxAge: 1800, path: '/', secure: process.env.APP_URL?.startsWith('https') ?? false });
const flow = async () => findCode((await cookies()).get('flow')?.value);

export async function login(f: FormData) {
  return step(async () => {
    const who = identifier(str(f, 'email'));
    const [u] = await q('select * from users where email=$1', [who ?? '']);
    need(!(u?.locked_until && new Date(u.locked_until) > new Date()), 'Too many attempts. Try again in 15 minutes.');
    if (!u || !(await bcrypt.compare(String(f.get('password') ?? ''), u.password_hash))) {
      if (u) await q(`update users set failed_logins=(failed_logins+1)%5,
        locked_until=case when failed_logins>=4 then now()+interval '15 minutes' else null end where id=$1`, [u.id]);
      throw new Error('Wrong email or password');
    }
    await q('update users set failed_logins=0, locked_until=null where id=$1', [u.id]);
    await startSession(u.id, !!f.get('remember'));
    return { step: 'done' };
  });
}

export async function signup(f: FormData) {
  return step(async () => {
    const first = str(f, 'first'), last = str(f, 'last'), who = identifier(str(f, 'contact'));
    need(first && last && (first + last).length <= 79, 'Enter your first and last name');
    need(who, 'Enter a valid email or phone number');
    need(!(await q('select 1 from users where email=$1', [who])).length, 'That account already exists. Sign in instead.');
    await setFlow(await issueCode('signup', who, `${first} ${last}`));
    return { step: 'verify', who, purpose: 'signup' };
  });
}

export async function forgot(f: FormData) {
  return step(async () => {
    const who = identifier(str(f, 'email'));
    need(who, 'Enter a valid email or phone number');
    const exists = (await q('select 1 from users where email=$1', [who])).length > 0;
    await setFlow(await issueCode('reset', who, null, exists));
    return { step: 'verify', who, purpose: 'reset' };
  });
}

export async function verify(f: FormData) {
  return step(async () => {
    const row = await flow();
    need(row, 'That code has expired. Start again.');
    await checkCode(row.token, str(f, 'code'));
    return { step: 'password', purpose: row.purpose };
  });
}

export async function resend() {
  return step(async () => {
    const row = await flow();
    need(row, 'Your session expired. Start again.');
    const send = row.purpose === 'signup' || (await q('select 1 from users where email=$1', [row.identifier])).length > 0;
    await setFlow(await issueCode(row.purpose, row.identifier, row.name, send));
    return { info: 'A new code is on its way.' };
  });
}

export async function setPassword(f: FormData) {
  return step(async () => {
    const row = await flow();
    need(row?.verified, 'Verify your code first');
    const pw = String(f.get('password') ?? '');
    need(pw.length >= 8 && pw.length <= 72, 'Password must be 8 to 72 characters');
    const hash = await bcrypt.hash(pw, 11);
    let userId: string;
    if (row.purpose === 'signup') {
      const made = await q('insert into users (id,email,name,password_hash) values ($1,$2,$3,$4) on conflict (email) do nothing returning id',
        [id(), row.identifier, row.name, hash]);
      need(made.length, 'That account already exists. Sign in instead.');
      userId = made[0].id;
    } else {
      const [u] = await q('update users set password_hash=$2, failed_logins=0, locked_until=null where email=$1 returning id', [row.identifier, hash]);
      need(u, 'We could not reset that account');
      await q('delete from sessions where user_id=$1', [u.id]);
      userId = u.id;
    }
    await q('delete from codes where identifier=$1', [row.identifier]);
    (await cookies()).delete('flow');
    await startSession(userId);
    return row.purpose === 'signup' ? { step: 'welcome', first: row.name.split(' ')[0] } : { step: 'done' };
  });
}
