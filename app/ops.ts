'use server';
// Actions used by pop-ups: they return a result instead of navigating.
import { revalidatePath } from 'next/cache';
import { q, id } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { toKobo } from '@/lib/money';
import { payments, verifyIdentity, isSimulator } from '@/lib/providers';
import * as engine from '@/lib/engine';

export type Done = { error?: string; id?: string };
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
function need(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }

async function run(fn: (user: any) => Promise<string | void>): Promise<Done> {
  const u = await requireUser();
  try {
    const made = await fn(u);
    revalidatePath('/', 'layout');
    return { id: made || undefined };
  } catch (e) { console.error(e); return { error: (e as Error).message.slice(0, 160) }; }
}

export async function saveWallet(f: FormData) {
  return run(async (u) => {
    const walletId = str(f, 'id'), name = str(f, 'name'), category = str(f, 'category'), color = str(f, 'color');
    const target = f.get('noTarget') || !str(f, 'target') ? null : toKobo(str(f, 'target'));
    need(name && name.length <= 40, 'Give the wallet a name (max 40 characters)');
    need(category && category.length <= 20, 'Choose a category');
    need(['green', 'orange', 'purple', 'blue'].includes(color), 'Choose a colour');
    if (walletId) {
      await q('update wallets set name=$3, category=$4, color=$5, target=$6 where id=$1 and user_id=$2', [walletId, u.id, name, category, color, target]);
      return walletId;
    }
    const made = id();
    await q('insert into wallets (id,user_id,name,category,color,target) values ($1,$2,$3,$4,$5,$6)', [made, u.id, name, category, color, target]);
    return made;
  });
}

const bankAccount = (f: FormData) => {
  const bank = str(f, 'bank'), account = str(f, 'account');
  need(/^\d{3,6}$/.test(bank), 'Choose a bank');
  need(/^\d{10}$/.test(account), 'Account number must be 10 digits');
  return { bank, account };
};

export async function lookupAccount(bank: string, account: string): Promise<{ name?: string; error?: string }> {
  await requireUser();
  try {
    need(/^\d{3,6}$/.test(bank) && /^\d{10}$/.test(account), 'Enter a 10 digit account number');
    return { name: await payments().resolveAccount(bank, account) };
  } catch (e) { return { error: (e as Error).message.slice(0, 120) }; }
}

export async function saveBeneficiary(f: FormData) {
  return run(async (u) => {
    const beneficiaryId = str(f, 'id'), category = str(f, 'category').slice(0, 20) || 'Family Support', narration = str(f, 'narration').slice(0, 100);
    if (beneficiaryId) {
      await q('update beneficiaries set category=$3, narration=$4 where id=$1 and user_id=$2', [beneficiaryId, u.id, category, narration || null]);
      return beneficiaryId;
    }
    const { bank, account } = bankAccount(f);
    // The name comes from the bank, never from the browser.
    const name = await payments().resolveAccount(bank, account);
    const made = id();
    await q('insert into beneficiaries (id,user_id,name,bank_code,account_number,recipient_ref,category,narration) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [made, u.id, name, bank, account, await payments().createRecipient({ name, bankCode: bank, accountNumber: account }), category, narration || null]);
    return made;
  });
}

export async function removeBeneficiary(f: FormData) {
  return run(async (u) => {
    await q('update beneficiaries set active=false where id=$1 and user_id=$2', [str(f, 'id'), u.id]);
    await q('update rules set active=false where beneficiary_id=$1 and user_id=$2', [str(f, 'id'), u.id]);
  });
}

export async function moveMoney(f: FormData) {
  return run(async (u) => { await engine.moveBack(u.id, str(f, 'id'), toKobo(str(f, 'amount')), str(f, 'nonce')); });
}

export async function saveRule(f: FormData) {
  return run(async (u) => {
    const ruleId = str(f, 'id'), name = str(f, 'name'), priority = Number(str(f, 'priority'));
    const type = str(f, 'type'), target = str(f, type === 'wallet' ? 'wallet' : 'beneficiary');
    const kind = str(f, 'kind'), raw = str(f, 'value');
    need(name && name.length <= 60, 'Give the rule a name');
    need(Number.isInteger(priority) && priority >= 1 && priority <= 10, 'Priority must be 1 to 10');
    need(kind === 'fixed' || kind === 'percent', 'Choose a rule type');
    let value: number;
    if (kind === 'fixed') value = toKobo(raw);
    else {
      need(/^\d{1,3}(\.\d{1,2})?$/.test(raw), 'Enter a percentage such as 10');
      value = Math.round(Number(raw) * 100);
      const [{ total }] = await q(`select coalesce(sum(value),0) as total from rules where user_id=$1 and active and kind='percent' and id<>$2`, [u.id, ruleId]);
      need(value > 0 && Number(total) + value <= 10000, 'Percentages cannot add up to more than 100%');
    }
    const table = type === 'wallet' ? 'wallets' : 'beneficiaries';
    need((await q(`select 1 from ${table} where id=$1 and user_id=$2`, [target, u.id])).length, 'Choose a destination');
    const values = [name, priority, kind, value, type === 'wallet' ? target : null, type === 'wallet' ? null : target];
    if (ruleId) await q('update rules set name=$3, priority=$4, kind=$5, value=$6, wallet_id=$7, beneficiary_id=$8 where user_id=$1 and id=$2', [u.id, ruleId, ...values]);
    else await q('insert into rules (user_id,id,name,priority,kind,value,wallet_id,beneficiary_id) values ($1,$2,$3,$4,$5,$6,$7,$8)', [u.id, id(), ...values]);
  });
}

export async function saveIncome(f: FormData) {
  return run(async (u) => {
    const employer = str(f, 'employer'), salary = str(f, 'salary'), payday = Number(str(f, 'payday'));
    need(employer.length <= 80, 'Employer name is too long');
    need(Number.isInteger(payday) && payday >= 1 && payday <= 28, 'Payday must be between 1 and 28');
    await q('update users set employer=$2, salary_amount=$3, payday=$4 where id=$1', [u.id, employer || null, salary ? toKobo(salary) : null, payday]);
  });
}

export async function saveBasics(f: FormData) {
  return run(async (u) => {
    const country = str(f, 'country'), phone = `${str(f, 'code')} ${str(f, 'phone')}`;
    need(country && country.length <= 40, 'Choose a country');
    need(/^\+\d{1,3} [\d\s-]{7,15}$/.test(phone), 'Enter a valid phone number');
    await q('update users set country=$2, phone=$3 where id=$1', [u.id, country, phone]);
  });
}

export async function submitIdentity(f: FormData) {
  return run(async (u) => {
    need(u.kyc_status !== 'verified', 'You are already verified');
    const method = str(f, 'method'), number = str(f, 'number'), selfie = str(f, 'selfie');
    need(method === 'bvn' || method === 'nin' || method === 'document', 'Choose a verification method');
    if (method === 'document') need(f.get('hasDocument'), 'Upload your document');
    else need(/^\d{11}$/.test(number), `${method.toUpperCase()} must be 11 digits`);
    need(selfie.length < 900_000, 'The photo is too large');
    need(selfie || isSimulator(), 'Take a photo of your face');
    await verifyIdentity({ method, number, selfie, holder: u.name });
    const acc = await payments().createAccount(u);
    // Only the last 4 digits are kept; the ID number and photo are never stored.
    await q(`update users set kyc_status='verified', kyc_last4=$2, account_number=$3, bank_name=$4, customer_ref=$5 where id=$1`,
      [u.id, number.slice(-4) || 'DOC', acc.accountNumber, acc.bankName, acc.customerRef]);
  });
}
