// The only file that talks to outside money/identity services. Add HePaid here.
export type Payee = { name: string; bankCode: string; accountNumber: string; recipientRef: string | null };
export type Outcome = { status: 'success' | 'failed' | 'pending'; reason?: string };

export interface Payments {
  createAccount(u: { id: string; email: string; name: string }): Promise<{ accountNumber: string; bankName: string; customerRef: string }>;
  createRecipient(p: Omit<Payee, 'recipientRef'>): Promise<string>;
  /** The name the bank holds for this account. */
  resolveAccount(bankCode: string, accountNumber: string): Promise<string>;
  /** Must be safe to call again with the same reference. */
  send(reference: string, amount: number, payee: Payee): Promise<Outcome>;
  verify(reference: string): Promise<Outcome | null>; // null = provider never received it
}

// Simulator: account numbers ending 0000 fail; ending 9999 stay pending until "Refresh status".
const simulator: Payments = {
  async createAccount(u) {
    const n = BigInt('0x' + u.id.slice(0, 12)) % 100000000n;
    return { accountNumber: '90' + n.toString().padStart(8, '0'), bankName: 'PaySplit Sandbox Bank', customerRef: u.id };
  },
  async createRecipient(p) { return 'sim_' + p.accountNumber; },
  async resolveAccount(_bank, n) { // mock names for the sandbox
    const names = ['Funke Adebayo', 'Glory Adebayo', 'Ali Dabbs', 'Chidi Okafor', 'Amina Bello', 'Tunde Bakare'];
    return names[Number(n) % names.length];
  },
  async send(_ref, _amount, p) {
    if (p.accountNumber.endsWith('0000')) return { status: 'failed', reason: 'Bank rejected the account' };
    if (p.accountNumber.endsWith('9999')) return { status: 'pending' };
    return { status: 'success' };
  },
  async verify() { return { status: 'success' }; },
};

async function paystack(path: string, body?: object) {
  const res = await fetch('https://api.paystack.co' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json: any = await res.json();
  return { res, json };
}
async function must(path: string, body?: object) {
  const { res, json } = await paystack(path, body);
  if (!res.ok || !json.status) throw new Error(json.message ?? 'Payment provider error');
  return json.data;
}
const outcome = (s: string): Outcome =>
  s === 'success' ? { status: 'success' }
  : ['failed', 'reversed', 'abandoned'].includes(s) ? { status: 'failed', reason: 'Transfer ' + s }
  : { status: 'pending' };

const paystackPayments: Payments = {
  async resolveAccount(bankCode, accountNumber) {
    return (await must(`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`)).account_name;
  },
  async createAccount(u) {
    const [first, ...rest] = u.name.split(' ');
    const c = await must('/customer', { email: u.email, first_name: first, last_name: rest.join(' ') || first, phone: '+2348000000000' });
    const a = await must('/dedicated_account', { customer: c.customer_code, preferred_bank: 'test-bank' });
    return { accountNumber: a.account_number, bankName: a.bank.name, customerRef: c.customer_code };
  },
  async createRecipient(p) {
    const r = await must('/transferrecipient', { type: 'nuban', name: p.name, account_number: p.accountNumber, bank_code: p.bankCode, currency: 'NGN' });
    return r.recipient_code;
  },
  async send(reference, amount, p) {
    const { res, json } = await paystack('/transfer', { source: 'balance', amount, recipient: p.recipientRef, reference, reason: 'PaySplit' });
    if (res.ok && json.status) return outcome(json.data.status);
    // A rejected request may mean "duplicate reference", so ask before calling it failed.
    const known = await this.verify(reference);
    if (known) return known;
    return res.status >= 400 && res.status < 500 ? { status: 'failed', reason: json.message } : { status: 'pending' };
  },
  async verify(reference) {
    const { res, json } = await paystack('/transfer/verify/' + encodeURIComponent(reference));
    if (res.ok && json.status) return outcome(json.data.status);
    if (res.status === 404 || /not found/i.test(json.message ?? '')) return null;
    return { status: 'pending' };
  },
};

export const payments = (): Payments => (process.env.PAYMENT_PROVIDER === 'paystack' ? paystackPayments : simulator);
export const isSimulator = () => process.env.PAYMENT_PROVIDER !== 'paystack';

/** ID lookup + selfie liveness. Throws if anything does not check out. */
export async function verifyIdentity(input: { method: 'bvn' | 'nin' | 'document'; number: string; selfie: string; holder: string }) {
  const { method, number, selfie, holder } = input;
  if (process.env.KYC_PROVIDER !== 'dojah') {
    if (method === 'bvn' && number !== '22222222222') throw new Error('Sandbox accepts only BVN 22222222222');
    if (method === 'nin' && number !== '11111111111') throw new Error('Sandbox accepts only NIN 11111111111');
    return;
  }
  if (method === 'document') throw new Error('Passport and licence checks are not connected to Dojah yet');
  const base = process.env.DOJAH_BASE_URL ?? 'https://sandbox.dojah.io';
  const headers = { AppId: process.env.DOJAH_APP_ID!, Authorization: process.env.DOJAH_SECRET_KEY!, 'Content-Type': 'application/json' };
  const live: any = await (await fetch(base + '/api/v1/ml/liveness', { method: 'POST', headers, body: JSON.stringify({ image: selfie }) })).json();
  if (!((live.entity?.liveness?.liveness_probability ?? 0) >= 50)) throw new Error('Liveness check failed. Retake the photo in good light.');
  const path = method === 'bvn' ? `/api/v1/kyc/bvn/full?bvn=` : `/api/v1/kyc/nin?nin=`;
  const res: any = await (await fetch(base + path + encodeURIComponent(number), { headers })).json();
  const found = `${res.entity?.first_name ?? ''} ${res.entity?.last_name ?? res.entity?.surname ?? ''}`.toLowerCase().split(/\s+/).filter(Boolean);
  if (!found.length) throw new Error('We could not verify that number');
  const mine = holder.toLowerCase().split(/\s+/);
  if (!found.every((part) => mine.includes(part))) throw new Error('The name on that ID does not match your account name');
}
