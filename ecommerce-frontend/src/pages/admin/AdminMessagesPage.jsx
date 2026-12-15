import { useCallback } from 'react';
import { FiMail } from 'react-icons/fi';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAsync } from '@/hooks/useAsync';
import { usePageMeta } from '@/hooks/usePageMeta';
import { AdminError, formatDateTime, listAdminMessages } from '@/features/admin';

/** Messages sent from the Contact page, newest first. */
export default function AdminMessagesPage() {
  usePageMeta({ title: 'Messages · Admin' });
  const fetchMessages = useCallback(() => listAdminMessages(), []);
  const { data, loading, error, refetch } = useAsync(fetchMessages);
  const messages = data ?? [];

  return (
    <div>
      <h1 className="font-display text-2xl sm:text-3xl">Messages</h1>
      <p className="text-content-muted mt-1 text-sm">
        Everything sent from the Contact page. Reply by email from the address shown.
      </p>

      <div className="mt-5">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} radius="card" className="h-28 w-full" />
            ))}
          </div>
        )}

        {error && <AdminError error={error} onRetry={refetch} />}

        {!loading && !error && messages.length === 0 && (
          <EmptyState icon={FiMail} title="No messages yet." />
        )}

        {!loading && !error && messages.length > 0 && (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={m.id} className="rounded-card border-border bg-surface-raised border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{m.subject}</span>
                  {m.emailed ? (
                    <Badge variant="success">Emailed</Badge>
                  ) : (
                    <Badge variant="neutral">Saved, not emailed</Badge>
                  )}
                  <span className="text-content-muted ml-auto text-xs">
                    {formatDateTime(m.createdAt)}
                  </span>
                </div>
                <p className="text-content-muted mt-1 text-sm">
                  {m.name} ·{' '}
                  <a
                    href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}
                    className="hover:underline"
                  >
                    {m.email}
                  </a>
                </p>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line">{m.message}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
