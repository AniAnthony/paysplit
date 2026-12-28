import { createHmac, timingSafeEqual } from 'node:crypto';
import { q } from '@/lib/db';
import { receivePayin, settle } from '@/lib/engine';

export async function POST(req: Request) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  const raw = await req.text();
  const got = Buffer.from(req.headers.get('x-paystack-signature') ?? '');
  const want = Buffer.from(createHmac('sha512', key ?? '').update(raw).digest('hex'));
  if (!key || got.length !== want.length || !timingSafeEqual(got, want)) return new Response('Bad signature', { status: 401 });
  const { event, data } = JSON.parse(raw);
  if (event === 'charge.success' && data.channel === 'dedicated_nuban' && data.currency === 'NGN') {
    const [u] = await q('select id from users where customer_ref=$1', [data.customer.customer_code]);
    if (u) await receivePayin(u.id, data.reference, data.amount);
  } else if (event.startsWith('transfer.')) {
    const m = /^ps_([a-f0-9]+)_(\d+)$/.exec(data.reference ?? '');
    if (m) await settle(m[1], Number(m[2]), event === 'transfer.success' ? { status: 'success' } : { status: 'failed', reason: event });
  }
  return new Response('ok');
}
