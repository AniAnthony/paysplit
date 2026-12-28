'use server';
import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { q, id } from '@/lib/db';
import { startSession, endSession, requireUser } from '@/lib/auth';
import { toKobo } from '@/lib/money';
import { isSimulator } from '@/lib/providers';
import * as engine from '@/lib/engine';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }

/** Runs an action and reports the result back on the page it came from. */
async function act(path: string, fn: () => Promise<string | void>) {
  let query = '';
  try { const msg = await fn(); if (msg) query = '?ok=' + encodeURIComponent(msg); }
  catch (e) { console.error(e); query = '?error=' + encodeURIComponent((e as Error).message.slice(0, 160)); }
  revalidatePath('/', 'layout');
  redirect(path + query);
}

export async function signOut() { await endSession(); redirect('/'); }

export async function toggleRule(f: FormData) {
  const u = await requireUser();
  await act('/rules', async () => {
    await q('update rules set paused = not paused where id=$1 and user_id=$2', [str(f, 'id'), u.id]);
    return 'Rule updated';
  });
}

export async function removeRule(f: FormData) {
  const u = await requireUser();
  await act('/rules', async () => {
    await q('update rules set active=false where id=$1 and user_id=$2', [str(f, 'id'), u.id]);
    return 'Rule deleted';
  });
}

export async function simulatePayin(f: FormData) {
  const u = await requireUser();
  await act('/dashboard', async () => {
    need(isSimulator(), 'Simulation is only available with the simulator');
    need(u.kyc_status === 'verified', 'Complete verification first');
    await engine.receivePayin(u.id, `sim_${u.id}_${str(f, 'nonce')}`, toKobo(str(f, 'amount')));
    return 'Pay-in received';
  });
}

export async function splitNow(f: FormData) {
  const u = await requireUser();
  await act('/dashboard', async () => {
    need(u.kyc_status === 'verified', 'Complete verification before sending money');
    // The nonce comes from the rendered form, so a double click runs only once.
    const run = await engine.runSplit(u.id, 'manual:' + str(f, 'nonce'), 'manual');
    need(run, 'Nothing to split: add rules and make sure you have a balance');
    return 'Split run complete';
  });
}

export async function retryTransfer(f: FormData) {
  const u = await requireUser();
  await act('/history', async () => { await engine.retry(u.id, str(f, 'id')); return 'Transfer retried'; });
}

export async function refreshTransfers() {
  const u = await requireUser();
  await act('/history', async () => { await engine.reconcile(u.id); return 'Statuses refreshed'; });
}

export async function updateProfile(f: FormData) {
  const u = await requireUser();
  await act('/settings', async () => {
    const name = `${str(f, 'first')} ${str(f, 'last')}`.trim(), payday = Number(str(f, 'payday'));
    const phone = str(f, 'phone'), employer = str(f, 'employer'), salary = str(f, 'salary');
    need(str(f, 'first') && name.length <= 80, 'Enter your name');
    need(!phone || /^\+?[\d\s-]{7,20}$/.test(phone), 'Enter a valid phone number');
    need(employer.length <= 80, 'Employer name is too long');
    need(Number.isInteger(payday) && payday >= 1 && payday <= 28, 'Payday must be between 1 and 28');
    await q('update users set name=$2, payday=$3, phone=$4, employer=$5, salary_amount=$6, email_alerts=$7 where id=$1',
      [u.id, name, payday, phone || null, employer || null, salary ? toKobo(salary) : null, !!f.get('email_alerts')]);
    return 'Changes saved';
  });
}

export async function changePassword(f: FormData) {
  const u = await requireUser();
  await act('/settings', async () => {
    need(await bcrypt.compare(str(f, 'current'), u.password_hash), 'Current password is wrong');
    const next = str(f, 'next');
    need(next.length >= 8 && next.length <= 72, 'New password must be 8 to 72 characters');
    await q('update users set password_hash=$2 where id=$1', [u.id, await bcrypt.hash(next, 11)]);
    await q('delete from sessions where user_id=$1', [u.id]);
    await startSession(u.id);
    return 'Password changed';
  });
}
