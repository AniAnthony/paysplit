import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.PGLITE_DIR = 'memory://';
delete process.env.DATABASE_URL; delete process.env.SMTP_PASSWORD;
const { q } = await import('../lib/db.ts');
const { allocate, toKobo } = await import('../lib/money.ts');
const e = await import('../lib/engine.ts');

test('money parsing and rounding', () => {
  assert.equal(toKobo('200,000.5'), 20000050);
  assert.throws(() => toKobo('-5'));
  const { lines, remainder } = allocate(100, [{ id: 'a', kind: 'percent', value: 3333 }, { id: 'b', kind: 'fixed', value: 90 }]);
  assert.deepEqual(lines.map((l) => [l.amount, l.funded]), [[33, true], [90, false]]);
  assert.equal(remainder, 67);
});

test('split: no double pay, failures returned, ledger balances', async () => {
  await q(`insert into users (id,email,name,password_hash,kyc_status) values ('u','a@b.c','A','x','verified')`);
  await q(`insert into wallets (id,user_id,name) values ('w','u','Rent')`);
  await q(`insert into beneficiaries (id,user_id,name,bank_code,account_number) values ('ok','u','Mum','058','0123456789'),('bad','u','Bro','058','0000000000')`);
  await q(`insert into rules (id,user_id,kind,value,wallet_id,beneficiary_id) values
    ('1','u','percent',1000,'w',null),('2','u','fixed',10000000,null,'ok'),('3','u','fixed',5000000,null,'bad')`);
  await e.receivePayin('u', 'r1', 60000000);
  await e.receivePayin('u', 'r1', 60000000); // duplicate webhook
  await Promise.all([e.runSplit('u', e.cycleKey(), 'schedule'), e.runSplit('u', e.cycleKey(), 'schedule')]);
  assert.equal(await e.balance(e.main('u')), 60000000 - 6000000 - 10000000);
  assert.equal(await e.balance(e.savings('u', 'w')), 6000000);
  assert.equal((await q('select * from split_runs')).length, 1);
  assert.equal((await q(`select * from transfers where status='failed'`)).length, 1);
  assert.equal(Number((await q('select sum(amount) s from entries'))[0].s), 0);
});

test('moving money back: once per click, never more than the wallet holds', async () => {
  const before = await e.balance(e.main('u'));
  await e.moveBack('u', 'w', 1000000, 'n1');
  await e.moveBack('u', 'w', 1000000, 'n1');
  await assert.rejects(e.moveBack('u', 'w', 99999999, 'n2'));
  assert.equal(await e.balance(e.main('u')), before + 1000000);
  assert.equal(await e.balance(e.savings('u', 'w')), 5000000);
  assert.equal(Number((await q('select sum(amount) s from entries'))[0].s), 0);
});
