import { formatDate, type NbRevision } from './api';

export default function EntryHistory({
  items,
  loading,
}: {
  items: NbRevision[];
  loading: boolean;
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
            <p className="mt-1 whitespace-pre-wrap entry-body text-metu-gray">{row.oldValue}</p>
          )}
          <p className="mt-1 whitespace-pre-wrap entry-body text-metu-text">
            {row.newValue}
          </p>
        </li>
      ))}
    </ol>
  );
}
