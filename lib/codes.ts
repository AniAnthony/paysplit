import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import nodemailer from 'nodemailer';
import { q } from './db.ts';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

/** Email or phone, normalised. Returns null if it is neither. */
export function identifier(raw: string) {
  const v = raw.trim().toLowerCase();
  if (/^\S+@\S+\.\S+$/.test(v)) return v;
  const phone = v.replace(/[\s-]/g, '');
  return /^\+?\d{10,15}$/.test(phone) ? phone : null;
}

async function deliver(to: string, code: string) {
  // Phone numbers have no SMS provider yet (mock): the code is printed in the terminal.
  if (!process.env.SMTP_PASSWORD || !to.includes('@')) return console.log(`\n[verification code for ${to}]  ${code}\n`);
  const port = Number(process.env.SMTP_PORT ?? 587);
  await nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, connectionTimeout: 8000,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } })
    .sendMail({ from: process.env.SMTP_FROM, to, subject: 'Your PaySplit code', text: `Your code is ${code}. It expires in 10 minutes.` });
}

/** `send` is false for unknown accounts on password reset, so we don't reveal who is registered. */
export async function issueCode(purpose: 'signup' | 'reset', who: string, name: string | null, send = true) {
  const [{ n }] = await q(`select count(*)::int as n from codes where identifier=$1 and created_at > now() - interval '1 hour'`, [who]);
  if (n >= 5) throw new Error('Too many codes requested. Try again in an hour.');
  const token = randomBytes(24).toString('hex');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await q(`insert into codes (token,purpose,identifier,name,code_hash,expires_at) values ($1,$2,$3,$4,$5,now()+interval '10 minutes')`,
    [token, purpose, who, name, hash(token + code)]);
  if (send) await deliver(who, code);
  return token;
}

export const findCode = async (token?: string) =>
  token ? (await q('select * from codes where token=$1 and expires_at>now()', [token]))[0] : undefined;

export async function checkCode(token: string, code: string) {
  // Count the attempt first, so parallel guesses cannot get past the limit.
  const [row] = await q(`update codes set attempts=attempts+1 where token=$1 and expires_at>now() and attempts<5 returning *`, [token]);
  if (!row) throw new Error('That code has expired. Request a new one.');
  if (!timingSafeEqual(Buffer.from(hash(token + code)), Buffer.from(row.code_hash))) throw new Error('Wrong code. Try again.');
  await q(`update codes set verified=true, expires_at=now()+interval '15 minutes' where token=$1`, [token]);
}
