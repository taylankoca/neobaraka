import { History as HistoryIcon, Minus, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { decodeText, formatDate, formatEditRange, type NbEntry } from './api';
import Avatar from './Avatar';
import EntryMessage from './EntryMessage';
import { ShareButton } from './share';

type Props = {
  entry: NbEntry;
  own: boolean;
  isLoggedIn: boolean;
  favorited?: boolean;
  historyOpen?: boolean;
  /** When set, overrides own for the delete key (e.g. wall owner). */
  canDelete?: boolean;
  idTip?: string;
  messageCite?: string;
  onVote: (entryId: number, direction: 'up' | 'down') => void;
  onShare: (entry: NbEntry) => void;
  onFavorite?: (entryId: number) => void;
  onEdit?: (entry: NbEntry) => void;
  onToggleHistory?: (entryId: number) => void;
  onDelete?: (entry: NbEntry) => void;
  onOpenUser: (username: string | null) => void;
  onOpenEntry: (id: number) => void;
  onSendMessage?: (username: string, body: string) => Promise<void>;
  onContinueMessage?: (username: string, draft: string) => void;
};

export default function EntryBar({
  entry,
  own,
  isLoggedIn,
  favorited = false,
  historyOpen = false,
  canDelete,
  idTip = 'bu girdiye git',
  messageCite,
  onVote,
  onShare,
  onFavorite,
  onEdit,
  onToggleHistory,
  onDelete,
  onOpenUser,
  onOpenEntry,
  onSendMessage,
  onContinueMessage,
}: Props) {
  const edited = (entry.revisionCount ?? 0) > 0;
  const editRange = formatEditRange(entry.date, entry.lastEditedAt || entry.updatedAt);
  const author = entry.author ? decodeText(entry.author) : '';
  const showDelete = (canDelete ?? own) && !!onDelete;

  return (
    <footer className="nb-entry-bar nb-card-foot">
      <div className="nb-actions">
        <div className="nb-vote" role="group" aria-label="oylama">
          <button
            type="button"
            onClick={() => onVote(entry.id, 'up')}
            className="nb-key nb-vote-btn nb-vote-up nb-tip"
            data-tip="artı oy ver"
            aria-label="artı oy ver"
          >
            <Plus size={15} strokeWidth={3} aria-hidden />
          </button>
          <span className="nb-vote-count" aria-label={`${entry.votes} oy`}>{entry.votes}</span>
          <button
            type="button"
            onClick={() => onVote(entry.id, 'down')}
            className="nb-key nb-vote-btn nb-vote-down nb-tip"
            data-tip="eksi oy ver"
            aria-label="eksi oy ver"
          >
            <Minus size={15} strokeWidth={3} aria-hidden />
          </button>
        </div>
        <div className="nb-keys">
          <ShareButton iconOnly onClick={() => onShare(entry)} />
          {isLoggedIn && (
            <>
              {onFavorite && (
                <button
                  type="button"
                  onClick={() => onFavorite(entry.id)}
                  className={`nb-key nb-key-fav nb-tip ${favorited ? 'is-on' : ''}`}
                  data-tip={favorited ? 'favorilerden çıkar' : 'favorilere ekle'}
                  aria-label={favorited ? 'favorilerden çıkar' : 'favorilere ekle'}
                  aria-pressed={favorited}
                >
                  <Star size={15} fill={favorited ? 'currentColor' : 'none'} aria-hidden />
                </button>
              )}
              {author && !own && onSendMessage && onContinueMessage && (
                <EntryMessage
                  asKey
                  entryId={messageCite ? undefined : entry.id}
                  cite={messageCite}
                  author={author}
                  onSend={onSendMessage}
                  onContinue={onContinueMessage}
                />
              )}
              {own && onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(entry)}
                  className="nb-key nb-tip"
                  data-tip="düzenle"
                  aria-label="düzenle"
                >
                  <Pencil size={15} aria-hidden />
                </button>
              )}
              {own && onToggleHistory && (edited || historyOpen) && (
                <button
                  type="button"
                  onClick={() => onToggleHistory(entry.id)}
                  className={`nb-key nb-tip ${historyOpen ? 'is-on' : ''}`}
                  data-tip={historyOpen ? 'geçmişi kapat' : 'düzenleme geçmişi'}
                  aria-label={historyOpen ? 'geçmişi kapat' : 'düzenleme geçmişi'}
                  aria-pressed={historyOpen}
                >
                  <HistoryIcon size={15} aria-hidden />
                </button>
              )}
              {showDelete && (
                <button
                  type="button"
                  onClick={() => onDelete!(entry)}
                  className="nb-key nb-tip"
                  data-tip="sil"
                  aria-label="sil"
                >
                  <Trash2 size={15} aria-hidden />
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <div className="nb-entry-by">
        <div className="nb-entry-by-text">
          {author ? (
            <button
              type="button"
              onClick={() => onOpenUser(entry.author)}
              className="nb-entry-name nb-entry-nick nb-tip nb-tip-end"
              data-tip={[
                `@${author} profiline git`,
                [entry.authorDept, entry.authorGradYear].filter(Boolean).join(' · '),
              ].filter(Boolean).join('\n')}
            >
              @{author}
            </button>
          ) : entry.anonymous ? (
            <span className="nb-entry-name nb-entry-nick nb-entry-who-anon">anonim</span>
          ) : null}
          <span className="nb-entry-meta">
            <span>{editRange || formatDate(entry.date)}</span>
            <button
              type="button"
              onClick={() => onOpenEntry(entry.id)}
              className="nb-entry-id nb-tip nb-tip-end"
              data-tip={idTip}
            >
              #{entry.id}
            </button>
          </span>
        </div>
        {author ? (
          <button
            type="button"
            onClick={() => onOpenUser(entry.author)}
            className="nb-entry-ava"
            tabIndex={-1}
            aria-hidden="true"
          >
            <Avatar name={author} src={entry.authorAvatar} size={34} />
          </button>
        ) : entry.anonymous ? (
          <Avatar name={null} size={34} />
        ) : null}
      </div>
    </footer>
  );
}
