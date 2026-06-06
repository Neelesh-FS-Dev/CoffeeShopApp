import nodemailer, { Transporter } from 'nodemailer';
import { config } from '../config';
import { logger } from '../config/logger';

let transporter: Transporter | null = null;
function getTransporter(): Transporter | null {
  if (transporter) return transporter;
  if (!config.smtp.user || !config.smtp.pass) {
    logger.warn('[email] SMTP not configured - emails will be logged only');
    return null;
  }
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const t = getTransporter();
  if (!t) {
    logger.info(`[email] (mock) to=${to} subject="${subject}"`);
    return;
  }
  try {
    await t.sendMail({ from: config.smtp.from, to, subject, html });
  } catch (err) {
    logger.error('[email] send failed', (err as Error).message);
  }
}

/* A couple of templated helpers used by cron + flows. */
export function weeklyLoyaltyTemplate(name: string, points: number, valueRupees: number): string {
  return `
    <div style="font-family:Arial,sans-serif">
      <h2>Hi ${name || 'there'} ☕</h2>
      <p>Here's your weekly Coffee Shop loyalty summary.</p>
      <p>You currently have <b>${points} points</b> — worth about <b>₹${valueRupees.toFixed(0)}</b>.</p>
      <p>Drop by this week and treat yourself!</p>
    </div>`;
}

export function bookingReminderTemplate(name: string, time: string, tableLabel: string): string {
  return `
    <div style="font-family:Arial,sans-serif">
      <h2>See you soon, ${name || 'there'}!</h2>
      <p>This is a reminder for your table booking at <b>${time}</b>${
    tableLabel ? ` (Table ${tableLabel})` : ''
  }.</p>
      <p>We can't wait to serve you.</p>
    </div>`;
}
