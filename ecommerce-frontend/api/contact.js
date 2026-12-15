import { HttpError, readJson, route, send } from './_lib/http.js';
import { check, db } from './_lib/supabase.js';
import { ipHash } from './_lib/spinCodes.js';
import { mailerReady, sendMail } from './_lib/mailer.js';

/**
 * POST /api/contact  a message from the Contact page.
 * Saved in Supabase (contact_messages, shown in /admin > Messages) and emailed
 * to the store inbox with Reply-To set to the shopper, when SMTP is set up.
 *
 * Body: { name, email, subject, message, website? (honeypot, must be empty) }
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LIMITS = { name: 120, email: 200, subject: 200, message: 5000 };
const MAX_PER_HOUR = 5;

const field = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export default route(['POST'], async (req, res) => {
  const body = await readJson(req).catch(() => {
    throw new HttpError(400, 'Invalid request.');
  });

  // Bots fill every field; people never see this one.
  if (field(body.website, 200)) return send(res, 200, { ok: true });

  const name = field(body.name, LIMITS.name);
  const email = field(body.email, LIMITS.email).toLowerCase();
  const subject = field(body.subject, LIMITS.subject);
  const message = field(body.message, LIMITS.message);
  if (!name || !subject || !message) throw new HttpError(422, 'Please fill in every field.');
  if (!EMAIL_PATTERN.test(email)) throw new HttpError(422, 'Enter a valid email address.');

  const hash = ipHash(req);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db()
    .from('contact_messages')
    .select('id', { count: 'exact', head: true })
    .eq('ip_hash', hash)
    .gte('created_at', since);
  if ((count ?? 0) >= MAX_PER_HOUR) {
    throw new HttpError(429, 'You have sent a few messages already. Please try again later.');
  }

  const saved = check(
    await db()
      .from('contact_messages')
      .insert({ name, email, subject, message, ip_hash: hash })
      .select('id')
      .single(),
  );

  if (mailerReady()) {
    try {
      await sendMail({
        to: process.env.CONTACT_TO || process.env.SMTP_USER,
        replyTo: `"${name.replace(/"/g, '')}" <${email}>`,
        subject: `Website message: ${subject}`,
        text: `${message}\n\n${name}\n${email}\n\nSent from the Contact page on skenvisiontime.com. Reply to this email to answer.`,
      });
      await db()
        .from('contact_messages')
        .update({ emailed_at: new Date().toISOString() })
        .eq('id', saved.id);
    } catch (error) {
      console.error('Contact email failed', error?.message);
      await db()
        .from('contact_messages')
        .update({ email_error: String(error?.message ?? error).slice(0, 300) })
        .eq('id', saved.id);
    }
  } else {
    console.warn('Contact message saved but not emailed: SMTP_USER/SMTP_PASS are not set');
  }

  return send(res, 200, { ok: true });
});
