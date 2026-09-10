import { formatDate, type NbRevision } from './api';
import EntryBody from './EntryBody';

export default function EntryHistory({
  items,
  loading,
  onOpenTitle,
  onOpenUser,
}: {
  items: NbRevision[];
  loading: boolean;
  onOpenTitle: (title: string) => void;
  onOpenUser?: (username: string) => void;
}) {
  if (loading) {
    return <p className="text-[12px] text-metu-gray mt-3">geçmiş yükleniyor…</p>;
  }
  if (!items.length) {
    return <p className="text-[12px] text-metu-gray mt-3">henüz revizyon yok.</p>;
  }
  return (
    <ol className="mt-3 space-y-4 text-[12px] border-t border-metu-border pt-3">
      {items.map((row) => (
        <li key={row.id}>
          <div className="text-metu-gray">
            {formatDate(row.date)}
            {row.username ? <> · @{row.username}</> : null}
          </div>
          {row.oldValue != null && row.oldValue !== '' && (
            <div className="mt-1 text-metu-gray">
              <EntryBody content={row.oldValue} onOpenTitle={onOpenTitle} onOpenUser={onOpenUser} />
            </div>
          )}
          {row.newValue != null && row.newValue !== '' && (
            <div className="mt-1 text-metu-text">
              <EntryBody content={row.newValue} onOpenTitle={onOpenTitle} onOpenUser={onOpenUser} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
