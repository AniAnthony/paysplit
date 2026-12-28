import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { main } from '@/lib/engine';
export async function GET() {
  const u = await currentUser();
  if (!u) return new Response('Unauthorized', { status: 401 });
  const rows = await q(`select j.created_at, j.memo, e.amount from entries e join journals j on j.id=e.journal_id
    where e.account=$1 order by e.id`, [main(u.id)]);
  let bal = 0;
  const cell = (s: string) => `"${s.replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`; // block spreadsheet formulas
  const lines = rows.map((r) => { bal += r.amount; return [new Date(r.created_at).toISOString(), cell(r.memo), (r.amount / 100).toFixed(2), (bal / 100).toFixed(2)].join(','); });
  return new Response(['date,description,amount_ngn,balance_ngn', ...lines].join('\n'), {
    headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="paysplit-statement.csv"' } });
}
