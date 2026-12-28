import nodemailer from 'nodemailer';
import { q, id } from './db.ts';

export async function notify(userId: string, message: string) {
  await q('insert into notifications (id,user_id,message) values ($1,$2,$3)', [id(), userId, message]);
  const [u] = await q('select email, email_alerts from users where id=$1', [userId]);
  if (!process.env.SMTP_PASSWORD || !u.email.includes('@') || !u.email_alerts) return console.log(`[email -> ${u.email}] ${message}`);
  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    await nodemailer
      .createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, connectionTimeout: 8000,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } })
      .sendMail({ from: process.env.SMTP_FROM, to: u.email, subject: 'PaySplit update', text: message });
  } catch (e) {
    console.error('Email failed', (e as Error).message); // never block money movement on email
  }
}
