import nodemailer from 'nodemailer';

/**
 * Plain email through the store mailbox's SMTP (Hostinger). Needs, in Vercel:
 *   SMTP_USER  the mailbox, e.g. support@skenvisiontime.com
 *   SMTP_PASS  that mailbox's password
 * Optional: SMTP_HOST (smtp.hostinger.com), SMTP_PORT (465).
 */
export function mailerReady() {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

let transport;
function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.hostinger.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

/** @param {{ to: string, subject: string, text: string, replyTo?: string, fromName?: string }} mail */
export async function sendMail({ to, subject, text, replyTo, fromName = 'SK Envision Website' }) {
  return getTransport().sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    replyTo,
  });
}
