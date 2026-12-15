import { route, send } from '../_lib/http.js';
import { requireAdmin } from '../_lib/admin.js';
import { check, db } from '../_lib/supabase.js';

/** GET /api/admin/messages  Contact page messages, newest first. Admins only. */
export default route(['GET'], async (req, res) => {
  await requireAdmin(req);
  const rows = check(
    await db()
      .from('contact_messages')
      .select('id, created_at, name, email, subject, message, emailed_at, email_error')
      .order('created_at', { ascending: false })
      .limit(500),
  );
  return send(res, 200, {
    messages: rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      name: row.name,
      email: row.email,
      subject: row.subject,
      message: row.message,
      emailed: Boolean(row.emailed_at),
      emailError: row.email_error ?? null,
    })),
  });
});
